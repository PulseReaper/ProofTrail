import os
import re
from datetime import datetime, timezone
from pathlib import Path
import boto3
from botocore.exceptions import ClientError
from prooftrail.auth import require_group, user_id
from prooftrail.http import ApiError, api_handler, parse_body, response
from prooftrail.records import public_submission, submission_key

MAX_ZIP_BYTES = 20 * 1024 * 1024
table = boto3.resource('dynamodb').Table(os.environ['TABLE_NAME'])
s3 = boto3.client('s3')
codebuild = boto3.client('codebuild')


@api_handler
def handler(event, context):
    require_group(event, 'students')
    submission_id = event['pathParameters']['id']
    item = table.get_item(Key=submission_key(submission_id)).get('Item')
    if not item:
        raise ApiError(404, 'Submission not found.', 'NOT_FOUND')
    if item['studentId'] != user_id(event):
        raise ApiError(403, 'Only the owner can start this test run.', 'FORBIDDEN')
    body = parse_body(event)
    now = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
    updates = {
        'status': 'TESTING', 'testStatus': 'RUNNING', 'updatedAt': now,
        'testingStartedAt': now, 'GSI2PK': 'TESTING', 'GSI2SK': now,
    }
    source_override = {}
    if item['sourceType'] == 'zip':
        zip_hash = str(body.get('zipHash', '')).lower()
        if not re.fullmatch(r'[0-9a-f]{64}', zip_hash):
            raise ApiError(400, 'A valid SHA-256 ZIP fingerprint is required.', 'INVALID_ZIP_HASH')
        key = f'sources/{submission_id}/source.zip'
        try:
            head = s3.head_object(Bucket=os.environ['ARTIFACTS_BUCKET'], Key=key)
        except ClientError as exc:
            raise ApiError(400, 'The ZIP was not found in private storage. Upload it again.', 'ZIP_NOT_FOUND') from exc
        if not 1 <= head['ContentLength'] <= MAX_ZIP_BYTES:
            raise ApiError(400, 'The ZIP must be between 1 byte and 20 MB.', 'INVALID_ZIP_SIZE')
        updates['zipHash'] = zip_hash
        source_override = {
            'sourceTypeOverride': 'S3',
            'sourceLocationOverride': f'{os.environ["ARTIFACTS_BUCKET"]}/{key}',
        }
    else:
        source_override = {
            'sourceTypeOverride': 'GITHUB',
            'sourceLocationOverride': item['repoUrl'],
            'gitCloneDepthOverride': 1,
        }
    if os.environ.get('ENABLE_CODEBUILD', 'true').lower() != 'true':
        now = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
        message = 'CodeBuild is disabled. Tests were not run; the project is available for direct mentor review.'
        table.update_item(
            Key=submission_key(submission_id),
            UpdateExpression='SET #status=:status, testStatus=:testStatus, updatedAt=:now, GSI2PK=:gsi, GSI2SK=:now, testLogExcerpt=:log, aiSummaryStatus=:fallback, aiSummaryError=:log',
            ExpressionAttributeNames={'#status': 'status'},
            ExpressionAttributeValues={':status': 'AWAITING_MENTOR', ':testStatus': 'NOT_RUN', ':now': now, ':gsi': 'AWAITING_MENTOR', ':log': message, ':fallback': 'FALLBACK'},
        )
        item.update({'status': 'AWAITING_MENTOR', 'testStatus': 'NOT_RUN', 'updatedAt': now, 'testLogExcerpt': message, 'aiSummaryStatus': 'FALLBACK', 'aiSummaryError': message})
        return response(200, {'submission': public_submission(item), 'message': message})
    try:
        result = codebuild.start_build(
            projectName=os.environ['CODEBUILD_PROJECT_NAME'],
            buildspecOverride=(Path(__file__).with_name('buildspec.yml')).read_text(encoding='utf-8'),
            environmentVariablesOverride=[
                {'name': 'SUBMISSION_ID', 'value': submission_id, 'type': 'PLAINTEXT'},
                {'name': 'TEST_COMMAND', 'value': item['testCommand'], 'type': 'PLAINTEXT'},
                {'name': 'LOG_BUCKET', 'value': os.environ['ARTIFACTS_BUCKET'], 'type': 'PLAINTEXT'},
            ],
            **source_override,
        )
    except Exception as exc:
        raise ApiError(502, f'CodeBuild could not start: {exc}', 'CODEBUILD_START_FAILED') from exc
    build_id = result['build']['id']
    table.update_item(
        Key=submission_key(submission_id),
        UpdateExpression='SET #status=:status, testStatus=:testStatus, updatedAt=:now, testingStartedAt=:now, GSI2PK=:gsi, GSI2SK=:now, buildId=:build, GSI3PK=:build, GSI3SK=:now',
        ExpressionAttributeNames={'#status': 'status'},
        ExpressionAttributeValues={':status': 'TESTING', ':testStatus': 'RUNNING', ':now': now, ':gsi': 'TESTING', ':build': build_id},
    )
    item.update(updates)
    item['buildId'] = build_id
    return response(202, {'submission': public_submission(item), 'message': 'Isolated tests started.'})
