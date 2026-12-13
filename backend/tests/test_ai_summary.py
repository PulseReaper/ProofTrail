import io
import json
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'common/python'))
os.environ['AI_API_KEY_PARAMETER'] = '/prooftrail/test-key'
os.environ['AI_BASE_URL'] = 'https://ai.example.test/v1'
os.environ['AI_MODEL'] = 'test-model'
os.environ.setdefault('AWS_DEFAULT_REGION', 'ap-southeast-2')

from prooftrail import ai
from prooftrail.summary import generate_summary

KEY = 'sk-test-not-a-real-key'
ITEM = {'title': 'Demo', 'studentName': 'Aisha', 'testsPassed': 3, 'testsFailed': 0, 'testsTotal': 3}


def fake_response(text):
    body = io.BytesIO(json.dumps({'choices': [{'message': {'content': text}}]}).encode())
    body.__enter__ = lambda self=body: self
    body.__exit__ = lambda *a: False
    return body


class AiClientTests(unittest.TestCase):
    def test_success_sends_bearer_and_model_without_leaking_key(self):
        with patch.object(ai, 'secure_parameter', return_value=KEY), \
             patch.object(ai.urllib.request, 'urlopen', return_value=fake_response(' hello ')) as urlopen:
            text, model = ai.chat_completion([{'role': 'user', 'content': 'hi'}])
        request = urlopen.call_args.args[0]
        self.assertEqual(request.full_url, 'https://ai.example.test/v1/chat/completions')
        self.assertEqual(request.get_header('Authorization'), f'Bearer {KEY}')
        self.assertEqual(json.loads(request.data)['model'], 'test-model')
        self.assertEqual((text, model), ('hello', 'test-model'))

    def test_http_error_is_sanitised(self):
        err = ai.urllib.error.HTTPError('https://x', 401, 'bad ' + KEY, {}, None)
        with patch.object(ai, 'secure_parameter', return_value=KEY), patch.object(ai.urllib.request, 'urlopen', side_effect=err):
            with self.assertRaises(ai.AiUnavailable) as caught:
                ai.chat_completion([{'role': 'user', 'content': 'hi'}])
        self.assertNotIn(KEY, str(caught.exception))
        self.assertIn('401', str(caught.exception))


class SummaryTests(unittest.TestCase):
    def test_ai_primary(self):
        with patch('prooftrail.summary.chat_completion', return_value=('Draft text', 'test-model')):
            result = generate_summary(Mock(), ITEM, 'log', {})
        self.assertEqual(result['aiSummaryStatus'], 'GENERATED')
        self.assertEqual(result['aiSummaryProvider'], 'openai-compatible:test-model')

    def test_bedrock_fallback_when_ai_fails(self):
        bedrock = Mock()
        bedrock.converse.return_value = {'output': {'message': {'content': [{'text': 'Bedrock draft'}]}}}
        with patch('prooftrail.summary.chat_completion', side_effect=ai.AiUnavailable('down')):
            result = generate_summary(bedrock, ITEM, 'log', {})
        self.assertEqual(result['aiSummary'], 'Bedrock draft')
        self.assertTrue(result['aiSummaryProvider'].startswith('bedrock:'))

    def test_everything_down_marks_unavailable(self):
        bedrock = Mock()
        bedrock.converse.side_effect = RuntimeError('AccessDeniedException')
        with patch('prooftrail.summary.chat_completion', side_effect=ai.AiUnavailable('AI provider returned HTTP 500')):
            result = generate_summary(bedrock, ITEM, 'log', {})
        self.assertEqual(result['aiSummaryStatus'], 'FALLBACK')
        self.assertIn('unavailable', result['aiSummary'].lower())
        self.assertIn('HTTP 500', result['aiSummaryError'])
        self.assertEqual(result['aiSummaryProvider'], 'none')


if __name__ == '__main__':
    unittest.main()
