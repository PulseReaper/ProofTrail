"""OpenAI-compatible chat completions client using only the Python standard library.

Stdlib-only on purpose: no native wheels, so the Lambda layer needs no container build.
The API key is read at call time from an SSM SecureString and is never logged.
"""
import json
import os
import urllib.error
import urllib.request
from typing import Any

from prooftrail.secrets import secure_parameter

DEFAULT_BASE_URL = 'https://api.iceyyy.dev/v1'
DEFAULT_MODEL = 'claude-haiku-5.5'


class AiUnavailable(Exception):
    """Raised when the OpenAI-compatible provider cannot produce an answer."""


def ai_configured() -> bool:
    return bool(os.environ.get('AI_API_KEY_PARAMETER')) and os.environ.get('ENABLE_AI', 'true').lower() == 'true'


def chat_completion(messages: list[dict[str, str]], *, max_tokens: int = 450, temperature: float = 0.2, timeout: float = 20.0) -> tuple[str, str]:
    """Return (text, model). Raises AiUnavailable on any failure; error text never includes the key."""
    if not ai_configured():
        raise AiUnavailable('AI provider is not configured')
    base_url = os.environ.get('AI_BASE_URL', DEFAULT_BASE_URL).rstrip('/')
    if not base_url.startswith('https://'):
        raise AiUnavailable('AI base URL must use https')
    model = os.environ.get('AI_MODEL', DEFAULT_MODEL)
    try:
        key = secure_parameter('AI_API_KEY_PARAMETER')
    except Exception as exc:
        raise AiUnavailable(f'AI key unavailable ({type(exc).__name__})') from None
    body = json.dumps({
        'model': model, 'messages': messages, 'max_tokens': max_tokens,
        'temperature': temperature, 'stream': False,
    }).encode()
    request = urllib.request.Request(
        f'{base_url}/chat/completions', data=body, method='POST',
        headers={'Authorization': f'Bearer {key}', 'Content-Type': 'application/json', 'User-Agent': 'prooftrail/1.0'},
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as result:  # nosec - https enforced above
            payload: Any = json.load(result)
        text = (payload['choices'][0]['message'].get('content') or '').strip()
    except urllib.error.HTTPError as exc:
        raise AiUnavailable(f'AI provider returned HTTP {exc.code}') from None
    except Exception as exc:
        raise AiUnavailable(f'AI provider call failed ({type(exc).__name__})') from None
    if not text:
        raise AiUnavailable('AI provider returned an empty answer')
    return text, model
