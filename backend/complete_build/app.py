import json
import os
from datetime import datetime, timezone
from decimal import Decimal
import boto3
from boto3.dynamodb.conditions import Key
from prooftrail.http import api_handler, response
from prooftrail.summary import generate_summary
from prooftrail.test_results import parse_test_results

table = boto3.resource('dynamodb').Table(os.environ['TABLE_NAME'])
s3 = boto3.client('s3')
bedrock = boto3.client('bedrock-runtime', region_name='ap-southeast-2')


def object_text(key, fallback=''):
    try:
        return s3.get_object(Bucket=os.environ['ARTIFACTS_BUCKET'], Key=key)['Body'].read().decode('utf-8', errors='replace')
    except Exception:
        return fallback


@api_handler
def handler(event, context):
    detail = event.get('detail', {})
    build_id = detail.get('build-id')
    if not build_id:
        return response(400, {'error': {'code': 'INVALID_EVENT', 'message': 'Missing CodeBuild build ID.'}})
    result = table.query(IndexName='GSI3', KeyConditionExpression=Key('GSI3PK').eq(build_id), Limit=1)
    items = result.get('Items', [])
    if not items:
        return response(200, {'message': 'Build already processed or no longer tracked.'})
    item = items[0]
    submission_id = item['submissionId']
    log = object_text(f'logs/{submission_id}/test.log', 'No test log was uploaded.')
    try:
        context_data = json.loads(object_text(f'logs/{submission_id}/context.json', '{}'))
    except json.JSONDecodeError:
        context_data = {}
    succeeded = detail.get('build-status') == 'SUCCEEDED'
    parsed = parse_test_results(log, succeeded)
    now = datetime.now(timezone.utc)
    duration = 0.0
    try:
        started = datetime.fromisoformat(item['testingStartedAt'].replace('Z', '+00:00'))
        duration = max(0.0, (now - started).total_seconds())
    except (KeyError, ValueError):
        pass
    item.update(parsed)
    item['testDurationSeconds'] = round(duration, 1)
    item['testLogExcerpt'] = log[-5000:]
    source_version = detail.get('source-version') or detail.get('additional-information', {}).get('source-version')
    if source_version and source_version != 'latest':
        item['commitHash'] = source_version
    item.update(generate_summary(bedrock, item, log, context_data))
    status = 'AWAITING_MENTOR' if succeeded else 'TESTS_FAILED'
    timestamp = now.isoformat().replace('+00:00', 'Z')
    names = {'#status': 'status'}
    values = {
        ':status': status, ':now': timestamp, ':gsi': status,
        ':testStatus': parsed['testStatus'], ':passed': parsed['testsPassed'],
        ':failed': parsed['testsFailed'], ':total': parsed['testsTotal'],
        ':duration': Decimal(str(item['testDurationSeconds'])), ':log': item['testLogExcerpt'],
        ':summary': item['aiSummary'], ':summaryStatus': item['aiSummaryStatus'],
        ':summaryError': item.get('aiSummaryError', ''), ':provider': item.get('aiSummaryProvider', 'none'), ':commit': item.get('commitHash', 'UNAVAILABLE'),
    }
    table.update_item(
        Key={'PK': item['PK'], 'SK': item['SK']},
        UpdateExpression='SET #status=:status, updatedAt=:now, GSI2PK=:gsi, GSI2SK=:now, testStatus=:testStatus, testsPassed=:passed, testsFailed=:failed, testsTotal=:total, testDurationSeconds=:duration, testLogExcerpt=:log, aiSummary=:summary, aiSummaryStatus=:summaryStatus, aiSummaryError=:summaryError, aiSummaryProvider=:provider, commitHash=:commit',
        ExpressionAttributeNames=names,
        ExpressionAttributeValues=values,
    )
    return response(200, {'submissionId': submission_id, 'status': status, 'aiSummaryStatus': item['aiSummaryStatus']})
