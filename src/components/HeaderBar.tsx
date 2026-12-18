import { Database, Globe2, RotateCcw, Settings, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { LANGUAGE_LIST } from '../data/languages';
import type { LanguageCode } from '../types/welfare';

interface HeaderBarProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  autoSpeak: boolean;
  onToggleAutoSpeak: () => void;
  hasGeminiKey: boolean;
  dbSource: 'firestore' | 'local';
  onOpenSettings: () => void;
  onResetSession: () => void;
}

export function HeaderBar({
  language,
  onLanguageChange,
  autoSpeak,
  onToggleAutoSpeak,
  hasGeminiKey,
  dbSource,
  onOpenSettings,
  onResetSession,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-orange-200/80 bg-[#FAF7F2]/95 backdrop-blur-md no-print">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#162238] shadow-sm">
            <img src="/icon.svg" alt="JanSetu AI Logo" className="h-8 w-8" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight text-[#162238] sm:text-xl">
                JanSetu AI
              </h1>
              <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-orange-800">
                Voice-First
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Welfare Scheme Bridge • Zero-Cost Digital Inclusion
            </p>
          </div>
        </div>

        {/* Language Selector */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-orange-200/80 bg-white p-1 shadow-xs">
          <Globe2 className="ml-2 mr-1 h-4 w-4 text-orange-600" aria-hidden="true" />
          {LANGUAGE_LIST.map((item) => {
            const active = item.code === language;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => onLanguageChange(item.code)}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#E06D1B] text-white shadow-xs'
                    : 'text-slate-700 hover:bg-orange-50'
                }`}
                aria-pressed={active}
                title={`${item.name} (${item.nativeName})`}
              >
                {item.nativeName}
              </button>
            );
          })}
        </div>

        {/* Status & Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              hasGeminiKey
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
            }`}
            title="Configure Gemini API Key & Firebase Spark Plan"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {hasGeminiKey ? 'Gemini Live' : 'Demo AI'}
          </button>

          <span
            className={`hidden md:inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium ${
              dbSource === 'firestore'
                ? 'border-sky-200 bg-sky-50 text-sky-800'
                : 'border-slate-200 bg-white text-slate-600'
            }`}
            title="Welfare scheme rule storage"
          >
            <Database className="h-3.5 w-3.5" />
            {dbSource === 'firestore' ? 'Firestore' : 'Local DB'}
          </span>

          <button
            type="button"
            onClick={onToggleAutoSpeak}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              autoSpeak
                ? 'border-teal-300 bg-teal-50 text-teal-900'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
            title="Toggle automatic voice readback of replies"
          >
            {autoSpeak ? <Volume2 className="h-4 w-4 text-teal-700" /> : <VolumeX className="h-4 w-4" />}
            <span className="hidden sm:inline">{autoSpeak ? 'Voice On' : 'Voice Off'}</span>
          </button>

          <button
            type="button"
            onClick={onResetSession}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
            title="Start new citizen session"
            aria-label="Start new citizen session"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
            title="API & Firebase Settings"
            aria-label="Open settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
