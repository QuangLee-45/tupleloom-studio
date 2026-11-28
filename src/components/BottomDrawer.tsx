import React from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Cloud,
  Database,
  HardDrive,
  Keyboard,
  Table2,
  Terminal,
  Trash2,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { useT } from '../i18n/translations';

export const BottomDrawer: React.FC = () => {
  const {
    project,
    bottomTab,
    setBottomTab,
    bottomOpen,
    setBottomOpen,
    bottomHeight,
    queryResult,
    explainResult,
    consoleLogs,
    clearLogs,
    engineVersion,
    engineStatus,
    user,
    setActiveModal,
    settings,
  } = useStudioStore();
  const t = useT(settings.language);

  const totalCols = project.tables.reduce((acc, tb) => acc + tb.columns.length, 0);

  const badgeColor: Record<string, string> = {
    ENGINE: 'bg-indigo-500/20 text-indigo-300',
    SCHEMA: 'bg-emerald-500/20 text-emerald-300',
    SQL: 'bg-sky-500/20 text-sky-300',
    SYNC: 'bg-amber-500/20 text-amber-300',
    ERROR: 'bg-rose-500/20 text-rose-300',
  };

  return (
    <div className="shrink-0 flex flex-col border-t border-slate-200 dark:border-[#1e263d] bg-white dark:bg-[#0d111e] select-none">
      {/* Drawer Header */}
      {bottomOpen && (
        <>
          <div className="h-9 px-3 flex items-center justify-between border-b border-slate-200 dark:border-[#1c243c] bg-slate-50 dark:bg-[#101423]">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setBottomTab('results')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition ${
                  bottomTab === 'results'
                    ? 'bg-white dark:bg-[#1c2540] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                {t.results}
                {queryResult && !queryResult.error && (
                  <span className="text-[10px] font-mono text-emerald-400">
                    ({queryResult.rowCount})
                  </span>
                )}
              </button>

              <button
                onClick={() => setBottomTab('console')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition ${
                  bottomTab === 'console'
                    ? 'bg-white dark:bg-[#1c2540] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" />
                {t.console}
                <span className="px-1.5 rounded-full text-[10px] font-mono bg-slate-200 dark:bg-[#253052] text-slate-600 dark:text-slate-300">
                  {consoleLogs.length}
                </span>
              </button>

              <button
                onClick={() => setBottomTab('explain')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition ${
                  bottomTab === 'explain'
                    ? 'bg-white dark:bg-[#1c2540] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                {t.explain}
              </button>
            </div>

            <div className="flex items-center gap-1">
              {bottomTab === 'console' && (
                <button
                  onClick={clearLogs}
                  className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-200 dark:hover:bg-[#1c243d]"
                  title="Clear console"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={() => setBottomOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-[#1c243d]"
                title="Collapse drawer (Ctrl+J)"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Drawer Content */}
          <div
            style={{ height: `${bottomHeight}px` }}
            className="overflow-auto select-text bg-white dark:bg-[#0b0e17]"
          >
            {bottomTab === 'console' && (
              <div className="p-2.5 space-y-1 font-mono text-[11px]">
                {consoleLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 px-2 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-[#12182b]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-slate-400 dark:text-slate-500 shrink-0">
                        {entry.timestamp}
                      </span>
                      <span
                        className={`px-1.5 py-0.2 rounded text-[10px] font-bold shrink-0 ${
                          badgeColor[entry.category] || 'bg-slate-700 text-slate-200'
                        }`}
                      >
                        {entry.category}
                      </span>
                      <span
                        className={`truncate ${
                          entry.category === 'ERROR'
                            ? 'text-rose-500 dark:text-rose-400'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {entry.message}
                      </span>
                    </div>
                    {entry.durationMs !== undefined && (
                      <span className="text-slate-400 dark:text-slate-500 shrink-0">
                        {entry.durationMs.toFixed(2)} ms
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {bottomTab === 'results' && (
              <div className="h-full">
                {!queryResult ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    Run a SQL query in SQL Playground to inspect results here.
                  </div>
                ) : queryResult.error ? (
                  <div className="p-4 text-xs font-mono text-rose-500 dark:text-rose-400 whitespace-pre-wrap">
                    ERROR: {queryResult.error}
                  </div>
                ) : queryResult.columns.length === 0 ? (
                  <div className="p-4 text-xs font-mono text-emerald-500 dark:text-emerald-400">
                    Query executed successfully in {queryResult.durationMs} ms.
                    {queryResult.affectedRows !== undefined
                      ? ` (${queryResult.affectedRows} rows affected)`
                      : ''}
                  </div>
                ) : (
                  <table className="w-full border-collapse text-xs font-mono">
                    <thead className="sticky top-0 bg-slate-100 dark:bg-[#13192b] border-b border-slate-200 dark:border-[#222b45]">
                      <tr>
                        <th className="w-9 px-2 py-1.5 text-left text-[10px] text-slate-400">#</th>
                        {queryResult.columns.map((c) => (
                          <th
                            key={c}
                            className="px-3 py-1.5 text-left text-[11px] font-semibold text-slate-700 dark:text-slate-300 border-r border-slate-200/70 dark:border-[#1f2842]"
                          >
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#1a2236]">
                      {queryResult.rows.map((r, idx) => (
                        <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-[#141a2e]">
                          <td className="px-2 py-1 text-[10px] text-slate-400">{idx + 1}</td>
                          {queryResult.columns.map((c) => (
                            <td
                              key={c}
                              className="px-3 py-1 border-r border-slate-100 dark:border-[#1a2236] text-slate-800 dark:text-slate-200 max-w-[280px] truncate"
                            >
                              {r[c] === null || r[c] === undefined ? (
                                <span className="italic text-slate-400">NULL</span>
                              ) : (
                                String(r[c])
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {bottomTab === 'explain' && (
              <div className="p-3 font-mono text-xs">
                {!explainResult ? (
                  <div className="text-slate-400 text-center py-8">
                    Click EXPLAIN in SQL Playground to inspect the execution plan.
                  </div>
                ) : explainResult.error ? (
                  <div className="text-rose-400 whitespace-pre-wrap">{explainResult.error}</div>
                ) : (
                  <pre className="text-slate-700 dark:text-cyan-200 whitespace-pre-wrap leading-relaxed">
                    {explainResult.rows
                      .map((r) => Object.values(r).join(' | '))
                      .join('\n')}
                  </pre>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* Footer Status Bar */}
      <footer className="h-7 px-3 flex items-center justify-between text-[11px] border-t border-slate-200 dark:border-[#1e263d] bg-slate-100 dark:bg-[#0a0d16] text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5">
            {user && project.storageMode === 'cloud' ? (
              <>
                <Cloud className="w-3 h-3 text-indigo-400" />
                <span className="text-indigo-500 dark:text-indigo-300 font-medium">
                  {t.cloudSynced}
                </span>
              </>
            ) : (
              <>
                <HardDrive className="w-3 h-3 text-amber-400" />
                <span>{t.guestSaved}</span>
              </>
            )}
          </span>
          <span className="hidden sm:flex items-center gap-1 font-mono">
            <Database className="w-3 h-3 text-sky-400" />
            {engineVersion}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden md:inline font-mono">
            {project.tables.length} tables · {totalCols} cols · {project.foreignKeys.length} FKs
          </span>
          <button
            onClick={() => setBottomOpen(!bottomOpen)}
            className="flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition"
            title="Toggle Console (Ctrl+J)"
          >
            <Terminal className="w-3 h-3" />
            <span>{t.console}</span>
            {!bottomOpen && <ChevronUp className="w-3 h-3" />}
          </button>
          <button
            onClick={() => setActiveModal('shortcuts')}
            className="hidden sm:flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition"
          >
            <Keyboard className="w-3 h-3" />
            <span>{t.shortcuts} (?)</span>
          </button>
          <span className="flex items-center gap-1.5 font-medium">
            <span
              className={`w-2 h-2 rounded-full ${
                engineStatus === 'ready'
                  ? 'bg-emerald-400'
                  : engineStatus === 'initializing'
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-rose-400'
              }`}
            />
            <span
              className={
                engineStatus === 'ready'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : engineStatus === 'initializing'
                    ? 'text-amber-500'
                    : 'text-rose-400'
              }
            >
              {engineStatus === 'ready' ? t.ready : engineStatus === 'initializing' ? t.initializing : 'Error'}
            </span>
          </span>
        </div>
      </footer>
    </div>
  );
};
