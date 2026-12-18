import type { LanguageCode } from '../types/welfare';

export interface LanguageConfig {
  code: LanguageCode;
  name: string;
  nativeName: string;
  bcp47: string;
  greeting: string;
  micPrompt: string;
  listeningLabel: string;
  placeholder: string;
  speakReplyLabel: string;
  uploadPrompt: string;
  eligibleHeading: string;
  checklistHeading: string;
  draftButtonLabel: string;
}

export const LANGUAGES: Record<LanguageCode, LanguageConfig> = {
  hi: {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    bcp47: 'hi-IN',
    greeting:
      'नमस्ते! मैं जनसेतु AI हूँ। अपनी भाषा में बोलें या अपने राशन कार्ड, आय प्रमाण पत्र या सरकारी नोटिस की फोटो अपलोड करें — मैं तुरंत बताऊँगा कि आप किन सरकारी योजनाओं के पात्र हैं।',
    micPrompt: 'बोलने के लिए माइक दबाएँ',
    listeningLabel: 'सुन रहा हूँ... अब बोलें',
    placeholder: 'यहाँ बोलें या लिखें (जैसे: मैं यूपी का छोटा किसान हूँ, मेरी सालाना आय 80,000 रुपये है)...',
    speakReplyLabel: 'सुनें',
    uploadPrompt: 'राशन कार्ड / प्रमाण पत्र की फोटो डालें',
    eligibleHeading: 'आपके लिए पात्र सरकारी योजनाएँ',
    checklistHeading: 'जरूरी दस्तावेज़ों की सूची',
    draftButtonLabel: 'भरा हुआ आवेदन पत्र देखें',
  },
  en: {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    bcp47: 'en-IN',
    greeting:
      'Namaste! I am JanSetu AI. Speak in your own language or upload a photo of your ration card, income certificate, or notice — I will check your welfare scheme eligibility in seconds.',
    micPrompt: 'Tap Mic to Speak',
    listeningLabel: 'Listening... speak naturally',
    placeholder: 'Speak or type your situation (e.g., I am a farmer in UP earning ₹85,000/year with a BPL card)...',
    speakReplyLabel: 'Listen',
    uploadPrompt: 'Upload Ration Card / Certificate Photo',
    eligibleHeading: 'Eligible Welfare Schemes for You',
    checklistHeading: 'Personalized Document Checklist',
    draftButtonLabel: 'View Pre-filled Application Draft',
  },
  ta: {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    bcp47: 'ta-IN',
    greeting:
      'வணக்கம்! நான் ஜன்சேது AI. உங்கள் தாய்மொழியில் பேசுங்கள் அல்லது ரேஷன் கார்டு, வருமான சான்றிதழ் புகைப்படத்தை பதிவேற்றுங்கள் — உங்களுக்கு தகுதியான அரசு திட்டங்களை உடனே சொல்கிறேன்.',
    micPrompt: 'பேச மைக்கை அழுத்தவும்',
    listeningLabel: 'கேட்கிறேன்... இப்போது பேசுங்கள்',
    placeholder: 'உங்கள் விவரங்களைப் பேசவும் அல்லது தட்டச்சு செய்யவும்...',
    speakReplyLabel: 'கேளுங்கள்',
    uploadPrompt: 'ரேஷன் கார்டு / சான்றிதழ் புகைப்படம்',
    eligibleHeading: 'உங்களுக்குத் தகுதியான அரசுத் திட்டங்கள்',
    checklistHeading: 'தேவையான ஆவணங்களின் பட்டியல்',
    draftButtonLabel: 'பூர்த்தி செய்யப்பட்ட விண்ணப்பம்',
  },
  bn: {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    bcp47: 'bn-IN',
    greeting:
      'নমস্কার! আমি জনসেতু AI। আপনার নিজের ভাষায় বলুন অথবা রেশন কার্ড, আয়ের শংসাপত্র বা নোটিশের ছবি আপলোড করুন — আমি বলে দেব আপনি কোন কোন সরকারি প্রকল্পের সুবিধা পাবেন।',
    micPrompt: 'কথা বলতে মাইক চাপুন',
    listeningLabel: 'শুনছি... এখন বলুন',
    placeholder: 'আপনার কথা বলুন বা লিখুন...',
    speakReplyLabel: 'শুনুন',
    uploadPrompt: 'রেশন কার্ড / শংসাপত্রের ছবি দিন',
    eligibleHeading: 'আপনার জন্য যোগ্য সরকারি প্রকল্প',
    checklistHeading: 'প্রয়োজনীয় নথির তালিকা',
    draftButtonLabel: 'পূরণ করা আবেদনপত্র দেখুন',
  },
  mr: {
    code: 'mr',
    name: 'Marathi',
    nativeName: 'मराठी',
    bcp47: 'mr-IN',
    greeting:
      'नमस्कार! मी जनसेतू AI आहे. तुमच्या भाषेत बोला किंवा रेशन कार्ड, उत्पन्न दाखला किंवा सरकारी नोटीसचा फोटो अपलोड करा — तुम्ही कोणत्या योजनांसाठी पात्र आहात ते मी लगेच सांगेन.',
    micPrompt: 'बोलण्यासाठी माईक दाबा',
    listeningLabel: 'ऐकत आहे... आता बोला',
    placeholder: 'तुमची माहिती बोला किंवा टाइप करा...',
    speakReplyLabel: 'ऐका',
    uploadPrompt: 'रेशन कार्ड / दाखल्याचा फोटो अपलोड करा',
    eligibleHeading: 'तुमच्यासाठी पात्र सरकारी योजना',
    checklistHeading: 'आवश्यक कागदपत्रांची यादी',
    draftButtonLabel: 'भरलेला अर्ज पहा',
  },
  te: {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    bcp47: 'te-IN',
    greeting:
      'నమస్కారం! నేను జనసేతు AI. మీ భాషలో మాట్లాడండి లేదా రేషన్ కార్డు, ఆదాయ ధృవీకరణ పత్రం ఫోటోను అప్‌లోడ్ చేయండి — మీరు ఏ ప్రభుత్వ పథకాలకు అర్హులో వెంటనే చెబుతాను.',
    micPrompt: 'మాట్లాడటానికి మైక్ నొక్కండి',
    listeningLabel: 'వింటున్నాను... ఇప్పుడు మాట్లాడండి',
    placeholder: 'మీ వివరాలు మాట్లాడండి లేదా టైప్ చేయండి...',
    speakReplyLabel: 'వినండి',
    uploadPrompt: 'రేషన్ కార్డు / సర్టిఫికేట్ ఫోటో',
    eligibleHeading: 'మీకు అర్హమైన ప్రభుత్వ పథకాలు',
    checklistHeading: 'అవసరమైన పత్రాల జాబితా',
    draftButtonLabel: 'పూరించిన దరఖాస్తు చూడండి',
  },
};

export const LANGUAGE_LIST: LanguageConfig[] = Object.values(LANGUAGES);
