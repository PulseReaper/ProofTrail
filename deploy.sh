#!/usr/bin/env bash
# ProofTrail one-command deploy for AWS CloudShell (account 452654869070, ap-southeast-2).
# Idempotent: re-running updates the stack, republishes the frontend and refreshes the demo data.
#
# AI provider (OpenAI-compatible chat completions API) - optional but recommended:
#   export AI_API_KEY='...'                       # or type it at the hidden prompt on first run
#   export AI_BASE_URL='https://api.iceyyy.dev/v1'   # optional override
#   export AI_MODEL='deepseek-v4.1-flash'               # optional override
# The key is stored ONLY in SSM Parameter Store as a SecureString (/prooftrail/ai-api-key);
# it is never written to source, the template, Lambda configuration, stack outputs or logs.
set -euo pipefail

export AWS_REGION=ap-southeast-2
export AWS_DEFAULT_REGION=ap-southeast-2
export AWS_PAGER=""
export SAM_CLI_TELEMETRY=0
export PATH="$HOME/.local/bin:$PATH"
STACK_NAME=prooftrail
EXPECTED_ACCOUNT=452654869070
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

AI_PARAMETER=/prooftrail/ai-api-key
CAPTCHA_PARAMETER=/prooftrail/captcha-hmac-secret
AI_BASE_URL="${AI_BASE_URL:-https://api.iceyyy.dev/v1}"
AI_MODEL="${AI_MODEL:-deepseek-v4.1-flash}"

log() { printf '\n\033[1;38;5;208m[ProofTrail]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33mWARNING:\033[0m %s\n' "$*" >&2; }
fail() { printf '\nERROR: %s\n' "$*" >&2; exit 1; }

log "Checking CloudShell prerequisites"
for command in aws python3 curl; do
  command -v "$command" >/dev/null 2>&1 || fail "Missing required command: $command"
done
AWS_MAJOR="$(aws --version 2>&1 | sed -E 's#aws-cli/([0-9]+).*#\1#')"
[ "$AWS_MAJOR" = "2" ] || fail "AWS CLI v2 is required. Found: $(aws --version 2>&1)"
if ! CALLER_ACCOUNT="$(aws sts get-caller-identity --query Account --output text --region "$AWS_REGION" 2>/dev/null)"; then
  fail "AWS credentials are unavailable. Open CloudShell in the intended account and region."
fi
[ "$CALLER_ACCOUNT" = "$EXPECTED_ACCOUNT" ] || fail "This package targets account $EXPECTED_ACCOUNT, but CloudShell is using $CALLER_ACCOUNT."
log "Verified AWS account $CALLER_ACCOUNT in $AWS_REGION"
df -h "$HOME" 2>/dev/null | tail -1 | awk '{print "CloudShell home free space: " $4}' || true

python3 -c 'import boto3' >/dev/null 2>&1 || python3 -m pip install --user --quiet boto3

# ---------------------------------------------------------------- secrets (SSM SecureString)
parameter_exists() {
  local result
  if result="$(aws ssm get-parameter --name "$1" --region "$AWS_REGION" 2>&1)"; then return 0; fi
  if grep -q 'ParameterNotFound' <<<"$result"; then return 1; fi
  fail "Could not read parameter $1: $result"
}
store_parameter() {  # name, value, overwrite(yes|no) - value goes through a 0600 temp file, never argv
  local name="$1" value="$2" overwrite="${3:-no}" tmp
  tmp="$(umask 077 && mktemp)"
  printf '%s' "$value" > "$tmp"
  local options=()
  [ "$overwrite" != "yes" ] || options+=(--overwrite)
  aws ssm put-parameter --name "$name" --value "file://$tmp" --type SecureString --tier Standard \
    --region "$AWS_REGION" "${options[@]}" >/dev/null || { rm -f "$tmp"; fail "Could not store $name"; }
  rm -f "$tmp"
}

ENABLE_AI=true
if [ -n "${AI_API_KEY:-}" ]; then
  log "Storing the AI API key in SSM SecureString $AI_PARAMETER"
  store_parameter "$AI_PARAMETER" "$AI_API_KEY" yes
elif parameter_exists "$AI_PARAMETER"; then
  log "Reusing the AI API key already stored in SSM"
elif [ -t 0 ]; then
  printf 'AI API key for %s (hidden; press Enter to skip AI and use Bedrock/fallback only): ' "$AI_BASE_URL"
  read -r -s AI_API_KEY || true
  printf '\n'
  if [ -n "${AI_API_KEY:-}" ]; then
    store_parameter "$AI_PARAMETER" "$AI_API_KEY" yes
    log "Stored the AI API key securely"
  else
    ENABLE_AI=false
  fi
else
  ENABLE_AI=false
fi
if [ "$ENABLE_AI" = "false" ]; then
  warn "No AI API key supplied: the OpenAI-compatible provider is OFF. Summaries use Bedrock if enabled, otherwise a clear 'AI summary unavailable' note. Re-run with AI_API_KEY set to turn it on."
else
  # Quick reachability test (key read from env/SSM, never printed).
  AI_TEST_KEY="${AI_API_KEY:-$(aws ssm get-parameter --name "$AI_PARAMETER" --with-decryption --query Parameter.Value --output text --region "$AWS_REGION")}"
  AI_TEST_KEY="$AI_TEST_KEY" AI_BASE_URL="$AI_BASE_URL" AI_MODEL="$AI_MODEL" python3 - <<'PY' || warn "AI provider check failed; deployment continues and summaries will fall back gracefully."
import json, os, urllib.request
req = urllib.request.Request(os.environ['AI_BASE_URL'].rstrip('/') + '/chat/completions',
    data=json.dumps({'model': os.environ['AI_MODEL'], 'messages': [{'role': 'user', 'content': 'Reply with: pong'}], 'max_tokens': 20}).encode(),
    headers={'Authorization': 'Bearer ' + os.environ['AI_TEST_KEY'], 'Content-Type': 'application/json', 'User-Agent': 'prooftrail-deploy/1.0'})
with urllib.request.urlopen(req, timeout=30) as r:
    text = json.load(r)['choices'][0]['message']['content']
print('AI provider check OK (model %s answered).' % os.environ['AI_MODEL'])
PY
fi
unset AI_API_KEY AI_TEST_KEY

if parameter_exists "$CAPTCHA_PARAMETER"; then
  log "Reusing the existing CAPTCHA signing secret"
else
  store_parameter "$CAPTCHA_PARAMETER" "$(python3 -c 'import secrets; print(secrets.token_hex(32))')" no
  log "Generated and stored the CAPTCHA signing secret"
fi

# ---------------------------------------------------------------- package + deploy
log "Assembling the Lambda layer (pure Python, no sam build needed)"
bash scripts/build_layer.sh

PARAMS=(
  EnableCodeBuild=true EnableBedrock=true EnableKmsSigning=true
  BedrockModelId=anthropic.claude-3-haiku-20240307-v1:0
  EnableAi="$ENABLE_AI" AiApiKeyParameter="$AI_PARAMETER" AiBaseUrl="$AI_BASE_URL" AiModel="$AI_MODEL"
  CaptchaHmacParameter="$CAPTCHA_PARAMETER"
)
CAPS=(CAPABILITY_IAM CAPABILITY_NAMED_IAM CAPABILITY_AUTO_EXPAND)

if ! command -v sam >/dev/null 2>&1; then
  log "Installing AWS SAM CLI for this user (about 150-250 MB of the 1 GB CloudShell home)"
  python3 -m pip install --user --quiet --upgrade aws-sam-cli || warn "SAM CLI install failed; falling back to 'aws cloudformation package/deploy'."
  hash -r
fi

if command -v sam >/dev/null 2>&1; then
  sam --version
  log "Deploying or updating stack $STACK_NAME with SAM (code is packaged as-is; no build step needed)"
  sam deploy \
    --template-file template.yaml \
    --stack-name "$STACK_NAME" \
    --region "$AWS_REGION" \
    --resolve-s3 \
    --capabilities "${CAPS[@]}" \
    --no-confirm-changeset \
    --no-fail-on-empty-changeset \
    --parameter-overrides "${PARAMS[@]}"
else
  ARTIFACT_BUCKET="prooftrail-deploy-${EXPECTED_ACCOUNT}-${AWS_REGION}"
  aws s3api head-bucket --bucket "$ARTIFACT_BUCKET" >/dev/null 2>&1 || \
    aws s3api create-bucket --bucket "$ARTIFACT_BUCKET" --region "$AWS_REGION" \
      --create-bucket-configuration LocationConstraint="$AWS_REGION" >/dev/null
  aws cloudformation package --template-file template.yaml --s3-bucket "$ARTIFACT_BUCKET" \
    --output-template-file /tmp/prooftrail-packaged.yaml --region "$AWS_REGION" >/dev/null
  aws cloudformation deploy --template-file /tmp/prooftrail-packaged.yaml --stack-name "$STACK_NAME" \
    --region "$AWS_REGION" --capabilities "${CAPS[@]}" --no-fail-on-empty-changeset \
    --parameter-overrides "${PARAMS[@]}"
fi

stack_output() {
  aws cloudformation describe-stacks --stack-name "$STACK_NAME" --region "$AWS_REGION" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue | [0]" --output text
}
log "Reading stack outputs"
API_URL="$(stack_output ApiUrl)"
USER_POOL_ID="$(stack_output UserPoolId)"
CLIENT_ID="$(stack_output UserPoolClientId)"
FRONTEND_BUCKET="$(stack_output FrontendBucketName)"
WEBSITE_URL="$(stack_output WebsiteUrl)"
for value in "$API_URL" "$USER_POOL_ID" "$CLIENT_ID" "$FRONTEND_BUCKET" "$WEBSITE_URL"; do
  [ -n "$value" ] && [ "$value" != "None" ] || fail "A required stack output is missing."
done

log "Checking the live API and CAPTCHA endpoints"
API_URL="$API_URL" python3 - <<'PY'
import json, os, time
from urllib.request import urlopen
base = os.environ['API_URL'].rstrip('/')
for attempt in range(6):
    try:
        with urlopen(base + '/health', timeout=20) as r:
            assert r.status == 200
        break
    except Exception:
        time.sleep(5)
else:
    raise SystemExit('API /health did not return 200')
with urlopen(base + '/auth/captcha/challenge', timeout=20) as r:
    challenge = json.load(r)
parameters = challenge.get('parameters')
if not isinstance(parameters, dict) or not parameters.get('salt') or not challenge.get('signature'):
    raise SystemExit('CAPTCHA endpoint returned an incomplete challenge')
print('API health OK; CAPTCHA challenge OK')
PY

# ---------------------------------------------------------------- frontend
publish_dir="$(mktemp -d)"
if [ -d frontend/dist ] && [ -f frontend/dist/index.html ]; then
  log "Using the pre-built frontend and injecting this stack's endpoints (no npm install needed)"
  cp -r frontend/dist/. "$publish_dir/"
  API_URL="$API_URL" USER_POOL_ID="$USER_POOL_ID" CLIENT_ID="$CLIENT_ID" PUBLISH_DIR="$publish_dir" python3 - <<'PY'
import os, pathlib
root = pathlib.Path(os.environ['PUBLISH_DIR'])
swaps = {
    'https://__PT_API_URL__': os.environ['API_URL'].rstrip('/'),
    '__PT_USER_POOL_ID__': os.environ['USER_POOL_ID'],
    '__PT_CLIENT_ID__': os.environ['CLIENT_ID'],
}
count = 0
for path in root.rglob('*'):
    if path.suffix in {'.js', '.html', '.json', '.map'} and path.is_file():
        text = path.read_text(encoding='utf-8')
        new = text
        for old, value in swaps.items():
            new = new.replace(old, value)
        if new != text:
            path.write_text(new, encoding='utf-8'); count += 1
left = [p for p in root.rglob('*.js') if '__PT_' in p.read_text(encoding='utf-8')]
if left or not count:
    raise SystemExit(f'Endpoint injection failed (patched={count}, unresolved={len(left)})')
print(f'Injected endpoints into {count} file(s)')
PY
else
  log "No pre-built frontend found; building it here (needs Node 20+ and ~450 MB temporary space)"
  command -v node >/dev/null && command -v npm >/dev/null || fail "Node.js/npm are required to build the frontend."
  [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ] || fail "Node.js 20 or newer is required."
  cat > frontend/.env.production <<EOF
VITE_API_URL=${API_URL}
VITE_COGNITO_USER_POOL_ID=${USER_POOL_ID}
VITE_COGNITO_CLIENT_ID=${CLIENT_ID}
EOF
  ( cd frontend && npm ci --no-audit --no-fund && npm run build )
  cp -r frontend/dist/. "$publish_dir/"
  rm -rf frontend/node_modules frontend/dist
fi

log "Publishing frontend to S3 website bucket"
aws s3 sync "$publish_dir" "s3://${FRONTEND_BUCKET}" --delete --region "$AWS_REGION" --only-show-errors
rm -rf "$publish_dir"


# ---------------------------------------------------------------- demo data
STUDENT_PASSWORD="$(python3 -c 'import secrets; print("Pt!" + secrets.token_hex(12) + "aA1")')"
MENTOR_PASSWORD="$(python3 -c 'import secrets; print("Pt!" + secrets.token_hex(12) + "aA1")')"
log "Seeding one fictional student, one fictional mentor, and three sample projects"
python3 scripts/seed.py --stack "$STACK_NAME" --region "$AWS_REGION" \
  --student-password "$STUDENT_PASSWORD" --mentor-password "$MENTOR_PASSWORD" >/dev/null

if [ "$ENABLE_AI" = "true" ]; then AI_NOTE="ON (model $AI_MODEL via $AI_BASE_URL)"; else AI_NOTE="OFF (no key supplied)"; fi
cat <<EOF

============================================================
ProofTrail deployment complete
============================================================
Website URL:    ${WEBSITE_URL}
API health:     ${API_URL}/health
AI provider:    ${AI_NOTE}

DEMO STUDENT
  Login:    aisha@example.test
  Password: ${STUDENT_PASSWORD}

DEMO MENTOR
  Login:    mentor@example.test
  Password: ${MENTOR_PASSWORD}

RECRUITER - no login required
  ${WEBSITE_URL}/proof/sample-aisha-wildfire

All sample data is fictional. Re-running ./deploy.sh updates safely
(and prints fresh demo passwords). Remove everything with ./destroy.sh.
============================================================
EOF
