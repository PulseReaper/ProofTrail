import os
import boto3
from prooftrail.auth import groups, user_id
from prooftrail.http import ApiError, api_handler, response
from prooftrail.records import public_submission, submission_key

table = boto3.resource('dynamodb').Table(os.environ['TABLE_NAME'])
s3 = boto3.client('s3')


@api_handler
def handler(event, context):
    submission_id = event['pathParameters']['id']
    result = table.get_item(Key=submission_key(submission_id))
    item = result.get('Item')
    if not item:
        raise ApiError(404, 'Submission not found.', 'NOT_FOUND')
    if item['studentId'] != user_id(event) and 'mentors' not in groups(event):
        raise ApiError(403, 'You can inspect only your own submissions.', 'FORBIDDEN')
    submission = public_submission(item)
    if item.get('testLogExcerpt') is not None or item.get('testStatus') not in {None, 'NOT_RUN'}:
        submission['testLogUrl'] = s3.generate_presigned_url(
            'get_object',
            Params={'Bucket': os.environ['ARTIFACTS_BUCKET'], 'Key': f'logs/{submission_id}/test.log'},
            ExpiresIn=900,
        )
    return response(200, {'submission': submission})
