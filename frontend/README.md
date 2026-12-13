# ProofTrail frontend

React 19, Vite, TypeScript, Tailwind, shadcn/ui-style components, Amplify JS v6, ALTCHA, lucide icons, QR codes, Sonner feedback, and PWA support.

The root `deploy.sh` writes `.env.production` from the deployed SAM outputs and builds this folder automatically. For local development against an existing deployment:

```bash
cp .env.example .env.local
# Fill the three values from the prooftrail stack outputs.
npm ci
npm run dev
```

Production and real-browser CAPTCHA checks:

```bash
npm ci
npm run build
npx playwright install chromium  # First browser-test run only
npm run test:captcha
```

The browser suite starts a local challenge adapter backed by the same Python `issue_challenge` and `check_solution` functions used in AWS. It verifies an actual Chromium-generated payload with Python, checks challenge refresh, and confirms that a failed request can recover without a page reload. The adapter is test-only and is never deployed.

Authentication always uses Cognito. Login and post-confirmation sign-in require a fresh ALTCHA payload sent through Amplify `clientMetadata`; account creation itself does not. Failed or refreshed challenges reset the widget. There is no demo-login bypass, embedded password, mock account creation, or offline data fallback.

Development uses `http://localhost:3000` only when `VITE_API_URL` is absent. Production deliberately has no localhost fallback: if deployed configuration is missing, the login form shows **AWS backend not connected** rather than a misleading CAPTCHA network error. Rerun the root `deploy.sh` to generate and publish the correct configuration.

The global Support panel provides signed-out product guidance and authenticated custom OpenAI-compatible support through `POST /support/chat`. Live AI and built-in fallback answers are labelled separately. No support API key, CAPTCHA secret, or other credential belongs in any `VITE_*` variable—these values are public browser configuration only. The provider base URL and model are server-side Lambda settings, not frontend configuration.
