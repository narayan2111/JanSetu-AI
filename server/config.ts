export interface ServerConfig {
  port: number;
  nodeEnv: string;
  region: string;
  projectId: string;
  geminiApiKey: string;
  geminiModel: string;
  useFirestore: boolean;
}

const ALLOWED_MODELS = new Set(['gemini-3.5-flash-lite', 'gemini-4-hydrogen']);

/** Loads validated runtime configuration from environment variables. */
export function loadServerConfig(): ServerConfig {
  const rawPort = Number(process.env.PORT || 8080);
  const port = Number.isFinite(rawPort) && rawPort > 0 && rawPort < 65536 ? rawPort : 8080;
  const nodeEnv = (process.env.NODE_ENV || 'development').trim();
  const useFirestore = process.env.DISABLE_FIRESTORE === 'true'
    ? false
    : process.env.DISABLE_FIRESTORE === 'false' || nodeEnv === 'production';

  const requestedModel = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const geminiModel = ALLOWED_MODELS.has(requestedModel)
    ? requestedModel
    : 'gemini-3.5-flash-lite';

  return {
    port,
    nodeEnv,
    region: (process.env.GCP_REGION || process.env.GOOGLE_CLOUD_LOCATION || 'asia-south1').trim(),
    projectId: (process.env.GOOGLE_CLOUD_PROJECT || process.env.GCP_PROJECT_ID || 'geminisprint26del-4689').trim(),
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel,
    useFirestore,
  };
}
