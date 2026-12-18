import { useState } from 'react';
import { CheckCircle2, Cloud, Database, Save, ShieldCheck, Sparkles, X } from 'lucide-react';
import { isDemoModeForced, setDemoModeForced } from '../services/geminiService';
import type { BackendHealthInfo } from '../services/schemeRepository';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfigSaved: () => void;
  backendHealth: BackendHealthInfo | null;
}

export function SettingsModal({
  isOpen,
  onClose,
  onConfigSaved,
  backendHealth,
}: SettingsModalProps) {
  const [forceDemo, setForceDemo] = useState(isDemoModeForced());

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setDemoModeForced(forceDemo);
    onConfigSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-orange-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#162238] px-6 py-4 text-white">
          <div>
            <h3 className="text-base font-extrabold">Cloud Run &amp; AI Backend Status</h3>
            <p className="text-xs text-slate-300">
              Secret Manager + Gemini API + Cloud Firestore (Server-Side)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-white/10 p-2 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-[#FAF7F2] p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-bold text-slate-700">
                <Cloud className="h-4 w-4 text-orange-600" />
                Cloud Run API Region
              </span>
              <span className="font-semibold text-slate-900">
                {backendHealth ? `${backendHealth.region} (Online)` : 'Offline / Local Preview'}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-bold text-slate-700">
                <Sparkles className="h-4 w-4 text-emerald-600" />
                Gemini AI Model
              </span>
              <span className="font-semibold text-slate-900">
                {backendHealth?.geminiConfigured
                  ? `${backendHealth.model} (Secret Manager)`
                  : 'Demo Fallback (No Server Key)'}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-bold text-slate-700">
                <Database className="h-4 w-4 text-sky-600" />
                Welfare Catalog Source
              </span>
              <span className="font-semibold text-slate-900">
                {backendHealth?.firestoreSource === 'firestore'
                  ? `Cloud Firestore (${backendHealth.schemeCount} schemes)`
                  : `Bundled Catalog (${backendHealth?.schemeCount ?? 19} schemes)`}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 flex items-start gap-2.5 text-xs text-emerald-900">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" />
            <div>
              <strong>Security Active:</strong> Gemini API keys and Firestore credentials stay strictly
              on the Cloud Run server via Google Cloud Secret Manager and IAM—never shipped to the
              browser.
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-2xl border border-slate-200 p-3.5 cursor-pointer hover:bg-slate-50">
            <input
              type="checkbox"
              checked={forceDemo}
              onChange={(e) => setForceDemo(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#E06D1B]"
            />
            <div className="text-xs">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-amber-600" />
                Use Offline Demo Mode (Skip Live Gemini Calls)
              </div>
              <p className="text-slate-500 mt-0.5">
                Test voice prompts and sample documents using the deterministic local engine without
                consuming Gemini API quota.
              </p>
            </div>
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E06D1B] px-4 py-2 text-xs font-bold text-white hover:bg-[#c85d12] cursor-pointer"
            >
              <Save className="h-4 w-4" />
              Save Preferences
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
