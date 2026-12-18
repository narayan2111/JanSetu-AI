# JanSetu AI — Architecture & Engineering Decisions

## 1. Build Type: Web App with Gemini Features (Single Cloud Run Container)
- **Choice:** React 19 + Vite PWA frontend served alongside a Node.js 22 + Express TypeScript API in one Cloud Run container.
- **Why:** Citizen queries follow a deterministic pipeline (multimodal extraction + regional reply -> deterministic eligibility rule matching -> human-edited application draft). An autonomous agent framework (ADK) would add extra latency, nondeterminism, and orchestration overhead without user benefit.
- **Trade-off:** If future versions need multi-step portal integration or scheduled benefit monitoring, we can introduce Cloud Tasks or ADK workers behind `/api/*` later.

## 2. Gemini API Source & Default Model
- **Choice:** Google AI Studio Gemini API (`@google/genai` Interactions API) via Secret Manager (`GEMINI_API_KEY`), defaulting to `gemini-3.5-flash-lite` with `gemini-4-hydrogen` configurable via `GEMINI_MODEL`.
- **Why:** AI Studio offers a Free Tier and `$0.30/1M` input / `$2.50/1M` output on Paid Tier for `gemini-3.5-flash-lite`, fitting tightly inside the `$5/month` cap while replacing deprecated `gemini-2.5-flash`. Moving calls server-side eliminates browser API key exposure.
- **Trade-off:** Requires managing one Secret Manager secret (`GEMINI_API_KEY`), whereas Vertex AI uses IAM/ADC directly but has no token free tier. Switching to Vertex AI later only requires changing client initialization in the backend service.

## 3. Primary Region: `asia-south1` (Mumbai)
- **Choice:** `asia-south1` for Cloud Run, Artifact Registry, Cloud Firestore (`(default)` Standard Native mode), Secret Manager, and staging Cloud Storage bucket.
- **Why:** User selected `asia-south1` over the original `asia-southeast1-a` zone (note: `asia-southeast1-a` is a Compute Engine zone, not a valid Cloud Run/Firestore region). Mumbai provides the lowest latency to Indian citizens on 3G/4G networks.
- **Trade-off:** GCS Always-Free 5 GB regional quota applies to US regions only, so our 7-day-TTL build staging bucket in `asia-south1` incurs negligible (<`$0.01/mo`) storage cost; user-uploaded document images are processed in memory and never persisted to GCS.

## 4. Firestore Access Model & Security Rules
- **Choice:** Backend-only Firestore access via Cloud Run (`jansetu-run-sa` with `roles/datastore.user`); direct client Firebase SDK reads/writes locked down (`allow read, write: if false;` in `firestore.rules`).
- **Why:** Eliminates exposing Firebase project config or open write rules on `sessions`, allows 5-minute in-memory caching of the `schemes` catalog in Node.js (cutting Firestore reads dramatically within the 50K/day Always-Free tier), and lets the backend enforce PII masking before writing session snapshots.
- **Trade-off:** Offline browser clients rely on the bundled local scheme catalog fallback when the `/api/schemes` endpoint is unreachable.

## 5. Least-Privilege IAM & Cost Guardrails
- **Choice:** Separate `jansetu-run-sa` (Cloud Run runtime) and `jansetu-build-sa` (Cloud Build CI/CD) instead of the default Compute Engine SA or `roles/owner`, plus a `$5 USD` billing budget alert at `50%`, `90%`, and `100%`.
- **Why:** Resource-scoped IAM (`secretAccessor` only on `GEMINI_API_KEY`, `artifactregistry.writer` only on `jansetu-repo`, `serviceAccountUser` only on `jansetu-run-sa`, `storage.objectAdmin` only on the staging bucket) minimizes blast radius if a container or build step is compromised.
