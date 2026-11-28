import React, { useEffect, useState } from 'react';
import { toPng, toSvg } from 'html-to-image';
import { Check, Copy, Download, Image, ShieldCheck, X } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import { generateExportOutput, type ExportFormat } from '../../utils/sqlGenerator';
import { getEngine } from '../../engines/sqlEngineManager';
import { lintSchema } from '../../utils/schemaLinter';

const FORMATS: { id: ExportFormat; label: string; ext: string; group: string }[] = [
  { id: 'postgresql', label: 'PostgreSQL (.sql)', ext: 'sql', group: 'SQL Dialects' },
  { id: 'mysql', label: 'MySQL 8 (.sql)', ext: 'sql', group: 'SQL Dialects' },
  { id: 'mssql', label: 'SQL Server T-SQL (.sql)', ext: 'sql', group: 'SQL Dialects' },
  { id: 'sqlite', label: 'SQLite (.sql)', ext: 'sql', group: 'SQL Dialects' },
  { id: 'prisma', label: 'Prisma Schema (.prisma)', ext: 'prisma', group: 'ORM & Types' },
  { id: 'drizzle', label: 'Drizzle ORM (.ts)', ext: 'ts', group: 'ORM & Types' },
  { id: 'typescript', label: 'TypeScript Interfaces (.ts)', ext: 'ts', group: 'ORM & Types' },
  { id: 'dbml', label: 'DBML (.dbml)', ext: 'dbml', group: 'ORM & Types' },
];

export const ExportModal: React.FC = () => {
  const { project, activeEngine, setActiveModal, setActiveTab, showToast } = useStudioStore();
  const [format, setFormat] = useState<ExportFormat>('postgresql');
  const [includeData, setIncludeData] = useState(false);
  const [rowsMap, setRowsMap] = useState<Record<string, Record<string, unknown>[]>>({});
  const [copied, setCopied] = useState(false);

  const isSqlDialect = ['postgresql', 'mysql', 'mssql', 'sqlite', 'duckdb'].includes(format);
  const issues = lintSchema(project.tables, project.foreignKeys);
  const errCount = issues.filter((i) => i.severity === 'error').length;

  useEffect(() => {
    if (!includeData || !isSqlDialect) return;
    (async () => {
      try {
        const inst = await getEngine(activeEngine);
        const map: Record<string, Record<string, unknown>[]> = {};
        for (const tbl of project.tables) {
          const res = await inst.query(`SELECT * FROM "${tbl.name}" LIMIT 500`);
          if (!res.error && res.rows.length > 0) map[tbl.name] = res.rows;
        }
        setRowsMap(map);
      } catch {}
    })();
  }, [includeData, isSqlDialect, activeEngine, project.tables]);

  const code = generateExportOutput(
    format,
    project.tables,
    project.foreignKeys,
    includeData && isSqlDialect ? rowsMap : undefined
  );

  const selectedMeta = FORMATS.find((f) => f.id === format)!;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    showToast('Copied to clipboard', 'success');
  };

  const handleDownload = () => {
    const slug = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}_${format}.${selectedMeta.ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportDiagram = async (kind: 'png' | 'svg') => {
    setActiveTab('erd');
    await new Promise((r) => setTimeout(r, 120));
    const el = document.getElementById('erd-canvas-export-root');
    if (!el) {
      showToast('Switch to ERD tab first to export diagram image', 'error');
      return;
    }
    try {
      const dataUrl =
        kind === 'png'
          ? await toPng(el, { backgroundColor: '#0b0e17', pixelRatio: 2 })
          : await toSvg(el, { backgroundColor: '#0b0e17' });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_erd.${kind}`;
      a.click();
      showToast(`Exported ERD as ${kind.toUpperCase()}`, 'success');
    } catch (err) {
      showToast(`Diagram export failed: ${err instanceof Error ? err.message : 'Error'}`, 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl h-[82vh] rounded-2xl border border-slate-200 dark:border-[#242e4c] bg-white dark:bg-[#111627] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1f2842] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Export Schema</h2>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                errCount === 0
                  ? 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-400'
                  : 'bg-rose-500/15 text-rose-400'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {errCount === 0 ? 'SQL Validation Passed' : `${errCount} Schema Error(s)`}
            </span>
          </div>
          <button
            onClick={() => setActiveModal(null)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Format List */}
          <div className="w-56 shrink-0 border-r border-slate-200 dark:border-[#1f2842] p-3 space-y-4 overflow-y-auto bg-slate-50 dark:bg-[#0e1322]">
            {['SQL Dialects', 'ORM & Types'].map((grp) => (
              <div key={grp} className="space-y-1">
                <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {grp}
                </div>
                {FORMATS.filter((f) => f.group === grp).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setFormat(f.id)}
                    className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium transition ${
                      format === f.id
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#19213a]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            ))}

            <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-[#1f2842]">
              <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                ERD Diagram
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => handleExportDiagram('png')}
                  className="flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-[#263152] hover:border-indigo-500 text-slate-700 dark:text-slate-200"
                >
                  <Image className="w-3.5 h-3.5 text-indigo-400" />
                  PNG
                </button>
                <button
                  onClick={() => handleExportDiagram('svg')}
                  className="flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-[#263152] hover:border-indigo-500 text-slate-700 dark:text-slate-200"
                >
                  <Image className="w-3.5 h-3.5 text-emerald-400" />
                  SVG
                </button>
              </div>
            </div>
          </div>

          {/* Right Code Preview */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-[#1f2842] flex items-center justify-between gap-2 bg-white dark:bg-[#13192b]">
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-200">
                  {selectedMeta.label}
                </span>
                {isSqlDialect && (
                  <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeData}
                      onChange={(e) => setIncludeData(e.target.checked)}
                      className="rounded accent-indigo-600"
                    />
                    Include data (INSERT)
                  </label>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-[#263152] hover:border-indigo-500 text-slate-700 dark:text-slate-200"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  onClick={handleDownload}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
              </div>
            </div>

            <pre className="flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-800 dark:text-indigo-100 bg-slate-50 dark:bg-[#0b0e17] select-text">
              {code}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
