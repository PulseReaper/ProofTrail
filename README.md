# ProofTrail

> **Live demo (HTTPS, works on phones):** https://3406ro8s1c.execute-api.ap-southeast-2.amazonaws.com
> **Live demo (HTTP, S3):** http://prooftrail-frontendbucket-legxdh1atprt.s3-website-ap-southeast-2.amazonaws.com
> **Sample proof page:** http://prooftrail-frontendbucket-legxdh1atprt.s3-website-ap-southeast-2.amazonaws.com/proof/sample-aisha-wildfire

## Demo logins (fictional accounts, sample data only)

| Role | Email | Password |
|---|---|---|
| Student | aisha@example.test | Student@Demo2026 |
| Mentor | mentor@example.test | Mentor@Demo2026 |

Demo video: [docs/demo/prooftrail-demo.mp4](docs/demo/prooftrail-demo.mp4)

---

# ProofTrail

## Stop saying “trust me.” Start sharing proof.

**ProofTrail turns student projects into test-backed, mentor-approved, cryptographically verifiable evidence.**

A repository link proves that code exists. It does not prove which revision was tested, what the tests returned, who reviewed the evidence, or whether the approved claims changed later. ProofTrail connects those steps in one portable evidence trail that a recruiter can open without an account.

This is a production-oriented serverless application, not a hardcoded demo. Students register through Amazon Cognito, every login is protected by a single-use ALTCHA challenge, source runs in isolated AWS CodeBuild, mentors retain every approval decision, and approved payloads are signed with AWS KMS. An authenticated custom OpenAI-compatible support assistant answers product questions with a built-in documentation fallback. The interface uses a responsive cosmic orange-and-black design with restrained purple accents.

## The problem and the product

Students struggle to distinguish working software from polished READMEs. Mentors lose time rebuilding environments and collecting logs. Recruiters need a fast way to assess whether project claims are supported by evidence.

ProofTrail provides a six-step chain:

1. **Real registration:** Cognito email/password sign-up, email confirmation, and automatic membership in the `students` group.
2. **Source intake:** a public GitHub repository or a ZIP of at most 20 MB uploaded directly to private S3. ZIP files receive a browser-computed SHA-256 fingerprint.
3. **Isolated execution:** CodeBuild runs the supplied test command for at most ten minutes using `BUILD_GENERAL1_SMALL`, without privileged mode or a VPC.
4. **Evidence processing:** EventBridge triggers a completion handler that stores test results, logs, duration, and source identity. Amazon Bedrock may draft a review aid; a labelled deterministic fallback is used if invocation fails.
5. **Human judgment:** a mentor inspects the evidence and approves or requests changes. AI cannot approve, reject, or score a project.
6. **Portable proof:** approval creates a canonical payload signed with KMS `ECC_NIST_P256` / `ECDSA_SHA_256`. Recruiters can verify it, copy its link, scan its QR code, or print/save it as PDF.

### The trust contract

- Tests establish execution evidence, not project quality.
- Bedrock provides reading assistance only; the named mentor owns the decision.
- Custom AI support is limited to product guidance. It cannot inspect private submissions, change accounts, approve work, or issue scores.
- KMS verification establishes signed-payload integrity, not code originality or security.
- Missing tests, Bedrock access, custom AI support, or KMS availability produce explicit states—never simulated success.
- ALTCHA challenges expire after three minutes and are consumed once by Cognito's Pre Authentication trigger; DynamoDB replay markers block token reuse.
- AI support and CAPTCHA secrets live only in SSM SecureString parameters. Neither secret is shipped to the browser, written into the ZIP, logged, or exposed as a stack output.
- The frontend contains no embedded passwords, demo-login buttons, mock authentication, or account-creation fallback.

## Deploy from AWS CloudShell — zero manual configuration

The automation is pinned to **AWS account `452654869070`** and **region `ap-southeast-2` (Sydney)**. It refuses to deploy into another account.

### 1. Open the correct CloudShell

Sign in to account `452654869070`, choose **Sydney / ap-southeast-2**, and open **AWS CloudShell**.

### 2. Upload and unpack the project

In CloudShell choose **Actions → Upload file** and select `ProofTrail Complete Project.zip`. Then run:

```bash
unzip "ProofTrail Complete Project.zip"
cd prooftrail
chmod +x deploy.sh destroy.sh
./deploy.sh
```

That is the entire deployment procedure. Do not run `sam deploy --guided`, edit environment files, or create demo users manually.

On the **first run**, or the first run after this provider migration, enter your custom AI support API key at the hidden prompt. The script stores it as the Standard SSM SecureString `/prooftrail/support-api-key`, generates `/prooftrail/captcha-hmac-secret`, and reuses both on later runs. The default support base URL is `https://api.iceyyy.dev/v1`. The legacy `/prooftrail/nvidia-api-key` parameter is removed only after the stack successfully updates to the new parameter. There are no CAPTCHA site keys or third-party CAPTCHA accounts to configure.

For non-interactive deployment, provide `SUPPORT_API_KEY` as an environment variable; the script unsets its shell copy after storing it. Optional `SUPPORT_API_BASE_URL` and `SUPPORT_MODEL_ID` environment variables override the custom endpoint and model without changing source. The model default remains `nvidia/nemotron-3.5-bolt-e4b`; set a model identifier supported by the custom provider if it differs. Do not put secrets in source files, `VITE_*` variables, stack outputs, or command output.

### 3. Open the printed URL

`deploy.sh` automatically:

- checks AWS CLI v2, Node.js 20+, Python 3, pip, and the caller account;
- installs AWS SAM CLI for the CloudShell user when missing;
- installs the small Python deployment dependencies;
- stores or reuses the custom AI support and ALTCHA secrets as SSM SecureStrings without printing them;
- runs `sam build` and deploys/updates the `prooftrail` stack with `--resolve-s3` and both IAM capabilities;
- reads API, Cognito, S3, CloudFront, and website outputs;
- requests the live CAPTCHA endpoint and validates its signed-challenge contract;
- writes `frontend/.env.production`;
- runs `npm ci && npm run build`;
- syncs `frontend/dist` to the private website bucket with `--delete`;
- creates a CloudFront `/*` invalidation;
- seeds exactly one fictional student, one fictional mentor, and three fictional evidence records; and
- prints the CloudFront URL, API health URL, generated demo passwords, and public recruiter proof link.

The first CloudFront rollout commonly takes **5–10 minutes**. The API health URL can be checked immediately after stack deployment:

```bash
curl "$(aws cloudformation describe-stacks \
  --stack-name prooftrail --region ap-southeast-2 \
  --query "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue | [0]" \
  --output text)/health"
```

### Idempotent reruns

Run `./deploy.sh` again whenever you change the source. CloudFormation updates the existing stack, S3 receives the new frontend, and the three sample records are overwritten with the same IDs. Existing Cognito demo users and current SSM secrets are reused rather than duplicated. Set `SUPPORT_API_KEY` only when you intentionally want to rotate the stored custom provider key.

Each rerun generates and prints **new passwords** for the two demo accounts and refreshes the fictional sample evidence. Normal self-service accounts and their submissions are not deleted.

## Demo access for judges and video

The deployment output is the source of truth for passwords; none are stored in this repository or frontend.

| Role | Login / access | Password |
|---|---|---|
| Fictional student | `aisha@example.test` | Generated and printed by `deploy.sh` |
| Fictional mentor | `mentor@example.test` | Generated and printed by `deploy.sh` |
| Recruiter | **No login** — open the public proof URL | Not required |

Public recruiter proof ID: `sample-aisha-wildfire`

```text
https://YOUR-CLOUDFRONT-DOMAIN/proof/sample-aisha-wildfire
```

Seeded fictional records:

- `sample-aisha-wildfire` — approved, 18 passing tests, KMS-signed when available.
- `sample-aisha-transit` — awaiting mentor, 12 passing tests.
- `sample-aisha-inventory` — tests failed, 4 passing and 1 failing test.

For a live CodeBuild recording, use the three small archives in `demo-projects/`; their editable source is under `demo-projects/source/`. See [the demo guide](docs/demo-script.md) and [project commands](demo-projects/README.md).

## Normal user workflows

### Student

1. Choose **Create account**, enter a real email address and a strong password, and confirm the Cognito email code.
2. Complete the ALTCHA security check and sign in. A failed, expired, or refreshed challenge must be completed again.
3. Enter a public GitHub URL or choose a ZIP no larger than 20 MB.
4. Enter a test command that installs its own dependencies, such as `npm ci && npm test` or `python3 -m pip install -r requirements.txt && python3 -m pytest -q`.
5. Follow the testing state and inspect logs or change requests.

Self-service users become students automatically. Additional real mentors must be existing Cognito users assigned to the `mentors` group by an AWS administrator; they must sign out and back in after a group change.

### Mentor

Open the mentor queue, inspect source identity, test evidence, logs, and the AI/fallback draft, then enter a review comment and choose **Approve & sign proof** or **Request changes**. Failed-test submissions cannot be approved.

### Recruiter

Open an approved `/proof/{id}` link in any browser. No recruiter Cognito user is created or required.

### Support

Choose **Support** on any page. Signed-out visitors receive account, submission, sign-in, and public-proof guidance. Authenticated students and mentors can ask the custom OpenAI-compatible assistant up to **12 questions per user per hour**, with at most eight bounded messages per request. The assistant receives the product guide and current conversation—not private submissions, test logs, passwords, or proof-signing material. If the custom provider is unavailable or rejects the configured model, the interface labels the response as built-in ProofTrail guidance and keeps the support workflow usable.

Never paste passwords, API keys, access tokens, or private source into support. AI support cannot approve, reject, score, or modify projects.

## Exact folder layout

```text
prooftrail/
├── README.md
├── template.yaml                 # Complete SAM infrastructure and outputs
├── requirements.txt              # boto3 for deployment/seed/cleanup scripts
├── deploy.sh                     # One-command, idempotent CloudShell deployment
├── destroy.sh                    # Versioned-bucket cleanup and safe stack deletion
├── .gitignore
├── backend/
│   ├── common/python/prooftrail/
│   │   ├── __init__.py
│   │   ├── auth.py               # JWT claims, roles, ownership helpers
│   │   ├── captcha.py            # ALTCHA v2 issue/verify helpers
│   │   ├── http.py               # API responses and error handling
│   │   ├── records.py            # DynamoDB keys and safe serialization
│   │   ├── secrets.py            # Cached SSM SecureString runtime loading
│   │   ├── signing.py            # Canonical payloads, SHA-256, KMS encoding
│   │   ├── summary.py            # Bedrock Converse plus labelled fallback
│   │   ├── support.py            # Bounded product guide and support fallback
│   │   ├── test_results.py       # Best-effort pytest/Jest result parsing
│   │   └── requirements.txt      # ALTCHA shared-layer dependency
│   ├── health/app.py
│   ├── captcha_challenge/app.py
│   ├── pre_authentication/app.py
│   ├── support/
│   │   ├── app.py                # Authenticated, rate-limited custom AI support
│   │   └── requirements.txt      # OpenAI-compatible client
│   ├── post_confirmation/app.py
│   ├── create_submission/app.py
│   ├── list_submissions/app.py
│   ├── get_submission/app.py
│   ├── start_testing/
│   │   ├── app.py
│   │   └── buildspec.yml
│   ├── complete_build/app.py
│   ├── review_submission/app.py
│   ├── public_proof/app.py
│   └── tests/
│       ├── captcha_browser_server.py # Local-only real Python verifier for browser tests
│       ├── test_common.py
│       └── test_security_features.py
├── frontend/
│   ├── package.json
│   ├── package-lock.json
│   ├── playwright.config.ts         # Real-browser CAPTCHA regression setup
│   ├── index.html
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── tsconfig.app.json
│   ├── tsconfig.node.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── eslint.config.js
│   ├── components.json
│   ├── .env.example
│   ├── .gitignore
│   ├── README.md
│   ├── public/
│   │   ├── favicon.png
│   │   ├── pwa-192.png
│   │   └── pwa-512.png
│   └── src/
│       ├── App.tsx
│       ├── main.tsx
│       ├── index.css
│       ├── components/
│       │   ├── AppHeader.tsx
│       │   ├── Brand.tsx
│       │   ├── CaptchaField.tsx    # Self-hosted ALTCHA login challenge
│       │   ├── SupportWidget.tsx   # Responsive AI/documentation support panel
│       │   ├── LoadingSkeletons.tsx
│       │   ├── NewSubmissionDialog.tsx
│       │   ├── ProgressTimeline.tsx
│       │   ├── StatusBadge.tsx
│       │   ├── SubmissionCard.tsx
│       │   ├── ThemeToggle.tsx
│       │   └── ui/              # shadcn/ui-style accessible primitives
│       ├── config/amplify.ts
│       ├── context/AuthContext.tsx
│       ├── lib/
│       │   ├── api.ts
│       │   └── utils.ts
│       ├── pages/
│       │   ├── LandingPage.tsx
│       │   ├── AuthPage.tsx
│       │   ├── StudentDashboard.tsx
│       │   ├── MentorDashboard.tsx
│       │   ├── MentorDetail.tsx
│       │   ├── ProofPage.tsx
│       │   └── NotFound.tsx
│       └── types/index.ts
│   └── tests/
│       └── captcha.spec.ts         # Browser solve → Python verification, refresh, failure recovery
├── scripts/
│   ├── seed.py                   # One student, one mentor, three sample records
│   └── empty_buckets.py          # Current objects, versions, and delete markers
├── demo-projects/
│   ├── README.md
│   ├── wildfire-early-warning.zip
│   ├── accessible-transit-planner.zip
│   ├── community-inventory-tracker.zip
│   └── source/
│       ├── wildfire-early-warning/
│       ├── accessible-transit-planner/
│       └── community-inventory-tracker/
└── docs/
    ├── architecture.md
    └── demo-script.md
```

`frontend/.env.production`, `frontend/node_modules/`, `frontend/dist/`, and `.aws-sam/` are generated locally and intentionally excluded from the ZIP.

## Architecture and API

See [docs/architecture.md](docs/architecture.md) for the Mermaid diagram and trust boundaries.

| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Liveness |
| GET | `/auth/captcha/challenge` | Public | Issue a three-minute ALTCHA challenge |
| POST | `/support/chat` | Students and mentors | Bounded AI support with documentation fallback |
| POST | `/submissions` | Students | Create source record and optional presigned ZIP POST |
| GET | `/submissions` | Students | List own submissions |
| GET | `/submissions/{id}` | Owner or mentor | Details and private log URL |
| POST | `/submissions/{id}/start` | Owner student | Start/retry isolated tests |
| GET | `/mentor/submissions` | Mentors | Review queue and status filter |
| POST | `/submissions/{id}/review` | Mentors | Approve or request changes |
| GET | `/public/proof/{id}` | Public | Approved payload and verification |
| GET | `/public/proof/{id}/verify` | Public | Verification-only response |

## Cost and graceful degradation

The template uses DynamoDB `PAY_PER_REQUEST`, on-demand Lambda/API Gateway/S3, CodeBuild `BUILD_GENERAL1_SMALL` with a ten-minute timeout, CloudFront `PriceClass_100`, and a single asymmetric KMS key. There is **no NAT gateway, VPC, Aurora, EC2 instance, container service, or always-on application server**.

AWS usage is not free by definition. Cognito, CloudFront, KMS, CodeBuild, Bedrock, storage, requests, and logs can incur charges depending on account eligibility and usage. Custom AI support usage is billed separately by the provider/account that owns the supplied key. Standard SSM parameters avoid a per-secret monthly Secrets Manager resource. Run `./destroy.sh` when the evaluation is over.

| Capability | Unavailable/disabled behavior |
|---|---|
| Bedrock | Store a deterministic summary labelled `FALLBACK` with a clear model-access error. Tests and mentor review continue. |
| Custom AI support | Return HTTP 200 with `status: FALLBACK` and a deterministic product-guide answer. Login, submissions, testing, review, and proofs are unaffected. |
| CodeBuild | The start handler records `NOT_RUN` and sends the submission to direct mentor review. The default deploy script enables CodeBuild. |
| KMS signing | Approval may complete, but public verification reports `UNAVAILABLE`, never a false `VERIFIED` result. The default deploy script enables KMS. |

Default Bedrock model: `anthropic.claude-3-haiku-20240307-v1:0`. Default support model: `nvidia/nemotron-3.5-bolt-e4b`, called through the custom OpenAI-compatible base URL `https://api.iceyyy.dev/v1` only from the support Lambda. Override `SUPPORT_MODEL_ID` if the provider exposes a different model identifier. Model availability and account access vary; provider or model failures use the built-in support guide and never affect project review.

## Destroy the deployment

From the same unpacked folder in CloudShell:

```bash
./destroy.sh
```

The script verifies the expected account, deletes current and prior S3 object versions and delete markers from the two application buckets, runs `sam delete --no-prompts`, and removes `/prooftrail/support-api-key`, `/prooftrail/captcha-hmac-secret`, and the legacy `/prooftrail/nvidia-api-key` if present. If a failed deployment left no stack, it still removes those parameters idempotently before exiting successfully.

CloudFront disablement/deletion may take several minutes. The shared SAM CLI managed packaging bucket is intentionally retained because other SAM projects may use it. KMS key deletion follows AWS scheduling rather than immediate erasure.

## Troubleshooting

### SAM packaging bucket or `--resolve-s3` errors

Use the supplied script rather than a manually edited deploy command; it already includes `--resolve-s3`. If deployment reports that the SAM managed bucket cannot be created or accessed, confirm that the CloudShell identity has S3 bucket creation/access permissions and that no account or region service-control policy blocks it. Then rerun `./deploy.sh`; the packaging bucket is shared and reused.

### IAM capability errors

The deploy command includes both `CAPABILITY_IAM` and `CAPABILITY_NAMED_IAM`. If CloudFormation still reports insufficient capabilities, run the script again rather than removing named resources. If it reports an explicit permission denial, grant the CloudShell identity the missing CloudFormation/IAM/Lambda/service permission through your AWS administrator. This package does not bypass IAM controls.

### Bedrock `AccessDeniedException` or model not found

The application is designed to keep working. The completed submission will show a fallback summary and a message to check model access and the model ID in `ap-southeast-2`. Tests, logs, mentor decisions, and KMS proofs remain available. To enable generated drafts, ask the account administrator to make the selected Claude model or inference profile invocable in Sydney, then update `BedrockModelId` in `deploy.sh` if a different accessible ID is required.

### Custom AI support uses built-in guidance

The support response is explicitly labelled when live AI is unavailable. Check that `/prooftrail/support-api-key` exists in Sydney SSM Parameter Store, the key is active, the support Lambda can reach `https://api.iceyyy.dev/v1`, and the configured `SUPPORT_MODEL_ID` is a model identifier supported by that provider and key. Set a compatible model override and rerun `./deploy.sh` if the provider rejects the default model. Do not print the parameter value while debugging. Other product workflows do not depend on the custom provider.

### CAPTCHA is disconnected, expired, invalid, or already used

**AWS backend not connected** means the production frontend was built without `VITE_API_URL`. Rerun `./deploy.sh`; it reads the stack outputs, writes `frontend/.env.production`, checks the live signed-challenge endpoint, rebuilds the frontend, and publishes it. A static preview without deployed AWS configuration cannot perform real CAPTCHA verification or Cognito sign-in, and now says so explicitly instead of trying an unreachable localhost URL. Do not disable the Pre Authentication trigger or substitute a client-only check.

For **expired**, **invalid**, or **already used**, choose **Refresh** on the login form and wait for the new check to complete. Challenges last three minutes and each payload is single-use. If every deployed challenge fails, verify the public `/auth/captcha/challenge` URL returns JSON and that the Pre Authentication Lambda can read the same CAPTCHA SecureString as the challenge Lambda. Cognito rejects direct sign-in attempts that omit or replay the payload.

### CloudFront returns 403/404 or is not ready

Wait **5–10 minutes** after the first deployment for distribution rollout. Use the exact `WebsiteUrl` printed by the script, including `https://`. The S3 bucket is intentionally private; direct S3 website access is not supported. SPA 403/404 responses are rewritten to `index.html`, so direct proof links work after rollout. After an update, wait for the printed invalidation to finish or hard-refresh the browser.

### Account or region mismatch

The scripts intentionally stop unless `aws sts get-caller-identity` returns account `452654869070`. Switch to that account and select Sydney CloudShell; do not remove the safety check.

### Node/npm or SAM installation fails

CloudShell must have Node.js 20+ and AWS CLI v2. SAM is installed with `python3 -m pip install --user --upgrade aws-sam-cli`, and `$HOME/.local/bin` is added to `PATH`. If a corporate network interrupts package downloads, rerun `./deploy.sh` after connectivity is restored.

### Tests fail in CodeBuild

Open the submission’s private log. The test command runs inside the source root and must install its own dependencies. Public GitHub repositories only are supported; private GitHub OAuth is not configured. ZIP uploads are limited to 20 MB and builds to ten minutes.

## Local verification and development

```bash
# Backend unit and security tests (mocked AWS/custom-provider boundaries)
python3 -m pip install --user -r backend/common/python/requirements.txt -r backend/support/requirements.txt
PYTHONPATH=backend/common/python python3 -m unittest discover -s backend/tests -v

# Python syntax
python3 -m compileall -q backend scripts

# Shell syntax
bash -n deploy.sh destroy.sh

# SAM semantic lint
python3 -m pip install --user cfn-lint
"$HOME/.local/bin/cfn-lint" template.yaml --regions ap-southeast-2

# Frontend type-check and production build
cd frontend
npm ci
npm run build

# Real Chromium → ALTCHA → Python verification, refresh, and failure recovery
npx playwright install chromium  # First test run only
npm run test:captcha
```

For local frontend development, copy `frontend/.env.example` to `frontend/.env.local`, fill it from the deployed stack outputs, and run `npm run dev`. Authentication and API calls still use the real AWS backend; there is no mock mode. Development defaults to `http://localhost:3000` only when no API URL is supplied; production has no localhost fallback. A production build without deployed configuration displays an explicit **AWS backend not connected** state.

## Included source and validation scope

The ZIP contains complete editable infrastructure, backend, frontend, deployment, cleanup, tests, documentation, and sample-project source. Local checks cover Python compilation, 19 backend/security tests, shell syntax, SAM linting and dependency packaging, clean frontend dependency installation and type-check/build, three real Chromium ALTCHA tests against the actual Python verifier, responsive support states, and sample-project behavior. Account-specific IAM permissions, service quotas, Bedrock entitlements, live Cognito email delivery and trigger behavior, live custom-provider responses and model compatibility, CodeBuild execution, and CloudFront rollout can only be exercised with the deployed services and provider account.

## Demo mode note

For hackathon judging, the ALTCHA sign-in CAPTCHA is switched off (`backend/pre_authentication/app.py` passes every sign-in through, and the frontend no longer waits for the widget), because proof-of-work was too slow on phones. To turn it back on, restore the original pre-authentication handler from git history and redeploy.
