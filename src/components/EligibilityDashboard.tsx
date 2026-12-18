import {
  BadgeCheck,
  CheckCircle2,
  CircleAlert,
  ExternalLink,
  FileCheck2,
  FileText,
  IndianRupee,
  PhoneCall,
  UserCheck,
  Volume2,
} from 'lucide-react';
import { LANGUAGES } from '../data/languages';
import type { CitizenProfile, LanguageCode, SchemeMatchResult } from '../types/welfare';

interface EligibilityDashboardProps {
  language: LanguageCode;
  profile: CitizenProfile;
  matches: SchemeMatchResult[];
  onSpeakScheme: (text: string) => void;
  onOpenDraft: (match: SchemeMatchResult) => void;
}

export function EligibilityDashboard({
  language,
  profile,
  matches,
  onSpeakScheme,
  onOpenDraft,
}: EligibilityDashboardProps) {
  const langCfg = LANGUAGES[language];

  const profilePills = [
    profile.fullName ? `👤 ${profile.fullName}` : null,
    profile.age ? `🎂 ${profile.age} yrs` : null,
    profile.gender ? `⚧ ${profile.gender}` : null,
    profile.state ? `📍 ${profile.state}` : null,
    profile.occupation ? `💼 ${profile.occupation.replace('_', ' ')}` : null,
    profile.annualIncome !== undefined
      ? `💰 ₹${profile.annualIncome.toLocaleString('en-IN')}/yr`
      : null,
    profile.rationCardType && profile.rationCardType !== 'none'
      ? `🪪 ${profile.rationCardType} Card`
      : null,
    profile.landAcres !== undefined ? `🌾 ${profile.landAcres} acres` : null,
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-4">
      {/* Extracted Citizen Profile Summary */}
      <div className="rounded-3xl border border-orange-200/80 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-orange-600" />
            <h2 className="text-sm font-bold text-[#162238]">
              Citizen Profile (Auto-Extracted)
            </h2>
          </div>
          {profile.uploadedDocuments.length > 0 && (
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
              {profile.uploadedDocuments.length} Doc OCR Verified
            </span>
          )}
        </div>

        {profilePills.length === 0 ? (
          <p className="text-xs text-slate-500">
            Speak in your language, tap a quick demo, or upload a Ration Card / Income Certificate to automatically fill your eligibility profile.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {profilePills.map((pill) => (
              <span
                key={pill}
                className="rounded-xl border border-slate-200 bg-[#FAF7F2] px-3 py-1 text-xs font-semibold text-slate-800"
              >
                {pill}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Matched Schemes Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#162238] flex items-center gap-2">
            <BadgeCheck className="h-5 w-5 text-emerald-600" />
            {langCfg.eligibleHeading}
          </h2>
          <span className="rounded-full bg-[#162238] px-3 py-1 text-xs font-bold text-white">
            {matches.length} Matched
          </span>
        </div>

        {matches.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-orange-300 bg-white/80 p-8 text-center">
            <IndianRupee className="mx-auto h-9 w-9 text-orange-500 mb-2" />
            <p className="text-sm font-bold text-slate-800">
              Waiting for your voice or document details
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Tell JanSetu AI your state, work, or income — or click one of the Sample Document OCR buttons on the left to watch real-time scheme matching!
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {matches.map((match) => {
              const { scheme } = match;
              const name = scheme.name[language] || scheme.name.en;
              const benefit = scheme.shortBenefit[language] || scheme.shortBenefit.en;
              const explanation = scheme.plainExplanation[language] || scheme.plainExplanation.en;

              return (
                <article
                  key={scheme.id}
                  className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs hover:border-orange-300 transition"
                >
                  {/* Top Row */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            match.status === 'eligible'
                              ? 'bg-emerald-100 text-emerald-800'
                              : match.status === 'likely'
                                ? 'bg-teal-100 text-teal-800'
                                : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {match.status === 'eligible'
                            ? `✓ Eligible (${match.score}%)`
                            : match.status === 'likely'
                              ? `Likely Eligible (${match.score}%)`
                              : `Check Criteria (${match.score}%)`}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                          {scheme.level} • {scheme.category}
                        </span>
                      </div>
                      <h3 className="text-base font-extrabold text-[#162238]">{name}</h3>
                    </div>

                    <div className="rounded-2xl bg-orange-50 border border-orange-200 px-3 py-1.5 text-right">
                      <p className="text-[10px] font-bold uppercase text-orange-700">Benefit</p>
                      <p className="text-xs font-extrabold text-orange-950">
                        {scheme.benefitAmount}
                      </p>
                    </div>
                  </div>

                  {/* Plain Local Language Summary */}
                  <p className="mt-2.5 text-sm font-semibold text-emerald-900 bg-emerald-50/70 rounded-xl px-3 py-2">
                    {benefit}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{explanation}</p>

                  {/* Why you qualify */}
                  {match.matchedReasons.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {match.matchedReasons.map((reason) => (
                        <span
                          key={reason}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                        >
                          <CheckCircle2 className="h-3 w-3 text-emerald-600 shrink-0" />
                          {reason}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Personalized Document Checklist */}
                  <div className="mt-4 rounded-2xl border border-slate-100 bg-[#FAF7F2] p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-2 flex items-center gap-1.5">
                      <FileCheck2 className="h-3.5 w-3.5 text-orange-600" />
                      {langCfg.checklistHeading}
                    </p>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {match.documentChecklist.map((docItem) => (
                        <li
                          key={docItem.id}
                          className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium ${
                            docItem.status === 'verified'
                              ? 'bg-emerald-100/70 text-emerald-900'
                              : 'bg-white border border-amber-200 text-slate-800'
                          }`}
                        >
                          {docItem.status === 'verified' ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                          ) : (
                            <CircleAlert className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                          )}
                          <span className="truncate">{docItem.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Action Footer */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onSpeakScheme(`${name}. ${benefit}. ${explanation}`)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        {langCfg.speakReplyLabel}
                      </button>

                      <a
                        href={scheme.officialPortal}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Portal
                        <ExternalLink className="h-3 w-3" />
                      </a>

                      <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                        <PhoneCall className="h-3 w-3" />
                        {scheme.helpline}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenDraft(match)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#162238] px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 transition cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5 text-orange-400" />
                      {langCfg.draftButtonLabel}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
