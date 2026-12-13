import os
from datetime import datetime, timezone
import boto3
from prooftrail.auth import require_group, user_id, user_name
from prooftrail.http import ApiError, api_handler, parse_body, response
from prooftrail.records import submission_key
from prooftrail.signing import encode_signature, make_proof_payload, payload_digest

table = boto3.resource('dynamodb').Table(os.environ['TABLE_NAME'])
kms = boto3.client('kms')


@api_handler
def handler(event, context):
    require_group(event, 'mentors')
    submission_id = event['pathParameters']['id']
    body = parse_body(event)
    decision = body.get('decision')
    comment = str(body.get('comment', '')).strip()
    if decision not in {'approve', 'request_changes'}:
        raise ApiError(400, 'decision must be approve or request_changes.', 'VALIDATION_ERROR')
    if not 3 <= len(comment) <= 2000:
        raise ApiError(400, 'A review comment between 3 and 2,000 characters is required.', 'VALIDATION_ERROR')
    item = table.get_item(Key=submission_key(submission_id)).get('Item')
    if not item:
        raise ApiError(404, 'Submission not found.', 'NOT_FOUND')
    if item.get('status') != 'AWAITING_MENTOR':
        raise ApiError(409, 'Only submissions awaiting mentor review can be decided.', 'INVALID_STATE')
    if decision == 'approve' and item.get('testStatus') == 'FAILED':
        raise ApiError(409, 'Failed tests must be fixed before approval. Request changes instead.', 'TESTS_FAILED')
    now = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
    mentor_id = user_id(event)
    mentor_name = user_name(event)
    if decision == 'request_changes':
        table.update_item(
            Key=submission_key(submission_id),
            UpdateExpression='SET #status=:status, updatedAt=:now, GSI2PK=:status, GSI2SK=:now, mentorId=:mentorId, mentorName=:mentorName, mentorComment=:comment, reviewedAt=:now',
            ExpressionAttributeNames={'#status': 'status'},
            ExpressionAttributeValues={':status': 'CHANGES_REQUESTED', ':now': now, ':mentorId': mentor_id, ':mentorName': mentor_name, ':comment': comment},
        )
        return response(200, {'status': 'CHANGES_REQUESTED'})
    payload = make_proof_payload(item, mentor_id, mentor_name, comment, now)
    updates = {
        'signedPayload': payload,
        'payloadHash': payload_digest(payload).hex(),
        'signingStatus': 'DISABLED',
    }
    if os.environ.get('ENABLE_KMS_SIGNING', 'true').lower() == 'true':
        try:
            signed = kms.sign(
                KeyId=os.environ['SIGNING_KEY_ALIAS'],
                Message=payload_digest(payload),
                MessageType='DIGEST',
                SigningAlgorithm='ECDSA_SHA_256',
            )
            updates.update({
                'signature': encode_signature(signed['Signature']),
                'signatureAlgorithm': 'ECDSA_SHA_256',
                'signingKeyId': signed['KeyId'],
                'signingStatus': 'SIGNED',
            })
        except Exception as exc:
            updates['signingStatus'] = 'UNAVAILABLE'
            updates['signingError'] = f'KMS signing unavailable: {exc}'
    table.update_item(
        Key=submission_key(submission_id),
        UpdateExpression='SET #status=:status, updatedAt=:now, approvedAt=:now, GSI2PK=:status, GSI2SK=:now, mentorId=:mentorId, mentorName=:mentorName, mentorComment=:comment, reviewedAt=:now, signedPayload=:payload, payloadHash=:hash, signingStatus=:signingStatus, signature=:signature, signatureAlgorithm=:algorithm, signingKeyId=:keyId',
        ExpressionAttributeNames={'#status': 'status'},
        ExpressionAttributeValues={
            ':status': 'APPROVED', ':now': now, ':mentorId': mentor_id, ':mentorName': mentor_name,
            ':comment': comment, ':payload': payload, ':hash': updates['payloadHash'],
            ':signingStatus': updates['signingStatus'], ':signature': updates.get('signature', ''),
            ':algorithm': updates.get('signatureAlgorithm', 'ECDSA_SHA_256'), ':keyId': updates.get('signingKeyId', ''),
        },
    )
    return response(200, {'status': 'APPROVED', 'proofPath': f'/proof/{submission_id}', 'signingStatus': updates['signingStatus']})
