import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Columns2,
  Crown,
  Layers,
  LogIn,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';

export type WorkspaceMode = 'pro' | 'beginner';
export type ComparisonFilter = 'all' | 'workflow' | 'ai_optics' | 'pricing';

export interface OnboardingCloseOptions {
  mode?: 'signin' | 'signup' | 'guest';
  openVip?: boolean;
  preferredMode?: WorkspaceMode;
  skipped?: boolean;
  dontShowAgain?: boolean;
}

export interface OnboardingProps {
  isOpen: boolean;
  initialStep?: number;
  currentVersion?: string;
  isEntitled?: boolean;
  initialWorkspaceMode?: WorkspaceMode;
  initialDontShowAgain?: boolean;
  onClose: (options?: OnboardingCloseOptions) => void;
}

interface ComparisonRow {
  area: string;
  category: Exclude<ComparisonFilter, 'all'>;
  photorium: string;
  lightroomClassic: string;
  photoriumAdvantage: string;
}

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    area: 'Instant Entry & Devices',
    category: 'workflow',
    photorium: 'Try core tools right away as Guest, or sync Desktop WebGL2 + Mobile touch & PWA.',
    lightroomClassic: 'Mandatory Creative Cloud account and desktop-only install.',
    photoriumAdvantage: 'Guest + Cross-Device',
  },
  {
    area: 'RAW & Color Darkroom',
    category: 'ai_optics',
    photorium: '16-bit WebGL2 RAW, 4-Way Grading, Tone Curves, Golden Hour & Film Halation.',
    lightroomClassic: 'Industry-standard Develop sliders & Tone Curve without film halation lab.',
    photoriumAdvantage: 'Pro + Darkroom Lab',
  },
  {
    area: 'Subject-Aware AI',
    category: 'ai_optics',
    photorium: 'Per-photo subject masking, Built-in Offline AI, Gemini / ChatGPT & Local model support.',
    lightroomClassic: 'Adaptive presets & Denoise locked to Adobe cloud.',
    photoriumAdvantage: 'Offline + Multi-Engine',
  },
  {
    area: 'Membership & VIP',
    category: 'pricing',
    photorium: 'Free core Guest tools; optional 7-day trial -> $10/mo or $100/yr Pro via Whop, or VIP request.',
    lightroomClassic: 'Ongoing Creative Cloud lock-in with cancellation fees.',
    photoriumAdvantage: 'Guest + Whop / VIP',
  },
];

const STEPS = [
  { id: 0, label: 'Develop Studio' },
  { id: 1, label: 'Smart AI Masks' },
  { id: 2, label: 'Enter Studio' },
];

export const Onboarding: React.FC<OnboardingProps> = ({
  isOpen,
  initialStep = 0,
  currentVersion = '1.86.6',
  isEntitled = false,
  initialWorkspaceMode = 'pro',
  initialDontShowAgain = false,
  onClose,
}) => {
  const [step, setStep] = useState<number>(Math.max(0, Math.min(2, initialStep)));
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>(initialWorkspaceMode);
  const [dontShowAgain, setDontShowAgain] = useState<boolean>(initialDontShowAgain);
  const [splitPos, setSplitPos] = useState<number>(54);
  const [maskOverlayOn, setMaskOverlayOn] = useState<boolean>(true);
  const [showCompareDrawer, setShowCompareDrawer] = useState<boolean>(false);
  const [cmpFilter, setCmpFilter] = useState<ComparisonFilter>('all');

  useEffect(() => {
    if (isOpen) {
      setStep(Math.max(0, Math.min(2, initialStep)));
      setWorkspaceMode(initialWorkspaceMode);
      setDontShowAgain(initialDontShowAgain);
      setShowCompareDrawer(false);
    }
  }, [isOpen, initialStep, initialWorkspaceMode, initialDontShowAgain]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        onClose({ mode: 'guest', preferredMode: workspaceMode, skipped: true, dontShowAgain });
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose, workspaceMode, dontShowAgain]);

  if (!isOpen) return null;

  const cleanVersion = String(currentVersion || '1.86.6').replace(/^v/i, '');
  const filteredRows =
    cmpFilter === 'all' ? COMPARISON_ROWS : COMPARISON_ROWS.filter((r) => r.category === cmpFilter);

  const stepMeta = [
    {
      eyebrow: 'Real-Time Darkroom',
      title: 'Shape light before you export.',
      subtitle: 'Drag the split handle to compare flat RAW capture against GPU tonal grading.',
    },
    {
      eyebrow: 'Subject-Aware Intelligence',
      title: 'Isolate subjects, protect backgrounds.',
      subtitle: 'Automatic subject & depth masks adapt per photo — built-in offline or cloud AI.',
    },
    {
      eyebrow: 'Zero-Friction Start',
      title: 'Start editing right away.',
      subtitle: 'Open core tools immediately as Guest, or sign in later to sync across devices.',
    },
  ][step];

  return (
    <div
      id="sg-first-run-tour"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sg-onb-title"
      className="fixed inset-0 z-[2147483200] flex items-end sm:items-center justify-center bg-[#06070a]/88 backdrop-blur-md p-2 sm:p-4 overflow-y-auto text-slate-100"
    >
      <div className="w-full max-w-[780px] max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-32px)] flex flex-col rounded-2xl border border-white/15 bg-[#0c0f15] shadow-2xl overflow-hidden">
        {/* Header */}
        <header className="flex items-start justify-between gap-4 px-5 pt-4 pb-3 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-sky-400 mb-1 tabular-nums">
              <span>{stepMeta.eyebrow}</span>
              <span aria-hidden="true">·</span>
              <span>v{cleanVersion}</span>
              <span aria-hidden="true">·</span>
              <span>{step + 1} / 3</span>
            </div>
            <h2
              id="sg-onb-title"
              className="text-lg sm:text-xl font-bold text-slate-50 leading-snug tracking-tight"
            >
              {stepMeta.title}
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-400">{stepMeta.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => onClose({ mode: 'guest', preferredMode: workspaceMode, skipped: true, dontShowAgain })}
            aria-label="Skip welcome tour"
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-white/12 bg-white/5 text-xs font-semibold text-slate-300 hover:border-sky-400/60 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Skip</span>
          </button>
        </header>

        {/* Stepper */}
        <nav
          aria-label="Tour steps"
          className="grid grid-cols-3 gap-2 px-5 py-2.5 bg-[#080a0e] border-b border-white/10 shrink-0"
        >
          {STEPS.map((s) => {
            const isActive = s.id === step;
            const isDone = s.id < step;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`flex items-center gap-2 min-h-[36px] px-2.5 py-1.5 rounded-lg border text-left text-xs font-semibold transition-colors cursor-pointer min-w-0 ${
                  isActive
                    ? 'border-sky-400/70 bg-sky-400/12 text-slate-50'
                    : isDone
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                      : 'border-white/8 bg-white/[0.02] text-slate-400 hover:text-slate-200 hover:border-white/20'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-bold shrink-0 tabular-nums ${
                    isActive
                      ? 'bg-sky-400 text-slate-950'
                      : isDone
                        ? 'bg-emerald-400/25 text-emerald-300'
                        : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {isDone ? <Check className="w-3 h-3" aria-hidden="true" /> : s.id + 1}
                </span>
                <span className="truncate">{s.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {step === 0 && (
            <>
              {/* Interactive Before / After Visual Preview */}
              <div className="rounded-xl border border-white/12 bg-[#07090d] overflow-hidden">
                <div className="relative h-[220px] sm:h-[250px] select-none overflow-hidden">
                  {/* Graded After Layer */}
                  <img
                    src="/assets/samples/golden_landscape.jpg"
                    alt="Graded golden landscape preview"
                    className="absolute inset-0 w-full h-full object-cover"
                    style={{ filter: 'contrast(1.14) saturate(1.22) brightness(1.03)' }}
                    draggable={false}
                  />
                  {/* Flat Before Layer */}
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                  >
                    <img
                      src="/assets/samples/golden_landscape.jpg"
                      alt="Unedited RAW capture preview"
                      className="w-full h-full object-cover"
                      style={{ filter: 'contrast(0.84) saturate(0.68) brightness(0.94)' }}
                      draggable={false}
                    />
                  </div>
                  {/* Divider Line */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-white/90 shadow-[0_0_12px_rgba(0,0,0,0.8)] pointer-events-none"
                    style={{ left: `${splitPos}%` }}
                  />
                  <span className="absolute top-3 left-3 px-2 py-1 rounded bg-black/65 border border-white/15 text-[10.5px] font-semibold tracking-wider uppercase text-slate-200">
                    Before · Flat RAW
                  </span>
                  <span className="absolute top-3 right-3 px-2 py-1 rounded bg-sky-500/80 text-[10.5px] font-bold tracking-wider uppercase text-slate-950">
                    After · Photorium P3
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={90}
                    value={splitPos}
                    onChange={(e) => setSplitPos(Number(e.target.value))}
                    aria-label="Slide to compare before and after color grade"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#0d1017] border-t border-white/10 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                    Drag across the frame — 16-bit exposure, curves &amp; 4-way color wheels run live on GPU.
                  </span>
                  <span className="text-[11px] font-mono text-slate-400 tabular-nums">{splitPos}%</span>
                </div>
              </div>

              {/* Compact Mode Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setWorkspaceMode('pro')}
                  className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    workspaceMode === 'pro'
                      ? 'border-sky-400 bg-sky-400/12 text-slate-50'
                      : 'border-white/10 bg-white/[0.02] text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold text-slate-100">
                    <span>Pro Darkroom Layout</span>
                    <span className="text-[10px] font-semibold text-sky-300">Recommended</span>
                  </div>
                  <p className="mt-1 text-[11.5px] text-slate-400">
                    Full Develop panels, scopes, 3D LUTs &amp; local masks.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setWorkspaceMode('beginner')}
                  className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    workspaceMode === 'beginner'
                      ? 'border-sky-400 bg-sky-400/12 text-slate-50'
                      : 'border-white/10 bg-white/[0.02] text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-100">Guided Quick-Edit</div>
                  <p className="mt-1 text-[11.5px] text-slate-400">
                    Clean essential sliders with streamlined visual presets.
                  </p>
                </button>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              {/* Visual Subject Mask Interactive Preview */}
              <div className="rounded-xl border border-white/12 bg-[#07090d] overflow-hidden">
                <div className="relative h-[220px] sm:h-[250px] overflow-hidden">
                  <img
                    src="/assets/samples/portrait_studio.jpg"
                    alt="Portrait subject masking demonstration"
                    className="w-full h-full object-cover transition-all duration-300"
                    style={{
                      filter: maskOverlayOn ? 'contrast(1.1) saturate(1.06)' : 'contrast(1) saturate(1)',
                    }}
                  />
                  {maskOverlayOn && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none transition-opacity duration-300"
                      style={{
                        background:
                          'radial-gradient(ellipse 36% 62% at 50% 42%, rgba(56,189,248,0.28) 0%, rgba(56,189,248,0.08) 54%, rgba(3,7,18,0.42) 100%)',
                        boxShadow: 'inset 0 0 0 1px rgba(56,189,248,0.35)',
                      }}
                    />
                  )}
                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded bg-black/70 border border-white/15 text-[11px] font-semibold text-sky-300 inline-flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                      {maskOverlayOn ? 'Subject Mask Active · Face & Hair Isolated' : 'Original Unmasked Exposure'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMaskOverlayOn((v) => !v)}
                    className="absolute bottom-3 right-3 px-3 py-1.5 rounded-lg bg-black/75 border border-white/25 text-xs font-semibold text-white hover:border-sky-400 transition-colors cursor-pointer"
                  >
                    {maskOverlayOn ? 'Hide Mask Overlay' : 'Show Subject Mask'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-white/10 border-t border-white/10">
                  <div className="bg-[#0d1017] p-3">
                    <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                      <span>Per-Photo Batch AI</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Each frame detects its own subject and depth separately.
                    </p>
                  </div>
                  <div className="bg-[#0d1017] p-3">
                    <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                      <span>Choice of AI Engine</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Built-in Offline engine out of the box, or Gemini / ChatGPT / Local.
                    </p>
                  </div>
                  <div className="bg-[#0d1017] p-3">
                    <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                      <Columns2 className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                      <span>1–4 Style Variations</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Generate multiple editor-inspired grades and pick your favorite.
                    </p>
                  </div>
                </div>
              </div>

              {/* Optional expandable comparison table */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowCompareDrawer((v) => !v)}
                  className="text-xs font-semibold text-sky-300 hover:text-sky-200 underline underline-offset-4 cursor-pointer"
                >
                  {showCompareDrawer ? 'Hide Lightroom Classic comparison' : 'Compare Photorium vs. Lightroom Classic →'}
                </button>
                {showCompareDrawer && (
                  <div className="mt-3 space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ['all', 'All'],
                          ['workflow', 'Workflow'],
                          ['ai_optics', 'AI & Optics'],
                          ['pricing', 'Plans'],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setCmpFilter(key)}
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                            cmpFilter === key
                              ? 'bg-sky-400 text-slate-950'
                              : 'bg-white/5 border border-white/10 text-slate-300'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="rounded-xl border border-white/12 overflow-hidden bg-[#07090d]">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead className="hidden sm:table-header-group bg-white/[0.04] border-b border-white/10">
                          <tr>
                            <th className="py-2 px-3 font-semibold text-slate-300 w-[24%]">Area</th>
                            <th className="py-2 px-3 font-semibold text-sky-300 w-[40%]">Photorium</th>
                            <th className="py-2 px-3 font-semibold text-slate-400 w-[36%]">Lightroom Classic</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10">
                          {filteredRows.map((row) => (
                            <tr key={row.area} className="block sm:table-row p-2.5 sm:p-0">
                              <td className="block sm:table-cell sm:py-2 sm:px-3 font-semibold text-slate-100">
                                {row.area}
                              </td>
                              <td className="block sm:table-cell sm:py-2 sm:px-3 text-slate-200">
                                {row.photorium}
                              </td>
                              <td className="block sm:table-cell sm:py-2 sm:px-3 text-slate-400">
                                {row.lightroomClassic}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              {/* Visual Studio Banner */}
              <div className="relative h-[160px] rounded-xl border border-white/12 overflow-hidden">
                <img
                  src="/assets/samples/coastal_panorama.jpg"
                  alt="Photorium studio workspace sample"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#080a0f] via-[#080a0f]/45 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-emerald-300">
                      Core Tools Unlocked Locally
                    </div>
                    <div className="text-sm sm:text-base font-bold text-white">
                      Edit RAW &amp; photos right away — no email required to start.
                    </div>
                  </div>
                </div>
              </div>

              {/* Clean Guest + Sign In Entry Card (No stacked Pricing Wall) */}
              <div className="rounded-xl border border-white/12 bg-[#10131b] p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onClose({ mode: 'guest', preferredMode: workspaceMode, dontShowAgain })}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{isEntitled ? 'Return to Studio' : 'Try Core Studio as Guest'}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onClose({ mode: 'signin', preferredMode: workspaceMode, dontShowAgain })}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-white/15 bg-white/5 hover:border-sky-400/60 text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>Sign In</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onClose({ mode: 'signup', preferredMode: workspaceMode, dontShowAgain })}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-white/15 bg-white/5 hover:border-sky-400/60 text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" aria-hidden="true" />
                    <span>Create Account</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onClose({ mode: 'signin', openVip: true, preferredMode: workspaceMode, dontShowAgain })
                    }
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg border border-amber-400/40 bg-amber-400/10 hover:bg-amber-400/20 text-amber-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Lifetime VIP</span>
                  </button>
                </div>

                <p className="text-[11.5px] text-slate-400 leading-relaxed">
                  Guest mode keeps your library, edits, masks, and exports private on this device. When you want cloud sync or optional Pro plans, sign in anytime from Profile or visit{' '}
                  <a href="/pricing" target="_blank" rel="noopener noreferrer" className="text-sky-400 hover:underline">
                    Plans &amp; Pricing
                  </a>
                  .
                </p>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-white/10 bg-[#080a0e] shrink-0">
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-white/25 bg-black/40 accent-sky-400 cursor-pointer"
            />
            <span>Don&apos;t show again</span>
          </label>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg border border-white/15 bg-white/5 text-xs font-semibold text-slate-200 hover:border-sky-400/60 disabled:opacity-35 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back</span>
            </button>

            {step < 2 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(2, s + 1))}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onClose({ mode: 'guest', preferredMode: workspaceMode, dontShowAgain })}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{isEntitled ? 'Enter Studio' : 'Enter as Guest'}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
};

export default Onboarding;
