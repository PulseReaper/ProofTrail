from decimal import Decimal
from typing import Any


def submission_key(submission_id: str) -> dict[str, str]:
    return {'PK': f'SUB#{submission_id}', 'SK': 'RECORD'}


def clean(value: Any) -> Any:
    if isinstance(value, Decimal):
        return int(value) if value % 1 == 0 else float(value)
    if isinstance(value, dict):
        return {key: clean(item) for key, item in value.items()}
    if isinstance(value, list):
        return [clean(item) for item in value]
    return value


def public_submission(item: dict[str, Any]) -> dict[str, Any]:
    private = {
        'PK', 'SK', 'GSI1PK', 'GSI1SK', 'GSI2PK', 'GSI2SK', 'GSI3PK', 'GSI3SK',
        'signedPayload', 'signature', 'payloadHash', 'signingKeyId', 'buildId',
    }
    return clean({key: value for key, value in item.items() if key not in private})
