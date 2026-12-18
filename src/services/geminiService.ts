import { LANGUAGES } from '../data/languages';
import type {
  CitizenProfile,
  LanguageCode,
  UploadedDocumentRecord,
  WelfareScheme,
} from '../types/welfare';

const DEMO_MODE_STORAGE = 'jansetu_force_demo_mode';

export function isDemoModeForced(): boolean {
  try {
    return localStorage.getItem(DEMO_MODE_STORAGE) === 'true';
  } catch {
    return false;
  }
}

export function setDemoModeForced(enabled: boolean): void {
  try {
    if (enabled) {
      localStorage.setItem(DEMO_MODE_STORAGE, 'true');
    } else {
      localStorage.removeItem(DEMO_MODE_STORAGE);
    }
  } catch {
    // ignore storage errors
  }
}

export interface AssistantTurnInput {
  userText: string;
  language: LanguageCode;
  currentProfile: CitizenProfile;
  schemes: WelfareScheme[];
  sessionId?: string;
  image?: {
    base64Data: string;
    mimeType: string;
    fileName: string;
    previewUrl: string;
  };
}

export interface AssistantTurnResult {
  reply: string;
  updatedProfile: CitizenProfile;
  newDocument?: UploadedDocumentRecord;
  extractedTags: string[];
  usedGeminiLive: boolean;
  model?: string;
  geminiError?: string;
}

/** Sends the citizen turn to the secure Cloud Run `/api/assistant/turn` endpoint. */
export async function processCitizenTurn(input: AssistantTurnInput): Promise<AssistantTurnResult> {
  const demoMode = isDemoModeForced();

  try {
    const response = await fetch('/api/assistant/turn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userText: input.userText,
        language: input.language,
        currentProfile: {
          ...input.currentProfile,
          uploadedDocuments: input.currentProfile.uploadedDocuments.map((doc) => ({
            ...doc,
            previewUrl: undefined,
          })),
        },
        sessionId: input.sessionId,
        demoMode,
        image: input.image
          ? {
              base64Data: input.image.base64Data,
              mimeType: input.image.mimeType,
              fileName: input.image.fileName,
            }
          : undefined,
      }),
    });

    if (!response.ok) {
      const errBody = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || `Backend returned HTTP ${response.status}`);
    }

    const data = (await response.json()) as AssistantTurnResult;

    // Re-attach local in-browser thumbnail previewUrl (never persisted to Firestore)
    if (input.image && data.newDocument) {
      data.newDocument.previewUrl = input.image.previewUrl;
      const docs = data.updatedProfile.uploadedDocuments || [];
      if (docs.length > 0) {
        docs[docs.length - 1] = {
          ...docs[docs.length - 1],
          previewUrl: input.image.previewUrl,
        };
      }
    }

    return data;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const langCfg = LANGUAGES[input.language];
    return {
      reply: `${langCfg.greeting}\n\n(Offline notice: Could not reach the JanSetu backend right now — ${msg})`,
      updatedProfile: input.currentProfile,
      extractedTags: [],
      usedGeminiLive: false,
      geminiError: msg,
    };
  }
}
