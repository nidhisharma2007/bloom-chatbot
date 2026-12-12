import {
  AiSelectionConfig,
  AnalysisMode,
  AnalyticsReport,
  BrandProfile,
  CalendarPlan,
  ChatSession,
  PlatformCompetitorRecord,
  PostDeepDiveRecord,
  SocialPlatform,
} from '../types/bloom';

const KEYS = {
  BRANDS: 'bloom_brands_v1',
  ACTIVE_BRAND: 'bloom_active_brand_v1',
  SESSIONS: 'bloom_sessions_v1',
  ACTIVE_SESSION: 'bloom_active_session_v1',
  CALENDARS: 'bloom_calendars_v1',
  ANALYTICS: 'bloom_analytics_v1',
  THEME: 'bloom_theme_v1',
  AI_CONFIG: 'bloom_ai_selection_v1',
  ANALYSIS_SCOPE: 'bloom_analysis_scope_v1',
  BRAND_SCOPES: 'bloom_brand_scopes_v1',
  POST_ANALYSES: 'bloom_post_analyses_v1',
  COMPETITOR_INTEL: 'bloom_competitor_intel_v1',
  SAMPLE_CLEANED: 'bloom_sample_cleaned_v1',
} as const;

export function normalizeBrand(raw: Partial<BrandProfile> & { id: string }): BrandProfile {
  return {
    id: raw.id,
    name: raw.name?.trim() || 'Untitled Brand',
    isSample: false,
    industry: raw.industry || '',
    description: raw.description || '',
    websiteUrl: raw.websiteUrl || '',
    socialLinks: raw.socialLinks && typeof raw.socialLinks === 'object' ? raw.socialLinks : {},
    products: raw.products || '',
    targetAudience: raw.targetAudience || '',
    targetLocations: raw.targetLocations || '',
    voiceTone: raw.voiceTone || '',
    colorPalette:
      Array.isArray(raw.colorPalette) && raw.colorPalette.length > 0
        ? raw.colorPalette
        : ['#06B6D4', '#0A101F', '#E2E8F0', '#F8FAFC'],
    visualIdentity: raw.visualIdentity || '',
    goals: raw.goals || '',
    preferredPlatforms:
      Array.isArray(raw.preferredPlatforms) && raw.preferredPlatforms.length > 0
        ? raw.preferredPlatforms
        : ['Instagram', 'TikTok'],
    competitors: raw.competitors || '',
    contentThemes: raw.contentThemes || '',
    keywordsAndHashtags: raw.keywordsAndHashtags || '',
    guidelinesText: raw.guidelinesText || '',
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

export function createBlankBrand(name: string, industry = ''): BrandProfile {
  return {
    id: `brand-${Date.now()}`,
    name: name.trim() || 'New Brand',
    isSample: false,
    industry: industry.trim(),
    description: '',
    websiteUrl: '',
    socialLinks: {},
    products: '',
    targetAudience: '',
    targetLocations: '',
    voiceTone: '',
    colorPalette: ['#06B6D4', '#0A101F', '#E2E8F0', '#F8FAFC'],
    visualIdentity: '',
    goals: '',
    preferredPlatforms: ['Instagram', 'TikTok'],
    competitors: '',
    contentThemes: '',
    keywordsAndHashtags: '',
    guidelinesText: '',
    updatedAt: new Date().toISOString(),
  };
}

export function duplicateBrandProfile(source: BrandProfile, existingNames: string[]): BrandProfile {
  const baseName = `${source.name.replace(/\s*\(Copy(?:\s+\d+)?\)$/i, '')} (Copy)`;
  let candidate = baseName;
  let counter = 2;
  const lowerSet = new Set(existingNames.map((n) => n.toLowerCase()));
  while (lowerSet.has(candidate.toLowerCase())) {
    candidate = `${source.name.replace(/\s*\(Copy(?:\s+\d+)?\)$/i, '')} (Copy ${counter})`;
    counter += 1;
  }

  return {
    ...source,
    id: `brand-${Date.now()}`,
    name: candidate,
    isSample: false,
    socialLinks: { ...(source.socialLinks || {}) },
    colorPalette: [...(source.colorPalette || ['#06B6D4', '#0A101F', '#E2E8F0', '#F8FAFC'])],
    preferredPlatforms: [...(source.preferredPlatforms || ['Instagram', 'TikTok'])],
    updatedAt: new Date().toISOString(),
  };
}

export const BLOOM_INTRO_MESSAGE = `Hello! I'm Bloom, your Adaptive Social Media Co-Pilot.

I can help you develop social media strategies, create platform-specific content, analyze images and competitor posts, evaluate analytics, plan campaigns, and discover new growth opportunities.

You can describe an idea, share a goal, or upload your content, screenshots, brand documents, or analytics files.

What are we growing today?`;

export function createInitialSession(brandId: string, brandName?: string): ChatSession {
  const intro = brandName
    ? `Hello! I'm Bloom, your Adaptive Social Media Co-Pilot for **${brandName}**.\n\nAll strategies, content, competitor analysis, and datasets in this workspace are isolated to **${brandName}**. Share a goal or upload creatives, documents, or analytics files to get started.`
    : BLOOM_INTRO_MESSAGE;

  return {
    id: `session-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: brandName ? `${brandName} Strategy` : 'New Strategy Session',
    brandId,
    updatedAt: new Date().toISOString(),
    messages: [
      {
        id: `msg-intro-${Date.now()}`,
        role: 'assistant',
        content: intro,
        timestamp: new Date().toISOString(),
      },
    ],
  };
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : (parsed as T);
  } catch {
    return fallback;
  }
}

function safeReadArray<T>(key: string): T[] {
  const val = safeRead<unknown>(key, []);
  return Array.isArray(val) ? (val as T[]) : [];
}

function safeReadObject<T extends object>(key: string): Partial<T> {
  const val = safeRead<unknown>(key, {});
  return isPlainObject(val) ? (val as Partial<T>) : {};
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

function runSampleCleanupMigrationIfNeeded(): void {
  try {
    if (localStorage.getItem(KEYS.SAMPLE_CLEANED) === '1') return;
    localStorage.setItem(KEYS.SAMPLE_CLEANED, '1');

    const rawBrands = safeReadArray<unknown>(KEYS.BRANDS).filter(
      (item): item is Partial<BrandProfile> & { id: string } =>
        isPlainObject(item) && typeof item.id === 'string' && item.id.trim().length > 0
    );

    const rawReports = safeReadArray<unknown>(KEYS.ANALYTICS);
    const cleanedReports = rawReports.filter((r) => {
      if (!isPlainObject(r)) return false;
      const id = String(r.id || '');
      const isSampleFlag = Boolean(r.isSample) || id.startsWith('rep-sample-') || /sample dataset/i.test(String(r.fileName || ''));
      return !isSampleFlag;
    });
    if (cleanedReports.length !== rawReports.length) {
      safeWrite(KEYS.ANALYTICS, cleanedReports);
    }

    const rawCalendars = safeReadArray<unknown>(KEYS.CALENDARS);
    const rawSessions = safeReadArray<unknown>(KEYS.SESSIONS);

    const isUntouchedSampleBrand = (b: Partial<BrandProfile> & { id: string }): boolean => {
      const looksLikeSeed =
        b.id === 'brand-default-1' ||
        b.isSample === true ||
        b.name === 'Atelier Botanical';
      if (!looksLikeSeed) return false;

      const hasRealReports = cleanedReports.some(
        (r) => isPlainObject(r) && r.brandId === b.id
      );
      const hasCalendars = rawCalendars.some(
        (c) => isPlainObject(c) && c.brandId === b.id
      );
      const userTypedMessages = rawSessions.some((s) => {
        if (!isPlainObject(s) || s.brandId !== b.id || !Array.isArray(s.messages)) return false;
        return s.messages.some((m) => isPlainObject(m) && m.role === 'user');
      });
      return !hasRealReports && !hasCalendars && !userTypedMessages;
    };

    const filteredBrands = rawBrands
      .filter((b) => !isUntouchedSampleBrand(b))
      .map((b) => normalizeBrand({ ...b, isSample: false }));

    safeWrite(KEYS.BRANDS, filteredBrands);

    const keptBrandIds = new Set(filteredBrands.map((b) => b.id));
    if (rawSessions.length > 0) {
      const cleanedSessions = rawSessions.filter(
        (s) => isPlainObject(s) && typeof s.brandId === 'string' && keptBrandIds.has(s.brandId)
      );
      safeWrite(KEYS.SESSIONS, cleanedSessions);
    }

    const activeBrand = safeRead<unknown>(KEYS.ACTIVE_BRAND, '');
    if (typeof activeBrand === 'string' && activeBrand && !keptBrandIds.has(activeBrand)) {
      safeWrite(KEYS.ACTIVE_BRAND, filteredBrands[0]?.id || '');
    }
  } catch {
    // Ignore storage migration errors
  }
}

export function loadBrands(): BrandProfile[] {
  runSampleCleanupMigrationIfNeeded();
  const rawList = safeReadArray<unknown>(KEYS.BRANDS);
  const validList = rawList.filter(
    (item): item is Partial<BrandProfile> & { id: string } =>
      isPlainObject(item) && typeof item.id === 'string' && item.id.trim().length > 0
  );
  return validList.map(normalizeBrand);
}

export function saveBrands(brands: BrandProfile[]): void {
  safeWrite(KEYS.BRANDS, brands);
}

export function loadActiveBrandId(brands: BrandProfile[]): string {
  if (brands.length === 0) return '';
  const stored = safeRead<unknown>(KEYS.ACTIVE_BRAND, '');
  if (typeof stored === 'string' && stored && brands.some((b) => b.id === stored)) return stored;
  return brands[0]?.id || '';
}

export function saveActiveBrandId(id: string): void {
  safeWrite(KEYS.ACTIVE_BRAND, id);
}

export function loadSessions(defaultBrandId: string, defaultBrandName?: string): ChatSession[] {
  const rawList = safeReadArray<unknown>(KEYS.SESSIONS);
  const validList = rawList.filter(
    (s): s is ChatSession =>
      isPlainObject(s) && typeof s.id === 'string' && Array.isArray(s.messages)
  );
  if (validList.length === 0) {
    if (!defaultBrandId) return [];
    const initial = createInitialSession(defaultBrandId, defaultBrandName);
    safeWrite(KEYS.SESSIONS, [initial]);
    return [initial];
  }
  return validList.map((s) => ({
    ...s,
    title: typeof s.title === 'string' ? s.title : 'Strategy Session',
    brandId: typeof s.brandId === 'string' && s.brandId ? s.brandId : defaultBrandId,
    messages: s.messages.filter((m) => isPlainObject(m) && typeof m.content === 'string'),
  }));
}

export function saveSessions(sessions: ChatSession[]): void {
  const compact = sessions.slice(0, 40).map((s) => ({
    ...s,
    messages: (Array.isArray(s.messages) ? s.messages : []).slice(-40).map((m) => ({
      ...m,
      attachments: m.attachments?.map((a) => ({
        name: a.name,
        kind: a.kind,
        mimeType: a.mimeType,
      })),
    })),
  }));
  safeWrite(KEYS.SESSIONS, compact);
}

export function loadActiveSessionId(sessions: ChatSession[]): string {
  const stored = safeRead<unknown>(KEYS.ACTIVE_SESSION, '');
  if (typeof stored === 'string' && stored && sessions.some((s) => s.id === stored)) return stored;
  return sessions[0]?.id || '';
}

export function saveActiveSessionId(id: string): void {
  safeWrite(KEYS.ACTIVE_SESSION, id);
}

export function loadCalendars(fallbackBrandId = ''): CalendarPlan[] {
  const list = safeReadArray<unknown>(KEYS.CALENDARS);
  return list
    .filter((c): c is Partial<CalendarPlan> => isPlainObject(c) && typeof c.id === 'string')
    .map((c) => ({
      ...(c as CalendarPlan),
      brandId: typeof c.brandId === 'string' && c.brandId ? c.brandId : fallbackBrandId,
      weeklyThemes: Array.isArray(c.weeklyThemes) ? c.weeklyThemes : [],
      batchingRecommendations: Array.isArray(c.batchingRecommendations) ? c.batchingRecommendations : [],
      repurposingOpportunities: Array.isArray(c.repurposingOpportunities) ? c.repurposingOpportunities : [],
      items: Array.isArray(c.items) ? c.items : [],
    }));
}

export function saveCalendars(calendars: CalendarPlan[]): void {
  safeWrite(KEYS.CALENDARS, calendars.slice(0, 24));
}

export function loadAnalyticsReports(fallbackBrandId = ''): AnalyticsReport[] {
  const list = safeReadArray<unknown>(KEYS.ANALYTICS);
  return list
    .filter(
      (r): r is Partial<AnalyticsReport> =>
        isPlainObject(r) &&
        typeof r.id === 'string' &&
        isPlainObject(r.summary) &&
        Array.isArray(r.rows)
    )
    .map((r) => {
      const rawAi: Record<string, unknown> = isPlainObject(r.aiInsights)
        ? (r.aiInsights as Record<string, unknown>)
        : {};
      return {
        ...(r as AnalyticsReport),
        brandId: typeof r.brandId === 'string' && r.brandId ? r.brandId : fallbackBrandId,
        files: Array.isArray(r.files) ? r.files : undefined,
        duplicatesRemoved:
          typeof r.duplicatesRemoved === 'number' ? r.duplicatesRemoved : 0,
        presentMetrics: isPlainObject(r.presentMetrics)
          ? (r.presentMetrics as Record<string, boolean>)
          : undefined,
        warnings: Array.isArray(r.warnings) ? r.warnings.map(String) : undefined,
        platformBreakdown: Array.isArray(r.platformBreakdown) ? r.platformBreakdown : [],
        formatBreakdown: Array.isArray(r.formatBreakdown) ? r.formatBreakdown : [],
        aiInsights: {
          verifiedFindings: Array.isArray(rawAi.verifiedFindings) ? rawAi.verifiedFindings : [],
          aiEstimates: Array.isArray(rawAi.aiEstimates) ? rawAi.aiEstimates : [],
          contentRankingsSummary:
            typeof rawAi.contentRankingsSummary === 'string' ? rawAi.contentRankingsSummary : '',
          audienceAndFormatPatterns:
            typeof rawAi.audienceAndFormatPatterns === 'string'
              ? rawAi.audienceAndFormatPatterns
              : '',
          nextActions: Array.isArray(rawAi.nextActions) ? rawAi.nextActions : [],
          roadmapPhases: Array.isArray(rawAi.roadmapPhases) ? rawAi.roadmapPhases : [],
        },
        isSample: false,
      };
    });
}

export function saveAnalyticsReports(reports: AnalyticsReport[]): void {
  safeWrite(KEYS.ANALYTICS, reports.slice(0, 20));
}

export function loadTheme(): 'light' | 'dark' {
  const stored = safeRead<unknown>(KEYS.THEME, 'dark');
  return stored === 'light' ? 'light' : 'dark';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  safeWrite(KEYS.THEME, theme);
}

export const DEFAULT_AI_CONFIG: AiSelectionConfig = {
  providerId: 'gemini_default',
  modelId: 'gemini-4-hydrogen',
  fallbackMode: 'ask',
};

export function loadAiConfig(): AiSelectionConfig {
  const stored = safeReadObject<AiSelectionConfig>(KEYS.AI_CONFIG);
  return {
    providerId:
      typeof stored.providerId === 'string' && stored.providerId
        ? stored.providerId
        : DEFAULT_AI_CONFIG.providerId,
    modelId:
      typeof stored.modelId === 'string' && stored.modelId
        ? stored.modelId
        : DEFAULT_AI_CONFIG.modelId,
    fallbackMode:
      stored.fallbackMode === 'auto_free' || stored.fallbackMode === 'off' || stored.fallbackMode === 'ask'
        ? stored.fallbackMode
        : DEFAULT_AI_CONFIG.fallbackMode,
  };
}

export function saveAiConfig(config: AiSelectionConfig): void {
  safeWrite(KEYS.AI_CONFIG, config);
}

export interface StoredAnalysisScope {
  mode: AnalysisMode;
  focusedPlatform: SocialPlatform;
}

export function loadAnalysisScope(defaultPlatform: SocialPlatform = 'Instagram'): StoredAnalysisScope {
  const stored = safeReadObject<StoredAnalysisScope>(KEYS.ANALYSIS_SCOPE);
  return {
    mode: stored.mode === 'individual' ? 'individual' : 'cross',
    focusedPlatform:
      typeof stored.focusedPlatform === 'string' && stored.focusedPlatform
        ? (stored.focusedPlatform as SocialPlatform)
        : defaultPlatform,
  };
}

export function saveAnalysisScope(scope: StoredAnalysisScope): void {
  safeWrite(KEYS.ANALYSIS_SCOPE, scope);
}

export function loadBrandScopes(defaultBrandId: string): Record<string, StoredAnalysisScope> {
  const rawMap = safeReadObject<Record<string, unknown>>(KEYS.BRAND_SCOPES);
  const cleanMap: Record<string, StoredAnalysisScope> = {};
  for (const [k, v] of Object.entries(rawMap)) {
    if (isPlainObject(v)) {
      cleanMap[k] = {
        mode: v.mode === 'individual' ? 'individual' : 'cross',
        focusedPlatform:
          typeof v.focusedPlatform === 'string' && v.focusedPlatform
            ? (v.focusedPlatform as SocialPlatform)
            : 'Instagram',
      };
    }
  }
  if (defaultBrandId && !cleanMap[defaultBrandId]) {
    cleanMap[defaultBrandId] = loadAnalysisScope('Instagram');
  }
  return cleanMap;
}

export function saveBrandScopes(scopes: Record<string, StoredAnalysisScope>): void {
  safeWrite(KEYS.BRAND_SCOPES, scopes);
}

export function loadPostAnalyses(fallbackBrandId = ''): PostDeepDiveRecord[] {
  const list = safeReadArray<unknown>(KEYS.POST_ANALYSES);
  return list
    .filter(
      (r): r is Partial<PostDeepDiveRecord> =>
        isPlainObject(r) && typeof r.id === 'string' && isPlainObject(r.result)
    )
    .map((r) => ({
      ...(r as PostDeepDiveRecord),
      brandId: typeof r.brandId === 'string' && r.brandId ? r.brandId : fallbackBrandId,
    }));
}

export function savePostAnalyses(records: PostDeepDiveRecord[]): void {
  safeWrite(KEYS.POST_ANALYSES, records.slice(0, 60));
}

export function loadCompetitorIntel(fallbackBrandId = ''): PlatformCompetitorRecord[] {
  const list = safeReadArray<unknown>(KEYS.COMPETITOR_INTEL);
  return list
    .filter(
      (r): r is Partial<PlatformCompetitorRecord> =>
        isPlainObject(r) && typeof r.id === 'string' && isPlainObject(r.result)
    )
    .map((r) => ({
      ...(r as PlatformCompetitorRecord),
      brandId: typeof r.brandId === 'string' && r.brandId ? r.brandId : fallbackBrandId,
    }));
}

export function saveCompetitorIntel(records: PlatformCompetitorRecord[]): void {
  safeWrite(KEYS.COMPETITOR_INTEL, records.slice(0, 60));
}
