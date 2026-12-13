import json
import logging
import os
from typing import Any

from prooftrail.ai import AiUnavailable, ai_configured, chat_completion

LOG = logging.getLogger()

SYSTEM_PROMPT = (
    'You draft concise, neutral review aids for mentors who evaluate student software projects. '
    'Never score, approve, or reject a project and never invent facts. Use only the supplied evidence. '
    'Mention the test evidence and two concrete areas for the mentor to inspect. Keep it under 150 words.'
)


def generate_summary(bedrock: Any, item: dict[str, Any], log: str, context: dict[str, Any]) -> dict[str, str]:
    """Draft a mentor review aid. Order: OpenAI-compatible API, then Bedrock, then an explicit 'unavailable' fallback.

    Status is GENERATED only when a model wrote the text; otherwise FALLBACK with the reason in aiSummaryError.
    The UI always labels the text 'AI draft – mentor reviewed'; a mentor makes every decision.
    """
    fallback = (
        f"AI summary unavailable. {item['title']} was submitted by {item['studentName']}. The isolated run recorded "
        f"{item.get('testsPassed', 0)} passing and {item.get('testsFailed', 0)} failing tests. "
        'Review the source fingerprint, raw log, project structure, and boundary cases before making a decision.'
    )
    prompt = (
        f'Project: {json.dumps({k: item.get(k) for k in ["title", "description", "testCommand", "testsPassed", "testsFailed", "testsTotal"]}, default=str)}\n'
        f'Context: {json.dumps(context, default=str)[:10000]}\nTest log excerpt: {log[-8000:]}'
    )
    errors: list[str] = []

    if ai_configured():
        try:
            text, model = chat_completion(
                [{'role': 'system', 'content': SYSTEM_PROMPT}, {'role': 'user', 'content': prompt}],
                max_tokens=450, temperature=0.2, timeout=30.0,
            )
            return {'aiSummary': text, 'aiSummaryStatus': 'GENERATED', 'aiSummaryError': '', 'aiSummaryProvider': f'openai-compatible:{model}'}
        except AiUnavailable as exc:
            LOG.warning('OpenAI-compatible summary unavailable: %s', exc)
            errors.append(str(exc))
    else:
        errors.append('OpenAI-compatible provider is disabled')

    if bedrock is not None and os.environ.get('ENABLE_BEDROCK', 'true').lower() == 'true':
        try:
            model_id = os.environ.get('BEDROCK_MODEL_ID', 'anthropic.claude-3-haiku-20240307-v1:0')
            result = bedrock.converse(
                modelId=model_id,
                system=[{'text': SYSTEM_PROMPT}],
                messages=[{'role': 'user', 'content': [{'text': prompt}]}],
                inferenceConfig={'maxTokens': 450, 'temperature': 0.2},
            )
            text = ''.join(part.get('text', '') for part in result['output']['message']['content']).strip()
            if not text:
                raise ValueError('Bedrock returned an empty summary')
            return {'aiSummary': text, 'aiSummaryStatus': 'GENERATED', 'aiSummaryError': '', 'aiSummaryProvider': f'bedrock:{model_id}'}
        except Exception as exc:
            LOG.warning('Bedrock summary unavailable: %s', type(exc).__name__)
            errors.append(f'Bedrock unavailable ({type(exc).__name__})')

    return {
        'aiSummary': fallback,
        'aiSummaryStatus': 'FALLBACK',
        'aiSummaryError': '; '.join(errors) + '. The AI summary is unavailable; the test and mentor workflow is unaffected.',
        'aiSummaryProvider': 'none',
    }
