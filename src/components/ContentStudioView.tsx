import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Copy, Image as ImageIcon, Pause, Play } from 'lucide-react';
import {
  AiSelectionConfig,
  ALL_PLATFORMS,
  AnalysisMode,
  BrandProfile,
  SocialPlatform,
  StudioDeliverable,
} from '../types/bloom';
import { PLATFORM_SPECS } from '../utils/platformIntel';
import { PlatformPostVisual } from './PlatformPostVisual';
import { BloomCore } from './BloomCore';
import { safeFetchJson } from '../utils/safeApi';

interface ContentStudioViewProps {
  brand: BrandProfile;
  aiConfig?: AiSelectionConfig;
  analysisMode: AnalysisMode;
  focusedPlatform: SocialPlatform;
  onChangeAnalysisMode: (mode: AnalysisMode) => void;
  onChangeFocusedPlatform: (platform: SocialPlatform) => void;
  prefillTopic?: string;
  prefillPlatform?: SocialPlatform | null;
}

const OBJECTIVES = [
  'Engagement & Saves',
  'Follower Growth',
  'Lead Generation',
  'Product Sales & Conversions',
  'Brand Awareness',
];

const DURATIONS = ['30 seconds', '45 seconds', '60 seconds', '90 seconds', '8–10 min YouTube'];

export const ContentStudioView: React.FC<ContentStudioViewProps> = ({
  brand,
  aiConfig,
  analysisMode,
  focusedPlatform,
  onChangeAnalysisMode,
  onChangeFocusedPlatform,
  prefillTopic,
  prefillPlatform,
}) => {
  const [deliverableType, setDeliverableType] = useState<
    'multi_platform_pack' | 'video_storyboard' | 'hooks_seo'
  >('multi_platform_pack');
  const [topic, setTopic] = useState(prefillTopic || '');
  const [objective, setObjective] = useState(OBJECTIVES[0]);
  const [durationTarget, setDurationTarget] = useState(DURATIONS[1]);
  const [selectedPlatforms, setSelectedPlatforms] = useState<SocialPlatform[]>(
    prefillPlatform
      ? [prefillPlatform]
      : brand.preferredPlatforms.length > 0
      ? brand.preferredPlatforms.slice(0, 3)
      : ['Instagram', 'TikTok']
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<StudioDeliverable | null>(null);
  const [activeOutputTab, setActiveOutputTab] = useState<'platforms' | 'storyboard' | 'hooks_seo'>(
    'platforms'
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [includeVisuals, setIncludeVisuals] = useState<boolean>(true);

  // Interactive Storyboard Pacing Playback
  const [activeSceneIdx, setActiveSceneIdx] = useState<number>(0);
  const [isPlayingPacing, setIsPlayingPacing] = useState<boolean>(false);

  useEffect(() => {
    if (prefillTopic) setTopic(prefillTopic);
  }, [prefillTopic]);

  useEffect(() => {
    if (prefillPlatform) {
      setSelectedPlatforms([prefillPlatform]);
      onChangeFocusedPlatform(prefillPlatform);
    }
  }, [prefillPlatform, onChangeFocusedPlatform]);

  useEffect(() => {
    if (!isPlayingPacing || !result?.storyboard?.length) return;
    const total = result.storyboard.length;
    const timer = window.setInterval(() => {
      setActiveSceneIdx((prev) => {
        if (prev >= total - 1) {
          setIsPlayingPacing(false);
          return 0;
        }
        return prev + 1;
      });
    }, 1800);
    return () => window.clearInterval(timer);
  }, [isPlayingPacing, result?.storyboard?.length]);

  const togglePlatform = (p: SocialPlatform) => {
    if (analysisMode === 'individual') {
      onChangeFocusedPlatform(p);
      return;
    }
    setSelectedPlatforms((prev) =>
      prev.includes(p) ? (prev.length > 1 ? prev.filter((x) => x !== p) : prev) : [...prev, p]
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || isGenerating) return;
    setIsGenerating(true);
    setErrorMsg('');
    setIsPlayingPacing(false);
    setActiveSceneIdx(0);

    const targetPlatforms =
      analysisMode === 'individual' ? [focusedPlatform] : selectedPlatforms;

    try {
      const data = await safeFetchJson<StudioDeliverable>(
        '/api/bloom/studio',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic,
            objective,
            deliverableType,
            platforms: targetPlatforms,
            analysisMode,
            focusedPlatform: analysisMode === 'individual' ? focusedPlatform : '',
            durationTarget,
            brand,
            aiConfig,
          }),
        },
        'Content generation failed.'
      );
      setResult(data);
      if (deliverableType === 'video_storyboard') {
        setActiveOutputTab('storyboard');
      } else if (deliverableType === 'hooks_seo') {
        setActiveOutputTab('hooks_seo');
      } else {
        setActiveOutputTab('platforms');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate studio pack.');
    } finally {
      setIsGenerating(false);
    }
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore
    }
  };

  const activeScene = result?.storyboard?.[activeSceneIdx] || null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <div className="flex items-start gap-4 border-b border-slate-200/80 pb-6 dark:border-slate-800/80">
        <BloomCore
          state={isGenerating ? 'generating' : result ? 'completed' : 'idle'}
          size="md"
          className="hidden sm:inline-flex"
        />
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Content Generation & Storyboard Studio
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Produce platform-adapted posts, interactive scene-by-scene video storyboards, scroll-stopping hooks, and social SEO packs calibrated to {brand.name}.
          </p>
        </div>
      </div>

      {/* Studio Brief Form */}
      <form
        onSubmit={handleGenerate}
        className="mt-8 rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 space-y-5 dark:border-slate-800/90 dark:bg-[#0A101F]/85"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100/90 p-1 dark:bg-[#060A15]">
            {(
              [
                { id: 'multi_platform_pack', label: analysisMode === 'individual' ? `${focusedPlatform} Native Pack` : 'Multi-Platform Pack' },
                { id: 'video_storyboard', label: 'Video Script & Storyboard' },
                { id: 'hooks_seo', label: 'Hooks & Social SEO' },
              ] as const
            ).map((mode) => {
              const active = deliverableType === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setDeliverableType(mode.id)}
                  className={`relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'text-slate-900 dark:text-cyan-200'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="studio-deliverable-type"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#131D35] dark:ring-1 dark:ring-cyan-400/25"
                    />
                  )}
                  <span className="relative z-10">{mode.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100/90 p-1 dark:bg-[#060A15]">
            {(
              [
                { id: 'cross', label: 'Mode A: Cross-Platform' },
                { id: 'individual', label: 'Mode B: Single Platform' },
              ] as const
            ).map((sm) => {
              const active = analysisMode === sm.id;
              return (
                <button
                  key={sm.id}
                  type="button"
                  onClick={() => onChangeAnalysisMode(sm.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-cyan-800 shadow-xs dark:bg-[#131D35] dark:text-cyan-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {sm.label}
                </button>
              );
            })}
          </div>
        </div>

        {analysisMode === 'individual' && (
          <div className="rounded-lg border border-cyan-500/30 bg-cyan-50/70 px-3.5 py-2.5 text-xs text-cyan-900 dark:border-cyan-400/30 dark:bg-cyan-500/10 dark:text-cyan-200">
            <span className="font-semibold">{focusedPlatform} Native Mode: </span>
            {PLATFORM_SPECS[focusedPlatform]?.studioGuidance}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Topic, Product Launch, or Campaign Concept
          </label>
          <textarea
            rows={2}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g., 3 costly workflow mistakes teams make and how our product simplifies the process"
            className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Primary Objective
            </label>
            <select
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            >
              {OBJECTIVES.map((obj) => (
                <option key={obj} value={obj}>
                  {obj}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Video Target Duration
            </label>
            <select
              value={durationTarget}
              onChange={(e) => setDurationTarget(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            >
              {DURATIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-2 block text-xs font-medium text-slate-700 dark:text-slate-300">
            {analysisMode === 'individual'
              ? `Locked Platform (${focusedPlatform} — click any platform to switch focus)`
              : 'Target Platforms (each platform receives uniquely adapted copy & format)'}
          </label>
          <div className="flex flex-wrap gap-2">
            {ALL_PLATFORMS.map((p) => {
              const active =
                analysisMode === 'individual'
                  ? focusedPlatform === p
                  : selectedPlatforms.includes(p);
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => togglePlatform(p)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-cyan-600 text-white dark:bg-cyan-500/20 dark:text-cyan-300 dark:ring-1 dark:ring-cyan-400/40'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  {p}
                </button>
              );
            })}
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
          >
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => setIncludeVisuals((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              includeVisuals
                ? 'border-cyan-500/60 bg-cyan-50 text-cyan-800 dark:border-cyan-400/45 dark:bg-cyan-500/15 dark:text-cyan-300'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-400'
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>{includeVisuals ? 'Include Post Visuals: On' : 'Include Post Visuals: Off'}</span>
          </button>

          <motion.button
            whileTap={{ scale: 0.98 }}
            type="submit"
            disabled={isGenerating || !topic.trim()}
            className="rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 whitespace-nowrap"
          >
            {isGenerating ? 'Producing Studio Assets...' : 'Generate Studio Pack'}
          </motion.button>
        </div>
      </form>

      {/* Output Area */}
      {isGenerating && (
        <div className="mt-8 rounded-xl border border-cyan-500/30 bg-white/85 backdrop-blur-xl p-8 space-y-4 dark:border-cyan-400/25 dark:bg-[#0A101F]/85">
          <div className="h-5 w-1/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
          <div className="h-48 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
        </div>
      )}

      {result && !isGenerating && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="mt-8 space-y-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
                {result.title}
              </h3>
              <p className="mt-1 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
                {result.summary}
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100/90 p-1 dark:bg-[#060A15]">
              {(
                [
                  { id: 'platforms', label: 'Platform Packs' },
                  { id: 'storyboard', label: 'Storyboard & Production' },
                  { id: 'hooks_seo', label: 'Hooks & SEO' },
                ] as const
              ).map((tab) => {
                const active = activeOutputTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveOutputTab(tab.id)}
                    className={`relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'text-slate-900 dark:text-cyan-200'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="studio-output-tab"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#131D35] dark:ring-1 dark:ring-cyan-400/25"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {activeOutputTab === 'platforms' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {result.platformPacks.map((pack, idx) => {
                const fullCopy = `${pack.hook}\n\n${pack.body}\n\n${pack.cta}\n\n${pack.hashtags.join(' ')}`;
                const key = `pack-${idx}`;
                return (
                  <motion.div
                    key={key}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    whileHover={{ y: -2 }}
                    transition={{ duration: 0.25, delay: idx * 0.06 }}
                    className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 dark:border-slate-800/90 dark:bg-[#0A101F]/85"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800/80">
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {pack.platform}
                          </span>
                          <span className="mx-2" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-cyan-700 dark:text-cyan-300">{pack.format}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText(key, fullCopy)}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-cyan-300"
                        >
                          {copiedKey === key ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-cyan-400" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="mt-4 space-y-3 text-sm">
                        <div>
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Opening Hook
                          </span>
                          <p className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                            {pack.hook}
                          </p>
                        </div>

                        <div>
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Caption / Script Body
                          </span>
                          <p className="mt-0.5 whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-300">
                            {pack.body}
                          </p>
                        </div>

                        <div>
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Call to Action
                          </span>
                          <p className="mt-0.5 text-slate-800 dark:text-slate-200">{pack.cta}</p>
                        </div>

                        <div>
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Visual Presentation
                          </span>
                          <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            {pack.visualDirection}
                          </p>
                        </div>

                        {includeVisuals && (
                          <div className="pt-2">
                            <PlatformPostVisual pack={pack} brand={brand} />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400 space-y-1">
                      <p>
                        <span className="font-medium text-slate-700 dark:text-slate-300">SEO:</span>{' '}
                        {pack.seoKeywords.join(', ')}
                      </p>
                      <p className="text-cyan-700 dark:text-cyan-300">
                        {pack.hashtags.join(' ')}
                      </p>
                      <p>{pack.postingNote}</p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {activeOutputTab === 'storyboard' && (
            <div className="space-y-6">
              {/* Interactive Playable Storyboard Pacing Timeline */}
              {result.storyboard.length > 0 && (
                <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Interactive Storyboard Pacing Timeline
                      </h4>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Preview scene-by-scene rhythm or click any scene block to inspect cues
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPlayingPacing((p) => !p)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-200 dark:hover:border-cyan-400/40 whitespace-nowrap"
                    >
                      {isPlayingPacing ? (
                        <>
                          <Pause className="h-3.5 w-3.5 text-cyan-500" />
                          <span>Pause Pacing</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 text-cyan-500" />
                          <span>Preview Pacing</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
                    {result.storyboard.map((sc, idx) => {
                      const isActive = idx === activeSceneIdx;
                      return (
                        <button
                          key={sc.sceneNumber}
                          type="button"
                          onClick={() => {
                            setIsPlayingPacing(false);
                            setActiveSceneIdx(idx);
                          }}
                          className={`relative overflow-hidden rounded-lg border p-3 text-left transition-colors ${
                            isActive
                              ? 'border-cyan-500 bg-cyan-50/70 dark:border-cyan-400/60 dark:bg-cyan-500/10'
                              : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#0D1528]/60 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              S{String(sc.sceneNumber).padStart(2, '0')}
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">{sc.duration}</span>
                          </div>
                          <p className="mt-1 truncate text-xs text-slate-700 dark:text-slate-300">
                            {sc.onScreenText || sc.cameraAngle}
                          </p>
                          {isActive && (
                            <motion.div
                              layoutId="storyboard-active-bar"
                              className="absolute right-0 bottom-0 left-0 h-0.5 bg-cyan-500 dark:bg-cyan-400"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {activeScene && (
                    <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 text-xs sm:grid-cols-3 dark:border-slate-800/80">
                      <div>
                        <span className="font-medium text-slate-500 dark:text-slate-400">
                          Visual & Camera ({activeScene.duration})
                        </span>
                        <p className="mt-1 text-sm text-slate-900 dark:text-slate-100">
                          {activeScene.visualDescription}
                        </p>
                        <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                          {activeScene.cameraAngle} · {activeScene.movement}
                        </p>
                      </div>
                      <div>
                        <span className="font-medium text-slate-500 dark:text-slate-400">
                          On-Screen Text & Transition
                        </span>
                        <p className="mt-1 text-sm font-medium text-cyan-700 dark:text-cyan-300">
                          {activeScene.onScreenText}
                        </p>
                        <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                          Transition: {activeScene.transition}
                        </p>
                      </div>
                      <div>
                        <span className="font-medium text-slate-500 dark:text-slate-400">
                          Spoken Voiceover
                        </span>
                        <p className="mt-1 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                          {activeScene.voiceover}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-[#060A15] dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3 whitespace-nowrap">Scene</th>
                      <th className="px-4 py-3 whitespace-nowrap">Duration</th>
                      <th className="px-4 py-3">Visual & Camera Direction</th>
                      <th className="px-4 py-3">On-Screen Text</th>
                      <th className="px-4 py-3">Voiceover</th>
                      <th className="px-4 py-3 whitespace-nowrap">Transition</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {result.storyboard.map((sc, idx) => (
                      <tr
                        key={sc.sceneNumber}
                        onClick={() => {
                          setIsPlayingPacing(false);
                          setActiveSceneIdx(idx);
                        }}
                        className={`cursor-pointer align-top transition-colors ${
                          idx === activeSceneIdx
                            ? 'bg-cyan-50/50 dark:bg-cyan-500/10'
                            : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="px-4 py-3.5 font-mono text-xs font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                          {String(sc.sceneNumber).padStart(2, '0')}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                          {sc.duration}
                        </td>
                        <td className="px-4 py-3.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {sc.visualDescription}
                          </p>
                          <p className="mt-1 text-slate-500 dark:text-slate-400">
                            {sc.cameraAngle} · {sc.movement}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-xs font-medium text-slate-800 dark:text-slate-200">
                          {sc.onScreenText}
                        </td>
                        <td className="px-4 py-3.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                          {sc.voiceover}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                          {sc.transition}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-5 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    B-Roll Shot List
                  </h4>
                  <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm text-slate-700 dark:text-slate-300">
                    {result.bRollSuggestions.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-5 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Editing & Pacing Notes
                  </h4>
                  <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm text-slate-700 dark:text-slate-300">
                    {result.editingInstructions.map((ed, i) => (
                      <li key={i}>{ed}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {activeOutputTab === 'hooks_seo' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Scroll-Stopping Hook Variations
                  </h4>
                  <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                    {result.hookVariations.map((h, i) => (
                      <div key={i} className="py-3.5 first:pt-0 last:pb-0">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-medium text-cyan-700 dark:text-cyan-300">
                              {h.angle}
                            </p>
                            <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {h.hook}
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                              {h.whyItWorks}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText(`hook-${i}`, h.hook)}
                            className="shrink-0 rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-cyan-300"
                            aria-label="Copy hook"
                          >
                            {copiedKey === `hook-${i}` ? (
                              <Check className="h-3.5 w-3.5 text-cyan-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 space-y-4 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Social SEO & Discovery Pack
                  </h4>
                  <div>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Search Intent
                    </span>
                    <p className="mt-0.5 text-sm text-slate-800 dark:text-slate-200">
                      {result.seoStrategy.searchIntent}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Primary Keywords
                    </span>
                    <p className="mt-1 text-sm text-slate-800 dark:text-slate-200">
                      {result.seoStrategy.primaryKeywords.join(' · ')}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      SEO-Friendly Titles
                    </span>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-slate-700 dark:text-slate-300">
                      {result.seoStrategy.titles.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Optimized Description
                    </span>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {result.seoStrategy.metaDescription}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
};
