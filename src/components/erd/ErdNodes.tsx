import React, { useState } from 'react';
import { Handle, NodeResizer, Position, type NodeProps } from '@xyflow/react';
import { KeyRound, Link2, Sparkles, StickyNote, Trash2 } from 'lucide-react';
import type { FrameDef, NoteDef, TableDef } from '../../types/studio';
import { useStudioStore } from '../../store/useStudioStore';

export type TableNodeData = {
  table: TableDef;
  fkColumnIds: string[];
  selected: boolean;
};

export const TableNode: React.FC<NodeProps> = ({ data }) => {
  const { table, fkColumnIds, selected } = data as unknown as TableNodeData;
  const setSelectedTableId = useStudioStore((s) => s.setSelectedTableId);
  const fkSet = new Set(fkColumnIds);

  return (
    <div
      onClick={() => setSelectedTableId(table.id)}
      className={`min-w-[248px] rounded-xl overflow-hidden shadow-xl transition-all border ${
        selected
          ? 'border-indigo-500 ring-2 ring-indigo-500/30'
          : 'border-slate-300 dark:border-[#283354] hover:border-indigo-400/70'
      } bg-white dark:bg-[#121728]`}
    >
      {/* Colored Header */}
      <div
        className="px-3 py-2 flex items-center justify-between border-b border-slate-200 dark:border-[#212a46]"
        style={{
          background: `linear-gradient(90deg, ${table.color}28 0%, transparent 100%)`,
          borderTop: `3px solid ${table.color}`,
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: table.color }}
          />
          <span className="font-mono font-semibold text-xs text-slate-900 dark:text-white truncate">
            {table.name}
          </span>
        </div>
        <span className="text-[10px] font-mono text-slate-400 ml-2 shrink-0">
          {table.columns.length} cols
        </span>
      </div>

      {/* Columns */}
      <div className="divide-y divide-slate-100 dark:divide-[#1c233b]">
        {table.columns.map((col) => {
          const isFk = fkSet.has(col.id);
          const typeDisplay = col.length ? `${col.type}(${col.length})` : col.type;
          return (
            <div
              key={col.id}
              className="relative px-3 py-1.5 flex items-center justify-between gap-3 text-[11px] hover:bg-slate-50 dark:hover:bg-[#192038] group"
            >
              <Handle
                type="target"
                position={Position.Left}
                id={`t-${col.id}`}
                className="!w-2 !h-2 !bg-indigo-400 !border-0 opacity-0 group-hover:opacity-100 transition-opacity"
              />
              <div className="flex items-center gap-1.5 min-w-0">
                {col.primaryKey ? (
                  <KeyRound className="w-3 h-3 text-amber-400 shrink-0" />
                ) : isFk ? (
                  <Link2 className="w-3 h-3 text-cyan-400 shrink-0" />
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400/50 mx-0.5 shrink-0" />
                )}
                <span
                  className={`font-mono truncate ${
                    col.primaryKey
                      ? 'text-amber-600 dark:text-amber-200 font-semibold'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {col.name}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-mono text-[10px] text-slate-400">{typeDisplay}</span>
                {col.notNull && !col.primaryKey && (
                  <span className="text-[9px] font-bold px-1 rounded bg-slate-200 dark:bg-[#232c47] text-slate-600 dark:text-slate-300">
                    NN
                  </span>
                )}
                {col.unique && !col.primaryKey && (
                  <span className="text-[9px] font-bold px-1 rounded bg-emerald-500/15 text-emerald-500">
                    UQ
                  </span>
                )}
              </div>

              <Handle
                type="source"
                position={Position.Right}
                id={`s-${col.id}`}
                className="!w-2 !h-2 !bg-cyan-400 !border-0 opacity-0 group-hover:opacity-100 transition-opacity"
              />
            </div>
          );
        })}
      </div>

      {/* Footer indexes indicator */}
      {table.indexes.length > 0 && (
        <div className="px-3 py-1 bg-slate-50 dark:bg-[#0e1322] border-t border-slate-100 dark:border-[#1c233b] flex items-center gap-1.5 text-[10px] text-slate-400">
          <Sparkles className="w-2.5 h-2.5 text-indigo-400" />
          <span>
            {table.indexes.length} index{table.indexes.length > 1 ? 'es' : ''}
          </span>
        </div>
      )}
    </div>
  );
};

export const FrameNode: React.FC<NodeProps> = ({ data, selected }) => {
  const frame = (data as unknown as { frame: FrameDef }).frame;
  const { updateFrame, deleteFrame } = useStudioStore();
  const [editing, setEditing] = useState(false);

  return (
    <div
      className="w-full h-full rounded-2xl relative"
      style={{
        backgroundColor: `${frame.color}10`,
        border: `1.5px solid ${frame.color}55`,
      }}
    >
      <NodeResizer
        minWidth={220}
        minHeight={160}
        isVisible={selected}
        lineStyle={{ borderColor: frame.color }}
        handleStyle={{ backgroundColor: frame.color, borderColor: '#0e1220' }}
        onResizeEnd={(_evt, params) => {
          updateFrame(frame.id, {
            x: Math.round(params.x),
            y: Math.round(params.y),
            width: Math.round(params.width),
            height: Math.round(params.height),
          });
        }}
      />
      <div className="absolute -top-3 left-3 flex items-center gap-1.5">
        {editing ? (
          <input
            autoFocus
            value={frame.title}
            onChange={(e) => updateFrame(frame.id, { title: e.target.value })}
            onBlur={() => setEditing(false)}
            onKeyDown={(e) => e.key === 'Enter' && setEditing(false)}
            className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#13192b] text-white border border-indigo-400 focus:outline-none"
          />
        ) : (
          <span
            onDoubleClick={() => setEditing(true)}
            className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold text-white shadow cursor-text"
            style={{ backgroundColor: frame.color }}
            title="Double-click to rename frame"
          >
            {frame.title}
          </span>
        )}
        {selected && (
          <button
            onClick={() => deleteFrame(frame.id)}
            className="p-1 rounded-md bg-rose-500/90 text-white hover:bg-rose-600 shadow"
            title="Delete frame"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  );
};

export const NoteNode: React.FC<NodeProps> = ({ data, selected }) => {
  const note = (data as unknown as { note: NoteDef }).note;
  const { updateNote, deleteNote } = useStudioStore();

  return (
    <div
      className={`w-full h-full rounded-xl p-3 flex flex-col gap-1.5 shadow-lg border ${
        selected ? 'ring-2 ring-amber-400/60' : ''
      } bg-amber-50/95 dark:bg-[#231d12]/95 border-amber-400/50`}
    >
      <NodeResizer
        minWidth={180}
        minHeight={96}
        isVisible={selected}
        lineStyle={{ borderColor: '#f59e0b' }}
        handleStyle={{ backgroundColor: '#f59e0b' }}
        onResizeEnd={(_evt, params) => {
          updateNote(note.id, {
            x: Math.round(params.x),
            y: Math.round(params.y),
            width: Math.round(params.width),
            height: Math.round(params.height),
          });
        }}
      />
      <div className="flex items-center justify-between text-[10px] font-bold tracking-wider uppercase text-amber-600 dark:text-amber-400">
        <span className="flex items-center gap-1">
          <StickyNote className="w-3 h-3" />
          {note.title || 'NOTE'}
        </span>
        <button
          onClick={() => deleteNote(note.id)}
          className="text-amber-500/70 hover:text-rose-400 transition"
          title="Delete note"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
      <textarea
        value={note.content}
        onChange={(e) => updateNote(note.id, { content: e.target.value })}
        className="nodrag flex-1 w-full bg-transparent resize-none text-xs leading-relaxed text-amber-950 dark:text-amber-100/90 focus:outline-none"
      />
    </div>
  );
};
