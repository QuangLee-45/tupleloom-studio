import React, { useMemo, useCallback } from 'react';
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  MarkerType,
  type Connection,
  type Edge,
  type Node,
  type NodeChange,
} from '@xyflow/react';
import {
  Code2,
  Database,
  LayoutGrid,
  MessageSquare,
  Plus,
  RefreshCw,
  SquareDashed,
  StickyNote,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import { useT } from '../../i18n/translations';
import { FrameNode, NoteNode, TableNode } from './ErdNodes';
import type { ReferentialAction } from '../../types/studio';

const nodeTypes = {
  tableNode: TableNode,
  frameNode: FrameNode,
  noteNode: NoteNode,
};

export const ErdCanvas: React.FC = () => {
  const {
    project,
    selectedTableId,
    selectedFkId,
    setSelectedTableId,
    setSelectedFkId,
    addTable,
    addFrame,
    addNote,
    autoLayout,
    syncDb,
    viewGeneratedSql,
    commentsOpen,
    setCommentsOpen,
    comments,
    setActiveModal,
    updateTable,
    updateFrame,
    updateNote,
    addForeignKey,
    updateForeignKey,
    deleteForeignKey,
    settings,
  } = useStudioStore();
  const t = useT(settings.language);

  const fkByTable = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const fk of project.foreignKeys) {
      const arr = map.get(fk.sourceTableId) || [];
      arr.push(fk.sourceColumnId);
      map.set(fk.sourceTableId, arr);
    }
    return map;
  }, [project.foreignKeys]);

  const nodes: Node[] = useMemo(() => {
    const frameNodes: Node[] = project.frames.map((f) => ({
      id: f.id,
      type: 'frameNode',
      position: { x: f.x, y: f.y },
      style: { width: f.width, height: f.height, zIndex: -1 },
      data: { frame: f },
    }));

    const noteNodes: Node[] = project.notes.map((n) => ({
      id: n.id,
      type: 'noteNode',
      position: { x: n.x, y: n.y },
      style: { width: n.width, height: n.height },
      data: { note: n },
    }));

    const tableNodes: Node[] = project.tables.map((tbl) => ({
      id: tbl.id,
      type: 'tableNode',
      position: { x: tbl.x, y: tbl.y },
      data: {
        table: tbl,
        fkColumnIds: fkByTable.get(tbl.id) || [],
        selected: tbl.id === selectedTableId,
      },
    }));

    return [...frameNodes, ...tableNodes, ...noteNodes];
  }, [project.frames, project.notes, project.tables, fkByTable, selectedTableId]);

  const edges: Edge[] = useMemo(() => {
    return project.foreignKeys.map((fk) => {
      const isSelected = fk.id === selectedFkId;
      return {
        id: fk.id,
        source: fk.sourceTableId,
        sourceHandle: `s-${fk.sourceColumnId}`,
        target: fk.targetTableId,
        targetHandle: `t-${fk.targetColumnId}`,
        type: settings.erdEdgeStyle,
        animated: isSelected,
        label: 'N:1',
        labelStyle: { fill: '#94a3b8', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' },
        labelBgStyle: { fill: settings.theme === 'dark' ? '#0f1424' : '#ffffff', fillOpacity: 0.9 },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: isSelected ? '#818cf8' : '#38bdf8',
          width: 16,
          height: 16,
        },
        style: {
          stroke: isSelected ? '#818cf8' : '#38bdf8',
          strokeWidth: isSelected ? 2.5 : 1.75,
        },
      };
    });
  }, [project.foreignKeys, selectedFkId, settings.erdEdgeStyle, settings.theme]);

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      for (const ch of changes) {
        if (ch.type === 'position' && ch.position) {
          const x = settings.erdSnapToGrid
            ? Math.round(ch.position.x / 16) * 16
            : Math.round(ch.position.x);
          const y = settings.erdSnapToGrid
            ? Math.round(ch.position.y / 16) * 16
            : Math.round(ch.position.y);

          if (project.tables.some((tb) => tb.id === ch.id)) {
            updateTable(ch.id, { x, y }, false);
          } else if (project.frames.some((fr) => fr.id === ch.id)) {
            updateFrame(ch.id, { x, y });
          } else if (project.notes.some((nt) => nt.id === ch.id)) {
            updateNote(ch.id, { x, y });
          }
        }
      }
    },
    [project.tables, project.frames, project.notes, settings.erdSnapToGrid, updateTable, updateFrame, updateNote]
  );

  const onConnect = useCallback(
    (conn: Connection) => {
      if (!conn.source || !conn.target || !conn.sourceHandle || !conn.targetHandle) return;
      const sourceColumnId = conn.sourceHandle.replace(/^[st]-/, '');
      const targetColumnId = conn.targetHandle.replace(/^[st]-/, '');
      const srcTbl = project.tables.find((tb) => tb.id === conn.source);
      const srcCol = srcTbl?.columns.find((c) => c.id === sourceColumnId);
      addForeignKey({
        name: `fk_${srcTbl?.name || 'tbl'}_${srcCol?.name || 'col'}`,
        sourceTableId: conn.source,
        sourceColumnId,
        targetTableId: conn.target,
        targetColumnId,
        onDelete: 'RESTRICT',
        onUpdate: 'NO ACTION',
      });
    },
    [project.tables, addForeignKey]
  );

  const selectedFk = project.foreignKeys.find((f) => f.id === selectedFkId);
  const fkSrcTbl = selectedFk ? project.tables.find((tb) => tb.id === selectedFk.sourceTableId) : null;
  const fkTgtTbl = selectedFk ? project.tables.find((tb) => tb.id === selectedFk.targetTableId) : null;
  const fkSrcCol = fkSrcTbl?.columns.find((c) => c.id === selectedFk?.sourceColumnId);
  const fkTgtCol = fkTgtTbl?.columns.find((c) => c.id === selectedFk?.targetColumnId);

  const openCommentsCount = comments.filter((c) => !c.resolved).length;

  return (
    <div id="erd-canvas-export-root" className="relative flex-1 h-full w-full overflow-hidden bg-slate-100 dark:bg-[#0b0e17]">
      {/* Floating Toolbar */}
      <div className="absolute top-2.5 left-2.5 z-20 flex flex-wrap items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-[#232c47] bg-white/95 dark:bg-[#121728]/95 backdrop-blur-md shadow-xl">
        <button
          onClick={() => addTable()}
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition"
        >
          <Plus className="w-3.5 h-3.5" />
          {t.addTable}
        </button>

        <button
          onClick={addFrame}
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1d2640] transition"
        >
          <SquareDashed className="w-3.5 h-3.5 text-slate-400" />
          {t.frame}
        </button>

        <button
          onClick={addNote}
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1d2640] transition"
        >
          <StickyNote className="w-3.5 h-3.5 text-amber-400" />
          {t.note}
        </button>

        <button
          onClick={() => autoLayout()}
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1d2640] transition"
        >
          <LayoutGrid className="w-3.5 h-3.5 text-slate-400" />
          {t.autoLayout}
        </button>

        <div className="w-px h-4 bg-slate-200 dark:bg-[#232c47] mx-0.5" />

        <button
          onClick={() => setActiveModal('import')}
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1d2640] transition"
        >
          <Upload className="w-3.5 h-3.5 text-sky-400" />
          {t.import}
        </button>

        <button
          onClick={() => setActiveModal('seed')}
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300 hover:bg-amber-500/20 transition"
        >
          <Database className="w-3.5 h-3.5" />
          {t.seedData}
        </button>

        <button
          onClick={() => syncDb()}
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/20 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {t.syncDb}
        </button>

        <button
          onClick={viewGeneratedSql}
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1d2640] transition"
        >
          <Code2 className="w-3.5 h-3.5 text-slate-400" />
          {t.viewSql}
        </button>

        <button
          onClick={() => setCommentsOpen(!commentsOpen)}
          className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border transition ${
            commentsOpen
              ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-500 dark:text-indigo-300'
              : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1d2640]'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          {t.comments}
          {openCommentsCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-indigo-500 text-white font-mono">
              {openCommentsCount}
            </span>
          )}
        </button>
      </div>

      {/* Selected Foreign Key floating inspector */}
      {selectedFk && fkSrcTbl && fkTgtTbl && (
        <div className="absolute bottom-4 left-16 z-20 flex items-center gap-3 px-3.5 py-2 rounded-xl border border-indigo-500/40 bg-white/95 dark:bg-[#13192b]/95 shadow-2xl text-xs">
          <div className="font-mono text-slate-800 dark:text-slate-100">
            <span className="text-cyan-500 dark:text-cyan-400">
              {fkSrcTbl.name}.{fkSrcCol?.name}
            </span>{' '}
            →{' '}
            <span className="text-indigo-500 dark:text-indigo-300">
              {fkTgtTbl.name}.{fkTgtCol?.name}
            </span>
          </div>
          <label className="flex items-center gap-1.5 text-slate-400">
            <span>ON DELETE</span>
            <select
              value={selectedFk.onDelete}
              onChange={(e) =>
                updateForeignKey(selectedFk.id, {
                  onDelete: e.target.value as ReferentialAction,
                })
              }
              className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#1c243d] border border-slate-300 dark:border-[#2a3659] text-slate-800 dark:text-slate-100 font-mono text-[11px]"
            >
              <option value="RESTRICT">RESTRICT</option>
              <option value="CASCADE">CASCADE</option>
              <option value="SET NULL">SET NULL</option>
              <option value="NO ACTION">NO ACTION</option>
            </select>
          </label>
          <button
            onClick={() => deleteForeignKey(selectedFk.id)}
            className="p-1 rounded text-rose-400 hover:bg-rose-500/15 transition"
            title="Delete Foreign Key"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onConnect={onConnect}
        onEdgeClick={(_e, edge) => setSelectedFkId(edge.id)}
        onPaneClick={() => setSelectedFkId(null)}
        fitView
        fitViewOptions={{ padding: 0.24 }}
        minZoom={0.25}
        maxZoom={2}
        snapToGrid={settings.erdSnapToGrid}
        snapGrid={[16, 16]}
        proOptions={{ hideAttribution: true }}
      >
        {settings.erdGridStyle !== 'none' && (
          <Background
            variant={settings.erdGridStyle === 'dots' ? BackgroundVariant.Dots : BackgroundVariant.Lines}
            gap={20}
            size={1.2}
            color={settings.theme === 'dark' ? '#1e2742' : '#cbd5e1'}
          />
        )}
        <Controls position="bottom-left" showInteractive={false} />
        {settings.erdShowMinimap && (
          <MiniMap
            position="bottom-right"
            style={{ width: 152, height: 102 }}
            nodeColor={(n) => {
              if (n.type === 'tableNode') {
                return ((n.data as { table?: { color?: string } })?.table?.color) || '#6366f1';
              }
              if (n.type === 'noteNode') return '#f59e0b';
              return 'rgba(99, 102, 241, 0.12)';
            }}
            maskColor={settings.theme === 'dark' ? 'rgba(11, 14, 23, 0.65)' : 'rgba(241, 245, 249, 0.65)'}
          />
        )}
      </ReactFlow>
    </div>
  );
};
