import hashlib
import os
import time

import boto3
from botocore.exceptions import ClientError

from prooftrail.captcha import check_solution
from prooftrail.secrets import secure_parameter


table = boto3.resource('dynamodb').Table(os.environ['TABLE_NAME'])


def handler(event, context):
    metadata = event.get('request', {}).get('clientMetadata') or {}
    payload = metadata.get('altcha', '')
    if not isinstance(payload, str) or not 100 <= len(payload) <= 20_000:
        raise ValueError('Complete the CAPTCHA before signing in.')

    result = check_solution(payload, secure_parameter('CAPTCHA_HMAC_PARAMETER'))
    if not result.verified:
        reason = 'expired' if result.expired else 'invalid'
        raise ValueError(f'CAPTCHA {reason}. Complete the refreshed challenge.')

    # A valid token cannot be replayed for another login attempt.
    token_id = hashlib.sha256(payload.encode('utf-8')).hexdigest()
    try:
        table.put_item(
            Item={
                'PK': f'CAPTCHA#{token_id}',
                'SK': 'USED',
                'expiresAt': int(time.time()) + 86_400,
            },
            ConditionExpression='attribute_not_exists(PK)',
        )
    except ClientError as exc:
        if exc.response['Error']['Code'] == 'ConditionalCheckFailedException':
            raise ValueError('CAPTCHA already used. Complete the refreshed challenge.') from exc
        raise
    return event
