import os
import boto3
from prooftrail.auth import groups, require_group, user_id
from prooftrail.http import api_handler, response
from prooftrail.records import public_submission

table = boto3.resource('dynamodb').Table(os.environ['TABLE_NAME'])


@api_handler
def handler(event, context):
    path = event.get('rawPath', '')
    if path.startswith('/mentor/'):
        require_group(event, 'mentors')
        status = (event.get('queryStringParameters') or {}).get('status')
        if status:
            result = table.query(IndexName='GSI2', KeyConditionExpression=boto3.dynamodb.conditions.Key('GSI2PK').eq(status), ScanIndexForward=False)
            items = result.get('Items', [])
        else:
            # A full queue needs every status. Scan is bounded for this small hackathon workload.
            items = []
            last_key = None
            while True:
                kwargs = {'ExclusiveStartKey': last_key} if last_key else {}
                page = table.scan(**kwargs)
                items.extend(page.get('Items', []))
                last_key = page.get('LastEvaluatedKey')
                if not last_key:
                    break
    else:
        require_group(event, 'students')
        student_id = user_id(event)
        items = []
        last_key = None
        while True:
            kwargs = {
                'IndexName': 'GSI1',
                'KeyConditionExpression': boto3.dynamodb.conditions.Key('GSI1PK').eq(student_id),
                'ScanIndexForward': False,
            }
            if last_key:
                kwargs['ExclusiveStartKey'] = last_key
            page = table.query(**kwargs)
            items.extend(page.get('Items', []))
            last_key = page.get('LastEvaluatedKey')
            if not last_key:
                break
    items.sort(key=lambda item: item.get('updatedAt', ''), reverse=True)
    return response(200, {'submissions': [public_submission(item) for item in items]})
