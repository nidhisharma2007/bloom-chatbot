import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  CalendarRange,
  Check,
  Clock,
  Copy,
  FileSearch,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  AiSelectionConfig,
  ALL_PLATFORMS,
  AnalyticsAiInsights,
  AnalyticsReport,
  AnalyticsRow,
  BrandProfile,
  PlatformCompetitorRecord,
  PlatformCompetitorResult,
  PostDeepDiveRecord,
  PostDeepDiveResult,
  SocialPlatform,
} from '../types/bloom';
import { parseAnalyticsCsv, summarizeAnalyticsRows, buildCsvPromptContext } from '../utils/csvAnalytics';
import { computePlatformStats, PLATFORM_SPECS } from '../utils/platformIntel';
import { fileToAttachment } from '../utils/fileHelpers';
import { BloomCore } from './BloomCore';
import { safeFetchJson } from '../utils/safeApi';
import { CsvAiPromptPanel } from './CsvAiPromptPanel';

interface PlatformWorkspaceViewProps {
  brand: BrandProfile;
  aiConfig?: AiSelectionConfig;
  focusedPlatform: SocialPlatform;
  onChangeFocusedPlatform: (platform: SocialPlatform) => void;
  reports: AnalyticsReport[];
  onAddReport: (report: AnalyticsReport) => void;
  postAnalyses: PostDeepDiveRecord[];
  onAddPostAnalysis: (rec: PostDeepDiveRecord) => void;
  onDeletePostAnalysis: (id: string) => void;
  competitorIntel: PlatformCompetitorRecord[];
  onAddCompetitorIntel: (rec: PlatformCompetitorRecord) => void;
  onDeleteCompetitorIntel: (id: string) => void;
  onOpenPlatformCoPilot: (platform: SocialPlatform) => void;
  onOpenPlatformStudio: (platform: SocialPlatform, topic?: string) => void;
  onSwitchToCrossPlatform?: () => void;
}

type PlatformSubTab = 'dashboard' | 'post_analysis' | 'competitors';
type DatePreset = 'all' | '7d' | '14d' | '30d' | 'custom';
type PlatformChartMetric = 'views' | 'engagementRate' | 'saves' | 'shares' | 'followerGain';

const CHART_METRIC_LABELS: Record<PlatformChartMetric, { label: string; suffix: string }> = {
  views: { label: 'Views', suffix: '' },
  engagementRate: { label: 'Engagement %', suffix: '%' },
  saves: { label: 'Saves', suffix: '' },
  shares: { label: 'Shares', suffix: '' },
  followerGain: { label: 'Follower Gain', suffix: '' },
};

function filterRowsByDateRange(
  rows: AnalyticsRow[],
  preset: DatePreset,
  customStart: string,
  customEnd: string
): AnalyticsRow[] {
  if (preset === 'all') return rows;

  const parsedDates = rows
    .map((r) => Date.parse(r.date))
    .filter((t) => Number.isFinite(t));

  if (preset === 'custom') {
    const startTs = customStart ? Date.parse(customStart) : -Infinity;
    const endTs = customEnd ? Date.parse(customEnd) : Infinity;
    return rows.filter((r) => {
      const ts = Date.parse(r.date);
      if (!Number.isFinite(ts)) return true;
      return ts >= startTs && ts <= endTs;
    });
  }

  if (parsedDates.length === 0) return rows;
  const maxTs = Math.max(...parsedDates);
  const days = preset === '7d' ? 7 : preset === '14d' ? 14 : 30;
  const cutoff = maxTs - days * 86400 * 1000;
  return rows.filter((r) => {
    const ts = Date.parse(r.date);
    if (!Number.isFinite(ts)) return true;
    return ts >= cutoff;
  });
}

export const PlatformWorkspaceView: React.FC<PlatformWorkspaceViewProps> = ({
  brand,
  aiConfig,
  focusedPlatform,
  onChangeFocusedPlatform,
  reports,
  onAddReport,
  postAnalyses,
  onAddPostAnalysis,
  onDeletePostAnalysis,
  competitorIntel,
  onAddCompetitorIntel,
  onDeleteCompetitorIntel,
  onOpenPlatformCoPilot,
  onOpenPlatformStudio,
  onSwitchToCrossPlatform,
}) => {
  const [subTab, setSubTab] = useState<PlatformSubTab>('dashboard');
  const [selectedReportId, setSelectedReportId] = useState<string>(reports[0]?.id || '');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [chartMetric, setChartMetric] = useState<PlatformChartMetric>('views');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playIndex, setPlayIndex] = useState<number | null>(null);

  // Per-platform isolated AI diagnosis state
  const [platformAiMap, setPlatformAiMap] = useState<Record<string, AnalyticsAiInsights>>({});
  const [isLoadingPlatformAi, setIsLoadingPlatformAi] = useState(false);
  const [platformAiError, setPlatformAiError] = useState('');

  // Individual Post Deep-Dive state
  const [postTitle, setPostTitle] = useState('');
  const [postFormat, setPostFormat] = useState('');
  const [postCaption, setPostCaption] = useState('');
  const [postUrl, setPostUrl] = useState('');
  const [postNotes, setPostNotes] = useState('');
  const [selectedMetricsRow, setSelectedMetricsRow] = useState<AnalyticsRow | null>(null);
  const [postImageBase64, setPostImageBase64] = useState('');
  const [postImageMime, setPostImageMime] = useState('image/jpeg');
  const [postImagePreview, setPostImagePreview] = useState('');
  const [isAnalyzingPost, setIsAnalyzingPost] = useState(false);
  const [postError, setPostError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Platform Competitor Intelligence state
  const [competitorName, setCompetitorName] = useState('');
  const [competitorNotes, setCompetitorNotes] = useState('');
  const [competitorCsvByPlatform, setCompetitorCsvByPlatform] = useState<
    Record<string, { fileName: string; rows: AnalyticsRow[] }>
  >({});
  const [isAnalyzingCompetitor, setIsAnalyzingCompetitor] = useState(false);
  const [competitorError, setCompetitorError] = useState('');

  const spec = PLATFORM_SPECS[focusedPlatform] || PLATFORM_SPECS.Instagram;
  const activeReport = reports.find((r) => r.id === selectedReportId) || reports[0] || null;

  // Ordered platform tabs: brand preferred platforms first, then remaining platforms
  const orderedPlatforms = useMemo(() => {
    const pref = brand.preferredPlatforms || [];
    const rest = ALL_PLATFORMS.filter((p) => !pref.includes(p));
    return [...pref, ...rest];
  }, [brand.preferredPlatforms]);

  // Reset hovered/play state when switching platforms so charts never leak previous indices
  useEffect(() => {
    setHoveredIdx(null);
    setPlayIndex(null);
    setIsPlaying(false);
    setPlatformAiError('');
    setPostError('');
    setCompetitorError('');
    setSelectedMetricsRow(null);
    setPostFormat(spec.nativeFormats[0] || 'Post');
  }, [focusedPlatform, spec.nativeFormats]);

  // Strictly isolated rows for the active platform & selected date range
  const rawPlatformStats = useMemo(() => {
    if (!activeReport) return computePlatformStats([], focusedPlatform);
    return computePlatformStats(activeReport.rows, focusedPlatform);
  }, [activeReport, focusedPlatform]);

  const dateFilteredRows = useMemo(
    () => filterRowsByDateRange(rawPlatformStats.rows, datePreset, customStart, customEnd),
    [rawPlatformStats.rows, datePreset, customStart, customEnd]
  );

  const stats = useMemo(
    () => computePlatformStats(dateFilteredRows, focusedPlatform),
    [dateFilteredRows, focusedPlatform]
  );

  useEffect(() => {
    if (!isPlaying || stats.rows.length === 0) return;
    const timer = window.setInterval(() => {
      setPlayIndex((prev) => {
        if (prev === null) return 0;
        if (prev >= stats.rows.length - 1) {
          setIsPlaying(false);
          return stats.rows.length - 1;
        }
        return prev + 1;
      });
    }, 650);
    return () => window.clearInterval(timer);
  }, [isPlaying, stats.rows.length]);

  const platformPostRecords = useMemo(
    () =>
      postAnalyses.filter(
        (r) => r.brandId === brand.id && r.platform === focusedPlatform
      ),
    [postAnalyses, brand.id, focusedPlatform]
  );

  const platformCompetitorRecords = useMemo(
    () =>
      competitorIntel.filter(
        (r) => r.brandId === brand.id && r.platform === focusedPlatform
      ),
    [competitorIntel, brand.id, focusedPlatform]
  );

  const brandCompetitorChips = useMemo(() => {
    return (brand.competitors || '')
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }, [brand.competitors]);

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseAnalyticsCsv(text);
      const report: AnalyticsReport = {
        id: `rep-${Date.now()}`,
        brandId: brand.id,
        isSample: false,
        fileName: file.name,
        createdAt: new Date().toISOString(),
        summary: parsed.summary,
        platformBreakdown: parsed.platformBreakdown,
        formatBreakdown: parsed.formatBreakdown,
        rows: parsed.rows,
        aiInsights: {
          verifiedFindings: [
            `Parsed ${parsed.summary.totalPosts} posts from ${file.name}.`,
          ],
          aiEstimates: [
            'Click "Run Platform AI Diagnosis" to generate platform-isolated recommendations.',
          ],
          contentRankingsSummary: `Best post: ${parsed.summary.bestPostTitle}`,
          audienceAndFormatPatterns: `Top format: ${parsed.summary.topFormat}`,
          nextActions: [],
          roadmapPhases: [],
        },
      };
      onAddReport(report);
      setSelectedReportId(report.id);
    } catch (err) {
      setPlatformAiError(err instanceof Error ? err.message : 'Unable to parse CSV file.');
    } finally {
      e.target.value = '';
    }
  };

  const runPlatformDiagnosis = async () => {
    if (stats.rows.length === 0 || isLoadingPlatformAi) return;
    setIsLoadingPlatformAi(true);
    setPlatformAiError('');
    try {
      const { summary, platformBreakdown, formatBreakdown } = summarizeAnalyticsRows(stats.rows);
      const data = await safeFetchJson<AnalyticsAiInsights>(
        '/api/bloom/analyze-data',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            summary,
            platformBreakdown,
            formatBreakdown,
            sampleRows: stats.rows.slice(0, 60),
            goal: `${focusedPlatform} organic growth, retention, and conversion optimization (${brand.goals})`,
            analysisMode: 'individual',
            focusedPlatform,
            brand,
            aiConfig,
          }),
        },
        `Failed to analyze ${focusedPlatform} dataset.`
      );
      setPlatformAiMap((prev) => ({
        ...prev,
        [`${activeReport?.id || 'ds'}:${focusedPlatform}:${datePreset}`]: data,
      }));
    } catch (err) {
      setPlatformAiError(
        err instanceof Error ? err.message : `Unable to diagnose ${focusedPlatform} data.`
      );
    } finally {
      setIsLoadingPlatformAi(false);
    }
  };

  const handleAnalyzePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAnalyzingPost) return;
    setIsAnalyzingPost(true);
    setPostError('');
    try {
      const baseline =
        stats.totalPosts > 0
          ? {
              platform: focusedPlatform,
              totalPosts: stats.totalPosts,
              avgViews: Math.round(stats.totalViews / stats.totalPosts),
              avgEngagementRate: stats.avgEngagementRate,
              avgSaves: Math.round(stats.totalSaves / stats.totalPosts),
              avgShares: Math.round(stats.totalShares / stats.totalPosts),
            }
          : null;

      const data = await safeFetchJson<PostDeepDiveResult>(
        '/api/bloom/post-analysis',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            platform: focusedPlatform,
            postTitle,
            format: postFormat || spec.nativeFormats[0],
            captionOrScript: postCaption,
            postUrl,
            notes: postNotes,
            metricsRow: selectedMetricsRow,
            platformBaseline: baseline,
            imageBase64: postImageBase64,
            mimeType: postImageMime,
            brand,
            aiConfig,
          }),
        },
        'Post analysis failed.'
      );
      const record: PostDeepDiveRecord = {
        id: `post-${Date.now()}`,
        brandId: brand.id,
        platform: focusedPlatform,
        createdAt: new Date().toISOString(),
        result: data,
      };
      onAddPostAnalysis(record);
    } catch (err) {
      setPostError(err instanceof Error ? err.message : 'Unable to analyze post.');
    } finally {
      setIsAnalyzingPost(false);
    }
  };

  const handleAnalyzeCompetitor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!competitorName.trim() || isAnalyzingCompetitor) return;
    setIsAnalyzingCompetitor(true);
    setCompetitorError('');
    try {
      const compCsv = competitorCsvByPlatform[focusedPlatform];
      const csvSnippet =
        compCsv && compCsv.rows.length > 0
          ? `\n\nUPLOADED COMPETITOR CSV (${compCsv.fileName}, ${compCsv.rows.length} rows):\n${JSON.stringify(
              buildCsvPromptContext(compCsv.rows, {
                datasetName: compCsv.fileName,
                scopeLabel: `${focusedPlatform} Competitor CSV`,
              })
            ).slice(0, 5000)}`
          : '';

      const data = await safeFetchJson<PlatformCompetitorResult>(
        '/api/bloom/competitor-analysis',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            platform: focusedPlatform,
            competitorName: competitorName.trim(),
            notes: `${competitorNotes.trim()}${csvSnippet}`.trim(),
            goal: brand.goals,
            brand,
            aiConfig,
          }),
        },
        'Competitor analysis failed.'
      );
      const record: PlatformCompetitorRecord = {
        id: `comp-${Date.now()}`,
        brandId: brand.id,
        platform: focusedPlatform,
        competitorName: competitorName.trim(),
        notes: competitorNotes.trim(),
        createdAt: new Date().toISOString(),
        result: data,
      };
      onAddCompetitorIntel(record);
      setCompetitorName('');
      setCompetitorNotes('');
    } catch (err) {
      setCompetitorError(
        err instanceof Error ? err.message : 'Unable to analyze competitor.'
      );
    } finally {
      setIsAnalyzingCompetitor(false);
    }
  };

  const launchRowDeepDive = (row: AnalyticsRow) => {
    setSelectedMetricsRow(row);
    setPostTitle(row.title);
    setPostFormat(row.format);
    setPostNotes(
      `Published ${row.date}${row.postTime ? ` at ${row.postTime}` : ''}. Format: ${row.format}. Engagement rate: ${row.engagementRate}%.`
    );
    setSubTab('post_analysis');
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

  // SVG Chart Geometry (strictly from stats.rows)
  const chartGeom = useMemo(() => {
    const W = 680;
    const H = 210;
    const padL = 44;
    const padR = 20;
    const padT = 20;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const rows = stats.rows.slice(0, 24);
    if (rows.length === 0) {
      return { W, H, padL, padR, padT, padB, plotW, plotH, points: [], linePath: '', areaPath: '', maxVal: 1 };
    }
    const values = rows.map((r) => Number(r[chartMetric]) || 0);
    const maxVal = Math.max(...values, 1);
    const points = rows.map((row, idx) => {
      const x =
        rows.length === 1
          ? padL + plotW / 2
          : padL + (idx / (rows.length - 1)) * plotW;
      const val = Number(row[chartMetric]) || 0;
      const y = padT + plotH - (val / maxVal) * plotH;
      return { x, y, val, row, idx };
    });
    const linePath = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
    return { W, H, padL, padR, padT, padB, plotW, plotH, points, linePath, areaPath, maxVal };
  }, [stats.rows, chartMetric]);

  const focusedIdx =
    hoveredIdx ?? playIndex ?? (chartGeom.points.length > 0 ? chartGeom.points.length - 1 : null);
  const focusedPoint = focusedIdx !== null ? chartGeom.points[focusedIdx] || null : null;

  const currentAiDiagnosis =
    platformAiMap[`${activeReport?.id || 'ds'}:${focusedPlatform}:${datePreset}`] || null;

  const maxFormatEr = Math.max(
    ...stats.formatBreakdown.map((f) => f.avgEngagementRate),
    1
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8 space-y-6">
      {/* Workspace Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 pb-6 dark:border-slate-800/80">
        <div className="flex items-start gap-4">
          <BloomCore
            state={
              isLoadingPlatformAi || isAnalyzingPost || isAnalyzingCompetitor
                ? 'analysing'
                : isPlaying
                ? 'generating'
                : 'idle'
            }
            size="md"
            className="hidden sm:inline-flex"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-700 dark:text-cyan-300">
              <span className="font-semibold">MODE B · Independent Platform Workspace</span>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                Scoped to {brand.name} · {focusedPlatform} only
              </span>
            </div>
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {focusedPlatform} Intelligence Hub
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              {spec.tagline}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSwitchToCrossPlatform && (
            <button
              type="button"
              onClick={onSwitchToCrossPlatform}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-200 whitespace-nowrap"
            >
              <BarChart3 className="h-3.5 w-3.5 text-cyan-500" />
              <span>Mode A: Cross-Platform View</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenPlatformCoPilot(focusedPlatform)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-50/70 px-3 py-2 text-xs font-medium text-cyan-800 transition-colors hover:bg-cyan-100 dark:bg-cyan-500/12 dark:text-cyan-300 dark:hover:bg-cyan-500/20 whitespace-nowrap"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>{focusedPlatform} Co-Pilot</span>
            <ArrowUpRight className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onOpenPlatformStudio(focusedPlatform)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Create {focusedPlatform} Content</span>
          </button>
        </div>
      </div>

      {/* Platform Switcher Strip */}
      <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-3 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {orderedPlatforms.map((platform) => {
              const active = platform === focusedPlatform;
              const rowCount = activeReport
                ? computePlatformStats(activeReport.rows, platform).totalPosts
                : 0;
              return (
                <button
                  key={platform}
                  type="button"
                  onClick={() => onChangeFocusedPlatform(platform)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-cyan-600 text-white dark:bg-cyan-500/20 dark:text-cyan-200 dark:ring-1 dark:ring-cyan-400/50'
                      : 'bg-slate-100/90 text-slate-600 hover:bg-slate-200 dark:bg-[#0E1629] dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{platform}</span>
                  {activeReport && (
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        active ? 'opacity-90' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {rowCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {activeReport && reports.length > 1 && (
              <select
                aria-label="Select dataset"
                value={activeReport.id}
                onChange={(e) => setSelectedReportId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-200"
              >
                {reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.fileName}
                  </option>
                ))}
              </select>
            )}
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-200 whitespace-nowrap">
              <Upload className="h-3.5 w-3.5 text-cyan-500" />
              <span>Upload CSV</span>
              <input
                type="file"
                accept=".csv,.tsv,.txt"
                onChange={handleCsvUpload}
                className="sr-only"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Sub-Workspace Tabs + Date Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100/90 p-1 dark:bg-[#060A15]">
          {(
            [
              { id: 'dashboard', label: `${focusedPlatform} Analytics & Charts`, icon: BarChart3 },
              { id: 'post_analysis', label: 'Individual Post Analysis', icon: FileSearch },
              { id: 'competitors', label: `${focusedPlatform} Competitor Intel`, icon: Users },
            ] as const
          ).map((t) => {
            const active = subTab === t.id;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`relative inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'text-slate-900 dark:text-cyan-200'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="platform-subtab"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#131D35] dark:ring-1 dark:ring-cyan-400/25"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>

        {subTab === 'dashboard' && stats.totalPosts > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <CalendarRange className="h-3.5 w-3.5 text-slate-400" />
            <div className="flex items-center gap-1 rounded-lg bg-slate-100/90 p-1 dark:bg-[#060A15]">
              {(
                [
                  { id: 'all', label: 'All Dates' },
                  { id: '7d', label: '7D' },
                  { id: '14d', label: '14D' },
                  { id: '30d', label: '30D' },
                  { id: 'custom', label: 'Custom' },
                ] as const
              ).map((dp) => (
                <button
                  key={dp.id}
                  type="button"
                  onClick={() => setDatePreset(dp.id)}
                  className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                    datePreset === dp.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#131D35] dark:text-cyan-200'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {dp.label}
                </button>
              ))}
            </div>
            {datePreset === 'custom' && (
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-800 dark:bg-[#0D1528]"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-800 dark:bg-[#0D1528]"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* =================================================================== */}
      {/* SUB-TAB 1: PLATFORM-ISOLATED DASHBOARD & CHARTS                      */}
      {/* =================================================================== */}
      {subTab === 'dashboard' && (
        <div className="space-y-6">
          {spec.matchNote && (
            <p className="text-xs text-cyan-700 dark:text-cyan-300">
              {spec.matchNote}
            </p>
          )}

          {stats.totalPosts === 0 ? (
            <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-10 text-center space-y-4 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                No {focusedPlatform} rows in the active dataset
              </h3>
              <p className="mx-auto max-w-xl text-sm text-slate-500 dark:text-slate-400">
                {activeReport
                  ? `Your currently loaded dataset (${activeReport.fileName}) contains 0 rows tagged "${focusedPlatform}". Bloom keeps every platform strictly isolated so metrics from other networks are never mixed in.`
                  : `Upload your ${focusedPlatform} CSV export to populate isolated charts, KPIs, and format rankings.`}
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-1">
                {!activeReport && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-cyan-500 dark:text-slate-950">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload CSV</span>
                    <input
                      type="file"
                      accept=".csv,.tsv,.txt"
                      onChange={handleCsvUpload}
                      className="sr-only"
                    />
                  </label>
                )}
                <button
                  type="button"
                  onClick={() => setSubTab('post_analysis')}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-200"
                >
                  Analyze a Single {focusedPlatform} Post
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('competitors')}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-200"
                >
                  Audit {focusedPlatform} Competitors
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Platform-Native KPI Strip */}
              <div className="grid grid-cols-2 divide-y divide-slate-200 rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:divide-slate-800 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                <div className="p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {focusedPlatform} Views
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {stats.totalViews.toLocaleString()}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {stats.totalPosts} {focusedPlatform} posts
                  </p>
                </div>

                <div className="p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Avg Engagement Rate
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-cyan-700 dark:text-cyan-400 tabular-nums">
                    {stats.avgEngagementRate}%
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {focusedPlatform === 'YouTube'
                      ? `${stats.totalClicks.toLocaleString()} clicks`
                      : `${stats.totalFollowerGain.toLocaleString()} follower gain`}
                  </p>
                </div>

                <div className="p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {focusedPlatform === 'YouTube'
                      ? 'Watch Time / AVD'
                      : focusedPlatform === 'LinkedIn'
                      ? 'Link Clicks'
                      : 'Saves & Shares'}
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {focusedPlatform === 'YouTube'
                      ? stats.availability.hasWatchTime
                        ? `${Math.round(stats.totalWatchTimeMinutes / 60).toLocaleString()} hrs`
                        : 'Not in CSV'
                      : focusedPlatform === 'LinkedIn'
                      ? stats.totalClicks.toLocaleString()
                      : (stats.totalSaves + stats.totalShares).toLocaleString()}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {focusedPlatform === 'YouTube'
                      ? stats.availability.hasAvgViewDuration
                        ? `Avg ${stats.avgViewDurationSec}s duration`
                        : 'AVD column not provided'
                      : focusedPlatform === 'LinkedIn'
                      ? `${stats.totalShares.toLocaleString()} reposts`
                      : `${stats.totalSaves.toLocaleString()} saves · ${stats.totalShares.toLocaleString()} shares`}
                  </p>
                </div>

                <div className="p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {focusedPlatform === 'YouTube' && stats.availability.hasCtr
                      ? 'Avg Thumbnail CTR'
                      : 'Top Performing Format'}
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {focusedPlatform === 'YouTube' && stats.availability.hasCtr
                      ? `${stats.avgCtr}%`
                      : stats.formatBreakdown[0]?.label || 'Post'}
                  </p>
                  <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                    Lead: {stats.bestPost?.title || '-'}
                  </p>
                </div>
              </div>

              {/* Separate Platform-Specific Charts */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Chart 1: Platform Trajectory */}
                <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 lg:col-span-7 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {focusedPlatform} Performance Trajectory
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {spec.trajectoryChartExplain}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (isPlaying) setIsPlaying(false);
                          else {
                            if (playIndex === null || playIndex >= stats.rows.length - 1) {
                              setPlayIndex(0);
                            }
                            setHoveredIdx(null);
                            setIsPlaying(true);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-200"
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="h-3 w-3 text-cyan-400" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3 text-cyan-400" />
                            <span>Play</span>
                          </>
                        )}
                      </button>
                      {playIndex !== null && (
                        <button
                          type="button"
                          onClick={() => {
                            setPlayIndex(0);
                            setIsPlaying(true);
                          }}
                          aria-label="Replay"
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:text-slate-900 dark:border-slate-800 dark:bg-[#0D1528]"
                        >
                          <RotateCcw className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100/90 p-1 dark:bg-[#060A15]">
                      {(Object.keys(CHART_METRIC_LABELS) as PlatformChartMetric[]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setChartMetric(m)}
                          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                            chartMetric === m
                              ? 'bg-white text-slate-900 shadow-xs dark:bg-[#131D35] dark:text-cyan-200'
                              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                          }`}
                        >
                          {CHART_METRIC_LABELS[m].label}
                        </button>
                      ))}
                    </div>

                    {focusedPoint && (
                      <div className="text-right text-xs">
                        <p className="max-w-[210px] truncate font-medium text-slate-900 dark:text-slate-100">
                          {focusedPoint.row.title}
                        </p>
                        <p className="font-mono text-cyan-700 dark:text-cyan-400 tabular-nums">
                          {focusedPoint.row.date} · {focusedPoint.val.toLocaleString()}
                          {CHART_METRIC_LABELS[chartMetric].suffix}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-4">
                    <svg
                      viewBox={`0 0 ${chartGeom.W} ${chartGeom.H}`}
                      className="h-52 w-full select-none overflow-visible"
                      role="img"
                      aria-label={`${focusedPlatform} trajectory chart`}
                      onMouseLeave={() => setHoveredIdx(null)}
                    >
                      <defs>
                        <linearGradient id="platformAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.24" />
                          <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.01" />
                        </linearGradient>
                      </defs>

                      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                        const y = chartGeom.padT + chartGeom.plotH * (1 - t);
                        const tickVal = Math.round(chartGeom.maxVal * t);
                        return (
                          <g key={t}>
                            <line
                              x1={chartGeom.padL}
                              y1={y}
                              x2={chartGeom.W - chartGeom.padR}
                              y2={y}
                              stroke="currentColor"
                              className="text-slate-200 dark:text-slate-800/80"
                              strokeDasharray={t === 0 ? undefined : '3 4'}
                            />
                            <text
                              x={chartGeom.padL - 8}
                              y={y + 3}
                              textAnchor="end"
                              className="fill-slate-400 font-mono text-[10px]"
                            >
                              {chartMetric === 'engagementRate'
                                ? `${(chartGeom.maxVal * t).toFixed(1)}%`
                                : tickVal >= 1000
                                ? `${(tickVal / 1000).toFixed(0)}k`
                                : tickVal}
                            </text>
                          </g>
                        );
                      })}

                      {chartGeom.areaPath && (
                        <path d={chartGeom.areaPath} fill="url(#platformAreaGrad)" />
                      )}
                      {chartGeom.linePath && (
                        <motion.path
                          key={`plat-line-${focusedPlatform}-${chartMetric}-${stats.totalPosts}`}
                          d={chartGeom.linePath}
                          fill="none"
                          stroke="#06B6D4"
                          strokeWidth="2.25"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                        />
                      )}

                      {chartGeom.points.map((p, i) => {
                        const isFocused = focusedPoint?.idx === i;
                        return (
                          <g
                            key={`${p.row.date}-${i}`}
                            className="cursor-pointer"
                            onMouseEnter={() => {
                              setIsPlaying(false);
                              setHoveredIdx(i);
                            }}
                            onClick={() => {
                              setIsPlaying(false);
                              setPlayIndex(i);
                            }}
                          >
                            <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
                            {isFocused && (
                              <circle cx={p.x} cy={p.y} r="8" fill="#22D3EE" opacity="0.22" />
                            )}
                            <circle
                              cx={p.x}
                              cy={p.y}
                              r={isFocused ? 4.5 : 3.2}
                              className={
                                isFocused
                                  ? 'fill-cyan-400 stroke-white dark:stroke-[#0A101F]'
                                  : 'fill-white stroke-cyan-500 dark:fill-[#0A101F]'
                              }
                              strokeWidth="2"
                            />
                            <text
                              x={p.x}
                              y={chartGeom.H - 10}
                              textAnchor="middle"
                              className="fill-slate-400 font-mono text-[10px]"
                            >
                              {p.row.date.slice(5)}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>

                {/* Chart 2: Platform Format Comparison + Posting Time / Availability */}
                <div className="space-y-6 lg:col-span-5">
                  <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {focusedPlatform === 'YouTube'
                        ? 'YouTube Shorts vs Long-Form Video'
                        : `${focusedPlatform} Format Comparison`}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {spec.formatChartExplain}
                    </p>

                    <div className="mt-4 space-y-3">
                      {stats.formatBreakdown.map((item, idx) => {
                        const pct = Math.max(
                          8,
                          Math.round((item.avgEngagementRate / maxFormatEr) * 100)
                        );
                        return (
                          <div key={item.label} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-slate-800 dark:text-slate-200">
                                {item.label}{' '}
                                <span className="text-slate-400 tabular-nums">({item.posts})</span>
                              </span>
                              <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                                {item.avgEngagementRate}% ER · {item.avgViews.toLocaleString()} avg views
                              </span>
                            </div>
                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#060A15]">
                              <motion.div
                                key={`fmt-${focusedPlatform}-${item.label}-${stats.totalPosts}`}
                                initial={{ width: 0 }}
                                animate={{ width: `${pct}%` }}
                                transition={{ duration: 0.65, delay: idx * 0.08 }}
                                className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-violet-500"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Posting Time Breakdown or Honest Metric Availability Notice */}
                  <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-5 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-cyan-500" />
                      <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Posting Time & Metric Coverage
                      </h4>
                    </div>

                    {stats.availability.hasPostTime && stats.timeWindowBreakdown.length > 0 ? (
                      <div className="mt-3 space-y-2">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Computed from actual `post_time` timestamps in your {focusedPlatform} rows:
                        </p>
                        {stats.timeWindowBreakdown.map((tw) => (
                          <div
                            key={tw.window}
                            className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-[#0D1528]"
                          >
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {tw.window} ({tw.posts})
                            </span>
                            <span className="font-mono text-cyan-700 dark:text-cyan-300 tabular-nums">
                              {tw.avgEngagementRate}% ER
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-400/25 dark:bg-amber-950/25 dark:text-amber-200">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <p>
                          Posting-time breakdown is unavailable because no `post_time` timestamps exist in the current {focusedPlatform} rows. Bloom will never fabricate optimal posting-hour charts without timestamp data.
                        </p>
                      </div>
                    )}

                    {/* Missing Platform-Native Metric Transparency */}
                    {focusedPlatform === 'YouTube' &&
                      (!stats.availability.hasWatchTime || !stats.availability.hasCtr) && (
                        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                          Note: Missing CSV columns (such as `watch_time_minutes`, `avg_view_duration_sec`, or `ctr`) are marked as not provided rather than estimated.
                        </p>
                      )}
                  </div>
                </div>
              </div>

              {/* Platform-Isolated CSV AI Prompt */}
              <CsvAiPromptPanel
                scopeKey={`${brand.id}:platform-dash:${focusedPlatform}:${activeReport?.id || 'none'}:${datePreset}`}
                workspaceSection={`${focusedPlatform} Analytics Hub`}
                datasetName={activeReport?.fileName || `${focusedPlatform} Dataset`}
                rows={stats.rows}
                totalRowsInCsv={rawPlatformStats.rows.length}
                dateFilterLabel={
                  datePreset === 'custom'
                    ? `${customStart || '...'} to ${customEnd || '...'}`
                    : datePreset
                }
                brand={brand}
                analysisMode="individual"
                focusedPlatform={focusedPlatform}
                aiConfig={aiConfig}
                quickPrompts={[
                  `Which ${focusedPlatform} formats and hooks drive the highest saves and engagement?`,
                  `Compare ${focusedPlatform} top posts vs bottom posts with a table.`,
                  `Build a 14-day ${focusedPlatform} optimization plan from these metrics.`,
                  `Estimate next 30-day ${focusedPlatform} reach potential if we scale top formats.`,
                ]}
              />

              {/* Platform-Only AI Diagnosis Trigger & Output */}
              <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {focusedPlatform}-Only Strategic Diagnosis & Roadmap
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Analyzes strictly your filtered {focusedPlatform} rows and distinguishes verified metrics from AI hypotheses.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isLoadingPlatformAi}
                    onClick={runPlatformDiagnosis}
                    className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 disabled:opacity-50 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 whitespace-nowrap"
                  >
                    {isLoadingPlatformAi
                      ? `Analyzing ${focusedPlatform}...`
                      : `Run ${focusedPlatform} AI Diagnosis`}
                  </button>
                </div>

                {platformAiError && (
                  <p role="alert" className="mt-3 text-xs text-rose-500">
                    {platformAiError}
                  </p>
                )}

                {currentAiDiagnosis && (
                  <div className="mt-5 grid grid-cols-1 gap-5 border-t border-slate-200/80 pt-5 md:grid-cols-2 dark:border-slate-800">
                    <div>
                      <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                        Verified {focusedPlatform} Findings
                      </p>
                      <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {currentAiDiagnosis.verifiedFindings.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-violet-700 dark:text-violet-300">
                        AI Hypotheses & Growth Opportunities
                      </p>
                      <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {currentAiDiagnosis.aiEstimates.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              {/* Isolated Platform Post Table with 1-Click Deep-Dive */}
              <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {focusedPlatform} Post Performance Log
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Click &ldquo;Deep-Dive&rdquo; on any post for tailored optimization
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 font-medium text-slate-500 dark:border-slate-800 dark:bg-[#060A15] dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3 whitespace-nowrap">Date</th>
                        <th className="px-4 py-3 whitespace-nowrap">Format</th>
                        <th className="px-4 py-3">Post Title</th>
                        <th className="px-4 py-3 text-right whitespace-nowrap">Views</th>
                        <th className="px-4 py-3 text-right whitespace-nowrap">Saves</th>
                        <th className="px-4 py-3 text-right whitespace-nowrap">Eng. Rate</th>
                        <th className="px-4 py-3 text-right whitespace-nowrap">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {stats.rows.map((row, idx) => (
                        <tr
                          key={`${row.title}-${idx}`}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                        >
                          <td className="px-4 py-3 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                            {row.date}
                          </td>
                          <td className="px-4 py-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {row.format}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                            {row.title}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                            {row.views.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                            {row.saves.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-cyan-700 dark:text-cyan-400 tabular-nums">
                            {row.engagementRate}%
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => launchRowDeepDive(row)}
                              className="rounded-md border border-cyan-500/40 bg-cyan-50/70 px-2.5 py-1 text-[11px] font-medium text-cyan-800 hover:bg-cyan-100 dark:bg-cyan-500/12 dark:text-cyan-300 dark:hover:bg-cyan-500/20"
                            >
                              Deep-Dive
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 2: INDIVIDUAL POST DEEP-DIVE ANALYSIS                        */}
      {/* =================================================================== */}
      {subTab === 'post_analysis' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAnalyzePost}
            className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 space-y-4 lg:col-span-5 dark:border-slate-800/90 dark:bg-[#0A101F]/85"
          >
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Individual {focusedPlatform} Post Analyzer
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Inspect why a specific {focusedPlatform} post succeeded or stalled and get platform-native rewrites.
              </p>
            </div>

            {stats.rows.length > 0 && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Quick-fill from uploaded {focusedPlatform} posts
                </label>
                <select
                  value={selectedMetricsRow?.title || ''}
                  onChange={(e) => {
                    const row = stats.rows.find((r) => r.title === e.target.value) || null;
                    setSelectedMetricsRow(row);
                    if (row) {
                      setPostTitle(row.title);
                      setPostFormat(row.format);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
                >
                  <option value="">-- Enter custom post or choose from CSV --</option>
                  {stats.rows.map((r, i) => (
                    <option key={`${r.title}-${i}`} value={r.title}>
                      {r.title} ({r.engagementRate}% ER · {r.views.toLocaleString()} views)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Format
                </label>
                <select
                  value={postFormat}
                  onChange={(e) => setPostFormat(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
                >
                  {spec.nativeFormats.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Post URL (optional reference)
                </label>
                <input
                  type="url"
                  value={postUrl}
                  onChange={(e) => setPostUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Post Title / Hook
              </label>
              <input
                type="text"
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder={`e.g., 3 Barrier Mistakes on ${focusedPlatform}`}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Caption / Script / Copy
              </label>
              <textarea
                rows={3}
                value={postCaption}
                onChange={(e) => setPostCaption(e.target.value)}
                placeholder={`Paste the ${focusedPlatform} caption, script, or thread copy...`}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Observed Metrics / Notes
              </label>
              <textarea
                rows={2}
                value={postNotes}
                onChange={(e) => setPostNotes(e.target.value)}
                placeholder="Any extra context (e.g., high impressions but low CTR, dropped off at 4s)..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-300">
                <Upload className="h-3.5 w-3.5 text-cyan-500" />
                <span>
                  {postImagePreview ? 'Replace Creative / Thumbnail' : 'Attach Creative / Thumbnail (Optional)'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const att = await fileToAttachment(file);
                    setPostImageBase64(att.base64Data || '');
                    setPostImageMime(att.mimeType || 'image/jpeg');
                    setPostImagePreview(att.previewUrl || '');
                  }}
                  className="sr-only"
                />
              </label>
              {postImagePreview && (
                <img
                  src={postImagePreview}
                  alt="Attached creative"
                  className="mt-2 h-24 rounded-lg border border-slate-200 object-cover dark:border-slate-800"
                />
              )}
            </div>

            {postError && (
              <p role="alert" className="text-xs text-rose-500">
                {postError}
              </p>
            )}

            <button
              type="submit"
              disabled={isAnalyzingPost}
              className="w-full rounded-lg bg-cyan-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50 dark:bg-cyan-500 dark:text-slate-950"
            >
              {isAnalyzingPost ? `Auditing ${focusedPlatform} Post...` : `Analyze ${focusedPlatform} Post`}
            </button>
          </form>

          <div className="space-y-4 lg:col-span-7">
            {platformPostRecords.length === 0 ? (
              <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-10 text-center dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  No {focusedPlatform} post audits saved yet
                </h4>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Select a post from your {focusedPlatform} dataset or paste any post details on the left to diagnose strengths, weaknesses, and get platform-specific rewrites.
                </p>
              </div>
            ) : (
              platformPostRecords.map((rec) => {
                const r = rec.result;
                const rewriteCopy = `${r.captionOrScriptRewrite.hook}\n\n${r.captionOrScriptRewrite.body}\n\n${r.captionOrScriptRewrite.cta}`;
                return (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 space-y-4 dark:border-slate-800/90 dark:bg-[#0A101F]/85"
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 pb-3 dark:border-slate-800">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-cyan-700 dark:text-cyan-300">
                            {r.platform} · {r.format}
                          </span>
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {r.performanceVerdict}
                          </span>
                        </div>
                        <h4 className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                          {r.postTitle}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeletePostAnalysis(rec.id)}
                        aria-label="Delete audit"
                        className="rounded p-1 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {r.verifiedMetricsUsed.length > 0 && (
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          Verified Metrics Used:{' '}
                        </span>
                        {r.verifiedMetricsUsed.join(' · ')}
                      </div>
                    )}

                    <div className="rounded-lg border border-amber-500/25 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:border-amber-400/25 dark:bg-amber-950/25 dark:text-amber-200">
                      <span className="font-semibold">Data Availability: </span>
                      {r.unavailableMetricsNotice}
                    </div>

                    <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {r.whyItPerformed}
                    </p>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                      <div>
                        <p className="font-semibold text-teal-700 dark:text-teal-300">Strengths</p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700 dark:text-slate-300">
                          {r.strengths.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-rose-700 dark:text-rose-300">Weaknesses</p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700 dark:text-slate-300">
                          {r.weaknesses.map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4 space-y-2 dark:border-slate-800 dark:bg-[#0D1528]">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                          {focusedPlatform}-Tailored Rewrite
                        </p>
                        <button
                          type="button"
                          onClick={() => copyText(rec.id, rewriteCopy)}
                          className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-cyan-400"
                        >
                          {copiedKey === rec.id ? (
                            <>
                              <Check className="h-3 w-3 text-cyan-400" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copy Rewrite</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {r.captionOrScriptRewrite.hook}
                      </p>
                      <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {r.captionOrScriptRewrite.body}
                      </p>
                      <p className="text-xs font-medium text-cyan-700 dark:text-cyan-300">
                        {r.captionOrScriptRewrite.cta}
                      </p>
                    </div>

                    <div className="text-xs space-y-1.5 text-slate-600 dark:text-slate-400">
                      <p>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          Format Recommendation:{' '}
                        </span>
                        {r.platformSpecificTweaks.formatRecommendation}
                      </p>
                      {r.platformSpecificTweaks.thumbnailConcept && (
                        <p>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            Thumbnail / Cover Concept:{' '}
                          </span>
                          {r.platformSpecificTweaks.thumbnailConcept}
                        </p>
                      )}
                      {r.platformSpecificTweaks.titleOptions &&
                        r.platformSpecificTweaks.titleOptions.length > 0 && (
                          <p>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              Title Options:{' '}
                            </span>
                            {r.platformSpecificTweaks.titleOptions.join(' | ')}
                          </p>
                        )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Post Deep-Dive CSV Q&A */}
      {subTab === 'post_analysis' && stats.rows.length > 0 && (
        <CsvAiPromptPanel
          scopeKey={`${brand.id}:post-deepdive:${focusedPlatform}:${activeReport?.id || 'none'}`}
          workspaceSection={`${focusedPlatform} Individual Post Deep-Dive`}
          datasetName={activeReport?.fileName || `${focusedPlatform} Posts`}
          rows={stats.rows}
          totalRowsInCsv={rawPlatformStats.rows.length}
          dateFilterLabel={datePreset}
          brand={brand}
          analysisMode="individual"
          focusedPlatform={focusedPlatform}
          aiConfig={aiConfig}
          extraContext={{
            selectedPost:
              selectedMetricsRow ||
              (postTitle
                ? { postTitle, postFormat, postCaption, postNotes }
                : null),
          }}
          quickPrompts={[
            `Why did the top ${focusedPlatform} post outperform the rest of the CSV?`,
            selectedMetricsRow
              ? `Compare "${selectedMetricsRow.title}" against the ${focusedPlatform} average.`
              : `Rank all ${focusedPlatform} posts by engagement rate vs views.`,
            `Identify common hook patterns across the weakest ${focusedPlatform} posts.`,
          ]}
        />
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 3: PLATFORM-SPECIFIC COMPETITOR INTELLIGENCE                 */}
      {/* =================================================================== */}
      {subTab === 'competitors' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAnalyzeCompetitor}
            className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 space-y-4 lg:col-span-5 dark:border-slate-800/90 dark:bg-[#0A101F]/85"
          >
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {focusedPlatform} Competitor Intelligence
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Competitor profiles saved here remain strictly isolated to {focusedPlatform} and never mix with other platforms.
              </p>
            </div>

            {brandCompetitorChips.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  From {brand.name} Brand Kit:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {brandCompetitorChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setCompetitorName(chip)}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-300"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Competitor Name or {focusedPlatform} Handle
              </label>
              <input
                type="text"
                required
                value={competitorName}
                onChange={(e) => setCompetitorName(e.target.value)}
                placeholder={`e.g., @competitor on ${focusedPlatform}`}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Observed {focusedPlatform} Patterns / Notes (Optional)
              </label>
              <textarea
                rows={4}
                value={competitorNotes}
                onChange={(e) => setCompetitorNotes(e.target.value)}
                placeholder={`Paste what you observed on their ${focusedPlatform} account (posting frequency, top video/carousel topics, comment reactions, hook styles)...`}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Upload Competitor CSV (Optional)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-200">
                  <Upload className="h-3.5 w-3.5 text-cyan-500" />
                  <span>
                    {competitorCsvByPlatform[focusedPlatform]
                      ? 'Replace Competitor CSV'
                      : 'Upload Competitor CSV'}
                  </span>
                  <input
                    type="file"
                    accept=".csv,.tsv,.txt"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const text = await file.text();
                        const parsed = parseAnalyticsCsv(text);
                        setCompetitorCsvByPlatform((prev) => ({
                          ...prev,
                          [focusedPlatform]: { fileName: file.name, rows: parsed.rows },
                        }));
                        setCompetitorError('');
                      } catch (err) {
                        setCompetitorError(
                          err instanceof Error ? err.message : 'Unable to parse competitor CSV.'
                        );
                      } finally {
                        e.target.value = '';
                      }
                    }}
                    className="sr-only"
                  />
                </label>
                {competitorCsvByPlatform[focusedPlatform] && (
                  <button
                    type="button"
                    onClick={() =>
                      setCompetitorCsvByPlatform((prev) => {
                        const next = { ...prev };
                        delete next[focusedPlatform];
                        return next;
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-500 hover:text-rose-500 dark:border-slate-800 dark:bg-[#0D1528] dark:text-slate-400"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>{competitorCsvByPlatform[focusedPlatform].fileName}</span>
                  </button>
                )}
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Grounds both the competitor audit above and interactive AI Q&A below.
              </p>
            </div>

            {competitorError && (
              <p role="alert" className="text-xs text-rose-500">
                {competitorError}
              </p>
            )}

            <button
              type="submit"
              disabled={isAnalyzingCompetitor || !competitorName.trim()}
              className="w-full rounded-lg bg-cyan-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50 dark:bg-cyan-500 dark:text-slate-950"
            >
              {isAnalyzingCompetitor
                ? `Auditing on ${focusedPlatform}...`
                : `Analyze Competitor on ${focusedPlatform}`}
            </button>
          </form>

          <div className="space-y-4 lg:col-span-7">
            {platformCompetitorRecords.length === 0 ? (
              <div className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-10 text-center dark:border-slate-800/90 dark:bg-[#0A101F]/85">
                <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  No {focusedPlatform} competitor audits yet
                </h4>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Select a competitor from your Brand Kit or enter a handle to evaluate their {focusedPlatform} formats, cadence, recurring themes, and differentiation gaps.
                </p>
              </div>
            ) : (
              platformCompetitorRecords.map((rec) => {
                const c = rec.result;
                return (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-slate-200/90 bg-white/85 backdrop-blur-xl p-6 space-y-4 dark:border-slate-800/90 dark:bg-[#0A101F]/85"
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 pb-3 dark:border-slate-800">
                      <div>
                        <span className="text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                          {c.platform} Competitor Audit
                        </span>
                        <h4 className="mt-0.5 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                          {c.competitorName}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteCompetitorIntel(rec.id)}
                        aria-label="Delete competitor report"
                        className="rounded p-1 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {c.positioningSummary}
                    </p>

                    <div className="rounded-lg border border-amber-500/25 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:border-amber-400/25 dark:bg-amber-950/25 dark:text-amber-200">
                      <span className="font-semibold">Observed vs Estimated: </span>
                      {c.observedVsEstimatedNote}
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                      <div>
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          {focusedPlatform} Formats & Cadence
                        </p>
                        <p className="mt-1 text-slate-600 dark:text-slate-400">
                          {c.postingCadenceAnalysis}
                        </p>
                        <ul className="mt-2 space-y-1 text-slate-700 dark:text-slate-300">
                          {c.contentFormatsUsed.map((f, i) => (
                            <li key={i}>
                              <span className="font-medium text-cyan-700 dark:text-cyan-300">
                                {f.format}:
                              </span>{' '}
                              {f.role}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div>
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          Recurring Themes & Top Angles
                        </p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700 dark:text-slate-300">
                          {c.topPerformingAngles.map((a, i) => (
                            <li key={i}>{a}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 border-t border-slate-200/70 pt-3 sm:grid-cols-2 text-xs dark:border-slate-800">
                      <div>
                        <p className="font-semibold text-teal-700 dark:text-teal-300">
                          Gaps & Opportunities
                        </p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700 dark:text-slate-300">
                          {c.gapsAndOpportunities.map((g, i) => (
                            <li key={i}>{g}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-violet-700 dark:text-violet-300">
                          Differentiation Playbook for {brand.name}
                        </p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700 dark:text-slate-300">
                          {c.differentiationPlaybook.map((d, i) => (
                            <li key={i}>{d}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenPlatformStudio(
                            focusedPlatform,
                            `Outperform ${c.competitorName} on ${focusedPlatform}: ${c.gapsAndOpportunities[0] || ''}`
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-cyan-700 hover:underline dark:text-cyan-300"
                      >
                        <span>Turn Gap into {focusedPlatform} Content</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {subTab === 'competitors' &&
        (competitorCsvByPlatform[focusedPlatform]?.rows.length || stats.rows.length > 0) && (
          <CsvAiPromptPanel
            scopeKey={`${brand.id}:competitor-csv:${focusedPlatform}:${
              competitorCsvByPlatform[focusedPlatform]?.fileName || activeReport?.id || 'brand'
            }`}
            workspaceSection={`${focusedPlatform} Competitor Intelligence`}
            datasetName={
              competitorCsvByPlatform[focusedPlatform]?.fileName ||
              `${activeReport?.fileName || focusedPlatform} (Benchmark)`
            }
            rows={competitorCsvByPlatform[focusedPlatform]?.rows || stats.rows}
            totalRowsInCsv={
              competitorCsvByPlatform[focusedPlatform]?.rows.length ?? rawPlatformStats.rows.length
            }
            dateFilterLabel={
              competitorCsvByPlatform[focusedPlatform] ? 'Competitor CSV' : datePreset
            }
            brand={brand}
            analysisMode="individual"
            focusedPlatform={focusedPlatform}
            aiConfig={aiConfig}
            extraContext={{
              competitorName: competitorName || undefined,
              datasetType: competitorCsvByPlatform[focusedPlatform]
                ? 'uploaded_competitor_csv'
                : 'brand_platform_benchmark_csv',
            }}
            quickPrompts={[
              `Summarize the winning formats and cadence patterns in this ${focusedPlatform} CSV.`,
              `Chart format performance and engagement efficiency from these rows.`,
              `Where are the biggest differentiation gaps for ${brand.name} on ${focusedPlatform}?`,
            ]}
          />
        )}
    </div>
  );
};
