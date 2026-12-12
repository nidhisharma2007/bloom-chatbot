import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  BarChart3,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  Globe,
  Layers,
  MessageSquare,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { BrandProfile, ChatSession, WorkspaceTab } from '../types/bloom';
import { BloomCore, BloomCoreState } from './BloomCore';

interface SidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  brands: BrandProfile[];
  activeBrandId: string;
  onSelectBrand: (id: string) => void;
  sessions: ChatSession[];
  activeSessionId: string;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onDeleteSession: (id: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  coreState?: BloomCoreState;
}

const NAV_GROUPS: {
  label: string;
  items: { id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    label: 'Intelligence',
    items: [
      { id: 'home', label: 'Command Home', icon: Compass },
      { id: 'copilot', label: 'AI Co-Pilot', icon: MessageSquare },
      { id: 'platforms', label: 'Platform Hub', icon: Globe },
      { id: 'analytics', label: 'Analytics Lab', icon: BarChart3 },
    ],
  },
  {
    label: 'Creative & Planning',
    items: [
      { id: 'studio', label: 'Content Studio', icon: Sparkles },
      { id: 'visual', label: 'Visual Audit', icon: Eye },
      { id: 'calendar', label: 'Campaign Plan', icon: CalendarDays },
    ],
  },
  {
    label: 'Identity',
    items: [{ id: 'brand', label: 'Brand Workspace', icon: Layers }],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  brands,
  activeBrandId,
  onSelectBrand,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  mobileOpen,
  onCloseMobile,
  coreState = 'idle',
}) => {
  const [collapsed, setCollapsed] = useState(false);

  const renderContent = (isMobileDrawer: boolean) => {
    const isCompact = collapsed && !isMobileDrawer;

    return (
      <aside
        className={`flex h-full flex-col border-r border-slate-200/80 bg-white/85 backdrop-blur-xl transition-[width] duration-200 dark:border-slate-800/80 dark:bg-[#080D1A]/85 ${
          isCompact ? 'w-[74px]' : 'w-[264px]'
        }`}
      >
        {/* Brand Wordmark & Collapse Control */}
        <div
          className={`flex h-14 shrink-0 items-center border-b border-slate-200/80 dark:border-slate-800/80 ${
            isCompact ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              onSelectTab('home');
              onCloseMobile();
            }}
            className="flex items-center gap-2.5 text-left focus:outline-none"
            title="Bloom Command Home"
          >
            <BloomCore state={coreState} size="xs" />
            {!isCompact && (
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
                Bloom
              </span>
            )}
          </button>

          {!isMobileDrawer && (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
              title={isCompact ? 'Expand navigation' : 'Collapse navigation'}
              className={`hidden lg:flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-cyan-300 ${
                isCompact ? 'ml-1' : ''
              }`}
            >
              {isCompact ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          )}

          {isMobileDrawer && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation"
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Unified Independently Scrollable Sidebar Region */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain flex flex-col">
          {/* Active Brand Switcher */}
          {!isCompact && (
            <div className="shrink-0 border-b border-slate-200/80 px-4 py-3.5 dark:border-slate-800/80">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor={isMobileDrawer ? 'sidebar-brand-select-mobile' : 'sidebar-brand-select'}
                  className="text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Active brand context
                </label>
                <button
                  type="button"
                  onClick={() => {
                    onSelectTab('brand');
                    onCloseMobile();
                  }}
                  className="text-[11px] font-medium text-cyan-700 hover:underline dark:text-cyan-300"
                >
                  Manage
                </button>
              </div>
              <select
                id={isMobileDrawer ? 'sidebar-brand-select-mobile' : 'sidebar-brand-select'}
                value={activeBrandId}
                onChange={(e) => onSelectBrand(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/90 px-3 py-2 text-sm font-medium text-slate-900 transition-colors focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#0D1426] dark:text-slate-100"
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Grouped Workspace Navigation */}
          <nav aria-label="Workspace modules" className="shrink-0 px-2.5 py-3 space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              {!isCompact && (
                <p className="px-2.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={item.label}
                      onClick={() => {
                        onSelectTab(item.id);
                        onCloseMobile();
                      }}
                      className={`group relative flex w-full items-center rounded-lg py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                        isCompact ? 'justify-center px-2' : 'gap-3 px-3'
                      } ${
                        isActive
                          ? 'text-cyan-800 dark:text-cyan-300'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {isActive && (
                        <motion.div
                          layoutId={isMobileDrawer ? 'sidebar-active-mobile' : 'sidebar-active-bg'}
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-lg border border-cyan-500/25 bg-cyan-50/90 dark:border-cyan-400/25 dark:bg-cyan-500/10"
                        />
                      )}
                      <Icon
                        className={`relative z-10 h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                          isActive ? 'text-cyan-600 dark:text-cyan-300' : ''
                        }`}
                      />
                      {!isCompact && (
                        <span className="relative z-10 truncate">{item.label}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

          {/* Recent Co-Pilot Sessions */}
          {!isCompact && (
            <div className="mt-1 flex flex-col border-t border-slate-200/80 px-3 pt-3 pb-4 dark:border-slate-800/80">
              <div className="mb-2 flex items-center justify-between px-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Strategy sessions
                </span>
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  type="button"
                  onClick={() => {
                    onNewSession();
                    onSelectTab('copilot');
                    onCloseMobile();
                  }}
                  aria-label="Start new strategy session"
                  className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-cyan-300"
                >
                  <Plus className="h-3.5 w-3.5" />
                </motion.button>
              </div>

              <div className="space-y-0.5">
                {sessions.map((session) => {
                  const isSelected = session.id === activeSessionId && activeTab === 'copilot';
                  return (
                    <div
                      key={session.id}
                      className={`group flex items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors ${
                        isSelected
                          ? 'bg-slate-100/90 text-slate-900 dark:bg-slate-800/75 dark:text-slate-100'
                          : 'text-slate-600 hover:bg-slate-50/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/45 dark:hover:text-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSession(session.id);
                          onSelectTab('copilot');
                          onCloseMobile();
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-xs font-medium">{session.title}</p>
                        <p className="truncate text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                          {session.messages.length} {session.messages.length === 1 ? 'message' : 'messages'}
                        </p>
                      </button>
                      {sessions.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSession(session.id);
                          }}
                          aria-label={`Delete session ${session.title}`}
                          className="ml-1 rounded p-1 text-slate-400 opacity-0 transition-opacity hover:text-rose-500 group-hover:opacity-100 focus:opacity-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </aside>
    );
  };

  return (
    <>
      <div className="hidden lg:block lg:h-dvh lg:shrink-0">{renderContent(false)}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{renderContent(true)}</div>
        </div>
      )}
    </>
  );
};
