# JanSetu AI — Voice-First Welfare Scheme Assistant

JanSetu AI bridges the gap between Indian citizens and central/state government welfare schemes through a two-minute, regional-language voice and document conversation powered by **Google Cloud Run**, **Cloud Firestore**, **Secret Manager**, **Google AI Studio (`@google/genai`)**, and the **Browser Web Speech API**.

## Architecture

- **Frontend:** React 19 + TypeScript + Tailwind CSS PWA with Browser Web Speech API (`hi-IN`, `ta-IN`, `bn-IN`, `mr-IN`, `te-IN`, `en-IN`) for zero-cost voice input and audio readback.
- **Backend & Hosting:** Node.js 22 + Express TypeScript server on **Google Cloud Run** (`asia-south1`, scales to zero `min-instances=0`) serving static assets and secure `/api/*` endpoints.
- **AI Layer:** Server-side **Gemini API** (`@google/genai`, default `gemini-3.5-flash-lite`, optional `gemini-4-hydrogen`) for multimodal document OCR and plain-language local-language responses; `GEMINI_API_KEY` stored in **Secret Manager**.
- **Database & Security:** **Cloud Firestore** (Standard Native mode, `asia-south1`) accessed exclusively by the Cloud Run backend service account (`jansetu-run-sa`); direct client Firestore access is denied in [firestore.rules](file:///d:/Gemini%204%20Sprint/firestore.rules).
- **Cost Guardrail:** Hard `$5.00 USD/month` GCP budget alert (`50%`, `90%`, `100%`).

## Phase Status

- [x] **Phase 1 — Design:** Architecture, data model, API contract, and `$5` cost estimate approved.
- [x] **Phase 2 — Bootstrap Infra:** Idempotent [infra/setup.sh](file:///d:/Gemini%204%20Sprint/infra/setup.sh) and locked-down [firestore.rules](file:///d:/Gemini%204%20Sprint/firestore.rules) ready for Cloud Shell.
- [ ] **Phase 3 — Build Locally:** Server-side API, Dockerfile, and frontend migration.
- [ ] **Phase 4 — Test:** Unit/API tests + `>= 15`-case Gemini eval & prompt-injection suite.
- [ ] **Phase 5 — Deploy:** Build and deploy to Cloud Run (`asia-south1`) + live verification.
- [ ] **Phase 6 — Operate:** Logging/monitoring alerts, `cloudbuild.yaml`, and `infra/teardown.sh`.

## Setup (Google Cloud Shell — Phase 2)

1. Open [Google Cloud Shell](https://shell.cloud.google.com/) and upload or clone this repository.
2. Run the idempotent bootstrap script:

```bash
chmod +x infra/setup.sh
./infra/setup.sh
```

3. Store your Google AI Studio API key in Secret Manager (never commit keys):

```bash
read -rsp "Paste Google AI Studio GEMINI_API_KEY: " GEMINI_API_KEY
printf '%s' "$GEMINI_API_KEY" | gcloud secrets versions add GEMINI_API_KEY --data-file=- --project=geminisprint26del-4689
unset GEMINI_API_KEY
```

## Run Locally (Existing Frontend Preview)

> Note: Backend `/api/*` migration and `Dockerfile` will be completed in Phase 3.

```bash
npm install
npm run dev
```

## Demo Walkthrough

1. Choose a regional language (`हिन्दी`, `தமிழ்`, `বাংলা`, `मराठी`, `తెలుగు`, or `English`).
2. Tap the microphone and speak your livelihood, income, and state—or upload a Ration Card / Income Certificate photo.
3. Review the auto-extracted citizen profile, listen to the local-language summary, inspect matched welfare schemes with exact rupee benefits, and generate an editable/printable pre-filled application draft.

## Architecture & Trade-Offs

See [DECISIONS.md](file:///d:/Gemini%204%20Sprint/DECISIONS.md) for architectural choices and cost/security trade-offs.
