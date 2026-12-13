#!/usr/bin/env python3
"""Delete all current and noncurrent objects from ProofTrail buckets."""
import argparse
import os
import boto3
from botocore.exceptions import ClientError


def empty(s3, bucket):
    print(f'Emptying s3://{bucket}')
    paginator = s3.get_paginator('list_object_versions')
    try:
        for page in paginator.paginate(Bucket=bucket):
            objects = [{'Key': item['Key'], 'VersionId': item['VersionId']} for key in ('Versions', 'DeleteMarkers') for item in page.get(key, [])]
            for start in range(0, len(objects), 1000):
                s3.delete_objects(Bucket=bucket, Delete={'Objects': objects[start:start + 1000], 'Quiet': True})
        paginator = s3.get_paginator('list_objects_v2')
        for page in paginator.paginate(Bucket=bucket):
            objects = [{'Key': item['Key']} for item in page.get('Contents', [])]
            for start in range(0, len(objects), 1000):
                s3.delete_objects(Bucket=bucket, Delete={'Objects': objects[start:start + 1000], 'Quiet': True})
    except ClientError as exc:
        if exc.response['Error']['Code'] not in {'NoSuchBucket', '404'}:
            raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--stack', default='prooftrail')
    parser.add_argument('--region', default=os.environ.get('AWS_REGION', 'ap-southeast-2'))
    args = parser.parse_args()
    session = boto3.Session(region_name=args.region)
    cloudformation = session.client('cloudformation')
    try:
        result = cloudformation.describe_stacks(StackName=args.stack)
    except ClientError as exc:
        if 'does not exist' in str(exc):
            print('Stack already absent; no buckets to empty.')
            return
        raise
    values = {item['OutputKey']: item['OutputValue'] for item in result['Stacks'][0].get('Outputs', []) if 'OutputValue' in item}
    s3 = session.client('s3')
    for key in ('ArtifactsBucketName', 'FrontendBucketName'):
        if values.get(key):
            empty(s3, values[key])


if __name__ == '__main__':
    main()
