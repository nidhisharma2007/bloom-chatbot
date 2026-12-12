import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Copy,
  Globe,
  Layers,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { ALL_PLATFORMS, BrandProfile, SocialPlatform } from '../types/bloom';

export interface BrandWorkspaceCounts {
  sessions: number;
  reports: number;
  calendars: number;
  postAudits: number;
  competitorIntel: number;
}

interface BrandKitViewProps {
  brands: BrandProfile[];
  activeBrand: BrandProfile;
  brandStats: Record<string, BrandWorkspaceCounts>;
  onSaveBrand: (brand: BrandProfile) => void;
  onCreateBrand: (name: string, industry: string) => void;
  onDuplicateBrand: (id: string) => void;
  onDeleteBrand: (id: string) => void;
  onSelectBrand: (id: string) => void;
}

export const BrandKitView: React.FC<BrandKitViewProps> = ({
  brands,
  activeBrand,
  brandStats,
  onSaveBrand,
  onCreateBrand,
  onDuplicateBrand,
  onDeleteBrand,
  onSelectBrand,
}) => {
  const [draft, setDraft] = useState<BrandProfile>(activeBrand);
  const [savedNotice, setSavedNotice] = useState(false);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newBrandName, setNewBrandName] = useState('');
  const [newBrandIndustry, setNewBrandIndustry] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    setDraft(activeBrand);
    setSavedNotice(false);
    setConfirmDeleteId(null);
  }, [activeBrand]);

  const togglePlatform = (platform: SocialPlatform) => {
    setDraft((prev) => {
      const exists = prev.preferredPlatforms.includes(platform);
      return {
        ...prev,
        preferredPlatforms: exists
          ? prev.preferredPlatforms.filter((p) => p !== platform)
          : [...prev.preferredPlatforms, platform],
      };
    });
  };

  const handleSocialLinkChange = (platform: SocialPlatform, value: string) => {
    setDraft((prev) => ({
      ...prev,
      socialLinks: {
        ...(prev.socialLinks || {}),
        [platform]: value,
      },
    }));
  };

  const handleColorChange = (index: number, color: string) => {
    setDraft((prev) => {
      const next = [...prev.colorPalette];
      next[index] = color;
      return { ...prev, colorPalette: next };
    });
  };

  const handleGuidelinesImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setDraft((prev) => ({
        ...prev,
        guidelinesText: text.slice(0, 6000),
      }));
    } catch {
      // Ignore read failure
    } finally {
      e.target.value = '';
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBrandName.trim()) return;
    onCreateBrand(newBrandName.trim(), newBrandIndustry.trim());
    setNewBrandName('');
    setNewBrandIndustry('');
    setShowCreateForm(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveBrand({
      ...draft,
      name: draft.name.trim() || 'Untitled Brand',
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const socialPlatformsToConfigure =
    draft.preferredPlatforms.length > 0 ? draft.preferredPlatforms : (['Instagram', 'TikTok'] as SocialPlatform[]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/80 pb-6 dark:border-slate-800/80">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-700 dark:text-cyan-300">
            <Layers className="h-3.5 w-3.5" />
            <span className="font-semibold">Multi-Brand Workspace & Data Isolation</span>
          </div>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Brand Identity & Independent Workspaces
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Create, duplicate, and manage isolated brand workspaces. Every chat session, uploaded dataset, content calendar, competitor brief, and AI prompt stays strictly scoped to the selected brand.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onDuplicateBrand(activeBrand.id)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500/40 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-200 whitespace-nowrap"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Duplicate Active</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Brand Profile</span>
          </button>
        </div>
      </div>

      {/* Inline Create Brand Panel */}
      {showCreateForm && (
        <motion.form
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleCreateSubmit}
          className="rounded-xl border border-cyan-500/40 bg-cyan-50/40 backdrop-blur-xl p-5 dark:border-cyan-400/30 dark:bg-cyan-950/20"
        >
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Create Clean Independent Brand Workspace
          </h3>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            New brands start completely clean with isolated datasets, calendars, strategy sessions, and competitor briefs.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12 items-end">
            <div className="sm:col-span-5">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Brand Name
              </label>
              <input
                type="text"
                value={newBrandName}
                onChange={(e) => setNewBrandName(e.target.value)}
                placeholder="e.g., Northstar Coffee Roasters"
                required
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Industry / Niche (optional)
              </label>
              <input
                type="text"
                value={newBrandIndustry}
                onChange={(e) => setNewBrandIndustry(e.target.value)}
                placeholder="e.g., Specialty Coffee & Subscriptions"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-3 flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-cyan-500 dark:text-slate-950"
              >
                Create & Switch
              </button>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          </div>
        </motion.form>
      )}

      {/* Brand Profiles Workspace Grid */}
      <section aria-label="Saved brand profiles" className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            All Brand Workspaces ({brands.length})
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Click a workspace card to switch active brand context
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {brands.map((b) => {
            const isActive = b.id === activeBrand.id;
            const counts = brandStats[b.id] || {
              sessions: 0,
              reports: 0,
              calendars: 0,
              postAudits: 0,
              competitorIntel: 0,
            };
            const isConfirmingDelete = confirmDeleteId === b.id;

            return (
              <div
                key={b.id}
                className={`flex flex-col justify-between rounded-xl border p-4 backdrop-blur-xl transition-colors ${
                  isActive
                    ? 'border-cyan-500 bg-cyan-50/45 dark:border-cyan-400/70 dark:bg-cyan-500/10'
                    : 'border-slate-200/90 bg-white/85 hover:border-slate-300 dark:border-slate-800/90 dark:bg-[#0A101F]/85 dark:hover:border-cyan-400/35'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectBrand(b.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {b.name}
                        </span>
                        {isActive && (
                          <span className="rounded bg-cyan-600 px-1.5 py-0.5 text-[10px] font-semibold text-white dark:bg-cyan-400 dark:text-slate-950">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                        {b.industry || 'Industry not set yet'}
                      </p>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onDuplicateBrand(b.id)}
                        aria-label={`Duplicate ${b.name}`}
                        title="Duplicate brand profile"
                        className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-cyan-600 dark:hover:bg-slate-800 dark:hover:text-cyan-300"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      {!isConfirmingDelete && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(b.id)}
                          aria-label={`Delete ${b.name}`}
                          title="Delete brand"
                          className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Brand Color Dots + Isolated Workspace Counts */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3 text-[11px] text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
                    <span className="font-mono tabular-nums">
                      {counts.sessions} chats · {counts.reports} datasets · {counts.calendars} plans
                    </span>
                    <div className="flex items-center gap-1">
                      {(b.colorPalette || []).slice(0, 4).map((hex, i) => (
                        <span
                          key={i}
                          className="h-2.5 w-2.5 rounded-full border border-slate-300 dark:border-slate-700"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {isConfirmingDelete ? (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-rose-300 bg-rose-50/90 px-2.5 py-2 text-xs dark:border-rose-900/60 dark:bg-rose-950/40">
                    <span className="font-medium text-rose-800 dark:text-rose-200">
                      Delete brand & its data?
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteBrand(b.id);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-500"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  !isActive && (
                    <button
                      type="button"
                      onClick={() => onSelectBrand(b.id)}
                      className="mt-3 w-full rounded-lg border border-slate-200 bg-white/80 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500/40 hover:text-cyan-700 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-200 dark:hover:text-cyan-300"
                    >
                      Set as Active Brand
                    </button>
                  )
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Full Brand Profile Editor */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 sm:p-8 space-y-8 dark:border-slate-800/90 dark:bg-[#0A101F]/85"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-4 dark:border-slate-800/80">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Profile Configuration — {draft.name || 'Untitled Brand'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Every field below shapes Bloom’s voice, audience targeting, competitor research, and content output for this brand alone.
            </p>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-cyan-700 dark:text-cyan-300">
              <Check className="h-3.5 w-3.5" />
              Brand profile saved
            </span>
          )}
        </div>

        {/* Core Identity & Website */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Brand or Creator Name
            </label>
            <input
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Industry & Niche
            </label>
            <input
              type="text"
              value={draft.industry}
              onChange={(e) => setDraft({ ...draft, industry: e.target.value })}
              placeholder="e.g., B2B SaaS, Specialty Coffee, Clean Skincare"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              <Globe className="h-3.5 w-3.5 text-cyan-500" />
              <span>Website URL</span>
            </label>
            <input
              type="url"
              value={draft.websiteUrl}
              onChange={(e) => setDraft({ ...draft, websiteUrl: e.target.value })}
              placeholder="https://yourbrand.com"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            />
          </div>
        </div>

        {/* Brand Description & Products */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Brand Description & Positioning
            </label>
            <textarea
              rows={3}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              placeholder="Summarize what the brand stands for, its story, and what makes it distinct."
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Products, Services & Core Offer
            </label>
            <textarea
              rows={3}
              value={draft.products}
              onChange={(e) => setDraft({ ...draft, products: e.target.value })}
              placeholder="Describe flagship products, services, price tiers, or key conversion offers."
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            />
          </div>
        </div>

        {/* Audience & Locations */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Target Audience & Pain Points
            </label>
            <textarea
              rows={3}
              value={draft.targetAudience}
              onChange={(e) => setDraft({ ...draft, targetAudience: e.target.value })}
              placeholder="Demographics, buyer motivations, objections, and daily frustrations."
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Target Locations / Markets
            </label>
            <textarea
              rows={3}
              value={draft.targetLocations}
              onChange={(e) => setDraft({ ...draft, targetLocations: e.target.value })}
              placeholder="e.g., United States, Canada, UK, Southeast Asia, local metro cities"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            />
          </div>
        </div>

        {/* Voice & Objectives */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Brand Voice & Communication Style
            </label>
            <textarea
              rows={3}
              value={draft.voiceTone}
              onChange={(e) => setDraft({ ...draft, voiceTone: e.target.value })}
              placeholder="e.g., Crisp, data-backed, conversational, authoritative without jargon"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Marketing Objectives & KPIs
            </label>
            <textarea
              rows={3}
              value={draft.goals}
              onChange={(e) => setDraft({ ...draft, goals: e.target.value })}
              placeholder="e.g., Increase newsletter signups, grow LinkedIn leads, improve Reels save-rate"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            />
          </div>
        </div>

        {/* Content Themes, Keywords/Hashtags & Competitors */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Preferred Content Themes & Pillars
            </label>
            <textarea
              rows={3}
              value={draft.contentThemes}
              onChange={(e) => setDraft({ ...draft, contentThemes: e.target.value })}
              placeholder="e.g., Behind-the-scenes R&D, customer spotlights, weekly how-to teardowns"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Keywords & Hashtags
            </label>
            <textarea
              rows={3}
              value={draft.keywordsAndHashtags}
              onChange={(e) => setDraft({ ...draft, keywordsAndHashtags: e.target.value })}
              placeholder="Core SEO terms, branded hashtags, and niche tags"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Visual Identity & Aesthetic Guidelines
            </label>
            <textarea
              rows={3}
              value={draft.visualIdentity}
              onChange={(e) => setDraft({ ...draft, visualIdentity: e.target.value })}
              placeholder="Photography lighting, typography feel, framing, and mood references"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Competitors (Comma-separated)
            </label>
            <textarea
              rows={3}
              value={draft.competitors}
              onChange={(e) => setDraft({ ...draft, competitors: e.target.value })}
              placeholder="List competitor brands, handles, or benchmark channels for this brand only"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            />
          </div>
        </div>

        {/* Palette */}
        <div className="border-t border-slate-200 pt-6 dark:border-slate-800">
          <label className="mb-3 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Brand Color Palette
          </label>
          <div className="flex flex-wrap items-center gap-4">
            {draft.colorPalette.map((hex, i) => (
              <div
                key={i}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-800 dark:bg-[#0D1528]"
              >
                <input
                  type="color"
                  value={hex}
                  onChange={(e) => handleColorChange(i, e.target.value)}
                  aria-label={`Brand color ${i + 1}`}
                  className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="font-mono text-xs text-slate-700 dark:text-slate-300 uppercase tabular-nums">
                  {hex}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Preferred Platforms & Social Media Links */}
        <div className="border-t border-slate-200/80 pt-6 dark:border-slate-800/80 space-y-5">
          <div>
            <label className="mb-3 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Preferred Social Platforms
            </label>
            <div className="flex flex-wrap gap-2">
              {ALL_PLATFORMS.map((platform) => {
                const selected = draft.preferredPlatforms.includes(platform);
                return (
                  <button
                    key={platform}
                    type="button"
                    onClick={() => togglePlatform(platform)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-cyan-600 text-white dark:bg-cyan-500/20 dark:text-cyan-300 dark:ring-1 dark:ring-cyan-400/40'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {platform}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-3 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Social Media Accounts / Handles / Links for {draft.name || 'this Brand'}
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {socialPlatformsToConfigure.map((platform) => (
                <div key={platform}>
                  <span className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                    {platform}
                  </span>
                  <input
                    type="text"
                    value={draft.socialLinks?.[platform] || ''}
                    onChange={(e) => handleSocialLinkChange(platform, e.target.value)}
                    placeholder={`@handle or URL for ${platform}`}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Brand-Specific Instructions & Guidelines Document Import */}
        <div className="border-t border-slate-200/80 pt-6 dark:border-slate-800/80">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Brand-Specific Instructions & Compliance Rules
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-300 dark:hover:border-cyan-400/40">
              <Upload className="h-3.5 w-3.5" />
              <span>Import .txt / .md</span>
              <input
                type="file"
                accept=".txt,.md,.csv,.json"
                onChange={handleGuidelinesImport}
                className="sr-only"
              />
            </label>
          </div>
          <textarea
            rows={4}
            value={draft.guidelinesText}
            onChange={(e) => setDraft({ ...draft, guidelinesText: e.target.value })}
            placeholder="Paste brand-specific instructions, messaging dos/don'ts, compliance rules, or banned words..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
          />
        </div>

        <div className="flex items-center justify-between border-t border-slate-200/80 pt-6 dark:border-slate-800/80">
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Last updated {new Date(draft.updatedAt).toLocaleDateString()}
          </p>
          <div className="flex items-center gap-3">
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-cyan-700 dark:text-cyan-300">
                <Check className="h-3.5 w-3.5" />
                Brand profile saved
              </span>
            )}
            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              className="rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 whitespace-nowrap"
            >
              Save Brand Profile
            </motion.button>
          </div>
        </div>
      </form>
    </div>
  );
};
