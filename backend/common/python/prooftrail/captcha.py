import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

from altcha import create_challenge, verify_solution


def issue_challenge(secret: str) -> Any:
    """Issue a short-lived ALTCHA v2 proof-of-work challenge."""
    return create_challenge(
        algorithm='PBKDF2/SHA-256',
        cost=5_000,
        counter=secrets.randbelow(5_000) + 5_000,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=3),
        hmac_secret=secret,
        hmac_key_secret=secret,
    )


def check_solution(payload: str, secret: str) -> Any:
    """Cryptographically verify a widget payload, including signature and expiry."""
    return verify_solution(payload, secret, hmac_key_secret=secret)
