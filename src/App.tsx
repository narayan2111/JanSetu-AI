import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApplicationDraftModal } from './components/ApplicationDraftModal';
import { EligibilityDashboard } from './components/EligibilityDashboard';
import { HeaderBar } from './components/HeaderBar';
import { SettingsModal } from './components/SettingsModal';
import { VoiceAssistantPanel } from './components/VoiceAssistantPanel';
import { LANGUAGES } from './data/languages';
import { WELFARE_SCHEMES } from './data/schemes';
import { evaluateEligibility } from './services/eligibilityEngine';
import { isDemoModeForced, processCitizenTurn } from './services/geminiService';
import {
  fetchBackendHealth,
  loadSchemes,
  type BackendHealthInfo,
} from './services/schemeRepository';
import {
  speakText,
  startVoiceRecognition,
  stopSpeaking,
} from './services/speechService';
import type {
  ChatMessage,
  CitizenProfile,
  LanguageCode,
  SchemeMatchResult,
  WelfareScheme,
} from './types/welfare';

function createInitialGreeting(lang: LanguageCode): ChatMessage {
  return {
    id: `msg-init-${Date.now()}`,
    role: 'assistant',
    text: LANGUAGES[lang].greeting,
    language: lang,
    timestamp: Date.now(),
  };
}

export function App() {
  const [language, setLanguage] = useState<LanguageCode>('hi');
  const [schemes, setSchemes] = useState<WelfareScheme[]>(WELFARE_SCHEMES);
  const [dbSource, setDbSource] = useState<'firestore' | 'local'>('local');
  const [backendHealth, setBackendHealth] = useState<BackendHealthInfo | null>(null);
  const [hasGeminiKey, setHasGeminiKey] = useState<boolean>(false);

  const [profile, setProfile] = useState<CitizenProfile>({ uploadedDocuments: [] });
  const [messages, setMessages] = useState<ChatMessage[]>(() => [createInitialGreeting('hi')]);

  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [selectedDraftMatch, setSelectedDraftMatch] = useState<SchemeMatchResult | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const stopRecognitionRef = useRef<(() => void) | null>(null);
  const sessionIdRef = useRef<string>(`jansetu-${Math.random().toString(36).slice(2, 14)}`);

  const refreshSchemesAndKeys = useCallback(async () => {
    const [health, schemeResult] = await Promise.all([fetchBackendHealth(), loadSchemes()]);
    setBackendHealth(health);
    setHasGeminiKey(Boolean(health?.geminiConfigured) && !isDemoModeForced());
    setSchemes(schemeResult.schemes);
    setDbSource(schemeResult.source);
  }, []);

  useEffect(() => {
    void refreshSchemesAndKeys();
  }, [refreshSchemesAndKeys]);

  const matches = useMemo(
    () => evaluateEligibility(profile, schemes, language),
    [profile, schemes, language]
  );

  const handleLanguageChange = (nextLang: LanguageCode) => {
    stopSpeaking();
    setLanguage(nextLang);
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].role === 'assistant') {
        return [createInitialGreeting(nextLang)];
      }
      return prev;
    });
  };

  const handleSpeak = useCallback(
    (text: string) => {
      speakText(text, language, setIsSpeaking);
    },
    [language]
  );

  const handleSendMessage = useCallback(
    async (
      text: string,
      image?: { base64Data: string; mimeType: string; fileName: string; previewUrl: string }
    ) => {
      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        text: text || (image ? `Uploaded document: ${image.fileName}` : ''),
        language,
        timestamp: Date.now(),
        attachmentName: image?.fileName,
        attachmentPreview: image?.previewUrl,
      };

      setMessages((prev) => [...prev, userMsg]);
      setIsProcessing(true);
      setVoiceError(null);

      try {
        const result = await processCitizenTurn({
          userText: text,
          language,
          currentProfile: profile,
          schemes,
          sessionId: sessionIdRef.current,
          image,
        });

        setProfile(result.updatedProfile);
        const updatedMatches = evaluateEligibility(result.updatedProfile, schemes, language);

        const assistantMsg: ChatMessage = {
          id: `asst-${Date.now()}`,
          role: 'assistant',
          text: result.reply,
          language,
          timestamp: Date.now(),
          extractedTags: result.extractedTags,
          matchedSchemeCount: updatedMatches.length,
        };

        setMessages((prev) => [...prev, assistantMsg]);

        if (autoSpeak) {
          speakText(result.reply, language, setIsSpeaking);
        }
      } finally {
        setIsProcessing(false);
      }
    },
    [autoSpeak, language, profile, schemes]
  );

  const handleToggleListening = () => {
    if (isListening) {
      stopRecognitionRef.current?.();
      setIsListening(false);
      return;
    }

    stopSpeaking();
    setVoiceError(null);
    setInterimTranscript('');
    setIsListening(true);

    stopRecognitionRef.current = startVoiceRecognition(language, {
      onInterim: (txt) => setInterimTranscript(txt),
      onFinal: (finalTxt) => {
        setInterimTranscript('');
        void handleSendMessage(finalTxt);
      },
      onError: (err) => setVoiceError(err),
      onEnd: () => setIsListening(false),
    });
  };

  const handleResetSession = () => {
    stopSpeaking();
    stopRecognitionRef.current?.();
    setIsListening(false);
    setInterimTranscript('');
    setVoiceError(null);
    setProfile({ uploadedDocuments: [] });
    setMessages([createInitialGreeting(language)]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2]">
      <HeaderBar
        language={language}
        onLanguageChange={handleLanguageChange}
        autoSpeak={autoSpeak}
        onToggleAutoSpeak={() => {
          if (autoSpeak) stopSpeaking();
          setAutoSpeak((v) => !v);
        }}
        hasGeminiKey={hasGeminiKey}
        dbSource={dbSource}
        onOpenSettings={() => setSettingsOpen(true)}
        onResetSession={handleResetSession}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-20">
            <VoiceAssistantPanel
              language={language}
              messages={messages}
              isListening={isListening}
              interimTranscript={interimTranscript}
              voiceError={voiceError}
              isProcessing={isProcessing}
              isSpeaking={isSpeaking}
              onToggleListening={handleToggleListening}
              onSendMessage={(txt, img) => void handleSendMessage(txt, img)}
              onSpeakMessage={handleSpeak}
              onStopSpeaking={() => {
                stopSpeaking();
                setIsSpeaking(false);
              }}
            />
          </div>

          <div className="lg:col-span-7">
            <EligibilityDashboard
              language={language}
              profile={profile}
              matches={matches}
              onSpeakScheme={handleSpeak}
              onOpenDraft={(match) => setSelectedDraftMatch(match)}
            />
          </div>
        </div>
      </main>

      <footer className="border-t border-orange-200/70 bg-white/70 py-3 px-4 text-center text-xs text-slate-500 no-print">
        JanSetu AI • Cloud Run + Gemini API (Secret Manager) + Browser Web Speech API + Cloud Firestore
      </footer>

      {selectedDraftMatch && (
        <ApplicationDraftModal
          match={selectedDraftMatch}
          profile={profile}
          language={language}
          onClose={() => setSelectedDraftMatch(null)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          isOpen={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          onConfigSaved={() => void refreshSchemesAndKeys()}
          backendHealth={backendHealth}
        />
      )}
    </div>
  );
}

export default App;
