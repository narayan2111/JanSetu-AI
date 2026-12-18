import { useState } from 'react';
import { Database, KeyRound, Save, X } from 'lucide-react';
import { getStoredFirebaseConfig, saveFirebaseConfig } from '../services/firebase';
import { getGeminiApiKey, saveGeminiApiKey } from '../services/geminiService';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfigSaved: () => void;
}

export function SettingsModal({ isOpen, onClose, onConfigSaved }: SettingsModalProps) {
  const existingFb = getStoredFirebaseConfig();
  const [geminiKey, setGeminiKey] = useState(getGeminiApiKey());
  const [fbApiKey, setFbApiKey] = useState(existingFb?.apiKey || '');
  const [fbProjectId, setFbProjectId] = useState(existingFb?.projectId || '');

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveGeminiApiKey(geminiKey);
    if (fbApiKey.trim() && fbProjectId.trim()) {
      saveFirebaseConfig({
        apiKey: fbApiKey.trim(),
        projectId: fbProjectId.trim(),
        authDomain: `${fbProjectId.trim()}.firebaseapp.com`,
      });
    } else {
      saveFirebaseConfig(null);
    }
    onConfigSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-orange-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#162238] px-6 py-4 text-white">
          <div>
            <h3 className="text-base font-extrabold">Zero-Cost Stack Configuration</h3>
            <p className="text-xs text-slate-300">
              Google AI Studio (Gemini API) & Firebase Spark Plan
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
          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <KeyRound className="h-4 w-4 text-orange-600" />
              Google AI Studio Gemini API Key (Optional)
            </label>
            <p className="text-[11px] text-slate-500 mt-0.5 mb-2">
              Enables live Gemini 4 Hydrogen (`gemini-4-hydrogen`) multimodal document OCR &amp; multilingual reasoning via Interactions API. Leave empty to use built-in offline Demo Mode.
            </p>
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Database className="h-4 w-4 text-sky-600" />
              Firebase Spark Plan (Optional Cloud Firestore)
            </label>
            <p className="text-[11px] text-slate-500">
              Leave blank to use the bundled local welfare scheme database. Add Firebase keys to read/sync from Firestore.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={fbProjectId}
                onChange={(e) => setFbProjectId(e.target.value)}
                placeholder="Firebase Project ID"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-orange-500 focus:outline-none"
              />
              <input
                type="password"
                value={fbApiKey}
                onChange={(e) => setFbApiKey(e.target.value)}
                placeholder="Firebase Web API Key"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E06D1B] px-4 py-2 text-xs font-bold text-white hover:bg-orange-600 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              Save Configuration
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
