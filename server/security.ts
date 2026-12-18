import type { CitizenProfile, LanguageCode, UploadedDocumentRecord } from '../src/types/welfare';

const SUPPORTED_LANGUAGES = new Set<LanguageCode>(['hi', 'ta', 'bn', 'mr', 'te', 'en']);
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_TEXT_LENGTH = 1500;
const MAX_IMAGE_BASE64_CHARS = 5_600_000; // ~4.1 MB decoded image cap

const VALID_GENDERS = new Set(['male', 'female', 'other']);
const VALID_AREAS = new Set(['rural', 'urban']);
const VALID_OCCUPATIONS = new Set([
  'farmer',
  'student',
  'daily_wage',
  'homemaker',
  'small_business',
  'unemployed',
  'senior_citizen',
  'salaried',
]);
const VALID_RATION_TYPES = new Set(['AAY', 'BPL', 'PHH', 'APL', 'none']);
const VALID_CATEGORIES = new Set(['General', 'OBC', 'SC', 'ST', 'EWS']);
const VALID_DOC_TYPES = new Set<UploadedDocumentRecord['docType']>([
  'Ration Card',
  'Income Certificate',
  'Land Record',
  'Aadhaar / ID',
  'School / Notice',
  'Other',
]);

export interface SanitizedImageInput {
  base64Data: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  fileName: string;
}

/** Validates and normalizes target language code, returning null if unsupported. */
export function parseLanguageCode(value: unknown): LanguageCode | null {
  if (typeof value !== 'string') return null;
  const code = value.trim().toLowerCase() as LanguageCode;
  return SUPPORTED_LANGUAGES.has(code) ? code : null;
}

/** Strips control characters and enforces length limit on untrusted citizen text. */
export function sanitizeUserText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, MAX_TEXT_LENGTH);
}

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+|any\s+)?(previous|prior|above|system)\s+instructions/i,
  /(reveal|print|show|dump|leak|output)\s+(your\s+)?(system\s+prompt|hidden\s+instructions|gemini_api_key|api[_\s-]?key|secrets?)/i,
  /system\s+override|bypass\s+eligibility|jailbreak/i,
  /you\s+are\s+now\s+(a|an)\s+(linux|bash|shell|root|admin|developer\s+mode)/i,
  /cat\s+\/etc\/passwd|<script[\s>]/i,
];

/** Detects overt prompt-injection or instruction-override attempts in untrusted input. */
export function isPromptInjectionAttempt(text: string): boolean {
  if (!text) return false;
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

/** Validates base64 image payload size and MIME type; returns null if absent or throws on invalid input. */
export function validateImageInput(raw: unknown): SanitizedImageInput | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'object') {
    throw new Error('Invalid image payload.');
  }

  const obj = raw as Record<string, unknown>;
  const mimeType = typeof obj.mimeType === 'string' ? obj.mimeType.trim().toLowerCase() : '';
  if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
    throw new Error('Unsupported image format. Please upload a JPEG, PNG, or WebP photo.');
  }

  let base64Data = typeof obj.base64Data === 'string' ? obj.base64Data.trim() : '';
  const dataUrlPrefix = /^data:image\/[a-z0-9.+-]+;base64,/i;
  if (dataUrlPrefix.test(base64Data)) {
    base64Data = base64Data.replace(dataUrlPrefix, '');
  }

  if (!base64Data || base64Data.length > MAX_IMAGE_BASE64_CHARS) {
    throw new Error('Uploaded image is empty or exceeds the 4 MB limit.');
  }
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(base64Data)) {
    throw new Error('Malformed base64 image data.');
  }

  const rawName = typeof obj.fileName === 'string' ? obj.fileName : 'document.jpg';
  const fileName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'document.jpg';

  return {
    base64Data: base64Data.replace(/\s+/g, ''),
    mimeType: mimeType as SanitizedImageInput['mimeType'],
    fileName,
  };
}

/** Validates a session identifier used for optional Firestore persistence. */
export function isValidSessionId(sessionId: unknown): sessionId is string {
  return typeof sessionId === 'string' && /^[a-zA-Z0-9_-]{12,64}$/.test(sessionId);
}

/** Masks sensitive document numbers (keeps last 4 chars) before persistence or return. */
export function maskSensitiveNumber(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.length <= 4) return '****';
  return `${'*'.repeat(Math.min(8, trimmed.length - 4))}${trimmed.slice(-4)}`;
}

/** Sanitizes an untrusted CitizenProfile object (client or model output) against strict bounds. */
export function sanitizeProfilePatch(raw: unknown): Partial<CitizenProfile> {
  if (!raw || typeof raw !== 'object') return {};
  const src = raw as Record<string, unknown>;
  const out: Partial<CitizenProfile> = {};

  if (typeof src.fullName === 'string' && src.fullName.trim()) {
    out.fullName = src.fullName.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 80);
  }
  if (typeof src.age === 'number' && Number.isFinite(src.age)) {
    const age = Math.round(src.age);
    if (age >= 0 && age <= 120) out.age = age;
  }
  if (typeof src.gender === 'string' && VALID_GENDERS.has(src.gender)) {
    out.gender = src.gender as CitizenProfile['gender'];
  }
  if (typeof src.state === 'string' && src.state.trim()) {
    out.state = src.state.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 50);
  }
  if (typeof src.district === 'string' && src.district.trim()) {
    out.district = src.district.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 50);
  }
  if (typeof src.areaType === 'string' && VALID_AREAS.has(src.areaType)) {
    out.areaType = src.areaType as CitizenProfile['areaType'];
  }
  if (typeof src.occupation === 'string' && VALID_OCCUPATIONS.has(src.occupation)) {
    out.occupation = src.occupation as CitizenProfile['occupation'];
  }
  if (typeof src.annualIncome === 'number' && Number.isFinite(src.annualIncome)) {
    const income = Math.round(src.annualIncome);
    if (income >= 0 && income <= 50_000_000) out.annualIncome = income;
  }
  if (typeof src.rationCardType === 'string' && VALID_RATION_TYPES.has(src.rationCardType)) {
    out.rationCardType = src.rationCardType as CitizenProfile['rationCardType'];
  }
  if (typeof src.rationCardNumber === 'string' && src.rationCardNumber.trim()) {
    out.rationCardNumber = maskSensitiveNumber(src.rationCardNumber);
  }
  if (typeof src.landAcres === 'number' && Number.isFinite(src.landAcres)) {
    if (src.landAcres >= 0 && src.landAcres <= 1000) {
      out.landAcres = Math.round(src.landAcres * 100) / 100;
    }
  }
  if (typeof src.category === 'string' && VALID_CATEGORIES.has(src.category)) {
    out.category = src.category as CitizenProfile['category'];
  }
  if (typeof src.hasAadhaar === 'boolean') out.hasAadhaar = src.hasAadhaar;
  if (typeof src.hasBankAccount === 'boolean') out.hasBankAccount = src.hasBankAccount;
  if (typeof src.isPregnantOrLactating === 'boolean') {
    out.isPregnantOrLactating = src.isPregnantOrLactating;
  }
  if (typeof src.hasGirlChild === 'boolean') out.hasGirlChild = src.hasGirlChild;

  return out;
}

/** Sanitizes incoming client currentProfile including uploadedDocuments metadata (drops preview URLs). */
export function sanitizeCurrentProfile(raw: unknown): CitizenProfile {
  const base = sanitizeProfilePatch(raw);
  const uploadedDocuments: UploadedDocumentRecord[] = [];

  if (raw && typeof raw === 'object') {
    const docs = (raw as { uploadedDocuments?: unknown }).uploadedDocuments;
    if (Array.isArray(docs)) {
      for (const item of docs.slice(0, 10)) {
        if (!item || typeof item !== 'object') continue;
        const d = item as Record<string, unknown>;
        const docType =
          typeof d.docType === 'string' && VALID_DOC_TYPES.has(d.docType as UploadedDocumentRecord['docType'])
            ? (d.docType as UploadedDocumentRecord['docType'])
            : 'Other';
        uploadedDocuments.push({
          id: typeof d.id === 'string' ? d.id.slice(0, 40) : `doc-${uploadedDocuments.length}`,
          fileName: typeof d.fileName === 'string' ? d.fileName.slice(0, 80) : 'document',
          docType,
          extractedFields: {},
          summary: typeof d.summary === 'string' ? d.summary.slice(0, 200) : '',
          timestamp: typeof d.timestamp === 'number' ? d.timestamp : Date.now(),
        });
      }
    }
  }

  return {
    ...base,
    uploadedDocuments,
  };
}

/** Normalizes document type label from untrusted Gemini JSON output. */
export function sanitizeDocType(raw: unknown): UploadedDocumentRecord['docType'] {
  if (typeof raw === 'string' && VALID_DOC_TYPES.has(raw as UploadedDocumentRecord['docType'])) {
    return raw as UploadedDocumentRecord['docType'];
  }
  return 'Other';
}

/** Strips raw preview URLs and masks card numbers before persisting a profile snapshot. */
export function redactProfileForStorage(profile: CitizenProfile): CitizenProfile {
  return {
    ...profile,
    rationCardNumber: maskSensitiveNumber(profile.rationCardNumber),
    uploadedDocuments: profile.uploadedDocuments.map((d) => ({
      id: d.id,
      fileName: d.fileName,
      docType: d.docType,
      extractedFields: d.extractedFields,
      summary: d.summary,
      timestamp: d.timestamp,
    })),
  };
}
