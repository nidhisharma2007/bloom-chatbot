import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowUpRight, Download, Trash2, Upload, X } from 'lucide-react';
import {
  AiSelectionConfig,
  ALL_PLATFORMS,
  AnalyticsReport,
  AnalyticsRow,
  BrandProfile,
  CalendarItem,
  CalendarItemStatus,
  CalendarPlan,
  SocialPlatform,
} from '../types/bloom';
import { BloomCore } from './BloomCore';
import { safeFetchJson } from '../utils/safeApi';
import {
  buildCsvPromptContext,
  mergeAnalyticsDatasets,
  parseAnalyticsCsvWithMapping,
} from '../utils/csvAnalytics';
import { CsvAiPromptPanel } from './CsvAiPromptPanel';

interface CalendarViewProps {
  brand: BrandProfile;
  aiConfig?: AiSelectionConfig;
  calendars: CalendarPlan[];
  reports?: AnalyticsReport[];
  prefillFocus?: string;
  onAddCalendar: (plan: CalendarPlan) => void;
  onUpdateCalendar: (plan: CalendarPlan) => void;
  onDeleteCalendar: (id: string) => void;
  onSendItemToStudio: (topic: string, platform: SocialPlatform) => void;
}

const GOALS = [
  'Follower Growth & Discovery',
  'Engagement & Saves',
  'Lead Generation & Traffic',
  'Product Launch & Conversions',
  'Brand Authority & Awareness',
];

const STATUSES: CalendarItemStatus[] = ['Planned', 'Drafting', 'Ready', 'Published'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  brand,
  aiConfig,
  calendars,
  reports = [],
  prefillFocus,
  onAddCalendar,
  onUpdateCalendar,
  onDeleteCalendar,
  onSendItemToStudio,
}) => {
  const [selectedId, setSelectedId] = useState<string>(calendars[0]?.id || '');
  const [viewMode, setViewMode] = useState<'timeline' | 'gantt' | 'table'>('timeline');
  const [inspectedItem, setInspectedItem] = useState<CalendarItem | null>(null);
  const [durationDays, setDurationDays] = useState<7 | 14 | 30>(14);
  const [postsPerWeek, setPostsPerWeek] = useState<number>(5);
  const [startDate, setStartDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [goal, setGoal] = useState<string>(GOALS[0]);
  const [campaignFocus, setCampaignFocus] = useState<string>(prefillFocus || '');
  const [campaignRequirements, setCampaignRequirements] = useState<string>('');
  const [platforms, setPlatforms] = useState<SocialPlatform[]>(
    brand.preferredPlatforms.length > 0 ? brand.preferredPlatforms.slice(0, 3) : ['Instagram', 'TikTok']
  );
  const [platformFilter, setPlatformFilter] = useState<string>('All');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedCsvReportId, setSelectedCsvReportId] = useState<string>(reports[0]?.id || '');
  const [uploadedCampaignCsv, setUploadedCampaignCsv] = useState<{
    fileName: string;
    rows: AnalyticsRow[];
  } | null>(null);

  const selectedBrandReport = reports.find((r) => r.id === selectedCsvReportId) || null;
  const calendarCsvRows = uploadedCampaignCsv?.rows || selectedBrandReport?.rows || [];
  const calendarCsvName =
    uploadedCampaignCsv?.fileName || selectedBrandReport?.fileName || '';

  const activePlan = calendars.find((c) => c.id === selectedId) || calendars[0] || null;

  const togglePlatform = (p: SocialPlatform) => {
    setPlatforms((prev) =>
      prev.includes(p) ? (prev.length > 1 ? prev.filter((x) => x !== p) : prev) : [...prev, p]
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignFocus.trim() || isGenerating) return;
    setIsGenerating(true);
    setErrorMsg('');

    try {
      const data = await safeFetchJson<{
        title?: string;
        weeklyThemes?: string[];
        batchingRecommendations?: string[];
        repurposingOpportunities?: string[];
        items?: Record<string, unknown>[];
      }>(
        '/api/bloom/calendar',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            goal,
            campaignFocus,
            campaignRequirements: campaignRequirements.trim() || undefined,
            durationDays,
            startDate,
            platforms,
            postsPerWeek,
            brand,
            csvContext:
              calendarCsvRows.length > 0
                ? buildCsvPromptContext(calendarCsvRows, {
                    datasetName: calendarCsvName,
                    scopeLabel: 'Campaign Planning',
                    extraContext: {
                      goal,
                      campaignFocus,
                      campaignRequirements: campaignRequirements.trim() || undefined,
                      platforms,
                      durationDays,
                    },
                  })
                : null,
            aiConfig,
          }),
        },
        'Calendar generation failed.'
      );

      const newPlan: CalendarPlan = {
        id: `cal-${Date.now()}`,
        brandId: brand.id,
        title: data.title || `${durationDays}-Day Campaign Calendar`,
        durationDays,
        goal,
        campaignRequirements: campaignRequirements.trim() || undefined,
        weeklyThemes: Array.isArray(data.weeklyThemes) ? data.weeklyThemes : [],
        batchingRecommendations: Array.isArray(data.batchingRecommendations)
          ? data.batchingRecommendations
          : [],
        repurposingOpportunities: Array.isArray(data.repurposingOpportunities)
          ? data.repurposingOpportunities
          : [],
        items: (Array.isArray(data.items) ? data.items : []).map((item, idx) => ({
          id: `item-${Date.now()}-${idx}`,
          date: String(item.date || startDate),
          dayLabel: String(item.dayLabel || `Day ${idx + 1}`),
          platform: (item.platform as SocialPlatform) || platforms[0],
          contentPillar: String(item.contentPillar || ''),
          topic: String(item.topic || ''),
          format: String(item.format || ''),
          hook: String(item.hook || ''),
          creativeDirection: String(item.creativeDirection || ''),
          captionBrief: String(item.captionBrief || ''),
          cta: String(item.cta || ''),
          objective: String(item.objective || goal),
          recommendedTime: String(item.recommendedTime || ''),
          status: 'Planned' as CalendarItemStatus,
        })),
        createdAt: new Date().toISOString(),
      };

      onAddCalendar(newPlan);
      setSelectedId(newPlan.id);
      setPlatformFilter('All');
      setInspectedItem(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate calendar.');
    } finally {
      setIsGenerating(false);
    }
  };

  const updateItemStatus = (itemId: string, status: CalendarItemStatus) => {
    if (!activePlan) return;
    const updated = {
      ...activePlan,
      items: activePlan.items.map((it) => (it.id === itemId ? { ...it, status } : it)),
    };
    onUpdateCalendar(updated);
    if (inspectedItem?.id === itemId) {
      setInspectedItem({ ...inspectedItem, status });
    }
  };

  const exportCsv = () => {
    if (!activePlan) return;
    const headers = [
      'Date',
      'Day',
      'Platform',
      'Status',
      'Content Pillar',
      'Topic',
      'Format',
      'Hook',
      'Creative Direction',
      'Caption Brief',
      'CTA',
      'Objective',
      'Recommended Time',
    ];
    const escape = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;
    const rows = activePlan.items.map((it) =>
      [
        it.date,
        it.dayLabel,
        it.platform,
        it.status,
        it.contentPillar,
        it.topic,
        it.format,
        it.hook,
        it.creativeDirection,
        it.captionBrief,
        it.cta,
        it.objective,
        it.recommendedTime,
      ]
        .map(escape)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activePlan.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const filteredItems = activePlan
    ? activePlan.items.filter((it) => platformFilter === 'All' || it.platform === platformFilter)
    : [];

  const availablePlatformsInPlan = activePlan
    ? Array.from(new Set(activePlan.items.map((it) => it.platform)))
    : [];

  const completedCount = activePlan
    ? activePlan.items.filter((i) => i.status === 'Ready' || i.status === 'Published').length
    : 0;
  const progressPct = activePlan && activePlan.items.length > 0
    ? Math.round((completedCount / activePlan.items.length) * 100)
    : 0;

  // Unique ordered dates for Gantt horizontal scale
  const ganttDates = useMemo(() => {
    if (filteredItems.length === 0) return [];
    return Array.from(new Set(filteredItems.map((i) => i.date))).sort();
  }, [filteredItems]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <div className="flex items-start gap-4 border-b border-slate-200/80 pb-6 dark:border-slate-800/80">
        <BloomCore
          state={isGenerating ? 'generating' : activePlan ? 'completed' : 'idle'}
          size="md"
          className="hidden sm:inline-flex"
        />
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Campaign & Content Calendar Planner
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Generate structured 7-day, 14-day, or 30-day publishing timelines for <span className="font-medium text-cyan-700 dark:text-cyan-300">{brand.name}</span>, explore Gantt distribution tracks, and send deliverables to Content Studio.
          </p>
        </div>
      </div>

      {/* Generator Form */}
      <form
        onSubmit={handleGenerate}
        className="mt-8 rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 space-y-5 dark:border-slate-800/90 dark:bg-[#0A101F]/85"
      >
        <div className="grid grid-cols-1 gap-5 md:grid-cols-4">
          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Campaign Focus or Core Theme
            </label>
            <input
              type="text"
              value={campaignFocus}
              onChange={(e) => setCampaignFocus(e.target.value)}
              placeholder="e.g., Q4 Product Launch & Community Growth Campaign"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Duration
            </label>
            <select
              value={durationDays}
              onChange={(e) => setDurationDays(Number(e.target.value) as 7 | 14 | 30)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            >
              <option value={7}>7-Day Sprint</option>
              <option value={14}>14-Day Campaign</option>
              <option value={30}>30-Day Monthly Plan</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100 tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Marketing Objective
            </label>
            <select
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            >
              {GOALS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Cadence (Posts per Week)
            </label>
            <select
              value={postsPerWeek}
              onChange={(e) => setPostsPerWeek(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
            >
              <option value={3}>3 posts / week</option>
              <option value={5}>5 posts / week</option>
              <option value={7}>7 posts / week (daily)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Campaign Requirements / Special Notes <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <textarea
            rows={2}
            value={campaignRequirements}
            onChange={(e) => setCampaignRequirements(e.target.value)}
            placeholder="e.g., Include 2 educational carousels per week, highlight customer proof, and keep weekends light..."
            className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Distribution Platforms
          </label>
          <div className="flex flex-wrap gap-2">
            {ALL_PLATFORMS.map((p) => {
              const active = platforms.includes(p);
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

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-[#0D1528]/70">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                Historical CSV Data for Campaign Grounding (Optional)
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Ground scheduled formats and themes in uploaded CSV performance and unlock AI campaign Q&A below.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {reports.length > 0 && !uploadedCampaignCsv && (
                <select
                  aria-label="Choose uploaded analytics dataset"
                  value={selectedCsvReportId}
                  onChange={(e) => setSelectedCsvReportId(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-800 dark:bg-[#060A15] dark:text-slate-200"
                >
                  <option value="">No CSV selected</option>
                  {reports.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.fileName} ({r.summary.totalPosts} posts)
                    </option>
                  ))}
                </select>
              )}
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#060A15] dark:text-slate-200">
                <Upload className="h-3.5 w-3.5 text-cyan-500" />
                <span>{uploadedCampaignCsv ? 'Replace CSV(s)' : 'Upload Campaign CSV(s)'}</span>
                <input
                  type="file"
                  accept=".csv,.tsv,.txt"
                  multiple
                  onChange={async (e) => {
                    const files = Array.from(e.target.files || []);
                    if (files.length === 0) return;
                    try {
                      const datasets = await Promise.all(
                        files.map(async (f, idx) => {
                          const text = await f.text();
                          const parsed = parseAnalyticsCsvWithMapping(text, {
                            fileId: `cal-csv-${Date.now()}-${idx}`,
                            fileName: f.name,
                            sizeBytes: f.size,
                          });
                          return { file: parsed.fileMeta, rows: parsed.rows };
                        })
                      );
                      const merged = mergeAnalyticsDatasets(datasets);
                      const label =
                        files.length === 1
                          ? files[0].name
                          : `${files.length} files (${files[0].name} +${files.length - 1} more)`;
                      setUploadedCampaignCsv({ fileName: label, rows: merged.rows });
                      setErrorMsg('');
                    } catch (err) {
                      setErrorMsg(
                        err instanceof Error ? err.message : 'Unable to parse campaign CSV.'
                      );
                    } finally {
                      e.target.value = '';
                    }
                  }}
                  className="sr-only"
                />
              </label>
              {uploadedCampaignCsv && (
                <button
                  type="button"
                  onClick={() => setUploadedCampaignCsv(null)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-500 hover:text-rose-500 dark:border-slate-800 dark:bg-[#060A15] dark:text-slate-400"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>{uploadedCampaignCsv.fileName}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <motion.button
            whileTap={{ scale: 0.98 }}
            type="submit"
            disabled={isGenerating || !campaignFocus.trim()}
            className="rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 whitespace-nowrap"
          >
            {isGenerating ? 'Building Calendar...' : 'Generate Content Calendar'}
          </motion.button>
        </div>
      </form>

      {calendarCsvRows.length > 0 && (
        <div className="mt-6">
          <CsvAiPromptPanel
            scopeKey={`${brand.id}:calendar:${calendarCsvName}`}
            workspaceSection="Campaign Planning"
            datasetName={calendarCsvName}
            rows={calendarCsvRows}
            totalRowsInCsv={calendarCsvRows.length}
            dateFilterLabel={`${durationDays}-day campaign window`}
            brand={brand}
            analysisMode="cross"
            aiConfig={aiConfig}
            extraContext={{
              goal,
              campaignFocus,
              campaignRequirements: campaignRequirements.trim() || undefined,
              targetPlatforms: platforms,
              durationDays,
              postsPerWeek,
            }}
            quickPrompts={[
              `Which formats and topics from this CSV should anchor our next ${durationDays}-day campaign?`,
              `Generate a data-backed posting cadence across ${platforms.join(', ')} with a visual timeline.`,
              `Forecast 30-day campaign growth estimates if we prioritize our top CSV formats.`,
            ]}
          />
        </div>
      )}

      {/* Active Plan Display */}
      {isGenerating && (
        <div className="mt-8 rounded-xl border border-cyan-500/30 bg-white/85 backdrop-blur-xl p-8 space-y-3 dark:border-cyan-400/25 dark:bg-[#0A101F]/85">
          <div className="h-5 w-1/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
          <div className="h-40 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
        </div>
      )}

      {!isGenerating && activePlan && (
        <div className="mt-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              {calendars.length > 1 && (
                <select
                  value={activePlan.id}
                  onChange={(e) => {
                    setSelectedId(e.target.value);
                    setPlatformFilter('All');
                    setInspectedItem(null);
                  }}
                  aria-label="Select saved calendar"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
                >
                  {calendars.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              )}
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {activePlan.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {activePlan.durationDays} days · {activePlan.items.length} deliverables · {progressPct}% ready/published
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100/90 p-1 dark:bg-[#060A15]">
                {(
                  [
                    { id: 'timeline', label: 'Visual Timeline' },
                    { id: 'gantt', label: 'Campaign Gantt' },
                    { id: 'table', label: 'Schedule Table' },
                  ] as const
                ).map((m) => {
                  const active = viewMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setViewMode(m.id)}
                      className={`relative rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'text-slate-900 dark:text-cyan-200'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="calendar-view-mode"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#131D35] dark:ring-1 dark:ring-cyan-400/25"
                        />
                      )}
                      <span className="relative z-10">{m.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-300 dark:hover:border-cyan-400/40 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download CSV</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onDeleteCalendar(activePlan.id);
                  setSelectedId('');
                  setInspectedItem(null);
                }}
                aria-label="Delete calendar"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-500 hover:text-rose-500 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Readiness Progress Bar + Platform Filter */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100/90 p-1 w-fit dark:bg-[#060A15]">
              {['All', ...availablePlatformsInPlan].map((plat) => {
                const active = platformFilter === plat;
                return (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => setPlatformFilter(plat)}
                    className={`relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'text-slate-900 dark:text-cyan-200'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="calendar-platform-filter"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#131D35] dark:ring-1 dark:ring-cyan-400/25"
                      />
                    )}
                    <span className="relative z-10">{plat}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 min-w-[200px]">
              <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                Production progress
              </span>
              <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-violet-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPct}%` }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
              <span className="font-mono text-xs font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                {progressPct}%
              </span>
            </div>
          </div>

          {/* Visual Timeline Mode */}
          {viewMode === 'timeline' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
              <div className={`relative space-y-4 ${inspectedItem ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
                <div className="absolute top-3 bottom-3 left-4 w-px bg-slate-200 dark:bg-slate-800" />
                <motion.div
                  key={`spine-${activePlan.id}-${filteredItems.length}`}
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                  style={{ transformOrigin: 'top' }}
                  className="absolute top-3 bottom-3 left-4 w-px bg-gradient-to-b from-cyan-400 to-violet-500/60"
                />

                {filteredItems.map((item, idx) => {
                  const isSelected = inspectedItem?.id === item.id;
                  const isDone = item.status === 'Ready' || item.status === 'Published';
                  return (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: Math.min(idx * 0.04, 0.4) }}
                      className="relative pl-10"
                    >
                      <span
                        className={`absolute top-5 left-[11px] h-2.5 w-2.5 rounded-full border-2 ${
                          isDone
                            ? 'border-cyan-400 bg-cyan-400'
                            : 'border-cyan-500 bg-white dark:bg-[#0A101F]'
                        }`}
                      />

                      <motion.div
                        onClick={() => setInspectedItem(item)}
                        whileHover={{ y: -1 }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setInspectedItem(item);
                          }
                        }}
                        className={`cursor-pointer rounded-xl border p-4 backdrop-blur-xl transition-colors ${
                          isSelected
                            ? 'border-cyan-500 bg-cyan-50/60 dark:border-cyan-400/60 dark:bg-cyan-500/10'
                            : 'border-slate-200/90 bg-white/85 hover:border-slate-300 dark:border-slate-800/90 dark:bg-[#0A101F]/85 dark:hover:border-cyan-400/35'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                              {item.date}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-cyan-700 dark:text-cyan-300">
                              {item.platform}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{item.format}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.contentPillar}</span>
                          </div>

                          <div
                            className="flex items-center gap-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <select
                              value={item.status}
                              onChange={(e) =>
                                updateItemStatus(item.id, e.target.value as CalendarItemStatus)
                              }
                              aria-label={`Status for ${item.topic}`}
                              className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-200"
                            >
                              {STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <h4 className="mt-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {item.topic}
                        </h4>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          Hook: {item.hook}
                        </p>
                      </motion.div>
                    </motion.div>
                  );
                })}
              </div>

              {/* Interactive Deliverable Inspector Panel */}
              <AnimatePresence>
                {inspectedItem && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.2 }}
                    className="sticky top-6 rounded-xl border border-cyan-500/30 bg-white/90 backdrop-blur-xl p-6 space-y-4 lg:col-span-5 dark:border-cyan-400/25 dark:bg-[#0A101F]/92"
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800/80">
                      <div>
                        <p className="font-mono text-xs text-cyan-700 dark:text-cyan-300 tabular-nums">
                          {inspectedItem.date} · {inspectedItem.platform} · {inspectedItem.format}
                        </p>
                        <h4 className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                          {inspectedItem.topic}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setInspectedItem(null)}
                        aria-label="Close inspector"
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="space-y-3 text-sm">
                      <div>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          Opening Hook
                        </span>
                        <p className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                          {inspectedItem.hook}
                        </p>
                      </div>
                      <div>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          Creative Direction
                        </span>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                          {inspectedItem.creativeDirection}
                        </p>
                      </div>
                      <div>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          Caption / Script Brief
                        </span>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                          {inspectedItem.captionBrief}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Call to Action
                          </span>
                          <p className="mt-0.5 text-xs font-medium text-slate-800 dark:text-slate-200">
                            {inspectedItem.cta}
                          </p>
                        </div>
                        <div>
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Publishing Window
                          </span>
                          <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
                            {inspectedItem.recommendedTime}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-slate-100 pt-4 dark:border-slate-800/80">
                      <button
                        type="button"
                        onClick={() =>
                          onSendItemToStudio(
                            `${inspectedItem.topic} — Hook idea: ${inspectedItem.hook}. Direction: ${inspectedItem.creativeDirection}`,
                            inspectedItem.platform
                          )
                        }
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400"
                      >
                        <span>Generate Full Script & Hooks in Studio</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Campaign Gantt Mode */}
          {viewMode === 'gantt' && (
            <div className="overflow-x-auto rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-5 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
              <div className="min-w-[720px] space-y-3">
                <div className="grid grid-cols-[180px_1fr] items-center gap-4 border-b border-slate-200 pb-2 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <span className="font-medium">Channel & Deliverable</span>
                  <div className="flex justify-between font-mono text-[11px] tabular-nums">
                    {ganttDates.map((d) => (
                      <span key={d}>{d.slice(5)}</span>
                    ))}
                  </div>
                </div>

                {filteredItems.map((item, idx) => {
                  const dateIdx = Math.max(0, ganttDates.indexOf(item.date));
                  const leftPct =
                    ganttDates.length <= 1 ? 0 : (dateIdx / ganttDates.length) * 100;
                  const widthPct = Math.max(12, 100 / Math.max(ganttDates.length, 1));
                  const isDone = item.status === 'Ready' || item.status === 'Published';
                  return (
                    <div
                      key={item.id}
                      className="grid grid-cols-[180px_1fr] items-center gap-4 py-1"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                          {item.topic}
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {item.platform} · {item.format}
                        </p>
                      </div>
                      <div className="relative h-7 rounded-lg bg-slate-100/80 dark:bg-[#060A15]">
                        <motion.button
                          type="button"
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: 0.35, delay: Math.min(idx * 0.03, 0.3) }}
                          style={{
                            left: `${Math.min(leftPct, 88)}%`,
                            width: `${widthPct}%`,
                            transformOrigin: 'left',
                          }}
                          onClick={() => {
                            setViewMode('timeline');
                            setInspectedItem(item);
                          }}
                          className={`absolute top-1 bottom-1 truncate rounded-md px-2 text-left text-[11px] font-medium transition-opacity hover:opacity-90 ${
                            isDone
                              ? 'bg-cyan-500 text-slate-950'
                              : 'bg-gradient-to-r from-cyan-600/85 to-violet-600/85 text-white'
                          }`}
                          title={`${item.date}: ${item.topic} (${item.status})`}
                        >
                          {item.status}
                        </motion.button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Schedule Table Mode */}
          {viewMode === 'table' && (
            <div className="overflow-x-auto rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl dark:border-slate-800/90 dark:bg-[#0A101F]/85">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-[#060A15] dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 whitespace-nowrap">Date & Window</th>
                    <th className="px-4 py-3 whitespace-nowrap">Platform & Format</th>
                    <th className="px-4 py-3">Topic, Hook & Direction</th>
                    <th className="px-4 py-3">CTA & Objective</th>
                    <th className="px-4 py-3 whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredItems.map((item) => (
                    <tr key={item.id} className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-4 whitespace-nowrap">
                        <p className="font-mono text-xs font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                          {item.date}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {item.dayLabel}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                          {item.recommendedTime}
                        </p>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {item.platform}
                        </p>
                        <p className="mt-0.5 text-xs text-cyan-700 dark:text-cyan-300">
                          {item.format}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {item.contentPillar}
                        </p>
                      </td>
                      <td className="px-4 py-4 min-w-[280px]">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {item.topic}
                        </p>
                        <p className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                          Hook: {item.hook}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                          {item.creativeDirection} · {item.captionBrief}
                        </p>
                      </td>
                      <td className="px-4 py-4 min-w-[180px] text-xs">
                        <p className="font-medium text-slate-800 dark:text-slate-200">{item.cta}</p>
                        <p className="mt-1 text-slate-500 dark:text-slate-400">{item.objective}</p>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <select
                          value={item.status}
                          onChange={(e) =>
                            updateItemStatus(item.id, e.target.value as CalendarItemStatus)
                          }
                          aria-label={`Status for ${item.topic}`}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-200"
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Weekly Themes, Batching, Repurposing */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-5 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
              <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Weekly Themes
              </h4>
              <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {activePlan.weeklyThemes.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-5 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
              <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Batching Workflow
              </h4>
              <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {activePlan.batchingRecommendations.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-5 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
              <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Repurposing Opportunities
              </h4>
              <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {activePlan.repurposingOpportunities.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {!isGenerating && !activePlan && (
        <div className="mt-8 rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-10 text-center dark:border-slate-800/90 dark:bg-[#0A101F]/85">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            No campaigns scheduled. Create your first campaign.
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
            Enter a campaign focus above and choose your platforms to build a tailored multi-platform timeline and Gantt schedule.
          </p>
        </div>
      )}
    </div>
  );
};
