# ProofTrail architecture — ap-southeast-2

```mermaid
flowchart LR
  U[Student / Mentor] --> W[CloudFront + private S3]
  W --> C[Cognito email confirmation + groups]
  W --> Q[ALTCHA challenge Lambda]
  Q --> X[(SSM SecureStrings)]
  C --> Z[Pre Authentication Lambda<br/>signature + expiry + single use]
  Z --> X
  Z --> D[(DynamoDB on-demand + 3 GSIs + TTL)]
  W --> A[HTTP API Cognito JWT authorizer]
  A --> L[Python 3.12 Lambda handlers]
  A --> H[Support Lambda · 12 requests/user/hour]
  H --> V[Custom OpenAI-compatible support]
  H --> X
  H --> D
  L --> D
  L --> S[(Private source / evidence S3)]
  L --> B[CodeBuild SMALL · unprivileged · 10 min]
  B --> S
  B --> E[EventBridge terminal build event]
  E --> F[Completion Lambda]
  F --> N[Bedrock Claude 3 Haiku draft]
  F --> D
  M[Mentor approval Lambda] --> K[KMS ECDSA sign]
  R[Recruiter · no login] --> P[Public proof Lambda]
  P --> D
  P --> K
```

## Trust boundaries

- **Browser to Cognito:** real self-service registration and login. Confirmed self-service users join `students`; mentor membership is assigned by an administrator or the explicit demo seeder. Amplify passes each ALTCHA payload through sign-in `clientMetadata`.
- **CAPTCHA enforcement:** a public challenge Lambda signs three-minute ALTCHA v2 challenges. Cognito's Pre Authentication Lambda verifies the signature, solution, and expiry before any password sign-in can proceed. A conditional DynamoDB write consumes the payload hash, so a valid token cannot be replayed; DynamoDB TTL removes replay markers and support rate buckets automatically.
- **Secrets:** only server-side Lambdas read `/prooftrail/support-api-key` and `/prooftrail/captcha-hmac-secret` from SSM with decryption. Values are cached in the execution environment, never placed in frontend environment files, stack outputs, source archives, or deliberate log messages. The custom provider base URL and model ID are non-secret Lambda environment settings.
- **Browser to API:** protected requests use the Cognito ID token. API Gateway validates the JWT and handlers enforce role and record ownership.
- **Source intake:** GitHub submissions must be public HTTPS repository URLs. ZIP uploads use a fifteen-minute presigned POST with a 20 MB `content-length-range` policy and a browser SHA-256 fingerprint.
- **Execution:** CodeBuild uses `BUILD_GENERAL1_SMALL`, standard Linux, no privileged mode, no VPC, and a ten-minute timeout. Its role can read only `sources/*` and write only `logs/*` in the evidence bucket, plus write its own CloudWatch logs.
- **Completion:** EventBridge matches only the ProofTrail project’s `SUCCEEDED`, `FAILED`, and `STOPPED` build states. Build exit status, not AI text, determines pass/fail.
- **Review AI:** Bedrock receives a bounded review context and returns a draft summary. Invocation errors become a deterministic `FALLBACK` draft with an explanatory error. AI has no review API permissions.
- **Support AI:** the authenticated support Lambda accepts one to eight user/assistant messages, limits each to 2,000 characters and the conversation to 8,000, then consumes one of twelve hourly requests before calling the custom OpenAI-compatible endpoint at `https://api.iceyyy.dev/v1`. It supplies only the product guide, role, and bounded conversation—not submission records or logs. Provider or model errors return a labelled built-in answer without affecting any other workflow.
- **Approval:** only `mentors` can request changes or approve. Approval creates a canonical JSON payload; KMS signs its SHA-256 digest with `ECC_NIST_P256` / `ECDSA_SHA_256`.
- **Public proof:** only approved records with signed payloads are returned. Verification recomputes the digest and calls KMS. Missing or failed verification is shown as `UNAVAILABLE` or `TAMPERED`, never as success.
- **Frontend hosting:** the website bucket blocks public access. CloudFront uses Origin Access Control; 403/404 SPA responses resolve to `index.html`.

## Cost posture

There is no VPC, NAT gateway, Aurora, EC2 instance, container service, or always-on application server. DynamoDB is on-demand, CodeBuild is small and time-limited, and CloudFront uses `PriceClass_100`. Remaining services are usage-based except that KMS key and log/storage policies can retain billable resources until cleanup. AWS charges depend on account usage and eligibility.
