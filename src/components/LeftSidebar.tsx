import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  KeyRound,
  Link2,
  Play,
  Plus,
  Search,
  Table2,
  Trash2,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { useT } from '../i18n/translations';

export const LeftSidebar: React.FC = () => {
  const {
    project,
    selectedTableId,
    setSelectedTableId,
    setSelectedFkId,
    addTable,
    openTableSelectQuery,
    selectSavedQuery,
    activeSavedQueryId,
    deleteSavedQuery,
    settings,
    setActiveTab,
  } = useStudioStore();
  const t = useT(settings.language);

  const [filter, setFilter] = useState('');
  const [expandedTables, setExpandedTables] = useState<Record<string, boolean>>({
    tbl_users: true,
    tbl_orders: true,
  });

  const q = filter.trim().toLowerCase();
  const filteredTables = project.tables.filter(
    (tbl) =>
      !q ||
      tbl.name.toLowerCase().includes(q) ||
      tbl.columns.some((c) => c.name.toLowerCase().includes(q))
  );

  const tableById = new Map(project.tables.map((tb) => [tb.id, tb]));
  const fkColIds = new Set(project.foreignKeys.map((fk) => fk.sourceColumnId));

  const toggleExpand = (id: string) => {
    setExpandedTables((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <aside className="w-60 shrink-0 flex flex-col border-r border-slate-200 dark:border-[#1e263d] bg-slate-50 dark:bg-[#0d111e] select-none overflow-hidden">
      {/* Header */}
      <div className="h-10 px-3 flex items-center justify-between border-b border-slate-200 dark:border-[#1e263d]">
        <span className="text-[11px] font-semibold tracking-wider text-slate-500 dark:text-slate-400">
          {t.schema}
        </span>
        <button
          onClick={() => addTable()}
          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-[#1c243d] text-slate-500 dark:text-slate-400 hover:text-indigo-500 dark:hover:text-white transition"
          title={t.addTable}
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Filter */}
      <div className="p-2.5 border-b border-slate-200 dark:border-[#1a2236]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={t.filterPlaceholder}
            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#13192b] border border-slate-200 dark:border-[#222b45] text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition"
          />
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-2 py-2.5 space-y-5">
        {/* Tables */}
        <div>
          <div className="flex items-center justify-between px-1.5 mb-1.5">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t.tables}
            </span>
            <span className="text-[10px] font-mono text-slate-400">{filteredTables.length}</span>
          </div>

          <div className="space-y-0.5">
            {filteredTables.map((tbl) => {
              const expanded = Boolean(expandedTables[tbl.id]);
              const isSelected = selectedTableId === tbl.id;
              return (
                <div key={tbl.id}>
                  <div
                    onClick={() => setSelectedTableId(tbl.id)}
                    className={`group flex items-center justify-between px-1.5 py-1.5 rounded-lg cursor-pointer transition text-xs ${
                      isSelected
                        ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 font-medium'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#171e33]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleExpand(tbl.id);
                        }}
                        className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                      >
                        {expanded ? (
                          <ChevronDown className="w-3 h-3" />
                        ) : (
                          <ChevronRight className="w-3 h-3" />
                        )}
                      </button>
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: tbl.color }}
                      />
                      <Table2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate font-mono text-[12px]">{tbl.name}</span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openTableSelectQuery(tbl.name);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-emerald-500 hover:bg-emerald-500/15 transition"
                        title={`SELECT * FROM ${tbl.name}`}
                      >
                        <Play className="w-3 h-3 fill-current" />
                      </button>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {tbl.columns.length} cols
                      </span>
                    </div>
                  </div>

                  {expanded && (
                    <div className="ml-5 pl-2 border-l border-slate-200 dark:border-[#1f2842] my-1 space-y-0.5">
                      {tbl.columns.map((col) => {
                        const isFk = fkColIds.has(col.id);
                        return (
                          <div
                            key={col.id}
                            onClick={() => setSelectedTableId(tbl.id)}
                            className="flex items-center justify-between px-1.5 py-1 rounded text-[11px] hover:bg-slate-200/50 dark:hover:bg-[#171e33] cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              {col.primaryKey ? (
                                <KeyRound className="w-3 h-3 text-amber-400 shrink-0" />
                              ) : isFk ? (
                                <Link2 className="w-3 h-3 text-cyan-400 shrink-0" />
                              ) : (
                                <span className="w-1.5 h-1.5 rounded-full bg-slate-500/50 mx-0.5 shrink-0" />
                              )}
                              <span className="truncate font-mono text-slate-700 dark:text-slate-300">
                                {col.name}
                              </span>
                            </div>
                            <span className="text-[10px] font-mono text-slate-400 uppercase ml-2 shrink-0">
                              {col.type}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Saved Queries */}
        <div>
          <div className="flex items-center justify-between px-1.5 mb-1.5">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t.savedQueries}
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              {project.savedQueries.length}
            </span>
          </div>
          <div className="space-y-1">
            {project.savedQueries.map((sq) => {
              const active = activeSavedQueryId === sq.id;
              return (
                <div
                  key={sq.id}
                  onClick={() => selectSavedQuery(sq.id)}
                  className={`group flex items-start justify-between px-2 py-1.5 rounded-lg cursor-pointer transition ${
                    active
                      ? 'bg-indigo-500/15 border border-indigo-500/30 text-indigo-600 dark:text-indigo-200'
                      : 'hover:bg-slate-200/70 dark:hover:bg-[#171e33] border border-transparent text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <FileCode2 className="w-3.5 h-3.5 mt-0.5 text-indigo-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{sq.name}</div>
                      <div className="text-[10px] text-slate-400">{sq.category}</div>
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteSavedQuery(sq.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-rose-400 transition"
                    title="Delete query"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Foreign Keys */}
        <div>
          <div className="flex items-center justify-between px-1.5 mb-1.5">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t.foreignKeys}
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              {project.foreignKeys.length}
            </span>
          </div>
          <div className="space-y-1">
            {project.foreignKeys.map((fk) => {
              const src = tableById.get(fk.sourceTableId);
              const tgt = tableById.get(fk.targetTableId);
              if (!src || !tgt) return null;
              return (
                <button
                  key={fk.id}
                  onClick={() => {
                    setActiveTab('erd');
                    setSelectedFkId(fk.id);
                  }}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#171e33] transition"
                >
                  <span className="flex items-center gap-1.5 truncate font-mono">
                    <Link2 className="w-3 h-3 text-cyan-400 shrink-0" />
                    <span className="truncate">
                      {src.name} → {tgt.name}
                    </span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 ml-1 shrink-0">N-1</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};
