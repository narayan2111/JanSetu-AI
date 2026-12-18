import { WELFARE_SCHEMES } from '../data/schemes';
import type { CitizenProfile, LanguageCode, WelfareScheme } from '../types/welfare';

export interface SchemeSourceInfo {
  schemes: WelfareScheme[];
  source: 'firestore' | 'local';
}

export interface BackendHealthInfo {
  status: string;
  region: string;
  model: string;
  geminiConfigured: boolean;
  firestoreSource: 'firestore' | 'local';
  schemeCount: number;
}

/** Fetches backend health and cloud service status from `/api/health`. */
export async function fetchBackendHealth(): Promise<BackendHealthInfo | null> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return null;
    return (await res.json()) as BackendHealthInfo;
  } catch {
    return null;
  }
}

/** Loads welfare scheme rules via the Cloud Run `/api/schemes` endpoint with local fallback. */
export async function loadSchemes(): Promise<SchemeSourceInfo> {
  try {
    const res = await fetch('/api/schemes');
    if (!res.ok) {
      return { schemes: WELFARE_SCHEMES, source: 'local' };
    }
    const data = (await res.json()) as {
      schemes?: WelfareScheme[];
      source?: 'firestore' | 'local';
    };
    if (Array.isArray(data.schemes) && data.schemes.length > 0) {
      return {
        schemes: data.schemes,
        source: data.source === 'firestore' ? 'firestore' : 'local',
      };
    }
    return { schemes: WELFARE_SCHEMES, source: 'local' };
  } catch {
    return { schemes: WELFARE_SCHEMES, source: 'local' };
  }
}

/** Saves masked session snapshot via `/api/sessions/:id` when backend is reachable. */
export async function saveSessionSnapshot(
  sessionId: string,
  profile: CitizenProfile,
  language: LanguageCode
): Promise<boolean> {
  if (sessionId.length < 12) return false;
  try {
    const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language,
        profile: {
          ...profile,
          uploadedDocuments: profile.uploadedDocuments.map((d) => ({
            ...d,
            previewUrl: undefined,
          })),
        },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
