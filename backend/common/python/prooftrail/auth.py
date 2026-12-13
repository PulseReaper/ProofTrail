from typing import Any
from prooftrail.http import ApiError


def claims(event: dict[str, Any]) -> dict[str, Any]:
    value = event.get('requestContext', {}).get('authorizer', {}).get('jwt', {}).get('claims')
    if not isinstance(value, dict) or not value.get('sub'):
        raise ApiError(401, 'A valid Cognito ID token is required.', 'UNAUTHENTICATED')
    return value


def user_id(event: dict[str, Any]) -> str:
    return str(claims(event)['sub'])


def user_name(event: dict[str, Any]) -> str:
    data = claims(event)
    return str(data.get('name') or data.get('email') or 'ProofTrail user')


def groups(event: dict[str, Any]) -> set[str]:
    raw = claims(event).get('cognito:groups', [])
    if isinstance(raw, str):
        return {part.strip() for part in raw.strip('[]').split(',') if part.strip()}
    if isinstance(raw, list):
        return {str(part) for part in raw}
    return set()


def require_group(event: dict[str, Any], group: str) -> None:
    if group not in groups(event):
        raise ApiError(403, f'This action requires the {group} role.', 'FORBIDDEN')
