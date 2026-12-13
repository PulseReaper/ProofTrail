import base64
import os
from datetime import datetime, timezone
import boto3
from prooftrail.http import ApiError, api_handler, response
from prooftrail.records import clean, submission_key
from prooftrail.signing import payload_digest

table = boto3.resource('dynamodb').Table(os.environ['TABLE_NAME'])
kms = boto3.client('kms')


def verify(item):
    checked = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
    base = {
        'checkedAt': checked,
        'payloadHash': item.get('payloadHash'),
        'signatureAlgorithm': item.get('signatureAlgorithm', 'ECDSA_SHA_256'),
    }
    if not item.get('signature') or not item.get('signingKeyId'):
        return {**base, 'status': 'UNAVAILABLE', 'verified': None, 'message': 'This approval has no available KMS signature. No verified claim is made.'}
    try:
        digest = payload_digest(clean(item['signedPayload']))
        result = kms.verify(
            KeyId=item['signingKeyId'],
            Message=digest,
            MessageType='DIGEST',
            Signature=base64.b64decode(item['signature']),
            SigningAlgorithm=item.get('signatureAlgorithm', 'ECDSA_SHA_256'),
        )
        valid = bool(result.get('SignatureValid')) and digest.hex() == item.get('payloadHash')
        return {
            **base,
            'status': 'VERIFIED' if valid else 'TAMPERED',
            'verified': valid,
            'message': 'KMS verified the canonical approval payload.' if valid else 'The proof payload or signature does not match the signed record.',
        }
    except Exception as exc:
        return {**base, 'status': 'UNAVAILABLE', 'verified': None, 'message': f'KMS verification is temporarily unavailable: {exc}'}


@api_handler
def handler(event, context):
    submission_id = event['pathParameters']['id']
    item = table.get_item(Key=submission_key(submission_id)).get('Item')
    if not item or item.get('status') != 'APPROVED' or not item.get('signedPayload'):
        raise ApiError(404, 'No approved public proof exists for this submission.', 'PROOF_NOT_FOUND')
    verification = verify(item)
    if event.get('rawPath', '').endswith('/verify'):
        return response(200, {'verification': verification})
    return response(200, {'proof': clean(item['signedPayload']), 'verification': verification})
