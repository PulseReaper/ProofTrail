#!/usr/bin/env python3
"""Idempotently create one fictional student, one mentor, and sample evidence."""
import argparse
import hashlib
import os
import sys
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

import boto3
from botocore.exceptions import ClientError

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'backend/common/python'))
from prooftrail.signing import encode_signature, make_proof_payload, payload_digest


def outputs(client, stack):
    result = client.describe_stacks(StackName=stack)
    return {item['OutputKey']: item['OutputValue'] for item in result['Stacks'][0].get('Outputs', []) if 'OutputValue' in item}


def ensure_user(cognito, pool_id, email, name, password, mentor=False):
    try:
        user = cognito.admin_get_user(UserPoolId=pool_id, Username=email)
    except cognito.exceptions.UserNotFoundException:
        user = cognito.admin_create_user(
            UserPoolId=pool_id, Username=email, MessageAction='SUPPRESS',
            UserAttributes=[
                {'Name': 'email', 'Value': email}, {'Name': 'name', 'Value': name},
                {'Name': 'email_verified', 'Value': 'true'},
            ],
        )['User']
    try:
        cognito.admin_confirm_sign_up(UserPoolId=pool_id, Username=email)
    except ClientError as exc:
        if exc.response['Error']['Code'] not in {'NotAuthorizedException', 'InvalidParameterException'}:
            raise
    cognito.admin_set_user_password(UserPoolId=pool_id, Username=email, Password=password, Permanent=True)
    group = 'mentors' if mentor else 'students'
    try:
        cognito.admin_add_user_to_group(UserPoolId=pool_id, Username=email, GroupName=group)
    except ClientError as exc:
        if exc.response['Error']['Code'] != 'InvalidParameterException':
            raise
    if mentor:
        try:
            cognito.admin_remove_user_from_group(UserPoolId=pool_id, Username=email, GroupName='students')
        except ClientError:
            pass
    return next(attr['Value'] for attr in (user.get('UserAttributes') or user.get('Attributes') or []) if attr['Name'] == 'sub')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--stack', default='prooftrail')
    parser.add_argument('--region', default=os.environ.get('AWS_REGION', 'ap-southeast-2'))
    parser.add_argument('--student-password', required=True)
    parser.add_argument('--mentor-password', required=True)
    args = parser.parse_args()
    session = boto3.Session(region_name=args.region)
    values = outputs(session.client('cloudformation'), args.stack)
    cognito = session.client('cognito-idp')
    table = session.resource('dynamodb').Table(values['SubmissionsTableName'])
    s3 = session.client('s3')
    kms = session.client('kms')
    student = ensure_user(cognito, values['UserPoolId'], 'aisha@example.test', 'Aisha Example', args.student_password)
    mentor = ensure_user(cognito, values['UserPoolId'], 'mentor@example.test', 'Morgan Mentor', args.mentor_password, mentor=True)
    now = datetime.now(timezone.utc)

    def ago(minutes):
        return (now - timedelta(minutes=minutes)).isoformat().replace('+00:00', 'Z')

    definitions = [
        ('sample-aisha-wildfire', 'Wildfire early-warning dashboard', 'APPROVED', 'PASSED', 18, 0, 42.6, 'Reproducible risk scoring and well-covered boundary cases. Approved for the fictional demo.', 180),
        ('sample-aisha-transit', 'Accessible transit planner', 'AWAITING_MENTOR', 'PASSED', 12, 0, 31.2, '', 45),
        ('sample-aisha-inventory', 'Community inventory tracker', 'TESTS_FAILED', 'FAILED', 4, 1, 19.8, '', 25),
    ]
    for submission_id, title, status, test_status, passed, failed, duration, comment, age in definitions:
        created, updated = ago(age + 20), ago(age)
        source_hash = hashlib.sha256(f'prooftrail-sample:{submission_id}'.encode()).hexdigest()
        item = {
            'PK': f'SUB#{submission_id}', 'SK': 'RECORD', 'submissionId': submission_id,
            'studentId': student, 'studentName': 'Aisha Example', 'title': title,
            'description': f'A fictional {title.lower()} used only to demonstrate ProofTrail evidence review.',
            'sourceType': 'zip', 'testCommand': 'python3 -m pytest -q', 'status': status,
            'testStatus': test_status, 'testsPassed': passed, 'testsFailed': failed,
            'testsTotal': passed + failed, 'testDurationSeconds': Decimal(str(duration)),
            'zipHash': source_hash, 'commitHash': source_hash, 'createdAt': created, 'updatedAt': updated,
            'testingStartedAt': ago(age + 2), 'aiSummaryStatus': 'FALLBACK',
            'aiSummary': f'Fictional seeded project. The sample evidence records {passed} passing and {failed} failing tests; inspect the source and logs before deciding.',
            'aiSummaryError': 'Seeded deterministic draft; no AI call was made.',
            'testLogExcerpt': f'{passed} passed, {failed} failed in {duration:.2f}s\n',
            'GSI1PK': student, 'GSI1SK': created, 'GSI2PK': status, 'GSI2SK': updated,
        }
        if comment:
            item.update({'mentorId': mentor, 'mentorName': 'Morgan Mentor', 'mentorComment': comment, 'reviewedAt': updated})
        if status == 'APPROVED':
            payload = make_proof_payload(item, mentor, 'Morgan Mentor', comment, updated)
            item.update({'approvedAt': updated, 'signedPayload': payload, 'payloadHash': payload_digest(payload).hex(), 'signingStatus': 'DISABLED'})
            if values.get('SigningKeyAlias'):
                signed = kms.sign(KeyId=values['SigningKeyAlias'], Message=payload_digest(payload), MessageType='DIGEST', SigningAlgorithm='ECDSA_SHA_256')
                item.update({'signature': encode_signature(signed['Signature']), 'signatureAlgorithm': 'ECDSA_SHA_256', 'signingKeyId': signed['KeyId'], 'signingStatus': 'SIGNED'})
        table.put_item(Item=item)
        s3.put_object(Bucket=values['ArtifactsBucketName'], Key=f'logs/{submission_id}/test.log', Body=item['testLogExcerpt'].encode(), ContentType='text/plain')
        s3.put_object(Bucket=values['ArtifactsBucketName'], Key=f'logs/{submission_id}/context.json', Body=b'{"fileTree":["README.md","src/app.py","tests/test_app.py"],"readme":"Fictional seeded project"}', ContentType='application/json')
        print(f'Seeded {submission_id}: {status}')
    print('\nDEMO STUDENT: aisha@example.test')
    print(f'DEMO STUDENT PASSWORD: {args.student_password}')
    print('DEMO MENTOR: mentor@example.test')
    print(f'DEMO MENTOR PASSWORD: {args.mentor_password}')
    print(f'RECRUITER PROOF: {values["WebsiteUrl"]}/proof/sample-aisha-wildfire')


if __name__ == '__main__':
    main()
