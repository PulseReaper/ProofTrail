import os
import re
import uuid
from datetime import datetime, timezone
import boto3
from prooftrail.auth import require_group, user_id, user_name
from prooftrail.http import ApiError, api_handler, parse_body, response
from prooftrail.records import public_submission, submission_key

MAX_ZIP_BYTES = 20 * 1024 * 1024
table = boto3.resource('dynamodb').Table(os.environ['TABLE_NAME'])
s3 = boto3.client('s3')


def text(body, key, minimum, maximum):
    value = str(body.get(key, '')).strip()
    if not minimum <= len(value) <= maximum:
        raise ApiError(400, f'{key} must contain {minimum} to {maximum} characters.', 'VALIDATION_ERROR')
    return value


@api_handler
def handler(event, context):
    require_group(event, 'students')
    body = parse_body(event)
    title = text(body, 'title', 3, 120)
    description = text(body, 'description', 10, 5000)
    command = text(body, 'testCommand', 1, 300)
    source_type = body.get('sourceType')
    if source_type not in {'repo', 'zip'}:
        raise ApiError(400, 'sourceType must be repo or zip.', 'VALIDATION_ERROR')
    repo_url = str(body.get('repoUrl', '')).strip().removesuffix('.git').rstrip('/')
    if source_type == 'repo' and not re.fullmatch(r'https://github\.com/[^/\s]+/[^/\s]+', repo_url):
        raise ApiError(400, 'Enter a public GitHub repository URL in the form https://github.com/owner/repository.', 'INVALID_REPOSITORY')
    submission_id = uuid.uuid4().hex[:12]
    now = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
    student_id = user_id(event)
    item = {
        **submission_key(submission_id),
        'submissionId': submission_id,
        'studentId': student_id,
        'studentName': user_name(event),
        'title': title,
        'description': description,
        'sourceType': source_type,
        'testCommand': command,
        'status': 'SUBMITTED',
        'testStatus': 'NOT_RUN',
        'testsPassed': 0,
        'testsFailed': 0,
        'testsTotal': 0,
        'createdAt': now,
        'updatedAt': now,
        'GSI1PK': student_id,
        'GSI1SK': now,
        'GSI2PK': 'SUBMITTED',
        'GSI2SK': now,
    }
    if source_type == 'repo':
        item['repoUrl'] = repo_url
    table.put_item(Item=item, ConditionExpression='attribute_not_exists(PK)')
    result = {'submission': public_submission(item), 'maxZipBytes': MAX_ZIP_BYTES}
    if source_type == 'zip':
        key = f'sources/{submission_id}/source.zip'
        upload = s3.generate_presigned_post(
            Bucket=os.environ['ARTIFACTS_BUCKET'],
            Key=key,
            Fields={'Content-Type': 'application/zip', 'success_action_status': '204'},
            Conditions=[
                ['content-length-range', 1, MAX_ZIP_BYTES],
                ['starts-with', '$Content-Type', 'application/zip'],
                {'success_action_status': '204'},
            ],
            ExpiresIn=900,
        )
        result['upload'] = upload
    return response(201, result)
