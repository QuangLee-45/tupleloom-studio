import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Play,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { useT } from '../i18n/translations';
import { lintSchema } from '../utils/schemaLinter';
import type { LintIssue } from '../types/studio';

export const SchemaLinterView: React.FC = () => {
  const {
    project,
    addIndex,
    addColumn,
    updateColumn,
    setSelectedTableId,
    setActiveTab,
    syncDb,
    settings,
    showToast,
  } = useStudioStore();
  const t = useT(settings.language);
  const [testing, setTesting] = useState(false);

  const issues = useMemo(
    () => lintSchema(project.tables, project.foreignKeys),
    [project.tables, project.foreignKeys]
  );

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warnCount = issues.filter((i) => i.severity === 'warning').length;

  const applyQuickFix = (issue: LintIssue) => {
    if (!issue.quickFix) return;
    if (issue.quickFix.type === 'add_index' && issue.quickFix.indexName && issue.quickFix.columnName) {
      addIndex(issue.tableId, {
        name: issue.quickFix.indexName,
        columns: [issue.quickFix.columnName],
        unique: false,
      });
      showToast(`Created index ${issue.quickFix.indexName}`, 'success');
    } else if (issue.quickFix.type === 'add_pk') {
      addColumn(issue.tableId, {
        name: 'id',
        type: 'UUID',
        primaryKey: true,
        notNull: true,
      });
      showToast(`Added primary key id to ${issue.tableName}`, 'success');
    } else if (issue.quickFix.type === 'fix_fk_type' && issue.quickFix.columnName) {
      const fk = project.foreignKeys.find((f) => f.sourceTableId === issue.tableId);
      const tgtTbl = project.tables.find((tb) => tb.id === fk?.targetTableId);
      const tgtCol = tgtTbl?.columns.find((c) => c.id === fk?.targetColumnId);
      const srcTbl = project.tables.find((tb) => tb.id === issue.tableId);
      const srcCol = srcTbl?.columns.find((c) => c.name === issue.quickFix?.columnName);
      if (tgtCol && srcCol) {
        updateColumn(issue.tableId, srcCol.id, { type: tgtCol.type, length: tgtCol.length });
        showToast(`Aligned ${issue.tableName}.${srcCol.name} type to ${tgtCol.type}`, 'success');
      }
    }
  };

  const handleTestSql = async () => {
    setTesting(true);
    try {
      await syncDb(false);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-white dark:bg-[#0b0e17]">
      {/* Header Bar */}
      <div className="shrink-0 px-4 py-3 border-b border-slate-200 dark:border-[#1e263d] bg-slate-50 dark:bg-[#101423] flex items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-400" />
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              {t.schemaLinter}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-500 dark:text-rose-400 border border-rose-500/30">
              {errorCount} {t.errors}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
              {warnCount} {t.warnings}
            </span>
          </div>
        </div>

        <button
          onClick={handleTestSql}
          disabled={testing}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          {t.testSql}
        </button>
      </div>

      {/* Issue List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {issues.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-2 py-12">
            <CheckCircle2 className="w-11 h-11 text-emerald-400" />
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {t.noIssues}
            </div>
            <p className="text-xs text-slate-400">
              All tables have primary keys, valid foreign key types, and covering FK indexes.
            </p>
          </div>
        ) : (
          issues.map((issue) => {
            const isErr = issue.severity === 'error';
            return (
              <div
                key={issue.id}
                className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isErr
                    ? 'border-rose-500/35 bg-rose-500/5'
                    : 'border-amber-500/35 bg-amber-500/5'
                }`}
              >
                <div className="flex items-start gap-3">
                  {isErr ? (
                    <AlertCircle className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                  )}
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 rounded ${
                          isErr
                            ? 'bg-rose-500/20 text-rose-400'
                            : 'bg-amber-500/20 text-amber-500 dark:text-amber-300'
                        }`}
                      >
                        {issue.code}
                      </span>
                      <button
                        onClick={() => {
                          setSelectedTableId(issue.tableId);
                          setActiveTab('erd');
                        }}
                        className="text-xs font-mono font-semibold text-indigo-500 dark:text-indigo-300 hover:underline"
                      >
                        {issue.tableName}
                        {issue.columnName ? `.${issue.columnName}` : ''}
                      </button>
                    </div>
                    <div className="text-xs text-slate-800 dark:text-slate-200">{issue.message}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {issue.suggestion}
                    </div>
                  </div>
                </div>

                {issue.quickFix && (
                  <button
                    onClick={() => applyQuickFix(issue)}
                    className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition self-start sm:self-center"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    {issue.quickFix.label}
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
