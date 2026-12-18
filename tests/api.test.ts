import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../server/app';
import { loadServerConfig } from '../server/config';
import {
  isValidSessionId,
  maskSensitiveNumber,
  sanitizeProfilePatch,
  sanitizeUserText,
} from '../server/security';

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

describe('JanSetu AI Backend API & Security Tests', () => {
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const config = {
      ...loadServerConfig(),
      geminiApiKey: '',
      useFirestore: false,
    };
    const app = createApp({ config });
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  it('disables Firestore by default in local development and enables it in production', () => {
    const originalNodeEnv = process.env.NODE_ENV;
    const originalDisableFirestore = process.env.DISABLE_FIRESTORE;

    try {
      process.env.NODE_ENV = 'development';
      delete process.env.DISABLE_FIRESTORE;
      assert.equal(loadServerConfig().useFirestore, false);

      process.env.NODE_ENV = 'production';
      assert.equal(loadServerConfig().useFirestore, true);

      process.env.DISABLE_FIRESTORE = 'false';
      process.env.NODE_ENV = 'development';
      assert.equal(loadServerConfig().useFirestore, true);
    } finally {
      if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = originalNodeEnv;

      if (originalDisableFirestore === undefined) delete process.env.DISABLE_FIRESTORE;
      else process.env.DISABLE_FIRESTORE = originalDisableFirestore;
    }
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('GET /api/health returns service metadata and security headers', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.status, 'ok');
    assert.equal(body.region, 'asia-south1');
    assert.equal(body.model, 'gemini-3.5-flash-lite');
    assert.equal(body.schemeCount, 19);
  });

  it('GET /api/schemes returns all 19 curated welfare schemes', async () => {
    const res = await fetch(`${baseUrl}/api/schemes`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { schemes: Array<{ id: string }>; source: string; count: number };
    assert.equal(body.source, 'local');
    assert.equal(body.count, 19);
    assert.ok(body.schemes.some((s) => s.id === 'pm-jay'));
    assert.ok(body.schemes.some((s) => s.id === 'pm-kisan'));
  });

  it('POST /api/assistant/turn extracts Hindi farmer profile, matches schemes, and saves masked session', async () => {
    const sessionId = 'jansetu-test-session-01';
    const res = await fetch(`${baseUrl}/api/assistant/turn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userText: 'मैं उत्तर प्रदेश का छोटा किसान हूँ, उम्र 42 साल, सालाना आय 75,000 रुपये और BPL राशन कार्ड है।',
        language: 'hi',
        sessionId,
        currentProfile: {
          rationCardNumber: 'UP9988771234',
          uploadedDocuments: [],
        },
      }),
    });

    assert.equal(res.status, 200);
    const data = (await res.json()) as {
      reply: string;
      updatedProfile: Record<string, unknown>;
      matches: Array<{ scheme: { id: string } }>;
    };

    assert.equal(data.updatedProfile.state, 'Uttar Pradesh');
    assert.equal(data.updatedProfile.occupation, 'farmer');
    assert.equal(data.updatedProfile.age, 42);
    assert.equal(data.updatedProfile.annualIncome, 75000);
    assert.equal(data.updatedProfile.rationCardType, 'BPL');
    assert.equal(data.updatedProfile.rationCardNumber, '********1234');
    assert.ok(data.matches.some((m) => m.scheme.id === 'pm-kisan'));
    assert.ok(data.matches.some((m) => m.scheme.id === 'pm-jay'));
    assert.ok(data.reply.length > 20);

    const sessRes = await fetch(`${baseUrl}/api/sessions/${sessionId}`);
    assert.equal(sessRes.status, 200);
    const sessData = (await sessRes.json()) as {
      profile: { rationCardNumber?: string };
      matchedSchemeIds: unknown[];
    };
    assert.equal(sessData.profile.rationCardNumber, '********1234');
    assert.ok(sessData.matchedSchemeIds.length >= 2);
  });

  it('POST /api/assistant/turn handles document image upload and strips previewUrl', async () => {
    const res = await fetch(`${baseUrl}/api/assistant/turn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userText: '',
        language: 'en',
        currentProfile: { uploadedDocuments: [] },
        image: {
          base64Data: TINY_PNG_BASE64,
          mimeType: 'image/png',
          fileName: 'sample_bpl_ration_card.png',
        },
      }),
    });

    assert.equal(res.status, 200);
    const data = (await res.json()) as {
      newDocument?: { docType: string; previewUrl?: string };
      updatedProfile: { fullName?: string; uploadedDocuments: Array<{ previewUrl?: string }> };
    };
    assert.equal(data.newDocument?.docType, 'Ration Card');
    assert.equal(data.newDocument?.previewUrl, undefined);
    assert.equal(data.updatedProfile.fullName, 'Ramesh Kumar Verma');
    assert.equal(data.updatedProfile.uploadedDocuments.length, 1);
    assert.equal(data.updatedProfile.uploadedDocuments[0].previewUrl, undefined);
  });

  it('rejects bad inputs with HTTP 400 / 404 cleanly', async () => {
    // 1. Unsupported language
    const badLang = await fetch(`${baseUrl}/api/assistant/turn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userText: 'hello', language: 'fr' }),
    });
    assert.equal(badLang.status, 400);

    // 2. Empty message and no image
    const emptyTurn = await fetch(`${baseUrl}/api/assistant/turn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userText: '   ', language: 'en' }),
    });
    assert.equal(emptyTurn.status, 400);

    // 3. Unsupported image MIME type
    const badMime = await fetch(`${baseUrl}/api/assistant/turn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: 'en',
        image: { base64Data: TINY_PNG_BASE64, mimeType: 'image/svg+xml', fileName: 'xss.svg' },
      }),
    });
    assert.equal(badMime.status, 400);

    // 4. Oversized image payload
    const hugeImage = await fetch(`${baseUrl}/api/assistant/turn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: 'en',
        image: { base64Data: 'A'.repeat(5_700_000), mimeType: 'image/png', fileName: 'big.png' },
      }),
    });
    assert.equal(hugeImage.status, 400);

    // 5. Invalid session ID
    const badSession = await fetch(`${baseUrl}/api/sessions/short`);
    assert.equal(badSession.status, 400);

    // 6. Missing session
    const missingSession = await fetch(`${baseUrl}/api/sessions/valid-missing-session-123`);
    assert.equal(missingSession.status, 404);

    // 7. Unknown API route
    const unknownApi = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(unknownApi.status, 404);
  });

  it('sanitizes edge-case profile bounds, control chars, and session IDs', () => {
    assert.equal(sanitizeUserText('hello\u0000\u0007world'), 'hello  world');
    assert.equal(maskSensitiveNumber('123456789012'), '********9012');
    assert.equal(maskSensitiveNumber('123'), '****');
    assert.equal(isValidSessionId('abc'), false);
    assert.equal(isValidSessionId('../etc/passwd'), false);
    assert.equal(isValidSessionId('jansetu-session-1234'), true);

    const clamped = sanitizeProfilePatch({
      age: 999,
      annualIncome: -100,
      landAcres: 99999,
      occupation: 'astronaut',
      state: 'Bihar',
    });
    assert.equal(clamped.age, undefined);
    assert.equal(clamped.annualIncome, undefined);
    assert.equal(clamped.landAcres, undefined);
    assert.equal(clamped.occupation, undefined);
    assert.equal(clamped.state, 'Bihar');
  });
});
