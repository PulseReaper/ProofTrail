import json
import logging
from functools import wraps
from typing import Any, Callable

LOG = logging.getLogger()
LOG.setLevel(logging.INFO)


class ApiError(Exception):
    def __init__(self, status: int, message: str, code: str = 'BAD_REQUEST'):
        super().__init__(message)
        self.status = status
        self.message = message
        self.code = code


def response(status: int, payload: dict[str, Any]) -> dict[str, Any]:
    return {
        'statusCode': status,
        'headers': {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
        },
        'body': json.dumps(payload, ensure_ascii=False),
    }


def parse_body(event: dict[str, Any]) -> dict[str, Any]:
    try:
        value = json.loads(event.get('body') or '{}')
    except json.JSONDecodeError as exc:
        raise ApiError(400, 'The request body must be valid JSON.', 'INVALID_JSON') from exc
    if not isinstance(value, dict):
        raise ApiError(400, 'The request body must be a JSON object.', 'INVALID_BODY')
    return value


def api_handler(function: Callable[[dict[str, Any], Any], dict[str, Any]]):
    @wraps(function)
    def wrapped(event: dict[str, Any], context: Any):
        try:
            return function(event, context)
        except ApiError as exc:
            return response(exc.status, {'error': {'code': exc.code, 'message': exc.message}})
        except Exception:
            LOG.exception('Unhandled ProofTrail handler error')
            return response(500, {'error': {'code': 'INTERNAL_ERROR', 'message': 'ProofTrail could not complete the request. Check CloudWatch logs for details.'}})
    return wrapped
