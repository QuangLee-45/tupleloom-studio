import React, { useEffect, useState, useCallback } from 'react';
import {
  Database,
  Download,
  Plus,
  RefreshCw,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { useT } from '../i18n/translations';
import { getEngine } from '../engines/sqlEngineManager';
import { generateInsertStatements } from '../utils/sqlGenerator';

function downloadText(filename: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const DataBrowser: React.FC = () => {
  const {
    project,
    activeEngine,
    dataRefreshTick,
    setActiveModal,
    settings,
    showToast,
    addLog,
  } = useStudioStore();
  const t = useT(settings.language);

  const [selectedTableName, setSelectedTableName] = useState<string>(
    project.tables[0]?.name || ''
  );
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);

  // Inline cell editing
  const [editingCell, setEditingCell] = useState<{ rowIdx: number; col: string } | null>(null);
  const [editValue, setEditValue] = useState('');

  // Insert row form
  const [inserting, setInserting] = useState(false);
  const [newRowValues, setNewRowValues] = useState<Record<string, string>>({});

  const activeTable = project.tables.find((tb) => tb.name === selectedTableName) || project.tables[0];

  useEffect(() => {
    if (activeTable && activeTable.name !== selectedTableName) {
      setSelectedTableName(activeTable.name);
    }
  }, [activeTable, selectedTableName]);

  const loadData = useCallback(async () => {
    if (!project.tables.length) {
      setRows([]);
      setColumns([]);
      return;
    }
    setLoading(true);
    try {
      const inst = await getEngine(activeEngine);
      const nextCounts: Record<string, number> = {};
      for (const tbl of project.tables) {
        const cRes = await inst.query(`SELECT COUNT(*) AS cnt FROM "${tbl.name}"`);
        nextCounts[tbl.name] = Number(cRes.rows[0]?.cnt ?? 0);
      }
      setCounts(nextCounts);

      const targetName = activeTable?.name || project.tables[0]?.name;
      if (targetName) {
        const res = await inst.query(`SELECT * FROM "${targetName}" LIMIT 200`);
        if (!res.error) {
          setColumns(
            res.columns.length
              ? res.columns
              : (project.tables.find((tb) => tb.name === targetName)?.columns.map((c) => c.name) || [])
          );
          setRows(res.rows);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [project.tables, activeEngine, activeTable?.name]);

  useEffect(() => {
    loadData();
  }, [loadData, dataRefreshTick]);

  const pkCol = activeTable?.columns.find((c) => c.primaryKey) || activeTable?.columns[0];

  const sqlLiteral = (val: string) => {
    if (val === '' || val.toUpperCase() === 'NULL') return 'NULL';
    if (/^-?\d+(\.\d+)?$/.test(val)) return val;
    if (val.toLowerCase() === 'true' || val.toLowerCase() === 'false') return val.toUpperCase();
    return `'${val.replace(/'/g, "''")}'`;
  };

  const commitCellEdit = async (rowIdx: number, colName: string) => {
    if (!activeTable || !pkCol) return;
    const row = rows[rowIdx];
    const pkVal = row[pkCol.name];
    const whereLit =
      typeof pkVal === 'number' ? String(pkVal) : `'${String(pkVal).replace(/'/g, "''")}'`;
    const sql = `UPDATE "${activeTable.name}" SET "${colName}" = ${sqlLiteral(editValue)} WHERE "${pkCol.name}" = ${whereLit};`;
    const inst = await getEngine(activeEngine);
    const res = await inst.query(sql);
    setEditingCell(null);
    if (res.error) {
      showToast(res.error, 'error');
      addLog('ERROR', res.error);
    } else {
      addLog('SQL', `Updated ${activeTable.name}.${colName}`, res.durationMs);
      await loadData();
    }
  };

  const handleDeleteRow = async (row: Record<string, unknown>) => {
    if (!activeTable || !pkCol) return;
    const pkVal = row[pkCol.name];
    const whereLit =
      typeof pkVal === 'number' ? String(pkVal) : `'${String(pkVal).replace(/'/g, "''")}'`;
    const sql = `DELETE FROM "${activeTable.name}" WHERE "${pkCol.name}" = ${whereLit};`;
    const inst = await getEngine(activeEngine);
    const res = await inst.query(sql);
    if (res.error) {
      showToast(res.error, 'error');
    } else {
      showToast('Row deleted', 'info');
      await loadData();
    }
  };

  const handleInsertRow = async () => {
    if (!activeTable) return;
    const payload: Record<string, unknown> = {};
    for (const col of activeTable.columns) {
      const raw = newRowValues[col.name]?.trim();
      if (!raw) continue;
      if (['INTEGER', 'BIGINT', 'SMALLINT', 'DECIMAL', 'FLOAT'].includes(col.type) && !isNaN(Number(raw))) {
        payload[col.name] = Number(raw);
      } else if (col.type === 'BOOLEAN') {
        payload[col.name] = raw.toLowerCase() === 'true' || raw === '1';
      } else {
        payload[col.name] = raw;
      }
    }
    if (!Object.keys(payload).length) {
      showToast('Fill at least one column value', 'error');
      return;
    }
    const sql = generateInsertStatements(activeTable.name, [payload], activeEngine);
    const inst = await getEngine(activeEngine);
    const res = await inst.query(sql);
    if (res.error) {
      showToast(res.error, 'error');
    } else {
      setInserting(false);
      setNewRowValues({});
      showToast(`Inserted row into ${activeTable.name}`, 'success');
      await loadData();
    }
  };

  const exportCsv = () => {
    if (!activeTable) return;
    const header = columns.join(',');
    const body = rows
      .map((r) =>
        columns
          .map((c) => {
            const v = r[c] ?? '';
            const s = String(v).replace(/"/g, '""');
            return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s}"` : s;
          })
          .join(',')
      )
      .join('\n');
    downloadText(`${activeTable.name}.csv`, `${header}\n${body}`, 'text/csv');
  };

  const exportJson = () => {
    if (!activeTable) return;
    downloadText(`${activeTable.name}.json`, JSON.stringify(rows, null, 2), 'application/json');
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-white dark:bg-[#0b0e17]">
      {/* Table Pills + Actions */}
      <div className="shrink-0 px-3 py-2 border-b border-slate-200 dark:border-[#1e263d] bg-slate-50 dark:bg-[#101423] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {project.tables.map((tbl) => {
            const active = activeTable?.name === tbl.name;
            return (
              <button
                key={tbl.id}
                onClick={() => setSelectedTableName(tbl.name)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono transition border ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                    : 'bg-white dark:bg-[#151b2e] border-slate-200 dark:border-[#242e4c] text-slate-700 dark:text-slate-300 hover:border-indigo-400'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: tbl.color }} />
                <span>{tbl.name}</span>
                <span className={`text-[10px] ${active ? 'text-indigo-200' : 'text-slate-400'}`}>
                  {counts[tbl.name] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setActiveModal('seed')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300 hover:bg-amber-500/20 transition"
          >
            <Database className="w-3.5 h-3.5" />
            {t.seedData}
          </button>

          <button
            onClick={() => setInserting((v) => !v)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.insertRow}
          </button>

          <button
            onClick={exportCsv}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-[#242e4c] text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#1b233a] transition"
          >
            <Download className="w-3 h-3" />
            CSV
          </button>

          <button
            onClick={exportJson}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-[#242e4c] text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#1b233a] transition"
          >
            <Download className="w-3 h-3" />
            JSON
          </button>

          <button
            onClick={loadData}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-[#1b233a]"
            title={t.refresh}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Inline Insert Row Form */}
      {inserting && activeTable && (
        <div className="shrink-0 p-3 border-b border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-950/25 flex flex-wrap items-end gap-2">
          {activeTable.columns.map((col) => (
            <label key={col.id} className="flex flex-col gap-1 text-[11px]">
              <span className="font-mono text-slate-600 dark:text-slate-300">
                {col.name}{' '}
                <span className="text-[10px] text-slate-400">({col.type})</span>
              </span>
              <input
                value={newRowValues[col.name] || ''}
                onChange={(e) =>
                  setNewRowValues((prev) => ({ ...prev, [col.name]: e.target.value }))
                }
                placeholder={col.autoIncrement ? 'auto' : col.defaultValue || 'value...'}
                className="px-2 py-1 rounded-md text-xs font-mono bg-white dark:bg-[#0e1322] border border-slate-300 dark:border-[#283354] text-slate-800 dark:text-slate-100 w-36 focus:outline-none focus:border-indigo-500"
              />
            </label>
          ))}
          <button
            onClick={handleInsertRow}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1"
          >
            <Check className="w-3.5 h-3.5" />
            Insert
          </button>
          <button
            onClick={() => setInserting(false)}
            className="px-2.5 py-1.5 rounded-lg text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Data Grid */}
      <div className="flex-1 overflow-auto">
        {rows.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 gap-3">
            <Database className="w-10 h-10 text-slate-300 dark:text-slate-700" />
            <div className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Table <span className="font-mono text-indigo-400">{activeTable?.name}</span> has 0 rows
            </div>
            <p className="text-xs text-slate-400 max-w-sm">
              Generate realistic sample data across all tables with FK integrity, or insert a row manually.
            </p>
            <button
              onClick={() => setActiveModal('seed')}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow transition"
            >
              {t.seedData}
            </button>
          </div>
        ) : (
          <table className="w-full border-collapse text-xs font-mono">
            <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-[#13192b] border-b border-slate-200 dark:border-[#222b45]">
              <tr>
                <th className="w-10 px-2.5 py-2 text-left text-[10px] text-slate-400 font-semibold">
                  #
                </th>
                {columns.map((col) => (
                  <th
                    key={col}
                    className="px-3 py-2 text-left text-[11px] font-semibold text-slate-600 dark:text-slate-300 border-r border-slate-200/60 dark:border-[#1e263d]"
                  >
                    {col}
                  </th>
                ))}
                <th className="w-10 px-2 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2236]">
              {rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className="hover:bg-slate-50 dark:hover:bg-[#141a2e]/80 group"
                >
                  <td className="px-2.5 py-1.5 text-[10px] text-slate-400">{rIdx + 1}</td>
                  {columns.map((col) => {
                    const isEditing =
                      editingCell?.rowIdx === rIdx && editingCell?.col === col;
                    const val = row[col];
                    return (
                      <td
                        key={col}
                        onDoubleClick={() => {
                          setEditingCell({ rowIdx: rIdx, col });
                          setEditValue(val === null || val === undefined ? '' : String(val));
                        }}
                        className="px-3 py-1.5 border-r border-slate-100 dark:border-[#1a2236] max-w-[260px] truncate text-slate-800 dark:text-slate-200 cursor-text"
                        title="Double-click to edit"
                      >
                        {isEditing ? (
                          <input
                            autoFocus
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={() => commitCellEdit(rIdx, col)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitCellEdit(rIdx, col);
                              if (e.key === 'Escape') setEditingCell(null);
                            }}
                            className="w-full px-1.5 py-0.5 rounded bg-indigo-500/15 border border-indigo-500 text-slate-900 dark:text-white focus:outline-none"
                          />
                        ) : val === null || val === undefined ? (
                          <span className="text-[10px] italic text-slate-400">NULL</span>
                        ) : (
                          String(val)
                        )}
                      </td>
                    );
                  })}
                  <td className="px-2 py-1 text-right">
                    <button
                      onClick={() => handleDeleteRow(row)}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
                      title="Delete row"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
