import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { evaluateEligibility } from '../src/services/eligibilityEngine';
import { loadServerConfig, type ServerConfig } from './config';
import { FirestoreRepository } from './firestoreRepo';
import { processCitizenTurnServer } from './geminiAssistant';
import {
  isValidSessionId,
  parseLanguageCode,
  redactProfileForStorage,
  sanitizeCurrentProfile,
  sanitizeUserText,
  validateImageInput,
  type SanitizedImageInput,
} from './security';

export interface AppDependencies {
  config?: ServerConfig;
  repo?: FirestoreRepository;
  staticDir?: string;
}

/** Builds the Express application serving both the `/api/*` backend and built React PWA. */
export function createApp(deps: AppDependencies = {}) {
  const config = deps.config ?? loadServerConfig();
  const repo = deps.repo ?? new FirestoreRepository(config);
  const staticDir = deps.staticDir ?? path.resolve(process.cwd(), 'dist');

  const app = express();
  app.disable('x-powered-by');

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', async (_req: Request, res: Response) => {
    const catalog = await repo.getSchemes();
    res.json({
      status: 'ok',
      region: config.region,
      model: config.geminiModel,
      geminiConfigured: Boolean(config.geminiApiKey),
      firestoreSource: catalog.source,
      schemeCount: catalog.schemes.length,
    });
  });

  app.get('/api/schemes', async (_req: Request, res: Response) => {
    const catalog = await repo.getSchemes();
    res.json({
      schemes: catalog.schemes,
      source: catalog.source,
      count: catalog.schemes.length,
    });
  });

  app.post('/api/assistant/turn', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;

    const language = parseLanguageCode(body.language ?? 'hi');
    if (!language) {
      res.status(400).json({ error: 'Unsupported language code. Use hi, ta, bn, mr, te, or en.' });
      return;
    }

    const userText = sanitizeUserText(body.userText);
    let image: SanitizedImageInput | undefined;
    try {
      image = validateImageInput(body.image);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid image input.' });
      return;
    }

    if (!userText && !image) {
      res.status(400).json({ error: 'Please provide a voice/text message or upload a document image.' });
      return;
    }

    const currentProfile = sanitizeCurrentProfile(body.currentProfile);
    const forceDemo = body.demoMode === true;
    const sessionId = body.sessionId;

    const catalog = await repo.getSchemes();
    const turnResult = await processCitizenTurnServer(config, {
      userText,
      language,
      currentProfile,
      schemes: catalog.schemes,
      image,
      forceDemo,
    });

    const matches = evaluateEligibility(turnResult.updatedProfile, catalog.schemes, language);
    const maskedProfile = redactProfileForStorage(turnResult.updatedProfile);

    let sessionSaved = false;
    if (isValidSessionId(sessionId)) {
      const saveRes = await repo.saveSession(sessionId, maskedProfile, matches);
      sessionSaved = saveRes.saved;
    }

    console.info(
      JSON.stringify({
        event: 'assistant_turn',
        language,
        usedGeminiLive: turnResult.usedGeminiLive,
        model: turnResult.model,
        hadImage: Boolean(image),
        matchCount: matches.length,
        sessionSaved,
        latencyMs: Date.now() - startedAt,
      })
    );

    res.json({
      reply: turnResult.reply,
      updatedProfile: maskedProfile,
      newDocument: turnResult.newDocument,
      extractedTags: turnResult.extractedTags,
      matches,
      usedGeminiLive: turnResult.usedGeminiLive,
      model: turnResult.model,
      geminiError: turnResult.geminiError,
    });
  });

  app.get('/api/sessions/:sessionId', async (req: Request, res: Response) => {
    const sessionId = String(req.params.sessionId ?? '');
    if (!isValidSessionId(sessionId)) {
      res.status(400).json({ error: 'Invalid sessionId format.' });
      return;
    }

    const session = await repo.getSession(sessionId);
    if (!session) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }

    res.json(session);
  });

  app.post('/api/sessions/:sessionId', async (req: Request, res: Response) => {
    const sessionId = String(req.params.sessionId ?? '');
    if (!isValidSessionId(sessionId)) {
      res.status(400).json({ error: 'Invalid sessionId format.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const language = parseLanguageCode(body.language ?? 'hi') ?? 'hi';
    const profile = sanitizeCurrentProfile(body.profile);
    const catalog = await repo.getSchemes();
    const matches = evaluateEligibility(profile, catalog.schemes, language);
    const result = await repo.saveSession(sessionId, profile, matches);
    res.json({ ok: result.saved, storage: result.storage, matchCount: matches.length });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const indexPath = path.join(staticDir, 'index.html');
  if (fs.existsSync(indexPath)) {
    app.use(express.static(staticDir, { maxAge: '1h' }));
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method === 'GET' || req.method === 'HEAD') {
        res.sendFile(indexPath);
        return;
      }
      next();
    });
  }

  // Handle malformed JSON bodies cleanly without leaking stack traces
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      typeof err === 'object' && err && 'status' in err && typeof err.status === 'number'
        ? err.status
        : 500;
    const message = status === 400 || status === 413 ? 'Invalid or oversized request payload.' : 'Internal server error.';
    console.error('[ServerError]', err instanceof Error ? err.message : String(err));
    res.status(status).json({ error: message });
  });

  return app;
}
