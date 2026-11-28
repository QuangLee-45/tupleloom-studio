import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  Cloud,
  CloudUpload,
  Command,
  Download,
  FolderOpen,
  Globe,
  History,
  Keyboard,
  LogIn,
  LogOut,
  Moon,
  PanelLeft,
  Redo2,
  Settings,
  Share2,
  Sun,
  Undo2,
  HardDrive,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { useT } from '../i18n/translations';
import type { SqlEngineType } from '../types/studio';
import { api } from '../api/client';

export const TopBar: React.FC = () => {
  const {
    project,
    past,
    future,
    undo,
    redo,
    activeEngine,
    engineStatus,
    switchEngine,
    settings,
    updateSettings,
    setActiveModal,
    sidebarOpen,
    setSidebarOpen,
    user,
    setUser,
    saveCurrentToCloud,
    addTable,
    addFrame,
    addNote,
    autoLayout,
    syncDb,
    resetDb,
    showToast,
  } = useStudioStore();
  const t = useT(settings.language);
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [savingCloud, setSavingCloud] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const engines: { id: SqlEngineType; label: string; dot: string }[] = [
    { id: 'postgresql', label: 'PostgreSQL', dot: 'bg-sky-400' },
    { id: 'sqlite', label: 'SQLite', dot: 'bg-emerald-400' },
    { id: 'duckdb', label: 'DuckDB', dot: 'bg-amber-400' },
  ];

  const handleSaveCloud = async () => {
    if (!user) {
      setActiveModal('auth');
      return;
    }
    setSavingCloud(true);
    try {
      await saveCurrentToCloud();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cloud save failed', 'error');
    } finally {
      setSavingCloud(false);
    }
  };

  return (
    <header className="h-12 shrink-0 flex items-center justify-between px-2.5 gap-2 border-b border-slate-200 dark:border-[#1e263d] bg-white dark:bg-[#0e1220] select-none z-30">
      {/* Left: Sidebar toggle, Brand Menu, Active Project, Undo/Redo */}
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-[#1a2138] transition"
          title="Toggle Schema Sidebar"
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        {/* Brand Dropdown */}
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-[#1a2138] transition"
          >
            <div className="w-6 h-6 rounded-md bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white font-bold text-xs shadow-sm">
              TL
            </div>
            <span className="font-semibold text-sm tracking-tight text-slate-900 dark:text-white">
              TupleLoom
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {menuOpen && (
            <div className="absolute left-0 top-10 w-56 rounded-xl border border-slate-200 dark:border-[#242e4c] bg-white dark:bg-[#13192b] shadow-2xl py-1.5 text-xs z-50">
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setActiveModal('projects');
                }}
                className="w-full px-3 py-2 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-[#1e2742] text-left"
              >
                <FolderOpen className="w-3.5 h-3.5 text-indigo-400" />
                <span>{t.projectsHome}</span>
              </button>
              <div className="my-1 border-t border-slate-200 dark:border-[#222b45]" />
              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Object & Canvas
              </div>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  addTable();
                }}
                className="w-full px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#1e2742] text-left"
              >
                + {t.addTable}
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  addFrame();
                }}
                className="w-full px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#1e2742] text-left"
              >
                + {t.frame}
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  addNote();
                }}
                className="w-full px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#1e2742] text-left"
              >
                + {t.note}
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  autoLayout();
                }}
                className="w-full px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#1e2742] text-left"
              >
                {t.autoLayout}
              </button>
              <div className="my-1 border-t border-slate-200 dark:border-[#222b45]" />
              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Database
              </div>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  syncDb();
                }}
                className="w-full px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#1e2742] text-left"
              >
                {t.syncErdToDb}
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setActiveModal('seed');
                }}
                className="w-full px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#1e2742] text-left"
              >
                {t.seedData}
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  resetDb();
                }}
                className="w-full px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-[#1e2742] text-left text-rose-400"
              >
                {t.resetDb}
              </button>
              <div className="my-1 border-t border-slate-200 dark:border-[#222b45]" />
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setActiveModal('commandPalette');
                }}
                className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-slate-100 dark:hover:bg-[#1e2742]"
              >
                <span>{t.quickSearch}</span>
                <kbd className="text-[10px] text-slate-400">Ctrl+K</kbd>
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setActiveModal('shortcuts');
                }}
                className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-slate-100 dark:hover:bg-[#1e2742]"
              >
                <span className="flex items-center gap-1.5">
                  <Keyboard className="w-3.5 h-3.5" />
                  {t.shortcuts}
                </span>
                <kbd className="text-[10px] text-slate-400">?</kbd>
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setActiveModal('settings');
                }}
                className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-slate-100 dark:hover:bg-[#1e2742]"
              >
                <span>{t.settings}</span>
                <kbd className="text-[10px] text-slate-400">Ctrl+,</kbd>
              </button>
            </div>
          )}
        </div>

        {/* Active Project Pill */}
        <button
          onClick={() => setActiveModal('projects')}
          className="flex items-center gap-2 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#232c47] bg-slate-50 dark:bg-[#151b2e] hover:border-indigo-500/50 transition max-w-[230px]"
          title={t.projectsHome}
        >
          <span className="text-xs font-medium truncate text-slate-800 dark:text-slate-100">
            {project.name}
          </span>
          {project.storageMode === 'cloud' ? (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
              <Cloud className="w-2.5 h-2.5" />
              {t.cloud}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/15 text-amber-500 dark:text-amber-400 border border-amber-500/30">
              <HardDrive className="w-2.5 h-2.5" />
              {t.local}
            </span>
          )}
        </button>

        {/* Save to Cloud quick button */}
        <button
          onClick={handleSaveCloud}
          disabled={savingCloud}
          className="hidden xl:inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-slate-500 hover:text-indigo-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-indigo-300 dark:hover:bg-[#1a2138] transition"
          title={t.saveToCloud}
        >
          <CloudUpload className="w-3.5 h-3.5" />
        </button>

        {/* Undo / Redo */}
        <div className="flex items-center gap-0.5 ml-1">
          <button
            onClick={undo}
            disabled={past.length === 0}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-[#1a2138] disabled:opacity-30 transition"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={future.length === 0}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-[#1a2138] disabled:opacity-30 transition"
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Center: SQL Engine Switcher & Ctrl+K */}
      <div className="flex items-center gap-2">
        <div className="flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-[#232c47] bg-slate-100 dark:bg-[#13182a]">
          {engines.map((eng) => {
            const active = activeEngine === eng.id;
            return (
              <button
                key={eng.id}
                onClick={() => {
                  if (!active) switchEngine(eng.id);
                }}
                disabled={engineStatus === 'initializing'}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition ${
                  active
                    ? 'bg-white dark:bg-[#1f2947] text-slate-900 dark:text-white shadow-sm border border-slate-200 dark:border-indigo-500/40'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${eng.dot} ${active && engineStatus === 'initializing' ? 'animate-pulse' : ''}`} />
                {eng.label}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => setActiveModal('commandPalette')}
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#232c47] bg-slate-50 dark:bg-[#13182a] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs transition"
          title="Command Palette (Ctrl+K)"
        >
          <Command className="w-3 h-3" />
          <span>Ctrl K</span>
        </button>
      </div>

      {/* Right: Version History, Export, Share, Auth, VI/EN, Theme, Settings */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => setActiveModal('versions')}
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-[#1a2138] transition"
          title={t.versionHistory}
        >
          <History className="w-4 h-4" />
        </button>

        <button
          onClick={() => setActiveModal('export')}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t.export}</span>
        </button>

        <button
          onClick={() => setActiveModal('share')}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t.share}</span>
        </button>

        {/* Auth */}
        {user ? (
          <div className="relative" ref={userRef}>
            <button
              onClick={() => setUserMenuOpen((o) => !o)}
              className="flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-lg border border-slate-200 dark:border-[#253050] bg-slate-50 dark:bg-[#151c31] hover:border-indigo-500/50 transition"
            >
              {user.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.full_name}
                  className="w-5 h-5 rounded-full object-cover"
                />
              ) : (
                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white"
                  style={{ backgroundColor: user.avatar_color }}
                >
                  {user.full_name.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="hidden lg:inline text-xs font-medium text-slate-800 dark:text-slate-200 max-w-[90px] truncate">
                {user.full_name}
              </span>
            </button>
            {userMenuOpen && (
              <div className="absolute right-0 top-10 w-52 rounded-xl border border-slate-200 dark:border-[#242e4c] bg-white dark:bg-[#13192b] shadow-2xl p-2 text-xs z-50">
                <div className="px-2 py-1.5 border-b border-slate-200 dark:border-[#222b45] mb-1">
                  <div className="font-semibold text-slate-900 dark:text-white truncate">{user.full_name}</div>
                  <div className="text-[11px] text-slate-400 truncate">{user.email}</div>
                </div>
                <button
                  onClick={() => {
                    setUserMenuOpen(false);
                    handleSaveCloud();
                  }}
                  className="w-full px-2 py-1.5 rounded-md flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-[#1e2742] text-left"
                >
                  <CloudUpload className="w-3.5 h-3.5 text-indigo-400" />
                  {t.saveToCloud}
                </button>
                <button
                  onClick={() => {
                    setUserMenuOpen(false);
                    api.logout();
                    setUser(null);
                    showToast('Signed out', 'info');
                  }}
                  className="w-full px-2 py-1.5 rounded-md flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-[#1e2742] text-rose-400 text-left"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {t.signOut}
                </button>
              </div>
            )}
          </div>
        ) : (
          <button
            onClick={() => setActiveModal('auth')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-[#253050] bg-slate-50 dark:bg-[#151c31] text-slate-700 dark:text-slate-200 hover:border-indigo-500/50 transition"
          >
            <LogIn className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">{t.signIn}</span>
          </button>
        )}

        {/* Language */}
        <button
          onClick={() =>
            updateSettings({ language: settings.language === 'en' ? 'vi' : 'en' })
          }
          className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-[#1a2138] transition"
          title="Switch Language (EN / VI)"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>{settings.language.toUpperCase()}</span>
        </button>

        {/* Theme */}
        <button
          onClick={() =>
            updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
          }
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-[#1a2138] transition"
          title="Toggle Dark / Light Theme"
        >
          {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Settings */}
        <button
          onClick={() => setActiveModal('settings')}
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-[#1a2138] transition"
          title={`${t.settings} (Ctrl+,)`}
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
