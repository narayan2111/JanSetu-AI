import { useRef, useState } from 'react';
import {
  Camera,
  FileImage,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { LANGUAGES } from '../data/languages';
import { SAMPLE_DOCUMENTS, renderSampleDocumentToPng, type SampleDocDefinition } from '../data/sampleDocs';
import type { ChatMessage, LanguageCode } from '../types/welfare';

interface VoiceAssistantPanelProps {
  language: LanguageCode;
  messages: ChatMessage[];
  isListening: boolean;
  interimTranscript: string;
  voiceError: string | null;
  isProcessing: boolean;
  isSpeaking: boolean;
  onToggleListening: () => void;
  onSendMessage: (
    text: string,
    image?: { base64Data: string; mimeType: string; fileName: string; previewUrl: string }
  ) => void;
  onSpeakMessage: (text: string) => void;
  onStopSpeaking: () => void;
}

const QUICK_SCENARIOS: Record<LanguageCode, { label: string; prompt: string }[]> = {
  hi: [
    {
      label: '🌾 यूपी किसान (BPL)',
      prompt: 'मैं उत्तर प्रदेश का छोटा किसान हूँ, मेरी उम्र 42 साल है, सालाना आय 75,000 रुपये और बीपीएल राशन कार्ड है।',
    },
    {
      label: '🎓 कॉलेज छात्रा',
      prompt: 'मैं 19 साल की कॉलेज छात्रा हूँ, मेरे परिवार की सालाना आय 1 लाख रुपये है, मुझे छात्रवृत्ति चाहिए।',
    },
    {
      label: '🤰 ग्रामीण महिला / घर',
      prompt: 'मैं 27 साल की महिला हूँ, सालाना आय 1,20,000 रुपये है, मेरे पास बीपीएल राशन कार्ड है और पक्का घर नहीं है।',
    },
  ],
  en: [
    {
      label: '🌾 Small Farmer (UP)',
      prompt: 'I am a 42-year-old small farmer in Uttar Pradesh earning ₹75,000/year with 1.5 acres and a BPL ration card.',
    },
    {
      label: '🎓 College Girl Student',
      prompt: 'I am a 19-year-old female college student in Tamil Nadu. My family annual income is ₹1,10,000.',
    },
    {
      label: '🏠 Rural Worker Family',
      prompt: 'I am a 34-year-old daily wage worker in Maharashtra earning ₹1,20,000/year with a BPL card and kutcha house.',
    },
  ],
  ta: [
    {
      label: '🎓 கல்லூரி மாணவி',
      prompt: 'நான் தமிழ்நாட்டில் 19 வயது கல்லூரி மாணவி, எங்கள் குடும்ப ஆண்டு வருமானம் 1,10,000 ரூபாய்.',
    },
    {
      label: '🌾 சிறு விவசாயி',
      prompt: 'நான் 42 வயது விவசாயி, ஆண்டு வருமானம் 80,000 ரூபாய், BPL ரேஷன் கார்டு உள்ளது.',
    },
  ],
  bn: [
    {
      label: '🌾 ক্ষুদ্র কৃষক',
      prompt: 'আমি পশ্চিমবঙ্গের ৪২ বছরের কৃষক, বার্ষিক আয় ৮০,০০০ টাকা এবং BPL রেশন কার্ড আছে।',
    },
    {
      label: '🎓 কলেজ ছাত্রী',
      prompt: 'আমি ১৯ বছরের কলেজ ছাত্রী, পরিবারের বার্ষিক আয় ১,০০,০০০ টাকা।',
    },
  ],
  mr: [
    {
      label: '🌾 शेतकरी (महाराष्ट्र)',
      prompt: 'मी महाराष्ट्रातील ३८ वर्षांचा शेतकरी आहे, वार्षिक उत्पन्न ९०,००० रुपये आणि १.८ एकर जमीन आहे.',
    },
    {
      label: '👩 महिला सहाय्य',
      prompt: 'मी २८ वर्षांची महिला आहे, आमचे वार्षिक उत्पन्न १,२०,००० रुपये आहे आणि रेशन कार्ड आहे.',
    },
  ],
  te: [
    {
      label: '🌾 చిన్న రైతు',
      prompt: 'నేను 42 ఏళ్ల చిన్న రైతును, నా వార్షిక ఆదాయం 80,000 రూపాయలు, BPL రేషన్ కార్డు ఉంది.',
    },
    {
      label: '🎓 కళాశాల విద్యార్థిని',
      prompt: 'నేను 19 ఏళ్ల కళాశాల విద్యార్థినిని, కుటుంబ వార్షిక ఆదాయం 1,10,000 రూపాయలు.',
    },
  ],
};

export function VoiceAssistantPanel({
  language,
  messages,
  isListening,
  interimTranscript,
  voiceError,
  isProcessing,
  isSpeaking,
  onToggleListening,
  onSendMessage,
  onSpeakMessage,
  onStopSpeaking,
}: VoiceAssistantPanelProps) {
  const [draftInput, setDraftInput] = useState('');
  const [pendingImage, setPendingImage] = useState<{
    base64Data: string;
    mimeType: string;
    fileName: string;
    previewUrl: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const langCfg = LANGUAGES[language];
  const scenarios = QUICK_SCENARIOS[language] || QUICK_SCENARIOS.en;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const base64Data = dataUrl.split(',')[1] || '';
      setPendingImage({
        base64Data,
        mimeType: file.type || 'image/jpeg',
        fileName: file.name,
        previewUrl: dataUrl,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleTriggerSampleDoc = (sample: SampleDocDefinition) => {
    const rendered = renderSampleDocumentToPng(sample);
    if (!rendered.base64Data) return;
    onSendMessage(`Please read this uploaded document: ${sample.title}`, {
      base64Data: rendered.base64Data,
      mimeType: rendered.mimeType,
      fileName: sample.fileName,
      previewUrl: rendered.previewUrl,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!draftInput.trim() && !pendingImage) || isProcessing) return;
    onSendMessage(draftInput.trim(), pendingImage || undefined);
    setDraftInput('');
    setPendingImage(null);
  };

  return (
    <section className="flex flex-col rounded-3xl border border-orange-200/80 bg-white shadow-sm overflow-hidden">
      {/* Voice-First Hero Controls */}
      <div className="bg-gradient-to-br from-[#162238] via-[#1E2F4D] to-[#273D63] p-5 text-white">
        <div className="flex flex-col items-center text-center sm:flex-row sm:items-center sm:justify-between sm:text-left gap-4">
          <div className="flex items-center gap-4">
            <div className="relative flex items-center justify-center">
              {isListening && (
                <span className="animate-pulse-ring absolute h-20 w-20 rounded-full bg-orange-400/50" />
              )}
              <button
                type="button"
                onClick={onToggleListening}
                disabled={isProcessing}
                className={`relative z-10 flex h-16 w-16 items-center justify-center rounded-full shadow-lg transition-transform active:scale-95 cursor-pointer ${
                  isListening
                    ? 'bg-red-500 hover:bg-red-600 text-white'
                    : 'bg-[#F97316] hover:bg-orange-500 text-white'
                }`}
                aria-label={isListening ? 'Stop voice recording' : 'Start voice recording'}
              >
                {isListening ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
              </button>
            </div>
            <div>
              <p className="text-base font-bold">
                {isListening ? langCfg.listeningLabel : langCfg.micPrompt}
              </p>
              <p className="text-xs text-slate-300 mt-0.5">
                Web Speech API ({langCfg.bcp47}) • Free, zero-billing voice
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isSpeaking && (
              <button
                type="button"
                onClick={onStopSpeaking}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white hover:bg-white/25 cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop Audio
              </button>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-600 transition cursor-pointer"
            >
              <Camera className="h-4 w-4" />
              <span>{langCfg.uploadPrompt}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </div>

        {/* Live transcript or voice notice */}
        {(interimTranscript || voiceError) && (
          <div className="mt-3 rounded-xl bg-white/10 px-3.5 py-2 text-xs">
            {interimTranscript && (
              <p className="text-orange-200 font-medium">“{interimTranscript}”</p>
            )}
            {voiceError && <p className="text-amber-200">{voiceError}</p>}
          </div>
        )}
      </div>

      {/* Quick Citizen Scenarios & Sample Document OCR Bar */}
      <div className="border-b border-slate-100 bg-orange-50/50 px-4 py-3 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
            Quick Voice Demos:
          </span>
          {scenarios.map((s) => (
            <button
              key={s.label}
              type="button"
              disabled={isProcessing}
              onClick={() => onSendMessage(s.prompt)}
              className="rounded-full border border-orange-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:border-orange-400 hover:bg-orange-50 transition cursor-pointer disabled:opacity-50"
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-emerald-800 mr-1">
            <FileImage className="h-3.5 w-3.5" />
            Sample Doc OCR:
          </span>
          {SAMPLE_DOCUMENTS.map((doc) => (
            <button
              key={doc.id}
              type="button"
              disabled={isProcessing}
              onClick={() => handleTriggerSampleDoc(doc)}
              className="rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition cursor-pointer disabled:opacity-50"
            >
              {doc.id === 'sample-bpl-ration'
                ? '🪪 BPL Ration Card'
                : doc.id === 'sample-student-income'
                  ? '📄 Income Certificate'
                  : '🌱 7/12 Land Extract'}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation Thread */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4 max-h-[430px] min-h-[290px] bg-[#FDFBF7]">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs ${
                  isUser
                    ? 'bg-[#162238] text-white rounded-br-sm'
                    : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                }`}
              >
                {msg.attachmentPreview && (
                  <div className="mb-2 overflow-hidden rounded-xl border border-white/20 bg-white">
                    <img
                      src={msg.attachmentPreview}
                      alt={msg.attachmentName || 'Uploaded document'}
                      className="max-h-40 w-full object-contain"
                    />
                    {msg.attachmentName && (
                      <p className="bg-slate-900/80 px-2.5 py-1 text-[11px] text-white">
                        📎 {msg.attachmentName}
                      </p>
                    )}
                  </div>
                )}

                <p className="whitespace-pre-wrap">{msg.text}</p>

                {msg.extractedTags && msg.extractedTags.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {msg.extractedTags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-full bg-orange-50 border border-orange-200 px-2 py-0.5 text-[11px] font-semibold text-orange-900"
                      >
                        <Sparkles className="h-2.5 w-2.5" />
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {!isUser && (
                  <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
                    <button
                      type="button"
                      onClick={() => onSpeakMessage(msg.text)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100 cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      {langCfg.speakReplyLabel}
                    </button>
                    {msg.matchedSchemeCount !== undefined && msg.matchedSchemeCount > 0 && (
                      <span className="text-[11px] font-bold text-emerald-700">
                        ✓ {msg.matchedSchemeCount} schemes matched
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isProcessing && (
          <div className="flex items-center gap-2 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-xs font-semibold text-orange-900 w-fit">
            <Loader2 className="h-4 w-4 animate-spin text-orange-600" />
            Reading details & checking central/state schemes...
          </div>
        )}
      </div>

      {/* Pending image preview + Text Composer */}
      <form onSubmit={handleSubmit} className="border-t border-slate-200 bg-white p-3">
        {pendingImage && (
          <div className="mb-2 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2">
            <div className="flex items-center gap-2.5">
              <img
                src={pendingImage.previewUrl}
                alt="Pending upload"
                className="h-10 w-14 rounded object-cover border border-emerald-300"
              />
              <div>
                <p className="text-xs font-bold text-emerald-950">{pendingImage.fileName}</p>
                <p className="text-[11px] text-emerald-700">Ready for Gemini 4 Hydrogen OCR</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPendingImage(null)}
              className="text-xs font-semibold text-slate-500 hover:text-red-600 cursor-pointer"
            >
              Remove
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draftInput}
            onChange={(e) => setDraftInput(e.target.value)}
            placeholder={langCfg.placeholder}
            className="flex-1 rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={isProcessing || (!draftInput.trim() && !pendingImage)}
            className="inline-flex h-11 items-center gap-1.5 rounded-2xl bg-[#E06D1B] px-4 text-sm font-bold text-white shadow-xs hover:bg-orange-600 disabled:opacity-40 transition cursor-pointer"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </form>
    </section>
  );
}
