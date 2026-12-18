export type LanguageCode = 'hi' | 'ta' | 'bn' | 'mr' | 'te' | 'en';

export type SchemeCategory =
  | 'Healthcare'
  | 'Agriculture'
  | 'Education'
  | 'Housing'
  | 'Women & Child'
  | 'Financial & Pension';

export interface LocalizedText {
  en: string;
  hi: string;
  ta: string;
  bn: string;
  mr: string;
  te: string;
}

export interface EligibilityRules {
  maxAnnualIncome?: number; // INR per year
  minAge?: number;
  maxAge?: number;
  gender?: 'all' | 'female' | 'male';
  occupations?: string[]; // empty/undefined = any
  rationCardTypes?: ('AAY' | 'BPL' | 'PHH' | 'APL' | 'ANY')[];
  states?: string[]; // ['ALL'] or specific states
  requiresStudent?: boolean;
  requiresFarmer?: boolean;
  maxLandAcres?: number;
  requiresRuralOrUrban?: 'all' | 'rural' | 'urban';
  bplOrLowIncomePreferred?: boolean;
}

export interface WelfareScheme {
  id: string;
  code: string;
  name: LocalizedText;
  shortBenefit: LocalizedText;
  plainExplanation: LocalizedText;
  category: SchemeCategory;
  level: 'Central' | 'State';
  stateName?: string;
  ministry: string;
  benefitAmount: string;
  rules: EligibilityRules;
  requiredDocuments: {
    id: string;
    label: LocalizedText;
  }[];
  applicationSteps: LocalizedText[];
  officialPortal: string;
  helpline: string;
}

export interface CitizenProfile {
  fullName?: string;
  age?: number;
  gender?: 'male' | 'female' | 'other';
  state?: string;
  district?: string;
  areaType?: 'rural' | 'urban';
  occupation?: 'farmer' | 'student' | 'daily_wage' | 'homemaker' | 'small_business' | 'unemployed' | 'senior_citizen' | 'salaried';
  annualIncome?: number;
  rationCardType?: 'AAY' | 'BPL' | 'PHH' | 'APL' | 'none';
  rationCardNumber?: string;
  landAcres?: number;
  category?: 'General' | 'OBC' | 'SC' | 'ST' | 'EWS';
  isPregnantOrLactating?: boolean;
  hasGirlChild?: boolean;
  hasBankAccount?: boolean;
  hasAadhaar?: boolean;
  uploadedDocuments: UploadedDocumentRecord[];
  rawSummary?: string;
}

export interface UploadedDocumentRecord {
  id: string;
  fileName: string;
  docType: 'Ration Card' | 'Income Certificate' | 'Land Record' | 'Aadhaar / ID' | 'School / Notice' | 'Other';
  extractedFields: Record<string, string | number | boolean>;
  summary: string;
  previewUrl?: string;
  timestamp: number;
}

export interface SchemeMatchResult {
  scheme: WelfareScheme;
  status: 'eligible' | 'likely' | 'partial';
  score: number; // 0-100
  matchedReasons: string[];
  missingOrCheckItems: string[];
  documentChecklist: {
    id: string;
    label: string;
    status: 'verified' | 'needed';
  }[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language: LanguageCode;
  timestamp: number;
  attachmentName?: string;
  attachmentPreview?: string;
  extractedTags?: string[];
  matchedSchemeCount?: number;
}
