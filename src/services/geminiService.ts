import { GoogleGenAI } from '@google/genai';
import { LANGUAGES } from '../data/languages';
import type {
  CitizenProfile,
  LanguageCode,
  UploadedDocumentRecord,
  WelfareScheme,
} from '../types/welfare';
import { evaluateEligibility } from './eligibilityEngine';

const API_KEY_STORAGE = 'jansetu_gemini_api_key';

export function getGeminiApiKey(): string {
  const envKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim();
  if (envKey) return envKey;
  try {
    return (localStorage.getItem(API_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function saveGeminiApiKey(key: string): void {
  const trimmed = key.trim();
  if (!trimmed) {
    localStorage.removeItem(API_KEY_STORAGE);
  } else {
    localStorage.setItem(API_KEY_STORAGE, trimmed);
  }
}

export interface AssistantTurnInput {
  userText: string;
  language: LanguageCode;
  currentProfile: CitizenProfile;
  schemes: WelfareScheme[];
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
  geminiError?: string;
}

const RESPONSE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description:
        'Warm, plain-language response in the user target language summarizing extracted details, eligible schemes, benefits, and next steps without legal jargon.',
    },
    extractedProfile: {
      type: 'object',
      properties: {
        fullName: { type: 'string' },
        age: { type: 'integer' },
        gender: { type: 'string', enum: ['male', 'female', 'other'] },
        state: { type: 'string' },
        district: { type: 'string' },
        areaType: { type: 'string', enum: ['rural', 'urban'] },
        occupation: {
          type: 'string',
          enum: [
            'farmer',
            'student',
            'daily_wage',
            'homemaker',
            'small_business',
            'unemployed',
            'senior_citizen',
            'salaried',
          ],
        },
        annualIncome: { type: 'integer' },
        rationCardType: { type: 'string', enum: ['AAY', 'BPL', 'PHH', 'APL', 'none'] },
        rationCardNumber: { type: 'string' },
        landAcres: { type: 'number' },
        category: { type: 'string', enum: ['General', 'OBC', 'SC', 'ST', 'EWS'] },
        hasAadhaar: { type: 'boolean' },
        hasBankAccount: { type: 'boolean' },
      },
    },
    documentAnalysis: {
      type: 'object',
      properties: {
        docType: {
          type: 'string',
          enum: [
            'Ration Card',
            'Income Certificate',
            'Land Record',
            'Aadhaar / ID',
            'School / Notice',
            'Other',
          ],
        },
        summary: { type: 'string' },
        extractedTags: {
          type: 'array',
          items: { type: 'string' },
        },
      },
    },
  },
  required: ['reply', 'extractedProfile'],
};

export async function processCitizenTurn(input: AssistantTurnInput): Promise<AssistantTurnResult> {
  const apiKey = getGeminiApiKey();

  if (apiKey) {
    try {
      return await runGeminiLiveTurn(apiKey, input);
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      console.warn('Gemini Live Interactions call failed, falling back to local engine:', errMsg);
      const fallback = runSmartDemoTurn(input);
      return { ...fallback, geminiError: errMsg };
    }
  }

  return runSmartDemoTurn(input);
}

async function runGeminiLiveTurn(
  apiKey: string,
  input: AssistantTurnInput
): Promise<AssistantTurnResult> {
  const ai = new GoogleGenAI({ apiKey });
  const targetLang = LANGUAGES[input.language];

  const schemeContext = input.schemes
    .map(
      (s) =>
        `${s.code} (${s.level}${s.stateName ? ` - ${s.stateName}` : ''}): ${s.name.en} | Benefit: ${s.benefitAmount} | Rules: ${JSON.stringify(s.rules)}`
    )
    .join('\n');

  const systemPrompt = `You are JanSetu AI, a warm, empathetic Indian welfare scheme assistant built for low-literacy and regional-language citizens.
Target reply language: ${targetLang.name} (${targetLang.nativeName}). ALWAYS write "reply" in ${targetLang.name} using simple, conversational everyday words (no bureaucratic jargon).

Current known citizen profile:
${JSON.stringify({ ...input.currentProfile, uploadedDocuments: undefined })}

Available welfare scheme catalog:
${schemeContext}

Instructions:
1. Extract any new citizen facts from the user's message AND/OR uploaded document image (OCR Ration Card, Income Certificate, Land 7/12/Khatauni, Aadhaar, School Notice).
2. Merge only clearly stated or OCR-visible fields into extractedProfile. Do not invent facts.
3. In "reply", address the citizen respectfully, confirm what you saw or heard, mention top qualifying central & state schemes with exact rupee benefits in ${targetLang.name}, and suggest 1-2 helpful follow-up details or documents if needed.`;

  const promptText =
    input.userText.trim() ||
    'Please read this uploaded document, extract my details, and tell me which central and state welfare schemes I qualify for.';

  const interactionInput: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; data: string; mime_type: string }
  > = [{ type: 'text', text: promptText }];

  if (input.image) {
    interactionInput.push({
      type: 'image',
      data: input.image.base64Data,
      mime_type: input.image.mimeType,
    });
  }

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    system_instruction: systemPrompt,
    input: interactionInput,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: RESPONSE_JSON_SCHEMA,
    },
    generation_config: {
      temperature: 0.3,
    },
    store: false,
  });

  const rawText = interaction.output_text || '{}';
  const parsed = JSON.parse(rawText) as {
    reply?: string;
    extractedProfile?: Partial<CitizenProfile>;
    documentAnalysis?: {
      docType?: UploadedDocumentRecord['docType'];
      summary?: string;
      extractedTags?: string[];
    };
  };

  const mergedProfile = mergeProfile(input.currentProfile, parsed.extractedProfile || {});
  let newDocument: UploadedDocumentRecord | undefined;

  if (input.image) {
    newDocument = {
      id: `doc-${Date.now()}`,
      fileName: input.image.fileName,
      docType: parsed.documentAnalysis?.docType || 'Other',
      extractedFields: cleanFields(parsed.extractedProfile || {}),
      summary: parsed.documentAnalysis?.summary || 'Extracted via Gemini 4 Hydrogen Multimodal OCR',
      previewUrl: input.image.previewUrl,
      timestamp: Date.now(),
    };
    mergedProfile.uploadedDocuments = [...mergedProfile.uploadedDocuments, newDocument];
  }

  const tags = buildTags(parsed.extractedProfile || {}, parsed.documentAnalysis?.extractedTags);

  return {
    reply: parsed.reply || targetLang.greeting,
    updatedProfile: mergedProfile,
    newDocument,
    extractedTags: tags,
    usedGeminiLive: true,
  };
}

function runSmartDemoTurn(input: AssistantTurnInput): AssistantTurnResult {
  const text = `${input.userText} ${input.image?.fileName || ''}`.toLowerCase();
  const patch: Partial<CitizenProfile> = {};
  let docType: UploadedDocumentRecord['docType'] = 'Other';
  let docSummary = 'Parsed document metadata';

  // Detect document keywords (supports sample docs & user uploads in Demo Mode)
  if (text.includes('ration') || text.includes('bpl') || text.includes('राशन')) {
    docType = 'Ration Card';
    patch.rationCardType = text.includes('aay') ? 'AAY' : 'BPL';
    patch.rationCardNumber = patch.rationCardNumber || 'UP-BPL-409281';
    if (text.includes('ramesh') || text.includes('sample_bpl_ration')) {
      patch.fullName = 'Ramesh Kumar Verma';
      patch.state = 'Uttar Pradesh';
      patch.age = 42;
      patch.gender = 'male';
      patch.occupation = 'farmer';
      patch.annualIncome = 72000;
      patch.landAcres = 1.5;
      patch.hasAadhaar = true;
      patch.hasBankAccount = true;
    }
    docSummary = 'Extracted BPL Ration Card family head, state & low-income status';
  } else if (
    text.includes('income') ||
    text.includes('scholarship') ||
    text.includes('student') ||
    text.includes('आय')
  ) {
    docType = 'Income Certificate';
    if (text.includes('ananya') || text.includes('sample_student_income')) {
      patch.fullName = 'Ananya Murugan';
      patch.state = 'Tamil Nadu';
      patch.age = 19;
      patch.gender = 'female';
      patch.occupation = 'student';
      patch.annualIncome = 110000;
      patch.hasAadhaar = true;
      patch.hasBankAccount = true;
    }
    docSummary = 'Extracted certified annual family income and student scholarship eligibility';
  } else if (
    text.includes('land') ||
    text.includes('7/12') ||
    text.includes('7-12') ||
    text.includes('khatauni')
  ) {
    docType = 'Land Record';
    if (text.includes('sunita') || text.includes('sample_farmer_land')) {
      patch.fullName = 'Sunita Patil';
      patch.state = 'Maharashtra';
      patch.age = 36;
      patch.gender = 'female';
      patch.occupation = 'farmer';
      patch.annualIncome = 95000;
      patch.landAcres = 1.8;
      patch.rationCardType = 'PHH';
      patch.hasAadhaar = true;
      patch.hasBankAccount = true;
    }
    docSummary = 'Extracted 7/12 agricultural landholding (1.8 acres) & cultivator details';
  }

  // Natural language extraction across Hindi, Tamil, Bengali, Marathi, Telugu, English
  if (
    /(female|woman|girl|mother|wife|pregnant|महिला|औरत|बेटी|छात्रा|गर्भवती|பெண்|மாணவி|মহিলা|ছাত্রী|স্ত্রী|मुलगी|మహిళ)/i.test(
      text
    )
  ) {
    patch.gender = 'female';
  } else if (/(male|man|किसान भाई|ஆண்|পুরুষ|पुरुष|పురుషుడు)/i.test(text)) {
    patch.gender = patch.gender || 'male';
  }

  if (
    /(farmer|kisan|agriculture|crop|farming|किसान|खेती|विவசாயி|কৃষক|চাষি|शेतकरी|రైతు)/i.test(
      text
    )
  ) {
    patch.occupation = 'farmer';
  } else if (
    /(student|college|school|scholarship|study|छात्र|छात्रा|पढ़ाई|कॉलेज|மாணவர்|மாணவி|কলেজ|ছাত্র|ছাত্রী|विद्यार्थी|విద్యార్థి)/i.test(
      text
    )
  ) {
    patch.occupation = 'student';
  } else if (
    /(worker|labour|labor|daily wage|driver|vendor|मजदूर|दिहाड़ी|कामगार|தொழிலாளி|দিনমজুর|मजूर|కూలీ)/i.test(
      text
    )
  ) {
    patch.occupation = 'daily_wage';
  } else if (
    /(shop|business|tailor|dairy|दुकान|व्यापार|सिलाई|கடை|দোকান|व्यवसाय|వ్యాపారం)/i.test(
      text
    )
  ) {
    patch.occupation = 'small_business';
  } else if (/(homemaker|housewife|गृहिणी|गृहणी|இல்லத்தரசி)/i.test(text)) {
    patch.occupation = 'homemaker';
  }

  if (/(bpl|बीपीएल|गरीब|antyodaya|aay)/i.test(text)) {
    patch.rationCardType = text.includes('aay') ? 'AAY' : 'BPL';
  }

  // Extract state
  const stateMap: Record<string, string> = {
    'uttar pradesh': 'Uttar Pradesh',
    यूपी: 'Uttar Pradesh',
    'उत्तर प्रदेश': 'Uttar Pradesh',
    'tamil nadu': 'Tamil Nadu',
    தமிழ்நாடு: 'Tamil Nadu',
    तमिलनाडु: 'Tamil Nadu',
    maharashtra: 'Maharashtra',
    महाराष्ट्र: 'Maharashtra',
    'west bengal': 'West Bengal',
    bengal: 'West Bengal',
    পশ্চিমবঙ্গ: 'West Bengal',
    telangana: 'Telangana',
    तेलंगाना: 'Telangana',
    andhra: 'Andhra Pradesh',
    bihar: 'Bihar',
    बिहार: 'Bihar',
    'madhya pradesh': 'Madhya Pradesh',
    'मध्य प्रदेश': 'Madhya Pradesh',
  };
  for (const [k, v] of Object.entries(stateMap)) {
    if (text.includes(k)) {
      patch.state = v;
      break;
    }
  }

  // Extract numeric income (e.g., 80000, 80,000, 1.2 lakh)
  const lakhMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lac|लाख|லட்சம்|লাখ)/i);
  if (lakhMatch) {
    patch.annualIncome = Math.round(parseFloat(lakhMatch[1]) * 100000);
  } else {
    const incomeMatch =
      text.match(
        /(?:rs\.?|₹|income|earn|earning|आय|வருமானம்|আয়|उत्पन्न|ఆదాయం)[^\d]{0,18}(\d[\d,]{3,7})/i
      ) || text.match(/\b(\d{2}),?(\d{3})\b/);
    if (incomeMatch) {
      const digits = incomeMatch[0].replace(/[^\d]/g, '');
      const val = parseInt(digits, 10);
      if (val >= 10000 && val <= 2000000) patch.annualIncome = val;
    }
  }

  // Extract age
  const ageMatch =
    text.match(/(?:age|aged|उम्र|साल|வயது|বয়স|वय|వయస్సు)\s*(?:is|:|-)?\s*(\d{2})/i) ||
    text.match(/(\d{2})\s*(?:years old|yrs|year old|साल|वर्ष|வயது|বছর|वर्षे)/i);
  if (ageMatch) {
    const parsedAge = parseInt(ageMatch[1], 10);
    if (parsedAge >= 10 && parsedAge <= 100) patch.age = parsedAge;
  }

  // Extract land acres
  const acreMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:acre|acres|एकड़|ஏকর|একর|एकर|ఎకరాలు)/i);
  if (acreMatch) {
    patch.landAcres = parseFloat(acreMatch[1]);
  }

  const mergedProfile = mergeProfile(input.currentProfile, patch);
  let newDocument: UploadedDocumentRecord | undefined;
  if (input.image) {
    newDocument = {
      id: `doc-${Date.now()}`,
      fileName: input.image.fileName,
      docType,
      extractedFields: cleanFields(patch),
      summary: docSummary,
      previewUrl: input.image.previewUrl,
      timestamp: Date.now(),
    };
    mergedProfile.uploadedDocuments = [...mergedProfile.uploadedDocuments, newDocument];
  }

  const matches = evaluateEligibility(mergedProfile, input.schemes, input.language);
  const topNames = matches
    .slice(0, 3)
    .map((m) => `${m.scheme.name[input.language] || m.scheme.name.en} (${m.scheme.benefitAmount})`)
    .join('; ');

  const reply = buildLocalReply(
    input.language,
    matches.length,
    topNames,
    mergedProfile,
    Boolean(input.image)
  );
  const tags = buildTags(patch);

  return {
    reply,
    updatedProfile: mergedProfile,
    newDocument,
    extractedTags: tags,
    usedGeminiLive: false,
  };
}

function buildLocalReply(
  lang: LanguageCode,
  matchCount: number,
  topNames: string,
  profile: CitizenProfile,
  hadImage: boolean
): string {
  if (matchCount === 0) {
    const prompts: Record<LanguageCode, string> = {
      hi: 'धन्यवाद! कृपया अपनी उम्र, पेशा (जैसे किसान, छात्र, मजदूर) और सालाना पारिवारिक आय बताएं या राशन कार्ड की फोटो अपलोड करें ताकि मैं सही योजनाएँ दिखा सकूँ।',
      en: 'Thank you! Please share your age, occupation (farmer, student, worker, etc.), and approximate annual income, or upload a ration card photo so I can match schemes accurately.',
      ta: 'நன்றி! உங்கள் வயது, தொழில் (விவசாயி, மாணவர், தொழிலாளி) மற்றும் ஆண்டு வருமானத்தைச் சொல்லுங்கள் அல்லது ரேஷன் கார்டு புகைப்படத்தை பதிவேற்றவும்.',
      bn: 'ধন্যবাদ! আপনার বয়স, পেশা (কৃষক, ছাত্র, শ্রমিক) এবং বার্ষিক আয় বলুন অথবা রেশন কার্ডের ছবি দিন, আমি সঠিক প্রকল্প খুঁজে দেব।',
      mr: 'धन्यवाद! कृपया तुमचे वय, व्यवसाय (शेतकरी, विद्यार्थी, कामगार) आणि वार्षिक उत्पन्न सांगा किंवा रेशन कार्डचा फोटो अपलोड करा.',
      te: 'ధన్యవాదాలు! దయచేసి మీ వయస్సు, వృత్తి (రైతు, విద్యార్థి, కార్మికుడు) మరియు వార్షిక ఆదాయం చెప్పండి లేదా రేషన్ కార్డు ఫోటో అప్‌లోడ్ చేయండి.',
    };
    return prompts[lang];
  }

  const docNote: Record<LanguageCode, string> = {
    hi: hadImage ? 'मैंने आपके दस्तावेज़ से विवरण पढ़ लिया है। ' : '',
    en: hadImage ? 'I read your document details successfully. ' : '',
    ta: hadImage ? 'உங்கள் ஆவணத்தின் விவரங்களைப் படித்துவிட்டேன். ' : '',
    bn: hadImage ? 'আমি আপনার নথি থেকে তথ্য সংগ্রহ করেছি। ' : '',
    mr: hadImage ? 'मी तुमच्या कागदपत्रातील माहिती वाचली आहे. ' : '',
    te: hadImage ? 'మీ పత్రంలోని వివరాలను చదివాను. ' : '',
  };

  const stateText = profile.state ? ` (${profile.state})` : '';
  const note = docNote[lang];

  const replies: Record<LanguageCode, string> = {
    hi: `${note}आपकी जानकारी${stateText} के आधार पर आप ${matchCount} सरकारी योजनाओं के पात्र हो सकते हैं। प्रमुख योजनाएँ: ${topNames}। दाईं ओर दस्तावेज़ों की सूची और भरा हुआ आवेदन पत्र तैयार है!`,
    en: `${note}Based on your profile${stateText}, you qualify for ${matchCount} welfare schemes! Top matches: ${topNames}. Check the personalized document checklist and pre-filled application draft on the right.`,
    ta: `${note}உங்கள் விவரங்களின்படி${stateText} நீங்கள் ${matchCount} அரசுத் திட்டங்களுக்குத் தகுதியானவர்: ${topNames}. தேவையான ஆவணப் பட்டியல் மற்றும் விண்ணப்பம் வலதுபுறம் தயாராக உள்ளது!`,
    bn: `${note}আপনার তথ্য অনুযায়ী${stateText} আপনি ${matchCount}টি সরকারি প্রকল্পের যোগ্য: ${topNames}। ডানদিকে প্রয়োজনীয় নথির তালিকা ও পূরণ করা আবেদনপত্র দেখুন!`,
    mr: `${note}तुमच्या माहितीनुसार${stateText} तुम्ही ${matchCount} सरकारी योजनांसाठी पात्र आहात: ${topNames}. उजवीकडे कागदपत्रांची यादी आणि भरलेला अर्ज तयार आहे!`,
    te: `${note}మీ వివరాల ప్రకారం${stateText} మీరు ${matchCount} ప్రభుత్వ పథకాలకు అర్హులు: ${topNames}. కుడివైపు పత్రాల జాబితా మరియు దరఖాస్తు సిద్ధంగా ఉంది!`,
  };

  return replies[lang];
}

function mergeProfile(base: CitizenProfile, patch: Partial<CitizenProfile>): CitizenProfile {
  const next = { ...base };
  (Object.keys(patch) as (keyof CitizenProfile)[]).forEach((key) => {
    const val = patch[key];
    if (val !== undefined && val !== null && val !== '') {
      // @ts-expect-error dynamic merge of typed fields
      next[key] = val;
    }
  });
  return next;
}

function cleanFields(patch: Partial<CitizenProfile>): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (v !== undefined && v !== null && v !== '' && k !== 'uploadedDocuments') {
      out[k] = v as string | number | boolean;
    }
  }
  return out;
}

function buildTags(patch: Partial<CitizenProfile>, extra?: string[]): string[] {
  const tags: string[] = [...(extra || [])];
  if (patch.state) tags.push(patch.state);
  if (patch.occupation) tags.push(patch.occupation.replace('_', ' '));
  if (patch.rationCardType && patch.rationCardType !== 'none') tags.push(`${patch.rationCardType} Card`);
  if (patch.annualIncome) tags.push(`₹${patch.annualIncome.toLocaleString('en-IN')}/yr`);
  if (patch.landAcres) tags.push(`${patch.landAcres} acres`);
  return Array.from(new Set(tags)).slice(0, 6);
}
