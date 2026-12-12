import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Globe, Moon, Plus, Sun, Upload } from 'lucide-react';
import { ALL_PLATFORMS, BrandProfile, SocialPlatform } from '../types/bloom';
import { BloomCore } from './BloomCore';

export type OnboardingBrandPayload = Omit<BrandProfile, 'id' | 'updatedAt' | 'isSample'>;

interface BrandOnboardingProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onCreateBrandWorkspace: (payload: OnboardingBrandPayload) => void;
}

const DEFAULT_PALETTE = ['#06B6D4', '#0F172A', '#E2E8F0', '#F8FAFC'];

export const BrandOnboarding: React.FC<BrandOnboardingProps> = ({
  theme,
  onToggleTheme,
  onCreateBrandWorkspace,
}) => {
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('');
  const [description, setDescription] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [voiceTone, setVoiceTone] = useState('');
  const [visualIdentity, setVisualIdentity] = useState('');
  const [guidelinesText, setGuidelinesText] = useState('');
  const [preferredPlatforms, setPreferredPlatforms] = useState<SocialPlatform[]>([
    'Instagram',
    'TikTok',
  ]);
  const [socialLinks, setSocialLinks] = useState<Partial<Record<SocialPlatform, string>>>({});
  const [colorPalette, setColorPalette] = useState<string[]>(DEFAULT_PALETTE);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const togglePlatform = (platform: SocialPlatform) => {
    setPreferredPlatforms((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform]
    );
  };

  const handleGuidelinesImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setGuidelinesText(text.slice(0, 6000));
    } catch {
      // Ignore read error
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const platformsToSave: SocialPlatform[] =
      preferredPlatforms.length > 0 ? preferredPlatforms : ['Instagram', 'TikTok'];

    onCreateBrandWorkspace({
      name: name.trim(),
      industry: industry.trim(),
      description: description.trim(),
      websiteUrl: websiteUrl.trim(),
      socialLinks,
      products: '',
      targetAudience: targetAudience.trim(),
      targetLocations: '',
      voiceTone: voiceTone.trim(),
      colorPalette,
      visualIdentity: visualIdentity.trim(),
      goals: '',
      preferredPlatforms: platformsToSave,
      competitors: '',
      contentThemes: '',
      keywordsAndHashtags: '',
      guidelinesText: guidelinesText.trim(),
    });
  };

  const handlePlatformsForLinks =
    preferredPlatforms.length > 0 ? preferredPlatforms : (['Instagram', 'TikTok'] as SocialPlatform[]);

  return (
    <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto">
      {/* Minimal Header */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white/80 backdrop-blur-xl px-4 sm:px-8 dark:border-slate-800/80 dark:bg-[#080D1A]/80">
        <div className="flex items-center gap-2.5">
          <BloomCore state="idle" size="xs" />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Bloom
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-[#0E1629] dark:text-slate-300 dark:hover:border-cyan-500/40 dark:hover:text-cyan-300"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </header>

      {/* Onboarding Card */}
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-10 sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-2xl border border-slate-200/90 bg-white/88 backdrop-blur-xl p-6 sm:p-8 shadow-sm dark:border-slate-800/90 dark:bg-[#0A101F]/88"
        >
          <div className="flex items-start gap-4 border-b border-slate-200/80 pb-6 dark:border-slate-800/80">
            <BloomCore state="listening" size="md" className="hidden sm:inline-flex shrink-0" />
            <div>
              <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                Brand Workspace Setup
              </p>
              <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                Create Your First Brand Workspace
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                No brand created yet. Create your first brand to get started — every chat session, CSV performance dataset, campaign calendar, and content brief will remain strictly isolated to that brand.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-6">
            {/* Core Brand Info */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Brand or Creator Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Northstar Coffee, Acme Cloud"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Industry / Niche
                </label>
                <input
                  type="text"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="e.g., B2B SaaS, Specialty Coffee, Fitness"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <Globe className="h-3.5 w-3.5 text-cyan-500" />
                  <span>Website URL (optional)</span>
                </label>
                <input
                  type="url"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://yourbrand.com"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Target Audience
                </label>
                <input
                  type="text"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  placeholder="e.g., Founders, marketers, home baristas"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Brand Description & Core Offer
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What your brand builds or sells, and what makes it stand out."
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Brand Voice & Tone
                </label>
                <input
                  type="text"
                  value={voiceTone}
                  onChange={(e) => setVoiceTone(e.target.value)}
                  placeholder="e.g., Clear, confident, practical, witty"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Visual Identity Notes
                </label>
                <input
                  type="text"
                  value={visualIdentity}
                  onChange={(e) => setVisualIdentity(e.target.value)}
                  placeholder="e.g., Minimal dark typography, crisp product macro shots"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
                />
              </div>
            </div>

            {/* Preferred Platforms */}
            <div>
              <label className="mb-2 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Active Social Platforms
              </label>
              <div className="flex flex-wrap gap-2">
                {ALL_PLATFORMS.map((platform) => {
                  const active = preferredPlatforms.includes(platform);
                  return (
                    <button
                      key={platform}
                      type="button"
                      onClick={() => togglePlatform(platform)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-cyan-600 text-white dark:bg-cyan-500/20 dark:text-cyan-300 dark:ring-1 dark:ring-cyan-400/40'
                          : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {platform}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Expandable Social Links, Palette & Guidelines */}
            <div className="border-t border-slate-200/80 pt-4 dark:border-slate-800/80">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-700 hover:underline dark:text-cyan-300"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>
                  {showAdvanced
                    ? 'Hide social links, palette & brand guidelines'
                    : 'Add social handles, brand colors & guidelines (.txt/.md)'}
                </span>
              </button>

              {showAdvanced && (
                <div className="mt-4 space-y-5">
                  <div>
                    <p className="mb-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                      Social Handles / Links
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {handlePlatformsForLinks.map((platform) => (
                        <div key={platform}>
                          <span className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                            {platform}
                          </span>
                          <input
                            type="text"
                            value={socialLinks[platform] || ''}
                            onChange={(e) =>
                              setSocialLinks((prev) => ({
                                ...prev,
                                [platform]: e.target.value,
                              }))
                            }
                            placeholder={`@handle or URL for ${platform}`}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                      Brand Color Palette
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      {colorPalette.map((hex, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-800 dark:bg-[#0D1528]"
                        >
                          <input
                            type="color"
                            value={hex}
                            onChange={(e) =>
                              setColorPalette((prev) =>
                                prev.map((c, idx) => (idx === i ? e.target.value : c))
                              )
                            }
                            aria-label={`Brand color ${i + 1}`}
                            className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                          />
                          <span className="font-mono text-xs text-slate-700 dark:text-slate-300 uppercase">
                            {hex}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Brand Guidelines & Messaging Rules (optional)
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-300">
                        <Upload className="h-3 w-3" />
                        <span>Import .txt / .md</span>
                        <input
                          type="file"
                          accept=".txt,.md"
                          onChange={handleGuidelinesImport}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    <textarea
                      rows={3}
                      value={guidelinesText}
                      onChange={(e) => setGuidelinesText(e.target.value)}
                      placeholder="Paste brand-specific instructions, dos & don'ts, or positioning notes..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end border-t border-slate-200/80 pt-5 dark:border-slate-800/80">
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={!name.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400"
              >
                <span>Create Brand Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </motion.button>
            </div>
          </form>
        </motion.div>
      </div>
    </div>
  );
};
