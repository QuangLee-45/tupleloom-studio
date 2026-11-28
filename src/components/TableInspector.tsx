import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  KeyRound,
  Link2,
  Plus,
  Sparkles,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import {
  COLUMN_DATA_TYPES,
  TABLE_COLORS,
  type ColumnDataType,
  type ReferentialAction,
} from '../types/studio';
import { useStudioStore } from '../store/useStudioStore';
import { useT } from '../i18n/translations';

export const TableInspector: React.FC = () => {
  const {
    project,
    selectedTableId,
    setSelectedTableId,
    updateTable,
    deleteTable,
    addColumn,
    updateColumn,
    deleteColumn,
    moveColumn,
    addIndex,
    deleteIndex,
    addForeignKey,
    settings,
  } = useStudioStore();
  const t = useT(settings.language);

  const [newIdxName, setNewIdxName] = useState('');
  const [newIdxCol, setNewIdxCol] = useState('');
  const [newIdxUnique, setNewIdxUnique] = useState(false);
  const [showAddFk, setShowAddFk] = useState(false);
  const [fkSrcColId, setFkSrcColId] = useState('');
  const [fkTgtTblId, setFkTgtTblId] = useState('');
  const [fkTgtColId, setFkTgtColId] = useState('');
  const [fkOnDelete, setFkOnDelete] = useState<ReferentialAction>('RESTRICT');

  const table = project.tables.find((tb) => tb.id === selectedTableId);
  if (!table) return null;

  const otherTables = project.tables.filter((tb) => tb.id !== table.id);
  const targetTable = project.tables.find((tb) => tb.id === fkTgtTblId);

  const handleCreateIndex = (e: React.FormEvent) => {
    e.preventDefault();
    const col = newIdxCol || table.columns[0]?.name;
    if (!col) return;
    addIndex(table.id, {
      name: newIdxName.trim() || `idx_${table.name}_${col}`,
      columns: [col],
      unique: newIdxUnique,
    });
    setNewIdxName('');
    setNewIdxCol('');
    setNewIdxUnique(false);
  };

  const handleCreateFk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fkSrcColId || !fkTgtTblId || !fkTgtColId) return;
    const srcCol = table.columns.find((c) => c.id === fkSrcColId);
    addForeignKey({
      name: `fk_${table.name}_${srcCol?.name || 'col'}`,
      sourceTableId: table.id,
      sourceColumnId: fkSrcColId,
      targetTableId: fkTgtTblId,
      targetColumnId: fkTgtColId,
      onDelete: fkOnDelete,
      onUpdate: 'NO ACTION',
    });
    setShowAddFk(false);
  };

  return (
    <aside className="w-[332px] shrink-0 flex flex-col border-l border-slate-200 dark:border-[#1e263d] bg-slate-50 dark:bg-[#0e1322] overflow-hidden select-none">
      {/* Header */}
      <div className="h-11 px-3.5 flex items-center justify-between border-b border-slate-200 dark:border-[#1e263d]">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-white">
          <Table2 className="w-4 h-4 text-indigo-400" />
          <span>{t.editTable}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => deleteTable(table.id)}
            className="p-1.5 rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 transition"
            title="Delete Table"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setSelectedTableId(null)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-[#1c243d] transition"
            title="Close inspector"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* Table Name */}
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {t.tableName}
          </label>
          <input
            value={table.name}
            onChange={(e) => updateTable(table.id, { name: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded-lg text-xs font-mono bg-white dark:bg-[#13192b] border border-slate-200 dark:border-[#242e4c] text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Description */}
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {t.description}
          </label>
          <input
            value={table.description}
            onChange={(e) => updateTable(table.id, { description: e.target.value })}
            placeholder="Describe this table..."
            className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#13192b] border border-slate-200 dark:border-[#242e4c] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Color Swatches */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {t.color}
          </label>
          <div className="flex items-center gap-2">
            {TABLE_COLORS.map((hex) => (
              <button
                key={hex}
                onClick={() => updateTable(table.id, { color: hex }, true)}
                className={`w-6 h-6 rounded-full transition-transform ${
                  table.color === hex
                    ? 'ring-2 ring-offset-2 ring-offset-slate-50 dark:ring-offset-[#0e1322] ring-white scale-110'
                    : 'hover:scale-105 opacity-85'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        {/* Columns */}
        <div className="space-y-2 pt-1 border-t border-slate-200 dark:border-[#1e263d]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider text-slate-500 dark:text-slate-400">
              {t.columns} ({table.columns.length})
            </span>
            <button
              onClick={() => addColumn(table.id)}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-indigo-600/15 text-indigo-500 dark:text-indigo-300 hover:bg-indigo-600/25 transition"
            >
              <Plus className="w-3 h-3" />
              {t.addColumn}
            </button>
          </div>

          <div className="space-y-2">
            {table.columns.map((col, idx) => (
              <div
                key={col.id}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-[#222c49] bg-white dark:bg-[#13192b] space-y-2"
              >
                {/* Row 1: name + reorder/delete */}
                <div className="flex items-center gap-1.5">
                  <input
                    value={col.name}
                    onChange={(e) => updateColumn(table.id, col.id, { name: e.target.value })}
                    className="flex-1 min-w-0 px-2 py-1 rounded-md text-xs font-mono bg-slate-50 dark:bg-[#0d111e] border border-slate-200 dark:border-[#242e4c] text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    onClick={() => moveColumn(table.id, col.id, -1)}
                    disabled={idx === 0}
                    className="p-1 text-slate-400 hover:text-white disabled:opacity-25"
                    title="Move up"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => moveColumn(table.id, col.id, 1)}
                    disabled={idx === table.columns.length - 1}
                    className="p-1 text-slate-400 hover:text-white disabled:opacity-25"
                    title="Move down"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => deleteColumn(table.id, col.id)}
                    className="p-1 text-slate-400 hover:text-rose-400"
                    title="Delete column"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>

                {/* Row 2: Type + optional length */}
                <div className="flex items-center gap-1.5">
                  <select
                    value={col.type}
                    onChange={(e) => {
                      const nextType = e.target.value as ColumnDataType;
                      updateColumn(table.id, col.id, {
                        type: nextType,
                        length:
                          nextType === 'VARCHAR'
                            ? col.length || '255'
                            : nextType === 'DECIMAL'
                              ? col.length || '12,2'
                              : undefined,
                      });
                    }}
                    className="flex-1 px-2 py-1 rounded-md text-[11px] font-mono bg-slate-50 dark:bg-[#0d111e] border border-slate-200 dark:border-[#242e4c] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                  >
                    {COLUMN_DATA_TYPES.map((dt) => (
                      <option key={dt} value={dt}>
                        {dt}
                      </option>
                    ))}
                  </select>
                  {(col.type === 'VARCHAR' || col.type === 'DECIMAL') && (
                    <input
                      value={col.length || ''}
                      onChange={(e) => updateColumn(table.id, col.id, { length: e.target.value })}
                      placeholder={col.type === 'DECIMAL' ? '12,2' : '255'}
                      className="w-16 px-2 py-1 rounded-md text-[11px] font-mono bg-slate-50 dark:bg-[#0d111e] border border-slate-200 dark:border-[#242e4c] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                  )}
                </div>

                {/* Row 3: Constraint flags + DEFAULT */}
                <div className="flex items-center gap-1 flex-wrap">
                  <button
                    onClick={() =>
                      updateColumn(table.id, col.id, {
                        primaryKey: !col.primaryKey,
                        notNull: !col.primaryKey ? true : col.notNull,
                      })
                    }
                    className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold border transition ${
                      col.primaryKey
                        ? 'bg-amber-500/20 text-amber-500 dark:text-amber-300 border-amber-500/40'
                        : 'border-slate-200 dark:border-[#242e4c] text-slate-400'
                    }`}
                    title="Primary Key"
                  >
                    <KeyRound className="w-2.5 h-2.5" />
                    PK
                  </button>

                  <button
                    onClick={() => updateColumn(table.id, col.id, { notNull: !col.notNull })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border transition ${
                      col.notNull
                        ? 'bg-indigo-500/20 text-indigo-500 dark:text-indigo-300 border-indigo-500/40'
                        : 'border-slate-200 dark:border-[#242e4c] text-slate-400'
                    }`}
                    title="Not Null"
                  >
                    NN
                  </button>

                  <button
                    onClick={() => updateColumn(table.id, col.id, { unique: !col.unique })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border transition ${
                      col.unique
                        ? 'bg-emerald-500/20 text-emerald-500 dark:text-emerald-300 border-emerald-500/40'
                        : 'border-slate-200 dark:border-[#242e4c] text-slate-400'
                    }`}
                    title="Unique"
                  >
                    UQ
                  </button>

                  <button
                    onClick={() =>
                      updateColumn(table.id, col.id, { autoIncrement: !col.autoIncrement })
                    }
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border transition ${
                      col.autoIncrement
                        ? 'bg-violet-500/20 text-violet-500 dark:text-violet-300 border-violet-500/40'
                        : 'border-slate-200 dark:border-[#242e4c] text-slate-400'
                    }`}
                    title="Auto Increment"
                  >
                    AI
                  </button>

                  <input
                    value={col.defaultValue || ''}
                    onChange={(e) =>
                      updateColumn(table.id, col.id, { defaultValue: e.target.value || undefined })
                    }
                    placeholder="DEFAULT"
                    className="flex-1 min-w-[70px] px-2 py-0.5 rounded text-[10px] font-mono bg-slate-50 dark:bg-[#0d111e] border border-slate-200 dark:border-[#242e4c] text-slate-700 dark:text-slate-300 placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Add Foreign Key quick helper */}
        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#1e263d]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Link2 className="w-3 h-3 text-cyan-400" />
              FOREIGN KEYS
            </span>
            <button
              onClick={() => setShowAddFk((v) => !v)}
              className="text-[11px] font-medium text-cyan-500 hover:underline"
            >
              + Link FK
            </button>
          </div>
          {showAddFk && (
            <form
              onSubmit={handleCreateFk}
              className="p-2.5 rounded-xl border border-cyan-500/30 bg-white dark:bg-[#13192b] space-y-2 text-xs"
            >
              <select
                value={fkSrcColId}
                onChange={(e) => setFkSrcColId(e.target.value)}
                className="w-full px-2 py-1 rounded bg-slate-50 dark:bg-[#0d111e] border border-slate-200 dark:border-[#242e4c] font-mono text-[11px]"
              >
                <option value="">Source column ({table.name}.*)</option>
                {table.columns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.type})
                  </option>
                ))}
              </select>
              <select
                value={fkTgtTblId}
                onChange={(e) => {
                  setFkTgtTblId(e.target.value);
                  const tgt = project.tables.find((tb) => tb.id === e.target.value);
                  const pk = tgt?.columns.find((c) => c.primaryKey) || tgt?.columns[0];
                  setFkTgtColId(pk?.id || '');
                }}
                className="w-full px-2 py-1 rounded bg-slate-50 dark:bg-[#0d111e] border border-slate-200 dark:border-[#242e4c] font-mono text-[11px]"
              >
                <option value="">Target table...</option>
                {otherTables.map((ot) => (
                  <option key={ot.id} value={ot.id}>
                    {ot.name}
                  </option>
                ))}
              </select>
              {targetTable && (
                <select
                  value={fkTgtColId}
                  onChange={(e) => setFkTgtColId(e.target.value)}
                  className="w-full px-2 py-1 rounded bg-slate-50 dark:bg-[#0d111e] border border-slate-200 dark:border-[#242e4c] font-mono text-[11px]"
                >
                  {targetTable.columns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {targetTable.name}.{c.name} ({c.type})
                    </option>
                  ))}
                </select>
              )}
              <div className="flex items-center gap-2">
                <select
                  value={fkOnDelete}
                  onChange={(e) => setFkOnDelete(e.target.value as ReferentialAction)}
                  className="flex-1 px-2 py-1 rounded bg-slate-50 dark:bg-[#0d111e] border border-slate-200 dark:border-[#242e4c] font-mono text-[11px]"
                >
                  <option value="RESTRICT">ON DELETE RESTRICT</option>
                  <option value="CASCADE">ON DELETE CASCADE</option>
                  <option value="SET NULL">ON DELETE SET NULL</option>
                  <option value="NO ACTION">ON DELETE NO ACTION</option>
                </select>
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-[11px]"
                >
                  Add
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Indexes */}
        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#1e263d]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-indigo-400" />
              {t.indexes} ({table.indexes.length})
            </span>
          </div>

          {table.indexes.map((idx) => (
            <div
              key={idx.id}
              className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#222c49] bg-white dark:bg-[#13192b] text-[11px] font-mono"
            >
              <div className="min-w-0">
                <div className="text-slate-800 dark:text-slate-200 truncate">
                  {idx.name}{' '}
                  {idx.unique && (
                    <span className="text-[9px] px-1 rounded bg-emerald-500/20 text-emerald-400">
                      UNIQUE
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-slate-400">({idx.columns.join(', ')})</div>
              </div>
              <button
                onClick={() => deleteIndex(table.id, idx.id)}
                className="p-1 text-slate-400 hover:text-rose-400"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}

          <form onSubmit={handleCreateIndex} className="flex items-center gap-1.5">
            <select
              value={newIdxCol}
              onChange={(e) => setNewIdxCol(e.target.value)}
              className="flex-1 px-2 py-1 rounded-md text-[11px] font-mono bg-white dark:bg-[#13192b] border border-slate-200 dark:border-[#242e4c]"
            >
              <option value="">Column...</option>
              {table.columns.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-1 text-[10px] text-slate-400">
              <input
                type="checkbox"
                checked={newIdxUnique}
                onChange={(e) => setNewIdxUnique(e.target.checked)}
              />
              UQ
            </label>
            <button
              type="submit"
              className="px-2 py-1 rounded-md text-[11px] font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              + Index
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
};
