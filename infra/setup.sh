#!/usr/bin/env bash
# Idempotent Google Cloud bootstrap script for JanSetu AI (designed for Google Cloud Shell).
set -euo pipefail

# ----------------------------- Configuration ---------------------------------
PROJECT_ID="${PROJECT_ID:-geminisprint26del-4689}"
REGION="${REGION:-asia-south1}"
RUN_SA_NAME="${RUN_SA_NAME:-jansetu-run-sa}"
BUILD_SA_NAME="${BUILD_SA_NAME:-jansetu-build-sa}"
AR_REPO="${AR_REPO:-jansetu-repo}"
BUCKET_NAME="${BUCKET_NAME:-${PROJECT_ID}-jansetu-build}"
SECRET_NAME="${SECRET_NAME:-GEMINI_API_KEY}"
BUDGET_DISPLAY_NAME="${BUDGET_DISPLAY_NAME:-JanSetu AI Monthly Cap (\$5)}"
BUDGET_AMOUNT="${BUDGET_AMOUNT:-5USD}"

RUN_SA_EMAIL="${RUN_SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
BUILD_SA_EMAIL="${BUILD_SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"

# Print a one-line comment and the exact command before running it.
run_cmd() {
  local comment="$1"
  shift
  printf '\n# %s\n' "$comment"
  printf '+'
  printf ' %q' "$@"
  printf '\n'
  "$@"
}

# Run an IAM/budget command that may be restricted in sandboxed lab accounts (e.g., gcplab.me) without aborting resource creation.
try_cmd() {
  local comment="$1"
  shift
  printf '\n# %s\n' "$comment"
  printf '+'
  printf ' %q' "$@"
  printf '\n'
  if ! "$@"; then
    printf '# WARNING: Command failed (likely restricted by lab/sandbox project IAM or billing permissions). Continuing remaining setup...\n'
    return 1
  fi
}

# ----------------------- 1. Project & Region Defaults ------------------------
run_cmd "Set the active GCP project" \
  gcloud config set project "$PROJECT_ID"

run_cmd "Set the default Cloud Run deployment region to Mumbai (asia-south1)" \
  gcloud config set run/region "$REGION"

run_cmd "Set the default Artifact Registry location to Mumbai (asia-south1)" \
  gcloud config set artifacts/location "$REGION"

# --------------------------- 2. Enable Required APIs -------------------------
run_cmd "Enable Cloud Run, Cloud Build, Artifact Registry, Secret Manager, Firestore, IAM, Monitoring, Logging, and Billing Budgets APIs" \
  gcloud services enable \
    run.googleapis.com \
    cloudbuild.googleapis.com \
    artifactregistry.googleapis.com \
    secretmanager.googleapis.com \
    firestore.googleapis.com \
    storage.googleapis.com \
    logging.googleapis.com \
    monitoring.googleapis.com \
    billingbudgets.googleapis.com \
    cloudbilling.googleapis.com \
    cloudresourcemanager.googleapis.com \
    iam.googleapis.com \
    --project="$PROJECT_ID"

# ---------------------- 3. Dedicated Service Accounts ------------------------
if ! gcloud iam service-accounts describe "$RUN_SA_EMAIL" --project="$PROJECT_ID" >/dev/null 2>&1; then
  run_cmd "Create dedicated least-privilege runtime service account for Cloud Run" \
    gcloud iam service-accounts create "$RUN_SA_NAME" \
      --display-name="JanSetu AI Cloud Run Runtime SA" \
      --description="Least-privilege runtime identity for JanSetu AI Cloud Run service" \
      --project="$PROJECT_ID"
else
  printf '\n# Runtime service account already exists: %s\n' "$RUN_SA_EMAIL"
fi

if ! gcloud iam service-accounts describe "$BUILD_SA_EMAIL" --project="$PROJECT_ID" >/dev/null 2>&1; then
  run_cmd "Create dedicated least-privilege CI/CD service account for Cloud Build" \
    gcloud iam service-accounts create "$BUILD_SA_NAME" \
      --display-name="JanSetu AI Cloud Build SA" \
      --description="Least-privilege CI/CD build & deploy identity for JanSetu AI" \
      --project="$PROJECT_ID"
else
  printf '\n# Build service account already exists: %s\n' "$BUILD_SA_EMAIL"
fi

# --------------------- 4. Project-Level Least-Privilege IAM ------------------
IAM_RESTRICTED=0

try_cmd "Grant Cloud Run runtime SA read/write access to Firestore documents" \
  gcloud projects add-iam-policy-binding "$PROJECT_ID" \
    --member="serviceAccount:${RUN_SA_EMAIL}" \
    --role="roles/datastore.user" \
    --condition=None >/dev/null || IAM_RESTRICTED=1

try_cmd "Grant Cloud Run runtime SA permission to write structured logs" \
  gcloud projects add-iam-policy-binding "$PROJECT_ID" \
    --member="serviceAccount:${RUN_SA_EMAIL}" \
    --role="roles/logging.logWriter" \
    --condition=None >/dev/null || IAM_RESTRICTED=1

try_cmd "Grant Cloud Run runtime SA permission to write Cloud Monitoring metrics" \
  gcloud projects add-iam-policy-binding "$PROJECT_ID" \
    --member="serviceAccount:${RUN_SA_EMAIL}" \
    --role="roles/monitoring.metricWriter" \
    --condition=None >/dev/null || IAM_RESTRICTED=1

try_cmd "Grant Cloud Build SA permission to deploy Cloud Run services" \
  gcloud projects add-iam-policy-binding "$PROJECT_ID" \
    --member="serviceAccount:${BUILD_SA_EMAIL}" \
    --role="roles/run.developer" \
    --condition=None >/dev/null || IAM_RESTRICTED=1

try_cmd "Grant Cloud Build SA permission to write build logs" \
  gcloud projects add-iam-policy-binding "$PROJECT_ID" \
    --member="serviceAccount:${BUILD_SA_EMAIL}" \
    --role="roles/logging.logWriter" \
    --condition=None >/dev/null || IAM_RESTRICTED=1

try_cmd "Scope Cloud Build SA ServiceAccountUser permission strictly to the Cloud Run runtime SA" \
  gcloud iam service-accounts add-iam-policy-binding "$RUN_SA_EMAIL" \
    --member="serviceAccount:${BUILD_SA_EMAIL}" \
    --role="roles/iam.serviceAccountUser" \
    --project="$PROJECT_ID" >/dev/null || IAM_RESTRICTED=1

# ---------------- 5. Private Build/Staging GCS Bucket (7-day TTL) ------------
if ! gcloud storage buckets describe "gs://${BUCKET_NAME}" --project="$PROJECT_ID" >/dev/null 2>&1; then
  run_cmd "Create private Cloud Build staging bucket with uniform access and public access prevention" \
    gcloud storage buckets create "gs://${BUCKET_NAME}" \
      --location="$REGION" \
      --uniform-bucket-level-access \
      --public-access-prevention \
      --project="$PROJECT_ID"
else
  printf '\n# Staging bucket already exists: gs://%s\n' "$BUCKET_NAME"
fi

LIFECYCLE_FILE="$(mktemp)"
trap 'rm -f "$LIFECYCLE_FILE"' EXIT
cat >"$LIFECYCLE_FILE" <<'EOF'
{
  "rule": [
    {
      "action": { "type": "Delete" },
      "condition": { "age": 7 }
    }
  ]
}
EOF

run_cmd "Apply 7-day auto-delete lifecycle rule on staging bucket to prevent storage drift" \
  gcloud storage buckets update "gs://${BUCKET_NAME}" \
    --lifecycle-file="$LIFECYCLE_FILE" \
    --project="$PROJECT_ID"

try_cmd "Grant Cloud Build SA object admin access scoped only to the staging bucket" \
  gcloud storage buckets add-iam-policy-binding "gs://${BUCKET_NAME}" \
    --member="serviceAccount:${BUILD_SA_EMAIL}" \
    --role="roles/storage.objectAdmin" >/dev/null || IAM_RESTRICTED=1

# ----------------------- 6. Artifact Registry (Docker) -----------------------
if ! gcloud artifacts repositories describe "$AR_REPO" --location="$REGION" --project="$PROJECT_ID" >/dev/null 2>&1; then
  run_cmd "Create Artifact Registry Docker repository in asia-south1" \
    gcloud artifacts repositories create "$AR_REPO" \
      --repository-format=docker \
      --location="$REGION" \
      --description="JanSetu AI container images" \
      --project="$PROJECT_ID"
else
  printf '\n# Artifact Registry repository already exists: %s (%s)\n' "$AR_REPO" "$REGION"
fi

try_cmd "Grant Cloud Build SA writer access scoped to the JanSetu Artifact Registry repo" \
  gcloud artifacts repositories add-iam-policy-binding "$AR_REPO" \
    --location="$REGION" \
    --member="serviceAccount:${BUILD_SA_EMAIL}" \
    --role="roles/artifactregistry.writer" \
    --project="$PROJECT_ID" >/dev/null || IAM_RESTRICTED=1

# ----------------------- 7. Cloud Firestore Datastore ------------------------
if ! gcloud firestore databases describe --database="(default)" --project="$PROJECT_ID" >/dev/null 2>&1; then
  run_cmd "Create default Standard-edition Firestore Native database in asia-south1" \
    gcloud firestore databases create \
      --database="(default)" \
      --location="$REGION" \
      --type=firestore-native \
      --project="$PROJECT_ID"
else
  printf '\n# Firestore (default) database already exists in project %s\n' "$PROJECT_ID"
fi

# --------------------- 8. Secret Manager (GEMINI_API_KEY) --------------------
if ! gcloud secrets describe "$SECRET_NAME" --project="$PROJECT_ID" >/dev/null 2>&1; then
  run_cmd "Create Secret Manager secret for Google AI Studio GEMINI_API_KEY replicated in asia-south1" \
    gcloud secrets create "$SECRET_NAME" \
      --replication-policy="user-managed" \
      --locations="$REGION" \
      --project="$PROJECT_ID"
else
  printf '\n# Secret Manager secret already exists: %s\n' "$SECRET_NAME"
fi

try_cmd "Grant Cloud Run runtime SA secretAccessor scoped strictly to GEMINI_API_KEY" \
  gcloud secrets add-iam-policy-binding "$SECRET_NAME" \
    --member="serviceAccount:${RUN_SA_EMAIL}" \
    --role="roles/secretmanager.secretAccessor" \
    --project="$PROJECT_ID" >/dev/null || IAM_RESTRICTED=1

if [[ -n "${GEMINI_API_KEY:-}" ]]; then
  printf '\n# Add a new Secret Manager version from the GEMINI_API_KEY environment variable\n'
  printf '%s' "$GEMINI_API_KEY" | gcloud secrets versions add "$SECRET_NAME" --data-file=- --project="$PROJECT_ID"
else
  printf '\n# NOTE: GEMINI_API_KEY env var is not set. Add your Google AI Studio key once before Phase 5 deploy:\n'
  printf '#   read -rsp "Paste Google AI Studio GEMINI_API_KEY: " GEMINI_API_KEY && printf "%%s" "$GEMINI_API_KEY" | gcloud secrets versions add %s --data-file=- --project=%s\n' "$SECRET_NAME" "$PROJECT_ID"
fi

# ------------------ 9. Billing Budget Alert ($5 Hard Cap) --------------------
if [[ -z "${BILLING_ACCOUNT_ID:-}" ]]; then
  BILLING_ACCOUNT_ID="$(gcloud billing projects describe "$PROJECT_ID" --format="value(billingAccountName)" 2>/dev/null | sed 's|^billingAccounts/||' || true)"
fi

if [[ -n "$BILLING_ACCOUNT_ID" ]]; then
  EXISTING_BUDGET="$(gcloud billing budgets list --billing-account="$BILLING_ACCOUNT_ID" --filter="displayName=\"${BUDGET_DISPLAY_NAME}\"" --format="value(name)" 2>/dev/null || true)"
  if [[ -z "$EXISTING_BUDGET" ]]; then
    try_cmd "Create \$5 USD monthly budget alert with 50%, 90%, and 100% spend thresholds" \
      gcloud billing budgets create \
        --billing-account="$BILLING_ACCOUNT_ID" \
        --display-name="$BUDGET_DISPLAY_NAME" \
        --budget-amount="$BUDGET_AMOUNT" \
        --filter-projects="projects/${PROJECT_ID}" \
        --threshold-rule="percent=0.50,basis=current-spend" \
        --threshold-rule="percent=0.90,basis=current-spend" \
        --threshold-rule="percent=1.00,basis=current-spend" || true
  else
    printf '\n# Billing budget already exists: %s\n' "$EXISTING_BUDGET"
  fi
else
  printf '\n# WARNING: No linked billing account accessible for %s; skipping budget creation.\n' "$PROJECT_ID"
fi

if [[ "$IAM_RESTRICTED" -eq 1 ]]; then
  printf '\n# SUMMARY NOTE: Some project/resource IAM bindings were skipped because your active account lacks setIamPolicy.\n'
  printf '# If Firestore or Secret Manager access fails at runtime, ask a Project IAM Admin to grant roles/datastore.user\n'
  printf '# and secretAccessor to %s (or check IAM in Google Cloud Console).\n' "$RUN_SA_EMAIL"
fi

printf '\n# Bootstrap complete for project %s in region %s.\n' "$PROJECT_ID" "$REGION"
