import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
import { WELFARE_SCHEMES } from '../data/schemes';
import type { CitizenProfile, SchemeMatchResult, WelfareScheme } from '../types/welfare';
import { getFirestoreClient } from './firebase';

export interface SchemeSourceInfo {
  schemes: WelfareScheme[];
  source: 'firestore' | 'local';
  projectId?: string;
}

export async function loadSchemes(): Promise<SchemeSourceInfo> {
  const { db, projectId } = getFirestoreClient();
  if (!db) {
    return { schemes: WELFARE_SCHEMES, source: 'local' };
  }

  try {
    const snapshot = await getDocs(collection(db, 'schemes'));
    if (snapshot.empty) {
      return { schemes: WELFARE_SCHEMES, source: 'local', projectId: projectId ?? undefined };
    }
    const schemes = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as WelfareScheme);
    return { schemes, source: 'firestore', projectId: projectId ?? undefined };
  } catch {
    return { schemes: WELFARE_SCHEMES, source: 'local' };
  }
}

export async function saveSessionSnapshot(
  sessionId: string,
  profile: CitizenProfile,
  matches: SchemeMatchResult[]
): Promise<boolean> {
  const { db } = getFirestoreClient();
  if (!db || sessionId.length < 12) return false;

  try {
    await setDoc(
      doc(db, 'sessions', sessionId),
      {
        updatedAt: Date.now(),
        profile: {
          ...profile,
          uploadedDocuments: profile.uploadedDocuments.map((docItem) => ({
            id: docItem.id,
            fileName: docItem.fileName,
            docType: docItem.docType,
            extractedFields: docItem.extractedFields,
            summary: docItem.summary,
            timestamp: docItem.timestamp,
          })),
        },
        matchedSchemeIds: matches.map((m) => ({
          id: m.scheme.id,
          status: m.status,
          score: m.score,
        })),
      },
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}
