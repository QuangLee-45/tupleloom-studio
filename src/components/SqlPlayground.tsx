import React, { useState } from 'react';
import { format as formatSql } from 'sql-formatter';
import {
  Activity,
  BookmarkPlus,
  Clock,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { useT } from '../i18n/translations';

export const SqlPlayground: React.FC = () => {
  const {
    sqlEditorText,
    setSqlEditorText,
    runSql,
    runExplain,
    syncDb,
    resetDb,
    saveCurrentQuery,
    activeEngine,
    engineVersion,
    queryHistory,
    settings,
    showToast,
  } = useStudioStore();
  const t = useT(settings.language);

  const [running, setRunning] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showSaveBox, setShowSaveBox] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveCat, setSaveCat] = useState('Analytics');

  const lines = sqlEditorText.split('\n');

  const handleRun = async () => {
    setRunning(true);
    try {
      await runSql();
    } finally {
      setRunning(false);
    }
  };

  const handleExplain = async () => {
    setRunning(true);
    try {
      await runExplain();
    } finally {
      setRunning(false);
    }
  };

  const handleFormat = () => {
    try {
      const lang =
        activeEngine === 'postgresql'
          ? 'postgresql'
          : activeEngine === 'sqlite'
            ? 'sqlite'
            : 'sql';
      const formatted = formatSql(sqlEditorText, {
        language: lang,
        tabWidth: settings.editorTabSize,
        keywordCase: 'upper',
      });
      setSqlEditorText(formatted);
    } catch (err) {
      showToast(`Format failed: ${err instanceof Error ? err.message : 'Invalid SQL'}`, 'error');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveName.trim()) return;
    saveCurrentQuery(saveName, saveCat);
    setSaveName('');
    setShowSaveBox(false);
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-white dark:bg-[#0b0e17]">
      {/* Toolbar */}
      <div className="shrink-0 px-3 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-[#1e263d] bg-slate-50 dark:bg-[#101423]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={handleRun}
            disabled={running}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white shadow-sm transition"
            title="Ctrl+Enter"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {t.runSql}
            <kbd className="ml-1 text-[10px] opacity-75 font-mono hidden sm:inline">Ctrl+↵</kbd>
          </button>

          <button
            onClick={handleExplain}
            disabled={running}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-[#263050] bg-white dark:bg-[#151c30] text-slate-700 dark:text-slate-200 hover:border-indigo-500/50 transition"
          >
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            {t.explain}
          </button>

          <button
            onClick={handleFormat}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#1c243d] transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            {t.format}
          </button>

          <div className="relative">
            <button
              onClick={() => setShowSaveBox((o) => !o)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#1c243d] transition"
            >
              <BookmarkPlus className="w-3.5 h-3.5 text-indigo-400" />
              {t.saveQuery}
            </button>

            {showSaveBox && (
              <form
                onSubmit={handleSave}
                className="absolute left-0 top-10 w-64 p-3 rounded-xl border border-slate-200 dark:border-[#263152] bg-white dark:bg-[#141a2e] shadow-2xl z-30 space-y-2"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-white">
                  <span>{t.saveQuery}</span>
                  <button type="button" onClick={() => setShowSaveBox(false)}>
                    <X className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                </div>
                <input
                  autoFocus
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder="Query name..."
                  className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#0d111e] border border-slate-200 dark:border-[#263152] text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
                <select
                  value={saveCat}
                  onChange={(e) => setSaveCat(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#0d111e] border border-slate-200 dark:border-[#263152] text-slate-900 dark:text-white"
                >
                  <option value="Analytics">Analytics</option>
                  <option value="Operations">Operations</option>
                  <option value="Migrations">Migrations</option>
                  <option value="General">General</option>
                </select>
                <button
                  type="submit"
                  className="w-full py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  Save
                </button>
              </form>
            )}
          </div>

          <div className="w-px h-5 bg-slate-200 dark:bg-[#232c47] mx-0.5" />

          <button
            onClick={() => syncDb()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t.syncErdToDb}
          </button>

          <button
            onClick={() => resetDb()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-500 dark:text-rose-400 hover:bg-rose-500/10 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t.resetDb}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-2 py-1 rounded-md text-[11px] font-mono border border-slate-200 dark:border-[#242e4c] bg-white dark:bg-[#141a2e] text-slate-600 dark:text-slate-300">
            {engineVersion}
          </span>
          <button
            onClick={() => setShowHistory((o) => !o)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
              showHistory
                ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-400'
                : 'border-slate-200 dark:border-[#242e4c] text-slate-500 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#1c243d]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            {t.history} ({queryHistory.length})
          </button>
        </div>
      </div>

      {/* Editor + optional History side panel */}
      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 flex overflow-auto bg-white dark:bg-[#0b0e17] relative">
          {settings.editorLineNumbers && (
            <div
              className="select-none py-3 px-3 text-right font-mono text-slate-400 dark:text-slate-600 bg-slate-50 dark:bg-[#0d111e] border-r border-slate-200 dark:border-[#1a2236] shrink-0"
              style={{ fontSize: `${settings.editorFontSize}px`, lineHeight: '1.65' }}
            >
              {lines.map((_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
          )}

          <textarea
            value={sqlEditorText}
            onChange={(e) => setSqlEditorText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                handleRun();
              } else if (e.key === 'Tab') {
                e.preventDefault();
                const el = e.currentTarget;
                const start = el.selectionStart;
                const end = el.selectionEnd;
                const spaces = ' '.repeat(settings.editorTabSize);
                const next = sqlEditorText.slice(0, start) + spaces + sqlEditorText.slice(end);
                setSqlEditorText(next);
                requestAnimationFrame(() => {
                  el.selectionStart = el.selectionEnd = start + spaces.length;
                });
              }
            }}
            spellCheck={false}
            wrap={settings.editorWordWrap ? 'soft' : 'off'}
            placeholder="-- Write SQL queries here and press Ctrl+Enter to execute..."
            className="sql-code flex-1 w-full h-full p-3 bg-transparent text-slate-800 dark:text-indigo-100 focus:outline-none resize-none"
            style={{ fontSize: `${settings.editorFontSize}px`, lineHeight: '1.65' }}
          />
        </div>

        {showHistory && (
          <div className="w-72 shrink-0 border-l border-slate-200 dark:border-[#1e263d] bg-slate-50 dark:bg-[#0e1322] flex flex-col overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-200 dark:border-[#1e263d] flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>{t.history}</span>
              <button onClick={() => setShowHistory(false)}>
                <X className="w-3.5 h-3.5 text-slate-400" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-2">
              {queryHistory.length === 0 ? (
                <div className="text-xs text-slate-400 p-3 text-center">No executed queries yet.</div>
              ) : (
                queryHistory.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => setSqlEditorText(h.sql)}
                    className="w-full text-left p-2 rounded-lg border border-slate-200 dark:border-[#1f2842] bg-white dark:bg-[#13192b] hover:border-indigo-500/50 transition space-y-1"
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                      <span className="uppercase text-indigo-400">{h.engine}</span>
                      <span>
                        {h.timestamp} · {h.durationMs}ms
                      </span>
                    </div>
                    <pre className="text-[11px] font-mono text-slate-700 dark:text-slate-200 line-clamp-3 whitespace-pre-wrap break-all">
                      {h.sql}
                    </pre>
                    {h.error ? (
                      <div className="text-[10px] text-rose-400 truncate">{h.error}</div>
                    ) : (
                      <div className="text-[10px] text-emerald-400">{h.rowCount} rows</div>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
