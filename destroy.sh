#!/usr/bin/env bash
set -euo pipefail

export AWS_REGION=ap-southeast-2
export AWS_DEFAULT_REGION=ap-southeast-2
export AWS_PAGER=""
export SAM_CLI_TELEMETRY=0
export PATH="$HOME/.local/bin:$PATH"
STACK_NAME=prooftrail
EXPECTED_ACCOUNT=452654869070
AI_PARAMETER=/prooftrail/ai-api-key
CAPTCHA_PARAMETER=/prooftrail/captcha-hmac-secret
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

command -v aws >/dev/null 2>&1 || { echo 'AWS CLI is required.' >&2; exit 1; }
command -v python3 >/dev/null 2>&1 || { echo 'Python 3 is required.' >&2; exit 1; }
ACCOUNT="$(aws sts get-caller-identity --query Account --output text --region "$AWS_REGION")"
[ "$ACCOUNT" = "$EXPECTED_ACCOUNT" ] || { echo "Refusing to destroy resources in unexpected account $ACCOUNT." >&2; exit 1; }

delete_secure_parameters() {
  # delete-parameters is idempotent: absent names are reported as InvalidParameters.
  aws ssm delete-parameters --names "$AI_PARAMETER" "$CAPTCHA_PARAMETER" --region "$AWS_REGION" >/dev/null
  echo "Removed ProofTrail AI-key and CAPTCHA SecureString parameters (if present)."
}

if ! STACK_ERROR="$(aws cloudformation describe-stacks --stack-name "$STACK_NAME" --region "$AWS_REGION" 2>&1)"; then
  if grep -q 'does not exist' <<<"$STACK_ERROR"; then
    echo "Stack $STACK_NAME does not exist in $AWS_REGION."
    delete_secure_parameters
    exit 0
  fi
  printf '%s\n' "$STACK_ERROR" >&2
  exit 1
fi

python3 -c 'import boto3' >/dev/null 2>&1 || python3 -m pip install --user --quiet boto3
python3 scripts/empty_buckets.py --stack "$STACK_NAME" --region "$AWS_REGION"

aws cloudformation delete-stack --stack-name "$STACK_NAME" --region "$AWS_REGION"
echo "Waiting for stack deletion (CloudFront can take several minutes)..."
aws cloudformation wait stack-delete-complete --stack-name "$STACK_NAME" --region "$AWS_REGION"
delete_secure_parameters
echo "ProofTrail stack deleted. Shared SAM/CloudFormation packaging buckets are retained intentionally."
