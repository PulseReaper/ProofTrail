import base64
import hashlib
import json
from decimal import Decimal
from typing import Any


def normalize(value: Any) -> Any:
    if isinstance(value, Decimal):
        return int(value) if value % 1 == 0 else float(value)
    if isinstance(value, float) and value.is_integer():
        return int(value)
    if isinstance(value, dict):
        return {key: normalize(item) for key, item in value.items()}
    if isinstance(value, list):
        return [normalize(item) for item in value]
    return value


def canonical_payload(payload: dict[str, Any]) -> bytes:
    return json.dumps(normalize(payload), sort_keys=True, separators=(',', ':'), ensure_ascii=False).encode('utf-8')


def payload_digest(payload: dict[str, Any]) -> bytes:
    return hashlib.sha256(canonical_payload(payload)).digest()


def encode_signature(signature: bytes) -> str:
    return base64.b64encode(signature).decode('ascii')


def make_proof_payload(item: dict[str, Any], mentor_id: str, mentor_name: str, comment: str, approved_at: str) -> dict[str, Any]:
    return {
        'proofVersion': 1,
        'submissionId': item['submissionId'],
        'studentName': item['studentName'],
        'title': item['title'],
        'description': item['description'],
        'repo': item.get('repoUrl') or f'zip:{item["submissionId"]}',
        'sourceHash': item.get('zipHash') or item.get('commitHash') or 'UNAVAILABLE',
        'testResults': {
            'status': item.get('testStatus', 'NOT_RUN'),
            'passed': int(item.get('testsPassed', 0)),
            'failed': int(item.get('testsFailed', 0)),
            'total': int(item.get('testsTotal', 0)),
            # DynamoDB rejects Python floats; Decimal also remains canonical across round trips.
            'durationSeconds': Decimal(str(item.get('testDurationSeconds', 0))),
        },
        'aiSummary': item.get('aiSummary') or 'No AI draft was available. The mentor reviewed the evidence directly.',
        'aiSummaryStatus': item.get('aiSummaryStatus', 'FALLBACK'),
        'mentorId': mentor_id,
        'mentorName': mentor_name,
        'mentorComment': comment,
        'approvedAt': approved_at,
    }
