import sys
import unittest
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'common/python'))
from prooftrail.signing import canonical_payload, make_proof_payload, payload_digest
from prooftrail.test_results import parse_test_results


class ResultParsingTests(unittest.TestCase):
    def test_pytest_counts(self):
        result = parse_test_results('18 passed in 2.4s', True)
        self.assertEqual((result['testsPassed'], result['testsFailed'], result['testsTotal']), (18, 0, 18))

    def test_jest_counts(self):
        result = parse_test_results('Tests: 1 failed, 11 passed, 12 total', False)
        self.assertEqual((result['testsPassed'], result['testsFailed'], result['testsTotal']), (11, 1, 12))

    def test_failure_without_counts(self):
        self.assertEqual(parse_test_results('runner crashed', False)['testStatus'], 'FAILED')


class SigningTests(unittest.TestCase):
    def test_key_order_does_not_change_digest(self):
        self.assertEqual(payload_digest({'a': 1, 'b': 2}), payload_digest({'b': 2, 'a': 1}))

    def test_content_change_changes_digest(self):
        self.assertNotEqual(payload_digest({'a': 1}), payload_digest({'a': 2}))

    def test_dynamodb_decimal_canonicalization(self):
        self.assertEqual(canonical_payload({'duration': 42.0}), canonical_payload({'duration': Decimal('42')}))

    def test_required_fields_are_signed(self):
        payload = {'submissionId': 'abc', 'sourceHash': 'fingerprint', 'mentorId': 'mentor'}
        self.assertIn(b'sourceHash', canonical_payload(payload))
        self.assertIn(b'mentorId', canonical_payload(payload))

    def test_proof_payload_uses_dynamodb_safe_duration(self):
        item = {
            'submissionId': 'abc', 'studentName': 'Aisha', 'title': 'Project',
            'description': 'Evidence', 'testDurationSeconds': 42.6,
        }
        payload = make_proof_payload(item, 'mentor-id', 'Morgan', 'Approved', '2026-01-01T00:00:00Z')
        self.assertEqual(payload['testResults']['durationSeconds'], Decimal('42.6'))
        self.assertNotIn('42.600000000000001', canonical_payload(payload).decode())


if __name__ == '__main__':
    unittest.main()
