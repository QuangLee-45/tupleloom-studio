import React, { useState } from 'react';
import { Database, FileCode2, FileSpreadsheet, Upload, X } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import { parseSqlDDL } from '../../utils/sqlParser';
import { getEngine } from '../../engines/sqlEngineManager';
import { TABLE_COLORS, type TableDef } from '../../types/studio';
import { generateInsertStatements } from '../../utils/sqlGenerator';

export const ImportModal: React.FC = () => {
  const {
    replaceSchema,
    syncDb,
    switchEngine,
    activeEngine,
    setActiveModal,
    showToast,
    addLog,
  } = useStudioStore();

  const [tab, setTab] = useState<'sql' | 'sqlite' | 'csv'>('sql');
  const [sqlText, setSqlText] = useState('');
  const [mergeMode, setMergeMode] = useState<'merge' | 'replace'>('merge');
  const [csvTableName, setCsvTableName] = useState('imported_data');
  const [csvText, setCsvText] = useState('');
  const [loading, setLoading] = useState(false);

  const handleImportSql = async () => {
    const parsed = parseSqlDDL(sqlText);
    if (parsed.tables.length === 0) {
      showToast('No CREATE TABLE statements found in SQL input', 'error');
      return;
    }
    replaceSchema(parsed.tables, parsed.foreignKeys, mergeMode);
    await syncDb(true);
    showToast(
      `Imported ${parsed.tables.length} tables & ${parsed.foreignKeys.length} FKs (${mergeMode})`,
      'success'
    );
    setActiveModal(null);
  };

  const handleSqliteFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      await switchEngine('sqlite');
      const inst = await getEngine('sqlite');
      if (!inst.importSqliteBytes) throw new Error('SQLite importer unavailable');
      const { tables, foreignKeys } = await inst.importSqliteBytes(buf);
      replaceSchema(tables, foreignKeys, 'replace');
      addLog('SCHEMA', `Imported SQLite file "${file.name}" (${tables.length} tables)`);
      showToast(`Imported ${tables.length} tables from ${file.name}`, 'success');
      setActiveModal(null);
    } catch (err) {
      showToast(`SQLite import failed: ${err instanceof Error ? err.message : 'Invalid file'}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleImportCsvJson = async () => {
    const raw = csvText.trim();
    if (!raw) return;
    setLoading(true);
    try {
      let rows: Record<string, unknown>[] = [];
      if (raw.startsWith('[') || raw.startsWith('{')) {
        const parsed = JSON.parse(raw);
        rows = Array.isArray(parsed) ? parsed : [parsed];
      } else {
        const lines = raw.split(/\r?\n/).filter(Boolean);
        const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
        rows = lines.slice(1).map((line) => {
          const vals = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
          const obj: Record<string, unknown> = {};
          headers.forEach((h, i) => {
            const v = vals[i] ?? '';
            obj[h] = /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v;
          });
          return obj;
        });
      }

      if (!rows.length) throw new Error('No rows parsed');
      const cols = Object.keys(rows[0]);
      const tblName = csvTableName.trim().replace(/[^a-zA-Z0-9_]/g, '_') || 'imported_data';
      const newTable: TableDef = {
        id: `tbl_imp_${Date.now()}`,
        name: tblName,
        description: 'Imported from CSV/JSON',
        color: TABLE_COLORS[2],
        x: 120,
        y: 120,
        columns: cols.map((c, idx) => {
          const sample = rows[0][c];
          const type =
            typeof sample === 'number'
              ? Number.isInteger(sample)
                ? 'INTEGER'
                : 'FLOAT'
              : typeof sample === 'boolean'
                ? 'BOOLEAN'
                : 'TEXT';
          return {
            id: `col_imp_${idx}_${Date.now()}`,
            name: c,
            type,
            primaryKey: idx === 0,
            notNull: idx === 0,
            unique: false,
            autoIncrement: false,
          };
        }),
        indexes: [],
      };

      replaceSchema([newTable], [], 'merge');
      await syncDb(true);
      const inst = await getEngine(activeEngine);
      const inserts = generateInsertStatements(tblName, rows, activeEngine)
        .split('\n')
        .filter(Boolean);
      await inst.execMany(inserts);
      showToast(`Imported ${rows.length} rows into "${tblName}"`, 'success');
      setActiveModal(null);
    } catch (err) {
      showToast(`Import failed: ${err instanceof Error ? err.message : 'Invalid format'}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-[#242e4c] bg-white dark:bg-[#111627] shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1f2842] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Import Schema & Data
          </h2>
          <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 flex items-center gap-2 border-b border-slate-200 dark:border-[#1f2842]">
          <button
            onClick={() => setTab('sql')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition ${
              tab === 'sql'
                ? 'border-indigo-500 text-indigo-500 dark:text-indigo-300'
                : 'border-transparent text-slate-500'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            SQL DDL (.sql)
          </button>
          <button
            onClick={() => setTab('sqlite')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition ${
              tab === 'sqlite'
                ? 'border-indigo-500 text-indigo-500 dark:text-indigo-300'
                : 'border-transparent text-slate-500'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            SQLite (.sqlite / .db)
          </button>
          <button
            onClick={() => setTab('csv')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition ${
              tab === 'csv'
                ? 'border-indigo-500 text-indigo-500 dark:text-indigo-300'
                : 'border-transparent text-slate-500'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            CSV / JSON → DuckDB / DB
          </button>
        </div>

        <div className="p-5 space-y-4">
          {tab === 'sql' && (
            <>
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={mergeMode === 'merge'}
                      onChange={() => setMergeMode('merge')}
                    />
                    Merge with current schema
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={mergeMode === 'replace'}
                      onChange={() => setMergeMode('replace')}
                    />
                    Replace entire schema
                  </label>
                </div>
                <label className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#263152] cursor-pointer hover:border-indigo-500 text-[11px]">
                  Upload .sql
                  <input
                    type="file"
                    accept=".sql,.txt"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setSqlText(await f.text());
                    }}
                  />
                </label>
              </div>
              <textarea
                rows={10}
                value={sqlText}
                onChange={(e) => setSqlText(e.target.value)}
                placeholder={`CREATE TABLE invoices (\n  id UUID PRIMARY KEY,\n  order_id UUID NOT NULL REFERENCES orders(id),\n  amount DECIMAL(12,2) NOT NULL\n);`}
                className="w-full p-3 rounded-xl font-mono text-xs bg-slate-50 dark:bg-[#0b0e17] border border-slate-200 dark:border-[#242e4c] text-slate-800 dark:text-indigo-100 focus:outline-none focus:border-indigo-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setActiveModal(null)}
                  className="px-3 py-1.5 rounded-lg text-xs text-slate-500"
                >
                  Cancel
                </button>
                <button
                  onClick={handleImportSql}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  Parse & Import SQL
                </button>
              </div>
            </>
          )}

          {tab === 'sqlite' && (
            <div className="py-8 border-2 border-dashed border-slate-300 dark:border-[#263152] rounded-xl flex flex-col items-center justify-center gap-3 text-center">
              <Upload className="w-8 h-8 text-indigo-400" />
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Select a <code className="font-mono">.sqlite</code> or <code className="font-mono">.db</code> file to load into SQLite WASM and auto-generate the ERD diagram.
              </div>
              <label className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer">
                {loading ? 'Importing...' : 'Choose SQLite File'}
                <input
                  type="file"
                  accept=".sqlite,.sqlite3,.db"
                  className="hidden"
                  onChange={handleSqliteFile}
                />
              </label>
            </div>
          )}

          {tab === 'csv' && (
            <>
              <div className="flex items-center gap-2">
                <input
                  value={csvTableName}
                  onChange={(e) => setCsvTableName(e.target.value)}
                  placeholder="Target table name..."
                  className="flex-1 px-3 py-1.5 rounded-lg text-xs font-mono bg-slate-50 dark:bg-[#0b0e17] border border-slate-200 dark:border-[#242e4c]"
                />
                <label className="px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-[#263152] cursor-pointer hover:border-indigo-500">
                  Load CSV / JSON File
                  <input
                    type="file"
                    accept=".csv,.json"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setCsvTableName(f.name.replace(/\.[^.]+$/, ''));
                        setCsvText(await f.text());
                      }
                    }}
                  />
                </label>
              </div>
              <textarea
                rows={8}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder={`id,name,revenue\n1,North America,45200\n2,APAC,38900`}
                className="w-full p-3 rounded-xl font-mono text-xs bg-slate-50 dark:bg-[#0b0e17] border border-slate-200 dark:border-[#242e4c]"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setActiveModal(null)}
                  className="px-3 py-1.5 rounded-lg text-xs text-slate-500"
                >
                  Cancel
                </button>
                <button
                  onClick={handleImportCsvJson}
                  disabled={loading}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  {loading ? 'Importing...' : 'Create Table & Load Rows'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
