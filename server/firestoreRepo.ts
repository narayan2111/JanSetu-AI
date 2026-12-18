import { Firestore } from '@google-cloud/firestore';
import { WELFARE_SCHEMES } from '../src/data/schemes';
import type { CitizenProfile, SchemeMatchResult, WelfareScheme } from '../src/types/welfare';
import type { ServerConfig } from './config';
import { redactProfileForStorage } from './security';

export interface SchemeCatalogResult {
  schemes: WelfareScheme[];
  source: 'firestore' | 'local';
}

export interface SessionSnapshotRecord {
  updatedAt: number;
  profile: CitizenProfile;
  matchedSchemeIds: { id: string; status: SchemeMatchResult['status']; score: number }[];
  storage: 'firestore' | 'memory';
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_MEMORY_SESSIONS = 200;

/** Repository managing Cloud Firestore reads/writes with automatic local fallback. */
export class FirestoreRepository {
  private db: Firestore | null = null;
  private cachedSchemes: WelfareScheme[] | null = null;
  private cacheSource: 'firestore' | 'local' = 'local';
  private cacheExpiresAt = 0;
  private firestoreWarningLogged = false;
  private memorySessions = new Map<string, SessionSnapshotRecord>();

  constructor(private readonly config: ServerConfig) {
    if (config.useFirestore) {
      try {
        this.db = new Firestore({
          projectId: config.projectId,
          ignoreUndefinedProperties: true,
        });
      } catch (err) {
        this.logFallbackOnce('Firestore client initialization failed; using local catalog.', err);
        this.db = null;
      }
    }
  }

  private logFallbackOnce(message: string, err?: unknown): void {
    if (this.firestoreWarningLogged) return;
    this.firestoreWarningLogged = true;
    const detail = err instanceof Error ? err.message : String(err || '');
    console.warn(`[FirestoreRepository] ${message}${detail ? ` (${detail})` : ''}`);
  }

  /** Returns schemes from Firestore (5-min cached) or falls back to the bundled 19-scheme catalog. */
  async getSchemes(): Promise<SchemeCatalogResult> {
    const now = Date.now();
    if (this.cachedSchemes && now < this.cacheExpiresAt) {
      return { schemes: this.cachedSchemes, source: this.cacheSource };
    }

    if (this.db) {
      try {
        const snapshot = await this.db.collection('schemes').get();
        if (!snapshot.empty) {
          const loaded = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...(doc.data() as Omit<WelfareScheme, 'id'>),
          }));
          this.cachedSchemes = loaded;
          this.cacheSource = 'firestore';
          this.cacheExpiresAt = now + CACHE_TTL_MS;
          return { schemes: loaded, source: 'firestore' };
        }
      } catch (err) {
        this.logFallbackOnce(
          'Firestore read unavailable (missing IAM binding or emulator); falling back to local schemes.',
          err
        );
      }
    }

    this.cachedSchemes = WELFARE_SCHEMES;
    this.cacheSource = 'local';
    this.cacheExpiresAt = now + CACHE_TTL_MS;
    return { schemes: WELFARE_SCHEMES, source: 'local' };
  }

  /** Saves a PII-masked session snapshot to Firestore, falling back to bounded in-memory storage. */
  async saveSession(
    sessionId: string,
    profile: CitizenProfile,
    matches: SchemeMatchResult[]
  ): Promise<{ saved: boolean; storage: 'firestore' | 'memory' }> {
    const safeProfile = redactProfileForStorage(profile);
    const matchedSchemeIds = matches.map((m) => ({
      id: m.scheme.id,
      status: m.status,
      score: m.score,
    }));
    const payload = {
      updatedAt: Date.now(),
      profile: safeProfile,
      matchedSchemeIds,
    };

    if (this.db) {
      try {
        await this.db.collection('sessions').doc(sessionId).set(payload, { merge: true });
        return { saved: true, storage: 'firestore' };
      } catch (err) {
        this.logFallbackOnce('Firestore session write unavailable; using memory store.', err);
      }
    }

    if (this.memorySessions.size >= MAX_MEMORY_SESSIONS) {
      const oldestKey = this.memorySessions.keys().next().value;
      if (oldestKey) this.memorySessions.delete(oldestKey);
    }
    this.memorySessions.set(sessionId, { ...payload, storage: 'memory' });
    return { saved: true, storage: 'memory' };
  }

  /** Loads a saved session snapshot by ID from Firestore or memory fallback. */
  async getSession(sessionId: string): Promise<SessionSnapshotRecord | null> {
    if (this.db) {
      try {
        const snap = await this.db.collection('sessions').doc(sessionId).get();
        if (snap.exists) {
          const data = snap.data() as Omit<SessionSnapshotRecord, 'storage'>;
          return { ...data, storage: 'firestore' };
        }
      } catch (err) {
        this.logFallbackOnce('Firestore session read unavailable; checking memory store.', err);
      }
    }
    return this.memorySessions.get(sessionId) ?? null;
  }

  /** Seeds all bundled welfare schemes into Firestore `schemes` collection in a batch. */
  async seedSchemes(): Promise<number> {
    if (!this.db) {
      throw new Error('Firestore client is not initialized.');
    }
    const batch = this.db.batch();
    for (const scheme of WELFARE_SCHEMES) {
      batch.set(this.db.collection('schemes').doc(scheme.id), scheme, { merge: true });
    }
    batch.set(
      this.db.collection('metadata').doc('catalog'),
      {
        appName: 'JanSetu AI',
        schemeCount: WELFARE_SCHEMES.length,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    await batch.commit();
    this.cachedSchemes = null;
    this.cacheExpiresAt = 0;
    return WELFARE_SCHEMES.length;
  }
}
