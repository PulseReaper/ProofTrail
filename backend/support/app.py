import logging
import os
import time
from datetime import datetime, timezone

import boto3

from prooftrail.auth import groups, user_id
from prooftrail.http import ApiError, api_handler, parse_body, response
from prooftrail.ai import AiUnavailable, chat_completion
from prooftrail.support import PRODUCT_GUIDE, fallback_answer


LOG = logging.getLogger()
TABLE = boto3.resource('dynamodb').Table(os.environ['TABLE_NAME'])
SUPPORT_LIMIT_PER_HOUR = 12


def consume_quota(owner: str) -> None:
    bucket = datetime.now(timezone.utc).strftime('%Y%m%d%H')
    result = TABLE.update_item(
        Key={'PK': f'SUPPORT#{owner}', 'SK': f'RATE#{bucket}'},
        UpdateExpression='ADD requestCount :one SET expiresAt :expires',
        ExpressionAttributeValues={':one': 1, ':expires': int(time.time()) + 172_800},
        ReturnValues='ALL_NEW',
    )
    if int(result['Attributes']['requestCount']) > SUPPORT_LIMIT_PER_HOUR:
        raise ApiError(429, 'AI support is limited to 12 requests per hour. Try again later or use the built-in help topics.', 'SUPPORT_RATE_LIMIT')


def validated_messages(body):
    raw = body.get('messages')
    if not isinstance(raw, list) or not 1 <= len(raw) <= 8:
        raise ApiError(400, 'Send between one and eight chat messages.', 'VALIDATION_ERROR')
    messages = []
    total = 0
    for message in raw:
        if not isinstance(message, dict) or message.get('role') not in {'user', 'assistant'}:
            raise ApiError(400, 'Each message must have a user or assistant role.', 'VALIDATION_ERROR')
        content = message.get('content')
        if not isinstance(content, str) or not content.strip() or len(content) > 2_000:
            raise ApiError(400, 'Each message must contain 1–2,000 characters.', 'VALIDATION_ERROR')
        content = content.strip()
        total += len(content)
        messages.append({'role': message['role'], 'content': content})
    if total > 8_000 or messages[-1]['role'] != 'user':
        raise ApiError(400, 'The conversation is too long or does not end with a user question.', 'VALIDATION_ERROR')
    return messages


@api_handler
def handler(event, context):
    owner = user_id(event)
    messages = validated_messages(parse_body(event))
    consume_quota(owner)
    role = 'mentor' if 'mentors' in groups(event) else 'student'
    system = (
        'You are ProofTrail Support. Answer briefly, accurately, and constructively using only the product guide and conversation. '
        'Do not invent project status, account details, test results, passwords, or deployment state. Never request secrets. '
        'AI cannot approve, reject, score, or modify projects; direct those requests to a mentor. '
        'If the guide does not answer the question, say what an administrator or mentor should check.\n\n'
        f'PRODUCT GUIDE:\n{PRODUCT_GUIDE}\n\nAuthenticated user role: {role}'
    )
    try:
        answer, model = chat_completion(
            [{'role': 'system', 'content': system}, *messages],
            max_tokens=450, temperature=0.2, timeout=20.0,
        )
        return response(200, {'answer': answer, 'status': 'GENERATED', 'model': model})
    except AiUnavailable as exc:
        LOG.warning('AI support unavailable (%s); using built-in guidance', exc)
        return response(200, {
            'answer': fallback_answer(messages[-1]['content']),
            'status': 'FALLBACK',
            'message': 'Live AI support is temporarily unavailable, so this answer comes from the built-in ProofTrail guide.',
        })
