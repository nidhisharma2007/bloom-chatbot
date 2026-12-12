import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AiSelectionConfig,
  AnalysisMode,
  AnalyticsReport,
  BrandProfile,
  CalendarPlan,
  ChatSession,
  PlatformCompetitorRecord,
  PostDeepDiveRecord,
  ProviderSummary,
  SocialPlatform,
  WorkspaceTab,
} from './types/bloom';
import {
  createBlankBrand,
  createInitialSession,
  duplicateBrandProfile,
  loadActiveBrandId,
  loadActiveSessionId,
  loadAiConfig,
  loadAnalyticsReports,
  loadBrands,
  loadBrandScopes,
  loadCalendars,
  loadCompetitorIntel,
  loadPostAnalyses,
  loadSessions,
  loadTheme,
  saveActiveBrandId,
  saveActiveSessionId,
  saveAiConfig,
  saveAnalyticsReports,
  saveBrands,
  saveBrandScopes,
  saveCalendars,
  saveCompetitorIntel,
  savePostAnalyses,
  saveSessions,
  saveTheme,
  StoredAnalysisScope,
} from './utils/storage';
import { computePlatformStats } from './utils/platformIntel';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { InteractiveBackdrop } from './components/InteractiveBackdrop';
import { HomeView } from './components/HomeView';
import { CoPilotView, PendingCoPilotLaunch } from './components/CoPilotView';
import { PlatformWorkspaceView } from './components/PlatformWorkspaceView';
import { VisualAuditView } from './components/VisualAuditView';
import { ContentStudioView } from './components/ContentStudioView';
import { CalendarView } from './components/CalendarView';
import { AnalyticsView } from './components/AnalyticsView';
import { BrandKitView, BrandWorkspaceCounts } from './components/BrandKitView';
import { BrandOnboarding, OnboardingBrandPayload } from './components/BrandOnboarding';
import { BloomCoreState } from './components/BloomCore';
import { AiProvidersModal } from './components/AiProvidersModal';
import { ModuleErrorBoundary } from './components/ModuleErrorBoundary';
import { safeFetchJson } from './utils/safeApi';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [brands, setBrands] = useState<BrandProfile[]>(() => loadBrands());
  const [activeBrandId, setActiveBrandId] = useState<string>(() =>
    loadActiveBrandId(loadBrands())
  );
  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    const initialBrands = loadBrands();
    const initialId = loadActiveBrandId(initialBrands);
    const initialBrand = initialBrands.find((b) => b.id === initialId) || initialBrands[0];
    return loadSessions(initialId, initialBrand?.name);
  });
  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const initialBrands = loadBrands();
    const initialId = loadActiveBrandId(initialBrands);
    const initialBrand = initialBrands.find((b) => b.id === initialId) || initialBrands[0];
    const allSess = loadSessions(initialId, initialBrand?.name);
    const scoped = allSess.filter((s) => s.brandId === initialId);
    return loadActiveSessionId(scoped.length > 0 ? scoped : allSess);
  });
  const [calendars, setCalendars] = useState<CalendarPlan[]>(() => {
    const initialBrands = loadBrands();
    return loadCalendars(loadActiveBrandId(initialBrands));
  });
  const [analyticsReports, setAnalyticsReports] = useState<AnalyticsReport[]>(() => {
    const initialBrands = loadBrands();
    return loadAnalyticsReports(loadActiveBrandId(initialBrands));
  });
  const [postAnalyses, setPostAnalyses] = useState<PostDeepDiveRecord[]>(() => {
    const initialBrands = loadBrands();
    return loadPostAnalyses(loadActiveBrandId(initialBrands));
  });
  const [competitorIntel, setCompetitorIntel] = useState<PlatformCompetitorRecord[]>(() => {
    const initialBrands = loadBrands();
    return loadCompetitorIntel(loadActiveBrandId(initialBrands));
  });

  const [brandScopes, setBrandScopes] = useState<Record<string, StoredAnalysisScope>>(() => {
    const initialBrands = loadBrands();
    return loadBrandScopes(loadActiveBrandId(initialBrands));
  });

  const [aiConfig, setAiConfig] = useState<AiSelectionConfig>(() => loadAiConfig());
  const [providers, setProviders] = useState<ProviderSummary[]>([]);
  const [providersModalOpen, setProvidersModalOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('home');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [coreState, setCoreState] = useState<BloomCoreState>('idle');
  const [pendingLaunch, setPendingLaunch] = useState<PendingCoPilotLaunch | null>(null);
  const [studioPrefill, setStudioPrefill] = useState<{
    topic: string;
    platform: SocialPlatform | null;
  }>({ topic: '', platform: null });
  const [calendarPrefill, setCalendarPrefill] = useState<string>('');

  const refreshProviders = useCallback(async () => {
    try {
      const data = await safeFetchJson<{ providers?: ProviderSummary[] }>(
        '/api/bloom/providers',
        undefined,
        'Failed to load AI providers.'
      );
      if (Array.isArray(data.providers)) {
        setProviders(data.providers);
      }
    } catch {
      // Ignore transient load error on background refresh
    }
  }, []);

  useEffect(() => {
    refreshProviders();
  }, [refreshProviders]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveBrands(brands);
  }, [brands]);

  useEffect(() => {
    saveActiveBrandId(activeBrandId);
  }, [activeBrandId]);

  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    saveActiveSessionId(activeSessionId);
  }, [activeSessionId]);

  useEffect(() => {
    saveCalendars(calendars);
  }, [calendars]);

  useEffect(() => {
    saveAnalyticsReports(analyticsReports);
  }, [analyticsReports]);

  useEffect(() => {
    savePostAnalyses(postAnalyses);
  }, [postAnalyses]);

  useEffect(() => {
    saveCompetitorIntel(competitorIntel);
  }, [competitorIntel]);

  useEffect(() => {
    saveAiConfig(aiConfig);
  }, [aiConfig]);

  useEffect(() => {
    saveBrandScopes(brandScopes);
  }, [brandScopes]);

  const activeBrand = useMemo(
    () => brands.find((b) => b.id === activeBrandId) || brands[0] || null,
    [brands, activeBrandId]
  );

  const activeBrandIdSafe = activeBrand?.id || '';
  const activeBrandNameSafe = activeBrand?.name || '';
  const activeBrandDefaultPlatform: SocialPlatform =
    activeBrand?.preferredPlatforms[0] || 'Instagram';

  // Per-brand analysis mode & focused platform (strictly isolated per brand)
  const currentBrandScope: StoredAnalysisScope = useMemo(() => {
    if (!activeBrandIdSafe) {
      return { mode: 'cross', focusedPlatform: 'Instagram' };
    }
    const existing = brandScopes[activeBrandIdSafe];
    if (existing) return existing;
    return {
      mode: 'cross',
      focusedPlatform: activeBrandDefaultPlatform,
    };
  }, [brandScopes, activeBrandIdSafe, activeBrandDefaultPlatform]);

  const analysisMode = currentBrandScope.mode;
  const focusedPlatform = currentBrandScope.focusedPlatform;

  const setAnalysisMode = useCallback(
    (mode: AnalysisMode) => {
      if (!activeBrandIdSafe) return;
      setBrandScopes((prev) => ({
        ...prev,
        [activeBrandIdSafe]: {
          mode,
          focusedPlatform:
            prev[activeBrandIdSafe]?.focusedPlatform || activeBrandDefaultPlatform,
        },
      }));
    },
    [activeBrandIdSafe, activeBrandDefaultPlatform]
  );

  const setFocusedPlatform = useCallback(
    (platform: SocialPlatform) => {
      if (!activeBrandIdSafe) return;
      setBrandScopes((prev) => ({
        ...prev,
        [activeBrandIdSafe]: {
          mode: prev[activeBrandIdSafe]?.mode || 'cross',
          focusedPlatform: platform,
        },
      }));
    },
    [activeBrandIdSafe]
  );

  // Strictly Brand-Isolated Workspace Collections
  const brandSessions = useMemo(
    () => (activeBrandIdSafe ? sessions.filter((s) => s.brandId === activeBrandIdSafe) : []),
    [sessions, activeBrandIdSafe]
  );

  const brandCalendars = useMemo(
    () => (activeBrandIdSafe ? calendars.filter((c) => c.brandId === activeBrandIdSafe) : []),
    [calendars, activeBrandIdSafe]
  );

  const brandReports = useMemo(
    () =>
      activeBrandIdSafe
        ? analyticsReports.filter((r) => r.brandId === activeBrandIdSafe)
        : [],
    [analyticsReports, activeBrandIdSafe]
  );

  const brandPostAnalyses = useMemo(
    () =>
      activeBrandIdSafe ? postAnalyses.filter((r) => r.brandId === activeBrandIdSafe) : [],
    [postAnalyses, activeBrandIdSafe]
  );

  const brandCompetitorIntel = useMemo(
    () =>
      activeBrandIdSafe
        ? competitorIntel.filter((r) => r.brandId === activeBrandIdSafe)
        : [],
    [competitorIntel, activeBrandIdSafe]
  );

  // Guarantee the active brand always has at least one brand-owned session
  useEffect(() => {
    if (!activeBrandIdSafe) return;
    if (brandSessions.length === 0) {
      const fresh = createInitialSession(activeBrandIdSafe, activeBrandNameSafe);
      setSessions((prev) => [fresh, ...prev]);
      setActiveSessionId(fresh.id);
    } else if (!brandSessions.some((s) => s.id === activeSessionId)) {
      setActiveSessionId(brandSessions[0].id);
    }
  }, [activeBrandIdSafe, activeBrandNameSafe, brandSessions, activeSessionId]);

  const activeSession = useMemo(() => {
    return (
      brandSessions.find((s) => s.id === activeSessionId) ||
      brandSessions[0] ||
      createInitialSession(activeBrandIdSafe, activeBrandNameSafe)
    );
  }, [brandSessions, activeSessionId, activeBrandIdSafe, activeBrandNameSafe]);

  // Summary counts per brand for Brand Workspace cards
  const brandStats = useMemo(() => {
    const map: Record<string, BrandWorkspaceCounts> = {};
    for (const b of brands) {
      map[b.id] = {
        sessions: sessions.filter((s) => s.brandId === b.id).length,
        reports: analyticsReports.filter((r) => r.brandId === b.id).length,
        calendars: calendars.filter((c) => c.brandId === b.id).length,
        postAudits: postAnalyses.filter((p) => p.brandId === b.id).length,
        competitorIntel: competitorIntel.filter((c) => c.brandId === b.id).length,
      };
    }
    return map;
  }, [brands, sessions, analyticsReports, calendars, postAnalyses, competitorIntel]);

  const activeProviderSummary = useMemo(
    () => providers.find((p) => p.id === aiConfig.providerId) || providers[0],
    [providers, aiConfig.providerId]
  );

  const activeModelLabel = useMemo(() => {
    if (!activeProviderSummary) return `Default Gemini · ${aiConfig.modelId}`;
    const m = activeProviderSummary.models.find((x) => x.id === aiConfig.modelId);
    return `${activeProviderSummary.name} · ${m?.name || aiConfig.modelId}`;
  }, [activeProviderSummary, aiConfig.modelId]);

  const formatAnalyticsSummaryForBrand = useCallback(
    (targetBrand: BrandProfile, mode: AnalysisMode, platform: SocialPlatform): string => {
      const rep = analyticsReports.find((r) => r.brandId === targetBrand.id);
      if (!rep) return '';
      if (mode === 'individual') {
        const stats = computePlatformStats(rep.rows, platform);
        if (stats.totalPosts === 0) {
          return `Dataset ${rep.fileName} loaded for ${targetBrand.name}, but contains 0 rows for ${platform}.`;
        }
        return `${platform}-only metrics for ${targetBrand.name} from ${rep.fileName}: ${stats.totalPosts} posts, ${stats.totalViews} views, ${stats.avgEngagementRate}% avg engagement, ${stats.totalSaves} saves, ${stats.totalShares} shares, Best post: ${stats.bestPost?.title || '-'}`;
      }
      return `Report for ${targetBrand.name}: ${rep.fileName} (${rep.summary.totalPosts} posts, ${rep.summary.totalViews} total views, ${rep.summary.avgEngagementRate}% avg engagement, Top Format: ${rep.summary.topFormat}, Best Post: ${rep.summary.bestPostTitle}, Weakest Post: ${rep.summary.weakPostTitle})`;
    },
    [analyticsReports]
  );

  const latestAnalyticsContext = useMemo(
    () =>
      activeBrand
        ? formatAnalyticsSummaryForBrand(activeBrand, analysisMode, focusedPlatform)
        : '',
    [formatAnalyticsSummaryForBrand, activeBrand, analysisMode, focusedPlatform]
  );

  const switchBrandContext = useCallback((nextId: string) => {
    setActiveBrandId(nextId);
    setPendingLaunch(null);
    setStudioPrefill({ topic: '', platform: null });
    setCalendarPrefill('');
  }, []);

  const handleNewSession = () => {
    if (!activeBrand) return;
    const fresh = createInitialSession(activeBrand.id, activeBrand.name);
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    setActiveTab('copilot');
  };

  const handleLaunchCommand = (
    prompt: string,
    opts: { postCards: boolean; grounding: boolean; platforms: SocialPlatform[] }
  ) => {
    if (!activeBrand) return;
    const fresh = createInitialSession(activeBrand.id, activeBrand.name);
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    setPendingLaunch({
      prompt,
      postCards: opts.postCards,
      grounding: opts.grounding,
      platforms: opts.platforms,
      nonce: Date.now(),
    });
    setActiveTab('copilot');
  };

  const handleDeleteSession = (id: string) => {
    if (!activeBrand) return;
    setSessions((prev) => {
      const remainingAll = prev.filter((s) => s.id !== id);
      const remainingForBrand = remainingAll.filter((s) => s.brandId === activeBrand.id);
      if (remainingForBrand.length === 0) {
        const fresh = createInitialSession(activeBrand.id, activeBrand.name);
        setActiveSessionId(fresh.id);
        return [fresh, ...remainingAll];
      }
      if (activeSessionId === id) {
        setActiveSessionId(remainingForBrand[0].id);
      }
      return remainingAll;
    });
  };

  const handleUpdateSession = (updated: ChatSession) => {
    setSessions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  };

  const handleSaveBrand = (updated: BrandProfile) => {
    setBrands((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  };

  const handleCreateBrand = (name: string, industry: string) => {
    const newBrand = createBlankBrand(name, industry);
    const freshSession = createInitialSession(newBrand.id, newBrand.name);
    setBrands((prev) => [...prev, newBrand]);
    setSessions((prev) => [freshSession, ...prev]);
    setActiveSessionId(freshSession.id);
    switchBrandContext(newBrand.id);
  };

  const handleCreateBrandFromOnboarding = (payload: OnboardingBrandPayload) => {
    const newBrand: BrandProfile = {
      ...payload,
      id: `brand-${Date.now()}`,
      isSample: false,
      updatedAt: new Date().toISOString(),
    };
    const freshSession = createInitialSession(newBrand.id, newBrand.name);
    setBrands((prev) => [...prev, newBrand]);
    setSessions((prev) => [freshSession, ...prev]);
    setActiveSessionId(freshSession.id);
    setActiveTab('home');
    switchBrandContext(newBrand.id);
  };

  const handleDuplicateBrand = (sourceId: string) => {
    const source = brands.find((b) => b.id === sourceId);
    if (!source) return;
    const dup = duplicateBrandProfile(
      source,
      brands.map((b) => b.name)
    );
    const freshSession = createInitialSession(dup.id, dup.name);
    setBrands((prev) => [...prev, dup]);
    setSessions((prev) => [freshSession, ...prev]);
    setActiveSessionId(freshSession.id);
    switchBrandContext(dup.id);
  };

  const handleDeleteBrand = (id: string) => {
    const remaining = brands.filter((b) => b.id !== id);
    setBrands(remaining);
    // Cleanly cascade-remove only data belonging to the deleted brand
    setSessions((prev) => prev.filter((s) => s.brandId !== id));
    setCalendars((prev) => prev.filter((c) => c.brandId !== id));
    setAnalyticsReports((prev) => prev.filter((r) => r.brandId !== id));
    setPostAnalyses((prev) => prev.filter((p) => p.brandId !== id));
    setCompetitorIntel((prev) => prev.filter((c) => c.brandId !== id));
    setBrandScopes((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (remaining.length === 0) {
      setActiveBrandId('');
      setActiveSessionId('');
      setActiveTab('home');
    } else if (activeBrandId === id) {
      switchBrandContext(remaining[0].id);
    }
  };

  const handleSendToStudio = (topic: string, platform: SocialPlatform) => {
    setStudioPrefill({ topic, platform });
    setFocusedPlatform(platform);
    setActiveTab('studio');
  };

  const handleSendToCalendar = (focus: string) => {
    setCalendarPrefill(focus);
    setActiveTab('calendar');
  };

  const handleOpenPlatformHub = (platform?: SocialPlatform) => {
    if (platform) {
      setFocusedPlatform(platform);
      setAnalysisMode('individual');
    }
    setActiveTab('platforms');
  };

  if (!activeBrand) {
    return (
      <div className="relative flex h-dvh overflow-hidden text-slate-900 dark:text-slate-100">
        <InteractiveBackdrop theme={theme} />
        <BrandOnboarding
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          onCreateBrandWorkspace={handleCreateBrandFromOnboarding}
        />
      </div>
    );
  }

  return (
    <div className="relative flex h-dvh overflow-hidden text-slate-900 dark:text-slate-100">
      <InteractiveBackdrop theme={theme} />

      <div className="relative z-10 flex h-full w-full overflow-hidden">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          brands={brands}
          activeBrandId={activeBrand.id}
          onSelectBrand={switchBrandContext}
          sessions={brandSessions}
          activeSessionId={activeSession.id}
          onSelectSession={setActiveSessionId}
          onNewSession={handleNewSession}
          onDeleteSession={handleDeleteSession}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
          coreState={coreState}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar
            activeTab={activeTab}
            brandName={activeBrand.name}
            theme={theme}
            analysisMode={analysisMode}
            focusedPlatform={focusedPlatform}
            onOpenPlatformHub={() => setActiveTab('platforms')}
            aiModelLabel={activeModelLabel}
            aiStatus={activeProviderSummary?.status || 'connected'}
            onOpenProviders={() => {
              refreshProviders();
              setProvidersModalOpen(true);
            }}
            onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            onNewSession={handleNewSession}
            onOpenMobileMenu={() => setMobileOpen(true)}
          />

          <main className="min-h-0 flex-1 overflow-y-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${activeTab}-${activeBrand.id}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="h-full"
              >
                <ModuleErrorBoundary moduleName={`Workspace (${activeTab})`}>
                  {activeTab === 'home' && (
                    <HomeView
                      key={activeBrand.id}
                      brand={activeBrand}
                      sessions={brandSessions}
                      calendars={brandCalendars}
                      reports={brandReports}
                      onNavigateTab={setActiveTab}
                      onSelectSession={setActiveSessionId}
                      onLaunchCommand={handleLaunchCommand}
                    />
                  )}

                  {activeTab === 'copilot' && (
                    <CoPilotView
                      key={activeBrand.id}
                      session={activeSession}
                      brand={activeBrand}
                      allBrands={brands}
                      getBrandAnalyticsContext={(b) =>
                        formatAnalyticsSummaryForBrand(b, 'cross', b.preferredPlatforms[0] || 'Instagram')
                      }
                      analyticsContext={latestAnalyticsContext}
                      analysisMode={analysisMode}
                      focusedPlatform={focusedPlatform}
                      onChangeAnalysisMode={setAnalysisMode}
                      onChangeFocusedPlatform={setFocusedPlatform}
                      aiConfig={aiConfig}
                      providers={providers}
                      onUpdateAiConfig={setAiConfig}
                      onOpenProviders={() => {
                        refreshProviders();
                        setProvidersModalOpen(true);
                      }}
                      pendingLaunch={pendingLaunch}
                      onConsumePendingLaunch={() => setPendingLaunch(null)}
                      onCoreStateChange={setCoreState}
                      onUpdateSession={handleUpdateSession}
                      onSendToStudio={handleSendToStudio}
                      onSendToCalendar={handleSendToCalendar}
                    />
                  )}

                  {activeTab === 'platforms' && (
                    <PlatformWorkspaceView
                      key={activeBrand.id}
                      brand={activeBrand}
                      aiConfig={aiConfig}
                      focusedPlatform={focusedPlatform}
                      onChangeFocusedPlatform={(p) => {
                        setFocusedPlatform(p);
                        setAnalysisMode('individual');
                      }}
                      reports={brandReports}
                      onAddReport={(rep) =>
                        setAnalyticsReports((prev) => [{ ...rep, brandId: activeBrand.id }, ...prev])
                      }
                      postAnalyses={brandPostAnalyses}
                      onAddPostAnalysis={(rec) =>
                        setPostAnalyses((prev) => [{ ...rec, brandId: activeBrand.id }, ...prev])
                      }
                      onDeletePostAnalysis={(id) =>
                        setPostAnalyses((prev) => prev.filter((r) => r.id !== id))
                      }
                      competitorIntel={brandCompetitorIntel}
                      onAddCompetitorIntel={(rec) =>
                        setCompetitorIntel((prev) => [{ ...rec, brandId: activeBrand.id }, ...prev])
                      }
                      onDeleteCompetitorIntel={(id) =>
                        setCompetitorIntel((prev) => prev.filter((r) => r.id !== id))
                      }
                      onOpenPlatformCoPilot={(platform) => {
                        setFocusedPlatform(platform);
                        setAnalysisMode('individual');
                        setActiveTab('copilot');
                      }}
                      onOpenPlatformStudio={(platform, topic) => {
                        setFocusedPlatform(platform);
                        setAnalysisMode('individual');
                        setStudioPrefill({ topic: topic || '', platform });
                        setActiveTab('studio');
                      }}
                      onSwitchToCrossPlatform={() => {
                        setAnalysisMode('cross');
                        setActiveTab('analytics');
                      }}
                    />
                  )}

                  {activeTab === 'visual' && (
                    <VisualAuditView key={activeBrand.id} brand={activeBrand} aiConfig={aiConfig} />
                  )}

                  {activeTab === 'studio' && (
                    <ContentStudioView
                      key={activeBrand.id}
                      brand={activeBrand}
                      aiConfig={aiConfig}
                      analysisMode={analysisMode}
                      focusedPlatform={focusedPlatform}
                      onChangeAnalysisMode={setAnalysisMode}
                      onChangeFocusedPlatform={setFocusedPlatform}
                      prefillTopic={studioPrefill.topic}
                      prefillPlatform={studioPrefill.platform}
                    />
                  )}

                  {activeTab === 'calendar' && (
                    <CalendarView
                      key={activeBrand.id}
                      brand={activeBrand}
                      aiConfig={aiConfig}
                      calendars={brandCalendars}
                      reports={brandReports}
                      prefillFocus={calendarPrefill}
                      onAddCalendar={(plan) =>
                        setCalendars((prev) => [{ ...plan, brandId: activeBrand.id }, ...prev])
                      }
                      onUpdateCalendar={(plan) =>
                        setCalendars((prev) => prev.map((c) => (c.id === plan.id ? plan : c)))
                      }
                      onDeleteCalendar={(id) =>
                        setCalendars((prev) => prev.filter((c) => c.id !== id))
                      }
                      onSendItemToStudio={handleSendToStudio}
                    />
                  )}

                  {activeTab === 'analytics' && (
                    <AnalyticsView
                      key={activeBrand.id}
                      brand={activeBrand}
                      aiConfig={aiConfig}
                      reports={brandReports}
                      onAddReport={(rep) =>
                        setAnalyticsReports((prev) => [{ ...rep, brandId: activeBrand.id }, ...prev])
                      }
                      onUpdateReport={(rep) =>
                        setAnalyticsReports((prev) =>
                          prev.map((r) => (r.id === rep.id ? { ...rep, brandId: activeBrand.id } : r))
                        )
                      }
                      onDeleteReport={(id) =>
                        setAnalyticsReports((prev) => prev.filter((r) => r.id !== id))
                      }
                      onInspectPlatform={handleOpenPlatformHub}
                    />
                  )}

                  {activeTab === 'brand' && (
                    <BrandKitView
                      brands={brands}
                      activeBrand={activeBrand}
                      brandStats={brandStats}
                      onSaveBrand={handleSaveBrand}
                      onCreateBrand={handleCreateBrand}
                      onDuplicateBrand={handleDuplicateBrand}
                      onDeleteBrand={handleDeleteBrand}
                      onSelectBrand={switchBrandContext}
                    />
                  )}
                </ModuleErrorBoundary>
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

      <AiProvidersModal
        open={providersModalOpen}
        onClose={() => setProvidersModalOpen(false)}
        providers={providers}
        aiConfig={aiConfig}
        onUpdateConfig={setAiConfig}
        onRefreshProviders={refreshProviders}
      />
    </div>
  );
}
