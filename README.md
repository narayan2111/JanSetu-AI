# JanSetu AI — AI-Powered Welfare Scheme Assistant

**Bridging the gap between Indian citizens and government welfare schemes through Google Gemini and Google Cloud.**

<p align="center">
  <strong>Live Application:</strong>
  <a href="https://jansetu-ai-951245079198.asia-south1.run.app/">JanSetu AI — Open Live Demo</a>
</p>

JanSetu AI is an AI-powered welfare scheme discovery assistant designed to help Indian citizens explore and understand relevant central and state government welfare programmes.

The application combines Google's Gemini API, a structured catalogue of 19 welfare schemes, and Google Cloud infrastructure to provide an accessible, conversational experience.

---

## Live Deployment

| Component | Configuration |
|---|---|
| Application | [JanSetu AI — Live Demo](https://jansetu-ai-951245079198.asia-south1.run.app/) |
| Cloud Platform | Google Cloud |
| Hosting | Google Cloud Run |
| Region | `asia-south1` |
| Database | Google Cloud Firestore |
| AI Integration | Google Gemini API |
| Secret Management | Google Cloud Secret Manager |
| Deployment Project | `gdp-event-22khrg` |

---

## Architecture

- **Frontend:** React 19, TypeScript, Vite.
- **Backend:** Node.js, Express 5, TypeScript.
- **AI Layer:** Google Gemini API through Google's `@google/genai` SDK.
- **AI Models:** `gemini-3.5-flash-lite` (default), with `gemini-4-hydrogen` as an optional configured model.
- **Database:** Google Cloud Firestore (Native mode, `asia-south1`).
- **Hosting:** Google Cloud Run.
- **Secrets Management:** Google Cloud Secret Manager.
- **Build Infrastructure:** Google Cloud Build and Artifact Registry.

### High-Level Architecture

```text
             Citizen
                |
                v
       React + TypeScript UI
                |
                v
        Express Backend
                |
        +-------+-------+
        |               |
        v               v
   Gemini API      Cloud Firestore
        |               |
        v               v
  AI Interaction   Scheme Catalogue
                   Session Snapshots
        |
        v
  Welfare Scheme Discovery
        |
        v
     Citizen
```

The backend communicates with Gemini and Firestore using server-side credentials. The Gemini API key is stored in Secret Manager and is not committed to the repository.

---

## Key Features

- **AI-Powered Scheme Discovery:** Helps identify potentially relevant welfare schemes using citizen profile information and scheme eligibility criteria.
- **Gemini Integration:** Uses Google's Gemini API to support the AI-powered interaction experience.
- **Structured Scheme Catalogue:** Maintains a catalogue of 19 welfare schemes in Cloud Firestore.
- **Session Management:** Supports saving citizen session snapshots and matched scheme information.
- **Privacy-Conscious Storage:** Redacts sensitive profile information before persistent session storage.
- **Cloud-Native Deployment:** Runs as a Node.js application on Google Cloud Run.
- **Fallback Mechanism:** Uses the bundled local scheme catalogue when Firestore is unavailable.

---

## Project Phase Status

| Phase | Description | Status |
|---|---|---|
| Phase 1 | Architecture, Design and Planning | Completed |
| Phase 2 | Google Cloud Infrastructure Setup | Completed |
| Phase 3 | Application Development and Production Build | Completed |
| Phase 4 | Unit Tests, API Tests and Gemini Evaluation | Pending Verification |
| Phase 5 | Cloud Run Deployment and Firestore Integration | Completed |
| Phase 6 | Monitoring, Operational Improvements and Cost Management | In Progress |

### Completed Milestones

- [x] Application frontend and backend implemented.
- [x] Production frontend and backend builds completed.
- [x] Google Cloud APIs enabled.
- [x] Firestore Native database created in `asia-south1`.
- [x] Dedicated Cloud Run service account created.
- [x] Firestore IAM permissions configured.
- [x] Gemini API key stored in Secret Manager.
- [x] Secret Manager access granted to the Cloud Run service account.
- [x] 19 welfare schemes seeded into Firestore.
- [x] Application deployed successfully to Google Cloud Run.
- [x] Public application URL generated.

---

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express, TypeScript |
| Artificial Intelligence | Google Gemini API |
| AI SDK | `@google/genai` |
| Database | Google Cloud Firestore |
| Cloud Hosting | Google Cloud Run |
| Build | Google Cloud Build |
| Secrets | Google Cloud Secret Manager |
| Language | TypeScript |

---

## Getting Started

### Prerequisites

- Node.js and npm
- Google Cloud account with an appropriately configured project
- Google Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)

### 1. Clone the Repository

```bash
git clone https://github.com/narayan2111/JanSetu-AI.git
cd JanSetu-AI
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file using `.env.example` as a reference.

```env
PORT=8080
NODE_ENV=development
GCP_REGION=asia-south1
GOOGLE_CLOUD_PROJECT=YOUR_GOOGLE_CLOUD_PROJECT_ID
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
DISABLE_FIRESTORE=true
```

Never commit real API keys or credentials.

### 4. Run Locally

Start the frontend development server:

```bash
npm run dev
```

For the backend, build and start the server:

```bash
npm run dev:server
```

### 5. Production Build

```bash
npm run build
```

### 6. Run Tests

```bash
npm test
npm run eval
```

---

## Google Cloud Deployment

The production application is deployed using Google Cloud Run.

### Deployment Configuration

```bash
export PROJECT_ID="gdp-event-22khrg"

gcloud config set project "$PROJECT_ID"
```

The production infrastructure includes:

- Cloud Run service: `jansetu-ai`
- Region: `asia-south1`
- Service account: `jansetu-run-sa`
- Firestore database: `(default)`
- Gemini API key: Google Cloud Secret Manager

### Deploy to Cloud Run

```bash
gcloud run deploy jansetu-ai \
  --source . \
  --region asia-south1 \
  --project "$PROJECT_ID" \
  --service-account="jansetu-run-sa@${PROJECT_ID}.iam.gserviceaccount.com" \
  --set-secrets=GEMINI_API_KEY=GEMINI_API_KEY:latest \
  --set-env-vars="NODE_ENV=production,GCP_REGION=asia-south1,GOOGLE_CLOUD_PROJECT=${PROJECT_ID}" \
  --no-invoker-iam-check
```

The deployed application is publicly accessible at:

**https://jansetu-ai-951245079198.asia-south1.run.app/**

---

## Firestore Data Structure

The application uses the following Firestore collections:

| Collection | Purpose |
|---|---|
| `schemes` | Stores the structured welfare scheme catalogue |
| `sessions` | Stores privacy-conscious citizen session snapshots |
| `metadata` | Stores catalogue metadata and update information |

The initial catalogue contains 19 welfare schemes.

To seed the catalogue:

```bash
npm run seed:firestore
```

Ensure the correct Google Cloud project and credentials are configured before running the script.

---

## Security Considerations

- Gemini API credentials are stored in Google Cloud Secret Manager.
- The backend accesses Firestore using a dedicated service account.
- Sensitive citizen profile information is redacted before persistent session storage.
- API keys and private credentials must never be committed to GitHub.
- Firestore access is handled through the backend rather than direct client-side database access.

---

## Future Improvements

- Expand the welfare scheme catalogue with additional verified central and state government programmes.
- Improve multilingual accessibility.
- Enhance voice-based interactions and document processing.
- Integrate verified official government application links.
- Expand automated testing and evaluation coverage.
- Improve monitoring, logging and cost-management safeguards.

---

## Repository

**GitHub:** https://github.com/narayan2111/JanSetu-AI

**Live Application:** https://jansetu-ai-951245079198.asia-south1.run.app/

---

## Acknowledgements

Built as part of the **Gemini 4 Sprints — Delhi NCR Edition**, exploring practical applications of Google's Gemini AI and Google Cloud technologies for India.

**JanSetu AI — Making welfare information easier to discover, understand and access.**
