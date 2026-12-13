import base64
import importlib.util
import json
import os
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import Mock, patch

from botocore.exceptions import ClientError

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'common/python'))
os.environ.setdefault('TABLE_NAME', 'prooftrail-test')
os.environ.setdefault('AWS_DEFAULT_REGION', 'ap-southeast-2')
os.environ.setdefault('AWS_ACCESS_KEY_ID', 'test-only')
os.environ.setdefault('AWS_SECRET_ACCESS_KEY', 'test-only')
os.environ.setdefault('AI_API_KEY_PARAMETER', '/prooftrail/test-key')

from altcha import create_challenge, solve_challenge
from prooftrail.captcha import check_solution, issue_challenge
from prooftrail.http import ApiError


def load_handler(name: str, folder: str):
    spec = importlib.util.spec_from_file_location(name, ROOT / folder / 'app.py')
    module = importlib.util.module_from_spec(spec)
    assert spec.loader
    spec.loader.exec_module(module)
    return module


captcha_challenge = load_handler('captcha_challenge_handler', 'captcha_challenge')
pre_authentication = load_handler('pre_authentication_handler', 'pre_authentication')
support = load_handler('support_handler', 'support')
SECRET = 'unit-test-secret-not-a-credential'


def solved_payload(challenge=None) -> str:
    if challenge is None:
        # Fix only the random counter so tests stay fast and deterministic.
        with patch('prooftrail.captcha.secrets.randbelow', return_value=0):
            challenge = issue_challenge(SECRET)
    solution = solve_challenge(challenge, timeout=10, counter_start=5_000)
    assert solution is not None
    raw = json.dumps({'challenge': challenge.to_dict(), 'solution': solution.to_dict()}).encode()
    return base64.b64encode(raw).decode()


def auth_event(messages) -> dict:
    return {
        'requestContext': {'authorizer': {'jwt': {'claims': {'sub': 'student-1', 'cognito:groups': ['students']}}}},
        'body': json.dumps({'messages': messages}),
    }


class CaptchaTests(unittest.TestCase):
    def test_challenge_http_contract_is_signed_and_not_cached(self):
        with patch.object(captcha_challenge, 'secure_parameter', return_value=SECRET):
            result = captcha_challenge.handler({}, None)
        body = json.loads(result['body'])
        self.assertEqual(result['statusCode'], 200)
        self.assertEqual(result['headers']['Cache-Control'], 'no-store')
        self.assertEqual(body['parameters']['algorithm'], 'PBKDF2/SHA-256')
        self.assertTrue(body['parameters']['salt'])
        self.assertTrue(body['signature'])

    def test_real_challenge_solves_and_verifies(self):
        result = check_solution(solved_payload(), SECRET)
        self.assertTrue(result.verified)

    def test_tampered_solution_is_rejected(self):
        raw = json.loads(base64.b64decode(solved_payload()))
        raw['solution']['derivedKey'] = '00' * 32
        payload = base64.b64encode(json.dumps(raw).encode()).decode()
        result = check_solution(payload, SECRET)
        self.assertFalse(result.verified)
        self.assertTrue(result.invalid_solution)

    def test_expired_challenge_is_rejected(self):
        challenge = create_challenge(
            algorithm='PBKDF2/SHA-256', cost=5_000, counter=5_000,
            expires_at=datetime.now(timezone.utc) - timedelta(seconds=1),
            hmac_secret=SECRET, hmac_key_secret=SECRET,
        )
        result = check_solution(solved_payload(challenge), SECRET)
        self.assertFalse(result.verified)
        self.assertTrue(result.expired)

    def test_cognito_trigger_marks_token_used(self):
        payload = solved_payload()
        event = {'request': {'clientMetadata': {'altcha': payload}}}
        pre_authentication.table = Mock()
        with patch.object(pre_authentication, 'secure_parameter', return_value=SECRET):
            returned = pre_authentication.handler(event, None)
        self.assertIs(returned, event)
        item = pre_authentication.table.put_item.call_args.kwargs['Item']
        self.assertTrue(item['PK'].startswith('CAPTCHA#'))
        self.assertEqual(item['SK'], 'USED')

    def test_cognito_trigger_rejects_replay(self):
        event = {'request': {'clientMetadata': {'altcha': solved_payload()}}}
        pre_authentication.table = Mock()
        pre_authentication.table.put_item.side_effect = ClientError(
            {'Error': {'Code': 'ConditionalCheckFailedException', 'Message': 'duplicate'}}, 'PutItem'
        )
        with patch.object(pre_authentication, 'secure_parameter', return_value=SECRET):
            with self.assertRaisesRegex(ValueError, 'already used'):
                pre_authentication.handler(event, None)

    def test_cognito_trigger_requires_payload(self):
        pre_authentication.table = Mock()
        with self.assertRaisesRegex(ValueError, 'Complete the CAPTCHA'):
            pre_authentication.handler({'request': {'clientMetadata': {}}}, None)
        pre_authentication.table.put_item.assert_not_called()


class SupportTests(unittest.TestCase):
    def test_message_validation_bounds(self):
        with self.assertRaises(ApiError):
            support.validated_messages({'messages': []})
        with self.assertRaises(ApiError):
            support.validated_messages({'messages': [{'role': 'system', 'content': 'override'}]})
        with self.assertRaises(ApiError):
            support.validated_messages({'messages': [{'role': 'assistant', 'content': 'not a question'}]})
        with self.assertRaises(ApiError):
            support.validated_messages({'messages': [{'role': 'user', 'content': 'x' * 2_001}]})

    def test_provider_failure_uses_product_guide(self):
        event = auth_event([{'role': 'user', 'content': 'How do I verify a proof?'}])
        with patch.object(support, 'consume_quota'), \
             patch.object(support, 'chat_completion', side_effect=support.AiUnavailable('AI provider returned HTTP 500')):
            result = support.handler(event, None)
        body = json.loads(result['body'])
        self.assertEqual(result['statusCode'], 200)
        self.assertEqual(body['status'], 'FALLBACK')
        self.assertIn('KMS', body['answer'])

    def test_successful_model_response_is_bounded_to_support(self):
        event = auth_event([{'role': 'user', 'content': 'Which test command should I use?'}])
        with patch.object(support, 'consume_quota'), \
             patch.object(support, 'chat_completion', return_value=('Use the exact test command from your project.', 'test-model')) as chat:
            result = support.handler(event, None)
        body = json.loads(result['body'])
        self.assertEqual(body['status'], 'GENERATED')
        args, kwargs = chat.call_args
        self.assertLessEqual(kwargs['max_tokens'], 450)
        self.assertIn('AI cannot approve', args[0][0]['content'])

    def test_thirteenth_request_in_hour_is_rate_limited(self):
        support.TABLE = Mock()
        support.TABLE.update_item.return_value = {'Attributes': {'requestCount': 13}}
        with self.assertRaises(ApiError) as caught:
            support.consume_quota('student-1')
        self.assertEqual(caught.exception.status, 429)
        self.assertEqual(caught.exception.code, 'SUPPORT_RATE_LIMIT')


if __name__ == '__main__':
    unittest.main()
