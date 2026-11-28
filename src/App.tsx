import React, { useEffect, useMemo } from 'react';
import { Database, LayoutGrid, ShieldAlert, Terminal } from 'lucide-react';
import { useStudioStore } from './store/useStudioStore';
import { useT } from './i18n/translations';
import { lintSchema } from './utils/schemaLinter';
import { TopBar } from './components/TopBar';
import { LeftSidebar } from './components/LeftSidebar';
import { ErdCanvas } from './components/erd/ErdCanvas';
import { SqlPlayground } from './components/SqlPlayground';
import { DataBrowser } from './components/DataBrowser';
import { SchemaLinterView } from './components/SchemaLinterView';
import { TableInspector } from './components/TableInspector';
import { CommentsPanel } from './components/CommentsPanel';
import { BottomDrawer } from './components/BottomDrawer';
import { ExportModal } from './components/modals/ExportModal';
import { ImportModal } from './components/modals/ImportModal';
import {
  AuthModal,
  CommandPaletteModal,
  ProjectsModal,
  SeedDataModal,
  SettingsModal,
  ShareModal,
  ShortcutsModal,
  VersionHistoryModal,
} from './components/modals/StudioModals';
import type { WorkspaceTab } from './types/studio';

export const App: React.FC = () => {
  const {
    project,
    bootstrap,
    activeTab,
    setActiveTab,
    sidebarOpen,
    selectedTableId,
    activeModal,
    setActiveModal,
    bottomOpen,
    setBottomOpen,
    undo,
    redo,
    toast,
    settings,
  } = useStudioStore();
  const t = useT(settings.language);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveModal(activeModal === 'commandPalette' ? null : 'commandPalette');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setBottomOpen(!bottomOpen);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        setActiveModal('settings');
        return;
      }
      if (e.key === 'Escape' && activeModal) {
        e.preventDefault();
        setActiveModal(null);
        return;
      }
      if (!isInput && e.key === '?') {
        e.preventDefault();
        setActiveModal('shortcuts');
        return;
      }
      if (!isInput && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, bottomOpen, setActiveModal, setBottomOpen, undo, redo]);

  const lintIssues = useMemo(
    () => lintSchema(project.tables, project.foreignKeys),
    [project.tables, project.foreignKeys]
  );

  const tabs: { id: WorkspaceTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'erd', label: t.erd, icon: <LayoutGrid className="w-3.5 h-3.5" /> },
    { id: 'sql', label: t.sqlPlayground, icon: <Terminal className="w-3.5 h-3.5" /> },
    { id: 'data', label: t.data, icon: <Database className="w-3.5 h-3.5" /> },
    {
      id: 'linter',
      label: t.schemaLinter,
      icon: <ShieldAlert className="w-3.5 h-3.5" />,
      badge: lintIssues.length,
    },
  ];

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-50 dark:bg-[#0b0e17] text-slate-900 dark:text-slate-100">
      <TopBar />

      {/* Main Middle Area */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {sidebarOpen && <LeftSidebar />}

        {/* Center Workspace + Bottom Drawer */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Workspace Tab Bar */}
          <div className="h-10 shrink-0 px-3 flex items-center justify-between border-b border-slate-200 dark:border-[#1e263d] bg-white dark:bg-[#0e1220] select-none">
            <div className="flex items-center gap-1">
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                      active
                        ? 'bg-indigo-500/15 text-indigo-600 dark:text-white border border-indigo-500/35'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#171e33] border border-transparent'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && tab.badge > 0 && (
                      <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="hidden lg:flex items-center gap-2 text-[11px] font-mono text-slate-400">
              <span>{project.name}</span>
              <span>·</span>
              <span>
                {project.tables.length}T / {project.foreignKeys.length}FK
              </span>
            </div>
          </div>

          {/* Active Workspace + Right Contextual Panels */}
          <div className="flex-1 flex min-h-0 overflow-hidden">
            <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
              {activeTab === 'erd' && <ErdCanvas />}
              {activeTab === 'sql' && <SqlPlayground />}
              {activeTab === 'data' && <DataBrowser />}
              {activeTab === 'linter' && <SchemaLinterView />}
            </main>

            {activeTab === 'erd' && selectedTableId && <TableInspector />}
            <CommentsPanel />
          </div>

          <BottomDrawer />
        </div>
      </div>

      {/* Modals */}
      {activeModal === 'export' && <ExportModal />}
      {activeModal === 'import' && <ImportModal />}
      {activeModal === 'seed' && <SeedDataModal />}
      {activeModal === 'versions' && <VersionHistoryModal />}
      {activeModal === 'share' && <ShareModal />}
      {activeModal === 'auth' && <AuthModal />}
      {activeModal === 'projects' && <ProjectsModal />}
      {activeModal === 'settings' && <SettingsModal />}
      {activeModal === 'shortcuts' && <ShortcutsModal />}
      {activeModal === 'commandPalette' && <CommandPaletteModal />}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-10 right-5 z-50 px-4 py-2.5 rounded-xl text-xs font-medium shadow-2xl border backdrop-blur-md transition ${
            toast.type === 'error'
              ? 'bg-rose-950/90 border-rose-500/50 text-rose-200'
              : toast.type === 'success'
                ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
                : 'bg-slate-900/90 border-indigo-500/40 text-slate-100'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};

export default App;
