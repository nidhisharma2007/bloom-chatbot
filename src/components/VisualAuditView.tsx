import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Upload } from 'lucide-react';
import {
  AiSelectionConfig,
  ALL_PLATFORMS,
  BrandProfile,
  SocialPlatform,
  VisualAuditResult,
} from '../types/bloom';
import { fileToAttachment } from '../utils/fileHelpers';
import { BloomCore } from './BloomCore';
import { safeFetchJson } from '../utils/safeApi';

interface VisualAuditViewProps {
  brand: BrandProfile;
  aiConfig?: AiSelectionConfig;
}

export const VisualAuditView: React.FC<VisualAuditViewProps> = ({ brand, aiConfig }) => {
  const prefersReduced = useReducedMotion();
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [imageBase64, setImageBase64] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [fileName, setFileName] = useState<string>('');
  const [targetPlatform, setTargetPlatform] = useState<SocialPlatform>(
    brand.preferredPlatforms[0] || 'Instagram'
  );
  const [contextNotes, setContextNotes] = useState<string>('');
  const [activeSubTab, setActiveSubTab] = useState<'composition' | 'design' | 'effectiveness'>(
    'composition'
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<VisualAuditResult | null>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const att = await fileToAttachment(file);
      if (!att.base64Data || !att.previewUrl) {
        throw new Error('Please upload a PNG, JPG, or WebP image file.');
      }
      setImageBase64(att.base64Data);
      setMimeType(att.mimeType);
      setPreviewUrl(att.previewUrl);
      setFileName(att.name);
      setResult(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load image.');
    } finally {
      e.target.value = '';
    }
  };

  const runAudit = async () => {
    if (!imageBase64 || isAnalyzing) return;
    setIsAnalyzing(true);
    setErrorMsg('');
    try {
      const data = await safeFetchJson<VisualAuditResult>(
        '/api/bloom/visual-audit',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64,
            mimeType,
            targetPlatform,
            contextNotes,
            brand,
            aiConfig,
          }),
        },
        'Visual audit failed.'
      );
      setResult(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to analyze visual.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-6 dark:border-slate-800/80">
        <div className="flex items-start gap-4">
          <BloomCore
            state={isAnalyzing ? 'analysing' : result ? 'completed' : 'idle'}
            size="md"
            className="hidden sm:inline-flex"
          />
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Computer Vision & Creative Audit
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              Upload a post screenshot, YouTube thumbnail, ad creative, product photo, or competitor profile. Bloom evaluates composition, typography, visual storytelling, and produces a concrete redesign direction.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Left Column: Upload & Controls */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-5 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
            {previewUrl ? (
              <div className="space-y-3">
                <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#060A15]">
                  <img
                    src={previewUrl}
                    alt={fileName || 'Uploaded creative'}
                    referrerPolicy="no-referrer"
                    className="max-h-72 w-full object-contain"
                  />
                  {/* Computer Vision Scan Overlay */}
                  <AnimatePresence>
                    {isAnalyzing && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="pointer-events-none absolute inset-0 bg-cyan-950/20 backdrop-blur-[1px]"
                      >
                        <div className="absolute top-3 left-3 h-4 w-4 border-t-2 border-l-2 border-cyan-400" />
                        <div className="absolute top-3 right-3 h-4 w-4 border-t-2 border-r-2 border-cyan-400" />
                        <div className="absolute bottom-3 left-3 h-4 w-4 border-b-2 border-l-2 border-cyan-400" />
                        <div className="absolute bottom-3 right-3 h-4 w-4 border-b-2 border-r-2 border-cyan-400" />
                        {!prefersReduced && (
                          <motion.div
                            initial={{ top: '6%' }}
                            animate={{ top: ['6%', '90%', '6%'] }}
                            transition={{
                              duration: 2.1,
                              repeat: Infinity,
                              ease: 'easeInOut',
                            }}
                            className="absolute right-3 left-3 h-0.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_12px_rgba(34,211,238,0.85)]"
                          />
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="truncate">{fileName}</span>
                  <label className="cursor-pointer font-medium text-cyan-700 hover:underline dark:text-cyan-300 whitespace-nowrap">
                    Replace Image
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-6 py-12 text-center transition-colors hover:border-cyan-500 dark:border-slate-700 dark:bg-[#0D1528]/60 dark:hover:border-cyan-400">
                <Upload className="h-6 w-6 text-cyan-500" />
                <span className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
                  Upload creative or screenshot
                </span>
                <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  PNG, JPG, WebP up to 20 MB
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-5 space-y-4 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Target Platform
              </label>
              <select
                value={targetPlatform}
                onChange={(e) => setTargetPlatform(e.target.value as SocialPlatform)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
              >
                {ALL_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Campaign Context or Question
              </label>
              <textarea
                rows={3}
                value={contextNotes}
                onChange={(e) => setContextNotes(e.target.value)}
                placeholder="e.g., This is a Reels cover or competitor screenshot—what should we change to raise saves?"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
              >
                {errorMsg}
              </div>
            )}

            <motion.button
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={runAudit}
              disabled={!imageBase64 || isAnalyzing}
              className="w-full rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400"
            >
              {isAnalyzing ? 'Analyzing Creative...' : 'Run Visual Audit'}
            </motion.button>
          </div>
        </div>

        {/* Right Column: Structured Computer Vision Critique */}
        <div className="lg:col-span-7">
          {!result && !isAnalyzing && (
            <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-10 text-center dark:border-slate-800/90 dark:bg-[#0A101F]/85">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                No visual audit yet
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
                Upload a creative asset or screenshot on the left, then select Run Visual Audit to inspect composition, design clarity, and creative redesign direction.
              </p>
            </div>
          )}

          {isAnalyzing && (
            <div className="rounded-xl border border-cyan-500/30 bg-white/85 backdrop-blur-xl p-8 space-y-4 dark:border-cyan-400/25 dark:bg-[#0A101F]/85">
              <div className="h-5 w-1/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
              <div className="h-4 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
              <div className="h-32 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
            </div>
          )}

          {result && !isAnalyzing && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-6"
            >
              {/* Overall Evaluation */}
              <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="text-cyan-700 dark:text-cyan-300">{result.creativeType}</span>
                  <span aria-hidden="true">·</span>
                  <span>{targetPlatform}</span>
                </div>
                <h3 className="mt-1.5 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Overall Creative Evaluation
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {result.overallEvaluation}
                </p>
              </div>

              {/* Segmented Critique Tabs */}
              <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100/90 p-1 dark:bg-[#060A15]">
                  {(
                    [
                      { id: 'composition', label: 'Composition' },
                      { id: 'design', label: 'Design & Typography' },
                      { id: 'effectiveness', label: 'Marketing Effectiveness' },
                    ] as const
                  ).map((tab) => {
                    const active = activeSubTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveSubTab(tab.id)}
                        className={`relative flex-1 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'text-slate-900 dark:text-cyan-200'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="visual-audit-tab"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#131D35] dark:ring-1 dark:ring-cyan-400/25"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <AnimatePresence mode="wait">
                  <motion.dl
                    key={activeSubTab}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16 }}
                    className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2"
                  >
                    {activeSubTab === 'composition' &&
                      [
                        ['Subject Placement', result.composition.subjectPlacement],
                        ['Framing', result.composition.framing],
                        ['Visual Hierarchy', result.composition.visualHierarchy],
                        ['Background', result.composition.background],
                        ['Lighting & Contrast', result.composition.lightingContrast],
                        ['Balance & Negative Space', result.composition.balanceNegativeSpace],
                      ].map(([k, v]) => (
                        <div key={k} className="border-b border-slate-100 pb-3 dark:border-slate-800/80">
                          <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{k}</dt>
                          <dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">{v}</dd>
                        </div>
                      ))}

                    {activeSubTab === 'design' &&
                      [
                        ['Color Palette', result.design.colorPalette],
                        ['Typography & Readability', result.design.typographyReadability],
                        ['Branding Consistency', result.design.brandingConsistency],
                        ['Layout Structure', result.design.layout],
                      ].map(([k, v]) => (
                        <div key={k} className="border-b border-slate-100 pb-3 dark:border-slate-800/80">
                          <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{k}</dt>
                          <dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">{v}</dd>
                        </div>
                      ))}

                    {activeSubTab === 'effectiveness' &&
                      [
                        ['First Impression', result.marketingEffectiveness.firstImpression],
                        ['Attention Potential', result.marketingEffectiveness.attentionPotential],
                        ['Message Clarity', result.marketingEffectiveness.messageClarity],
                        ['Audience Relevance', result.marketingEffectiveness.audienceRelevance],
                        ['Visual Storytelling', result.marketingEffectiveness.visualStorytelling],
                        ['Call-to-Action Visibility', result.marketingEffectiveness.ctaVisibility],
                      ].map(([k, v]) => (
                        <div key={k} className="border-b border-slate-100 pb-3 dark:border-slate-800/80">
                          <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{k}</dt>
                          <dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">{v}</dd>
                        </div>
                      ))}
                  </motion.dl>
                </AnimatePresence>
              </div>

              {/* Strengths, Weaknesses & Recommended Changes */}
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-5 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                  <h4 className="font-display text-sm font-semibold text-teal-700 dark:text-teal-300">
                    Observed Strengths
                  </h4>
                  <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                    {result.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-5 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                  <h4 className="font-display text-sm font-semibold text-amber-700 dark:text-amber-300">
                    Weaknesses & Gaps
                  </h4>
                  <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                    {result.weaknesses.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Recommended Changes & Opportunities
                </h4>
                <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300 list-decimal pl-4">
                  {[...result.recommendedChanges, ...result.improvementOpportunities].map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>

              {/* Redesigned Creative Direction */}
              <div className="rounded-xl border border-cyan-500/25 bg-white/85 backdrop-blur-xl p-6 dark:border-cyan-400/20 dark:bg-[#0A101F]/85">
                <p className="text-xs font-medium text-cyan-700 dark:text-cyan-300">
                  Redesigned Creative Direction
                </p>
                <h4 className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {result.redesignedDirection.conceptTitle}
                </h4>
                <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {[
                    ['Creative Direction', result.redesignedDirection.creativeDirection],
                    ['Composition & Layout', result.redesignedDirection.compositionLayout],
                    ['Color Palette', result.redesignedDirection.colorPalette],
                    ['Typography', result.redesignedDirection.typography],
                    ['Text Overlay', result.redesignedDirection.textOverlay],
                    ['Visual Storytelling', result.redesignedDirection.visualStorytelling],
                    ['Editing Notes', result.redesignedDirection.editingNotes],
                  ].map(([label, val]) => (
                    <div key={label}>
                      <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</dt>
                      <dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">{val}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
};
