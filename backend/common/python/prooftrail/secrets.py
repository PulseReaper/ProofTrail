import os
from functools import lru_cache

import boto3


@lru_cache(maxsize=8)
def secure_parameter(environment_name: str) -> str:
    """Read a SecureString at runtime; never place secret values in Lambda configuration."""
    name = os.environ[environment_name]
    value = boto3.client('ssm').get_parameter(Name=name, WithDecryption=True)['Parameter']['Value']
    if not value:
        raise ValueError(f'Secure parameter {name} is empty')
    return value
