import { create } from 'zustand';
import dagre from '@dagrejs/dagre';
import {
  TABLE_COLORS,
  type AuthUser,
  type BottomTab,
  type ColumnDef,
  type CommentItem,
  type ConsoleLogEntry,
  type ForeignKeyDef,
  type FrameDef,
  type IndexDef,
  type NoteDef,
  type ProjectData,
  type QueryHistoryEntry,
  type QueryResult,
  type SqlEngineType,
  type StudioSettings,
  type TableDef,
  type WorkspaceTab,
} from '../types/studio';
import { createBlankProject, createEcommerceStarter, createSaasStarter } from '../data/starters';
import { getEngine, syncSchemaToEngine } from '../engines/sqlEngineManager';
import { generateSqlDDL } from '../utils/sqlGenerator';
import { generateSeedData } from '../utils/seeder';
import { api, getAuthToken, setAuthToken } from '../api/client';

const LOCAL_PROJECTS_KEY = 'tupleloom_local_projects_v1';
const SETTINGS_KEY = 'tupleloom_settings_v1';

const DEFAULT_SETTINGS: StudioSettings = {
  language: 'en',
  theme: 'dark',
  accentColor: '#6366f1',
  editorFontSize: 13,
  editorTabSize: 2,
  editorWordWrap: true,
  editorLineNumbers: true,
  autoFormatOnSave: false,
  erdGridStyle: 'dots',
  erdEdgeStyle: 'smoothstep',
  erdLayoutDirection: 'LR',
  erdSnapToGrid: true,
  erdShowMinimap: true,
  seedLocale: 'en',
  seedDefaultRows: 8,
  queryTimeoutMs: 15000,
  aiProvider: 'offline',
  aiApiKey: '',
};

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function nowTimeStr(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

function loadSettings(): StudioSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {}
  return DEFAULT_SETTINGS;
}

function loadLocalProjects(): Record<string, ProjectData> {
  try {
    const raw = localStorage.getItem(LOCAL_PROJECTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}
  const starter = createEcommerceStarter();
  return { [starter.id]: starter };
}

function saveLocalProject(project: ProjectData) {
  try {
    const all = loadLocalProjects();
    all[project.id] = { ...project, updatedAt: new Date().toISOString() };
    localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(all));
  } catch {}
}

function getInitialProject(): ProjectData {
  const params = new URLSearchParams(window.location.search);
  const projectParam = params.get('project');
  const all = loadLocalProjects();
  if (projectParam && all[projectParam]) return all[projectParam];
  if (projectParam === 'ws_saas_starter') {
    const saas = createSaasStarter();
    saveLocalProject(saas);
    return saas;
  }
  if (all['ws_ecommerce_starter']) return all['ws_ecommerce_starter'];
  const starter = createEcommerceStarter();
  saveLocalProject(starter);
  return starter;
}

interface Snapshot {
  tables: TableDef[];
  foreignKeys: ForeignKeyDef[];
  frames: FrameDef[];
  notes: NoteDef[];
}

export type ActiveModal =
  | null
  | 'export'
  | 'import'
  | 'seed'
  | 'versions'
  | 'share'
  | 'auth'
  | 'projects'
  | 'settings'
  | 'shortcuts'
  | 'commandPalette';

interface StudioState {
  project: ProjectData;
  past: Snapshot[];
  future: Snapshot[];
  activeTab: WorkspaceTab;
  bottomTab: BottomTab;
  bottomOpen: boolean;
  bottomHeight: number;
  selectedTableId: string | null;
  selectedFkId: string | null;
  commentsOpen: boolean;
  sidebarOpen: boolean;

  // SQL Engine state
  activeEngine: SqlEngineType;
  engineStatus: 'idle' | 'initializing' | 'ready' | 'error';
  engineVersion: string;
  sqlEditorText: string;
  activeSavedQueryId: string | null;
  queryResult: QueryResult | null;
  explainResult: QueryResult | null;
  queryHistory: QueryHistoryEntry[];
  consoleLogs: ConsoleLogEntry[];
  dataRefreshTick: number;

  // Auth & Cloud & Comments
  user: AuthUser | null;
  comments: CommentItem[];
  cloudProjects: {
    id: string;
    name: string;
    description: string;
    share_token: string | null;
    is_public: boolean;
    updated_at: string;
    summary: { tables: number; columns: number; foreignKeys: number };
  }[];
  activeModal: ActiveModal;
  toast: { message: string; type: 'info' | 'success' | 'error' } | null;

  // Settings
  settings: StudioSettings;

  // Actions
  bootstrap: () => Promise<void>;
  showToast: (message: string, type?: 'info' | 'success' | 'error') => void;
  addLog: (category: ConsoleLogEntry['category'], message: string, durationMs?: number) => void;
  clearLogs: () => void;

  setActiveTab: (tab: WorkspaceTab) => void;
  setBottomTab: (tab: BottomTab) => void;
  setBottomOpen: (open: boolean) => void;
  setBottomHeight: (h: number) => void;
  setSelectedTableId: (id: string | null) => void;
  setSelectedFkId: (id: string | null) => void;
  setCommentsOpen: (open: boolean) => void;
  setSidebarOpen: (open: boolean) => void;
  setActiveModal: (modal: ActiveModal) => void;
  updateSettings: (patch: Partial<StudioSettings>) => void;

  // History
  pushHistory: () => void;
  undo: () => void;
  redo: () => void;

  // Schema mutations
  updateProjectMeta: (patch: Partial<Pick<ProjectData, 'name' | 'description'>>) => void;
  addTable: (x?: number, y?: number) => void;
  updateTable: (tableId: string, patch: Partial<TableDef>, recordHistory?: boolean) => void;
  deleteTable: (tableId: string) => void;
  addColumn: (tableId: string, col?: Partial<ColumnDef>) => void;
  updateColumn: (tableId: string, colId: string, patch: Partial<ColumnDef>) => void;
  deleteColumn: (tableId: string, colId: string) => void;
  moveColumn: (tableId: string, colId: string, dir: -1 | 1) => void;
  addIndex: (tableId: string, idx: Omit<IndexDef, 'id'>) => void;
  deleteIndex: (tableId: string, idxId: string) => void;

  addForeignKey: (fk: Omit<ForeignKeyDef, 'id'>) => void;
  updateForeignKey: (fkId: string, patch: Partial<ForeignKeyDef>) => void;
  deleteForeignKey: (fkId: string) => void;

  addFrame: () => void;
  updateFrame: (frameId: string, patch: Partial<FrameDef>) => void;
  deleteFrame: (frameId: string) => void;

  addNote: () => void;
  updateNote: (noteId: string, patch: Partial<NoteDef>) => void;
  deleteNote: (noteId: string) => void;

  autoLayout: (direction?: 'LR' | 'TB') => void;
  replaceSchema: (tables: TableDef[], foreignKeys: ForeignKeyDef[], mode: 'merge' | 'replace') => void;

  // Queries
  setSqlEditorText: (sql: string) => void;
  selectSavedQuery: (id: string) => void;
  saveCurrentQuery: (name: string, category: string) => void;
  deleteSavedQuery: (id: string) => void;
  openTableSelectQuery: (tableName: string) => void;
  viewGeneratedSql: () => void;

  // Engine runtime
  switchEngine: (engine: SqlEngineType) => Promise<void>;
  syncDb: (silent?: boolean) => Promise<void>;
  runSql: (sqlOverride?: string) => Promise<QueryResult>;
  runExplain: (sqlOverride?: string) => Promise<QueryResult>;
  resetDb: () => Promise<void>;
  seedDatabase: (rowsPerTable: number, locale: 'en' | 'vi') => Promise<void>;

  // Versions
  createVersionSnapshot: (label: string, summary?: string) => void;
  restoreVersionSnapshot: (versionId: string) => void;

  // Projects
  loadProject: (project: ProjectData) => Promise<void>;
  createNewProject: (template: 'blank' | 'ecommerce' | 'saas', customName?: string) => Promise<void>;
  deleteLocalProject: (projectId: string) => void;
  getAllLocalProjects: () => ProjectData[];

  // Auth & Cloud & Comments
  setUser: (user: AuthUser | null) => void;
  refreshCloudProjects: () => Promise<void>;
  saveCurrentToCloud: () => Promise<void>;
  loadCloudProject: (id: string) => Promise<void>;
  deleteCloudProject: (id: string) => Promise<void>;
  refreshComments: () => Promise<void>;
  postComment: (scope: string, content: string) => Promise<void>;
  toggleResolveComment: (commentId: string, resolved: boolean) => Promise<void>;
  deleteComment: (commentId: string) => Promise<void>;
}

const initialProject = getInitialProject();
const initialSettings = loadSettings();
let hasBootstrapped = false;

export const useStudioStore = create<StudioState>((set, get) => {
  const persistCurrent = (proj: ProjectData) => {
    saveLocalProject(proj);
  };

  return {
    project: initialProject,
    past: [],
    future: [],
    activeTab: 'erd',
    bottomTab: 'console',
    bottomOpen: true,
    bottomHeight: 196,
    selectedTableId: initialProject.tables[0]?.id || null,
    selectedFkId: null,
    commentsOpen: false,
    sidebarOpen: true,

    activeEngine: 'postgresql',
    engineStatus: 'idle',
    engineVersion: 'PostgreSQL 16.4',
    sqlEditorText:
      initialProject.savedQueries[0]?.sql ||
      'SELECT * FROM users LIMIT 20;',
    activeSavedQueryId: initialProject.savedQueries[0]?.id || null,
    queryResult: null,
    explainResult: null,
    queryHistory: [],
    consoleLogs: [],
    dataRefreshTick: 0,

    user: null,
    comments: [],
    cloudProjects: [],
    activeModal: null,
    toast: null,
    settings: initialSettings,

    bootstrap: async () => {
      if (hasBootstrapped) return;
      hasBootstrapped = true;
      const state = get();
      // Apply theme class
      document.documentElement.classList.toggle('dark', state.settings.theme === 'dark');

      state.addLog('ENGINE', 'TupleLoom Multi-Engine Runtime ready (PostgreSQL · SQLite · DuckDB WASM).');

      // Handle OAuth callback (?auth_token=... or ?auth_error=...)
      const params = new URLSearchParams(window.location.search);
      const oauthToken = params.get('auth_token');
      const oauthError = params.get('auth_error');
      if (oauthToken) {
        setAuthToken(oauthToken);
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('auth_token');
        window.history.replaceState({}, '', cleanUrl.toString());
      } else if (oauthError) {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('auth_error');
        window.history.replaceState({}, '', cleanUrl.toString());
        state.showToast(oauthError, 'error');
      }

      // Check shared link ?share=<token>
      const shareToken = params.get('share');
      if (shareToken) {
        try {
          const shared = await api.getSharedProject(shareToken);
          const loaded: ProjectData = {
            ...shared.data,
            id: shared.id,
            name: shared.name,
            storageMode: 'cloud',
            shareToken: shared.share_token,
            isPublic: true,
          };
          set({
            project: loaded,
            selectedTableId: loaded.tables[0]?.id || null,
          });
          state.showToast(`Opened shared project "${loaded.name}" by ${shared.owner_name}`, 'info');
        } catch (err) {
          state.showToast(`Share link error: ${err instanceof Error ? err.message : 'Not found'}`, 'error');
        }
      }

      // Check existing auth session
      if (getAuthToken()) {
        try {
          const user = await api.me();
          set({ user });
          get().refreshCloudProjects().catch(() => {});
        } catch {
          api.logout();
        }
      }

      // Load comments for current project
      get().refreshComments().catch(() => {});

      // Initialize PostgreSQL WASM and sync schema
      await get().switchEngine('postgresql');
    },

    showToast: (message, type = 'info') => {
      set({ toast: { message, type } });
      window.setTimeout(() => {
        if (get().toast?.message === message) {
          set({ toast: null });
        }
      }, 3600);
    },

    addLog: (category, message, durationMs) => {
      set((s) => ({
        consoleLogs: [
          ...s.consoleLogs.slice(-140),
          { id: uid('log'), timestamp: nowTimeStr(), category, message, durationMs },
        ],
      }));
    },

    clearLogs: () => set({ consoleLogs: [] }),

    setActiveTab: (activeTab) => set({ activeTab }),
    setBottomTab: (bottomTab) => set({ bottomTab, bottomOpen: true }),
    setBottomOpen: (bottomOpen) => set({ bottomOpen }),
    setBottomHeight: (bottomHeight) => set({ bottomHeight: Math.max(120, Math.min(480, bottomHeight)) }),
    setSelectedTableId: (selectedTableId) => set({ selectedTableId, selectedFkId: null }),
    setSelectedFkId: (selectedFkId) => set({ selectedFkId }),
    setCommentsOpen: (commentsOpen) => {
      set({ commentsOpen });
      if (commentsOpen) get().refreshComments().catch(() => {});
    },
    setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
    setActiveModal: (activeModal) => set({ activeModal }),

    updateSettings: (patch) => {
      const next = { ...get().settings, ...patch };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      document.documentElement.classList.toggle('dark', next.theme === 'dark');
      set({ settings: next });
    },

    pushHistory: () => {
      const p = get().project;
      const snap: Snapshot = {
        tables: structuredClone(p.tables),
        foreignKeys: structuredClone(p.foreignKeys),
        frames: structuredClone(p.frames),
        notes: structuredClone(p.notes),
      };
      set((s) => ({ past: [...s.past.slice(-39), snap], future: [] }));
    },

    undo: () => {
      const { past, project } = get();
      if (!past.length) return;
      const prev = past[past.length - 1];
      const currentSnap: Snapshot = {
        tables: structuredClone(project.tables),
        foreignKeys: structuredClone(project.foreignKeys),
        frames: structuredClone(project.frames),
        notes: structuredClone(project.notes),
      };
      const updated = { ...project, ...prev, updatedAt: new Date().toISOString() };
      persistCurrent(updated);
      set((s) => ({
        project: updated,
        past: s.past.slice(0, -1),
        future: [currentSnap, ...s.future],
      }));
    },

    redo: () => {
      const { future, project } = get();
      if (!future.length) return;
      const next = future[0];
      const currentSnap: Snapshot = {
        tables: structuredClone(project.tables),
        foreignKeys: structuredClone(project.foreignKeys),
        frames: structuredClone(project.frames),
        notes: structuredClone(project.notes),
      };
      const updated = { ...project, ...next, updatedAt: new Date().toISOString() };
      persistCurrent(updated);
      set((s) => ({
        project: updated,
        past: [...s.past, currentSnap],
        future: s.future.slice(1),
      }));
    },

    updateProjectMeta: (patch) => {
      const updated = { ...get().project, ...patch, updatedAt: new Date().toISOString() };
      persistCurrent(updated);
      set({ project: updated });
    },

    addTable: (x, y) => {
      get().pushHistory();
      const tables = get().project.tables;
      let idx = tables.length + 1;
      let name = `table_${idx}`;
      while (tables.some((t) => t.name === name)) {
        idx++;
        name = `table_${idx}`;
      }
      const newTbl: TableDef = {
        id: uid('tbl'),
        name,
        description: '',
        color: TABLE_COLORS[tables.length % TABLE_COLORS.length],
        x: x ?? 120 + (tables.length % 3) * 320,
        y: y ?? 120 + Math.floor(tables.length / 3) * 260,
        columns: [
          {
            id: uid('col'),
            name: 'id',
            type: 'UUID',
            primaryKey: true,
            notNull: true,
            unique: false,
            autoIncrement: false,
          },
          {
            id: uid('col'),
            name: 'created_at',
            type: 'TIMESTAMP',
            primaryKey: false,
            notNull: true,
            unique: false,
            autoIncrement: false,
            defaultValue: 'CURRENT_TIMESTAMP',
          },
        ],
        indexes: [],
      };
      const updated = {
        ...get().project,
        tables: [...tables, newTbl],
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated, selectedTableId: newTbl.id });
    },

    updateTable: (tableId, patch, recordHistory = false) => {
      if (recordHistory) get().pushHistory();
      const updated = {
        ...get().project,
        tables: get().project.tables.map((t) => (t.id === tableId ? { ...t, ...patch } : t)),
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated });
    },

    deleteTable: (tableId) => {
      get().pushHistory();
      const p = get().project;
      const updated: ProjectData = {
        ...p,
        tables: p.tables.filter((t) => t.id !== tableId),
        foreignKeys: p.foreignKeys.filter(
          (fk) => fk.sourceTableId !== tableId && fk.targetTableId !== tableId
        ),
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set((s) => ({
        project: updated,
        selectedTableId: s.selectedTableId === tableId ? updated.tables[0]?.id || null : s.selectedTableId,
      }));
    },

    addColumn: (tableId, col) => {
      get().pushHistory();
      const updated = {
        ...get().project,
        tables: get().project.tables.map((t) => {
          if (t.id !== tableId) return t;
          const newCol: ColumnDef = {
            id: uid('col'),
            name: col?.name || `column_${t.columns.length + 1}`,
            type: col?.type || 'VARCHAR',
            length: col?.length ?? (col?.type === undefined || col?.type === 'VARCHAR' ? '255' : undefined),
            primaryKey: col?.primaryKey ?? false,
            notNull: col?.notNull ?? false,
            unique: col?.unique ?? false,
            autoIncrement: col?.autoIncrement ?? false,
            defaultValue: col?.defaultValue,
          };
          return { ...t, columns: [...t.columns, newCol] };
        }),
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated });
    },

    updateColumn: (tableId, colId, patch) => {
      get().pushHistory();
      const updated = {
        ...get().project,
        tables: get().project.tables.map((t) => {
          if (t.id !== tableId) return t;
          return {
            ...t,
            columns: t.columns.map((c) => (c.id === colId ? { ...c, ...patch } : c)),
          };
        }),
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated });
    },

    deleteColumn: (tableId, colId) => {
      get().pushHistory();
      const p = get().project;
      const updated: ProjectData = {
        ...p,
        tables: p.tables.map((t) =>
          t.id === tableId ? { ...t, columns: t.columns.filter((c) => c.id !== colId) } : t
        ),
        foreignKeys: p.foreignKeys.filter(
          (fk) => fk.sourceColumnId !== colId && fk.targetColumnId !== colId
        ),
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated });
    },

    moveColumn: (tableId, colId, dir) => {
      get().pushHistory();
      const updated = {
        ...get().project,
        tables: get().project.tables.map((t) => {
          if (t.id !== tableId) return t;
          const idx = t.columns.findIndex((c) => c.id === colId);
          const nextIdx = idx + dir;
          if (idx < 0 || nextIdx < 0 || nextIdx >= t.columns.length) return t;
          const copy = [...t.columns];
          const [item] = copy.splice(idx, 1);
          copy.splice(nextIdx, 0, item);
          return { ...t, columns: copy };
        }),
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated });
    },

    addIndex: (tableId, idx) => {
      get().pushHistory();
      const updated = {
        ...get().project,
        tables: get().project.tables.map((t) =>
          t.id === tableId ? { ...t, indexes: [...t.indexes, { ...idx, id: uid('idx') }] } : t
        ),
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated });
    },

    deleteIndex: (tableId, idxId) => {
      get().pushHistory();
      const updated = {
        ...get().project,
        tables: get().project.tables.map((t) =>
          t.id === tableId ? { ...t, indexes: t.indexes.filter((i) => i.id !== idxId) } : t
        ),
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated });
    },

    addForeignKey: (fk) => {
      const exists = get().project.foreignKeys.some(
        (f) =>
          f.sourceTableId === fk.sourceTableId &&
          f.sourceColumnId === fk.sourceColumnId &&
          f.targetTableId === fk.targetTableId &&
          f.targetColumnId === fk.targetColumnId
      );
      if (exists) return;
      get().pushHistory();
      const updated = {
        ...get().project,
        foreignKeys: [...get().project.foreignKeys, { ...fk, id: uid('fk') }],
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated });
    },

    updateForeignKey: (fkId, patch) => {
      get().pushHistory();
      const updated = {
        ...get().project,
        foreignKeys: get().project.foreignKeys.map((f) => (f.id === fkId ? { ...f, ...patch } : f)),
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated });
    },

    deleteForeignKey: (fkId) => {
      get().pushHistory();
      const updated = {
        ...get().project,
        foreignKeys: get().project.foreignKeys.filter((f) => f.id !== fkId),
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated, selectedFkId: null });
    },

    addFrame: () => {
      get().pushHistory();
      const frames = get().project.frames;
      const newFrame: FrameDef = {
        id: uid('frm'),
        title: `Domain Group ${frames.length + 1}`,
        color: TABLE_COLORS[frames.length % TABLE_COLORS.length],
        x: 60 + frames.length * 40,
        y: 60 + frames.length * 40,
        width: 380,
        height: 300,
      };
      const updated = { ...get().project, frames: [...frames, newFrame], updatedAt: new Date().toISOString() };
      persistCurrent(updated);
      set({ project: updated });
    },

    updateFrame: (frameId, patch) => {
      const updated = {
        ...get().project,
        frames: get().project.frames.map((f) => (f.id === frameId ? { ...f, ...patch } : f)),
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated });
    },

    deleteFrame: (frameId) => {
      get().pushHistory();
      const updated = {
        ...get().project,
        frames: get().project.frames.filter((f) => f.id !== frameId),
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated });
    },

    addNote: () => {
      get().pushHistory();
      const notes = get().project.notes;
      const newNote: NoteDef = {
        id: uid('note'),
        title: 'NOTE',
        content: 'Add architecture or indexing notes here...',
        color: '#f59e0b',
        x: 160 + notes.length * 36,
        y: 120 + notes.length * 36,
        width: 260,
        height: 120,
      };
      const updated = { ...get().project, notes: [...notes, newNote], updatedAt: new Date().toISOString() };
      persistCurrent(updated);
      set({ project: updated });
    },

    updateNote: (noteId, patch) => {
      const updated = {
        ...get().project,
        notes: get().project.notes.map((n) => (n.id === noteId ? { ...n, ...patch } : n)),
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated });
    },

    deleteNote: (noteId) => {
      get().pushHistory();
      const updated = {
        ...get().project,
        notes: get().project.notes.filter((n) => n.id !== noteId),
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated });
    },

    autoLayout: (direction) => {
      get().pushHistory();
      const dir = direction || get().settings.erdLayoutDirection;
      const { tables, foreignKeys } = get().project;
      const g = new dagre.graphlib.Graph();
      g.setDefaultEdgeLabel(() => ({}));
      g.setGraph({ rankdir: dir, nodesep: 70, ranksep: 120, marginx: 48, marginy: 48 });

      for (const tbl of tables) {
        g.setNode(tbl.id, { width: 270, height: 64 + tbl.columns.length * 32 });
      }
      for (const fk of foreignKeys) {
        g.setEdge(fk.targetTableId, fk.sourceTableId);
      }
      dagre.layout(g);

      const nextTables = tables.map((t) => {
        const pos = g.node(t.id);
        return {
          ...t,
          x: Math.round((pos.x - 135) / 16) * 16,
          y: Math.round((pos.y - (32 + t.columns.length * 16)) / 16) * 16,
        };
      });

      const updated = { ...get().project, tables: nextTables, updatedAt: new Date().toISOString() };
      persistCurrent(updated);
      set({ project: updated });
      get().showToast(`Auto-layout applied (${dir})`, 'info');
    },

    replaceSchema: (tables, foreignKeys, mode) => {
      get().pushHistory();
      const cur = get().project;
      const nextTables = mode === 'replace' ? tables : [...cur.tables, ...tables];
      const nextFks = mode === 'replace' ? foreignKeys : [...cur.foreignKeys, ...foreignKeys];
      const updated: ProjectData = {
        ...cur,
        tables: nextTables,
        foreignKeys: nextFks,
        frames: mode === 'replace' ? [] : cur.frames,
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated, selectedTableId: nextTables[0]?.id || null });
    },

    setSqlEditorText: (sqlEditorText) => set({ sqlEditorText }),

    selectSavedQuery: (id) => {
      const q = get().project.savedQueries.find((s) => s.id === id);
      if (!q) return;
      set({ sqlEditorText: q.sql, activeSavedQueryId: id, activeTab: 'sql' });
    },

    saveCurrentQuery: (name, category) => {
      const sql = get().sqlEditorText.trim();
      if (!sql) return;
      const newQ = { id: uid('qry'), name: name.trim() || 'Untitled Query', category: category || 'General', sql };
      const updated = {
        ...get().project,
        savedQueries: [...get().project.savedQueries, newQ],
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated, activeSavedQueryId: newQ.id });
      get().showToast(`Saved query "${newQ.name}"`, 'success');
    },

    deleteSavedQuery: (id) => {
      const updated = {
        ...get().project,
        savedQueries: get().project.savedQueries.filter((q) => q.id !== id),
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated });
    },

    openTableSelectQuery: (tableName) => {
      const sql = `SELECT * FROM "${tableName}" LIMIT 100;`;
      set({ sqlEditorText: sql, activeTab: 'sql', activeSavedQueryId: null });
      get().runSql(sql);
    },

    viewGeneratedSql: () => {
      const { project, activeEngine } = get();
      const ddl = generateSqlDDL(project.tables, project.foreignKeys, activeEngine, {
        dropFirst: false,
        includeIndexes: true,
      });
      set({ sqlEditorText: ddl, activeTab: 'sql', activeSavedQueryId: null });
    },

    switchEngine: async (engine) => {
      set({ activeEngine: engine, engineStatus: 'initializing' });
      const labelMap: Record<SqlEngineType, string> = {
        postgresql: 'POSTGRESQL',
        sqlite: 'SQLITE',
        duckdb: 'DUCKDB',
      };
      get().addLog('ENGINE', `Initializing ${labelMap[engine]} WebAssembly runtime...`);
      const t0 = performance.now();
      try {
        const inst = await getEngine(engine);
        const initMs = Math.round((performance.now() - t0) * 100) / 100;
        set({ engineVersion: inst.versionLabel, engineStatus: 'ready' });
        get().addLog('ENGINE', `${inst.versionLabel} initialized`, initMs);
        await get().syncDb(true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        set({ engineStatus: 'error' });
        get().addLog('ERROR', `Failed to initialize ${engine}: ${msg}`);
        get().showToast(`Failed to start ${engine}: ${msg}`, 'error');
      }
    },

    syncDb: async (silent = false) => {
      const { activeEngine, project } = get();
      try {
        const res = await syncSchemaToEngine(activeEngine, project.tables, project.foreignKeys);
        set((s) => ({
          engineVersion: res.versionLabel,
          engineStatus: 'ready',
          dataRefreshTick: s.dataRefreshTick + 1,
        }));
        get().addLog(
          'SCHEMA',
          `Synced "${project.name}" (${res.applied} statements applied)`,
          res.durationMs
        );
        if (!silent) {
          get().showToast(`Synced ${project.tables.length} tables to ${res.versionLabel}`, 'success');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        get().addLog('ERROR', `Schema sync error: ${msg}`);
        if (!silent) get().showToast(`Sync failed: ${msg}`, 'error');
      }
    },

    runSql: async (sqlOverride) => {
      const sql = (sqlOverride ?? get().sqlEditorText).trim();
      const { activeEngine } = get();
      const inst = await getEngine(activeEngine);
      const res = await inst.query(sql);

      set((s) => ({
        queryResult: res,
        bottomTab: 'results',
        bottomOpen: true,
        dataRefreshTick: s.dataRefreshTick + 1,
        queryHistory: [
          {
            id: uid('qh'),
            sql,
            engine: activeEngine,
            timestamp: nowTimeStr(),
            durationMs: res.durationMs,
            rowCount: res.rowCount,
            error: res.error,
          },
          ...s.queryHistory.slice(0, 49),
        ],
      }));

      if (res.error) {
        get().addLog('ERROR', res.error, res.durationMs);
      } else {
        get().addLog(
          'SQL',
          `Executed query on ${activeEngine} (${res.rowCount} rows returned)`,
          res.durationMs
        );
      }
      return res;
    },

    runExplain: async (sqlOverride) => {
      const sql = (sqlOverride ?? get().sqlEditorText).trim();
      const { activeEngine } = get();
      const inst = await getEngine(activeEngine);
      const res = await inst.explain(sql);
      set({ explainResult: res, bottomTab: 'explain', bottomOpen: true });
      if (res.error) get().addLog('ERROR', `EXPLAIN error: ${res.error}`, res.durationMs);
      else get().addLog('SQL', `EXPLAIN plan generated (${res.rowCount} lines)`, res.durationMs);
      return res;
    },

    resetDb: async () => {
      const { activeEngine } = get();
      const inst = await getEngine(activeEngine);
      await inst.reset();
      get().addLog('ENGINE', `${inst.versionLabel} database reset`);
      await get().syncDb(true);
      get().showToast(`Reset ${inst.versionLabel} & re-synced schema`, 'info');
    },

    seedDatabase: async (rowsPerTable, locale) => {
      const { project, activeEngine } = get();
      const start = performance.now();
      await get().syncDb(true);
      const { statements, totalRows } = generateSeedData(
        project.tables,
        project.foreignKeys,
        rowsPerTable,
        locale,
        activeEngine
      );
      const inst = await getEngine(activeEngine);
      try {
        await inst.execMany(statements);
        const durationMs = Math.round((performance.now() - start) * 100) / 100;
        set((s) => ({ dataRefreshTick: s.dataRefreshTick + 1 }));
        get().addLog(
          'SYNC',
          `Seeded ${totalRows} realistic rows across ${project.tables.length} tables (${locale.toUpperCase()})`,
          durationMs
        );
        get().showToast(`Seeded ${totalRows} rows successfully`, 'success');
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        get().addLog('ERROR', `Seed failed: ${msg}`);
        get().showToast(`Seed failed: ${msg}`, 'error');
      }
    },

    createVersionSnapshot: (label, summary) => {
      const p = get().project;
      const totalCols = p.tables.reduce((a, t) => a + t.columns.length, 0);
      const snap = {
        id: uid('ver'),
        label: label.trim() || `v1.${p.versions.length}`,
        summary: summary || `${p.tables.length} tables, ${totalCols} columns, ${p.foreignKeys.length} FKs`,
        createdAt: new Date().toISOString(),
        createdBy: get().user?.full_name || 'Guest',
        tables: structuredClone(p.tables),
        foreignKeys: structuredClone(p.foreignKeys),
        frames: structuredClone(p.frames),
        notes: structuredClone(p.notes),
      };
      const updated = { ...p, versions: [snap, ...p.versions], updatedAt: new Date().toISOString() };
      persistCurrent(updated);
      set({ project: updated });
      get().showToast(`Saved snapshot "${snap.label}"`, 'success');
    },

    restoreVersionSnapshot: (versionId) => {
      const p = get().project;
      const snap = p.versions.find((v) => v.id === versionId);
      if (!snap) return;
      get().pushHistory();
      const updated: ProjectData = {
        ...p,
        tables: structuredClone(snap.tables),
        foreignKeys: structuredClone(snap.foreignKeys),
        frames: structuredClone(snap.frames),
        notes: structuredClone(snap.notes),
        updatedAt: new Date().toISOString(),
      };
      persistCurrent(updated);
      set({ project: updated, selectedTableId: updated.tables[0]?.id || null });
      get().syncDb(true);
      get().showToast(`Restored "${snap.label}"`, 'info');
    },

    loadProject: async (project) => {
      saveLocalProject(project);
      const url = new URL(window.location.href);
      url.searchParams.delete('share');
      url.searchParams.set('project', project.id);
      window.history.replaceState({}, '', url.toString());

      set({
        project,
        past: [],
        future: [],
        selectedTableId: project.tables[0]?.id || null,
        selectedFkId: null,
        sqlEditorText: project.savedQueries[0]?.sql || `SELECT * FROM "${project.tables[0]?.name || 'users'}" LIMIT 20;`,
        activeSavedQueryId: project.savedQueries[0]?.id || null,
      });
      await get().syncDb(true);
      get().refreshComments().catch(() => {});
    },

    createNewProject: async (template, customName) => {
      const proj =
        template === 'ecommerce'
          ? { ...createEcommerceStarter(), id: uid('ws'), name: customName || 'E-Commerce Copy' }
          : template === 'saas'
            ? { ...createSaasStarter(), id: uid('ws'), name: customName || 'SaaS Multi-Tenant' }
            : createBlankProject(customName || 'Untitled Schema');
      await get().loadProject(proj);
      get().showToast(`Created project "${proj.name}"`, 'success');
    },

    deleteLocalProject: (projectId) => {
      const all = loadLocalProjects();
      delete all[projectId];
      localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(all));
    },

    getAllLocalProjects: () => {
      return Object.values(loadLocalProjects()).sort((a, b) =>
        (b.updatedAt || '').localeCompare(a.updatedAt || '')
      );
    },

    setUser: (user) => {
      set({ user });
      if (user) {
        get().refreshCloudProjects().catch(() => {});
      } else {
        set({ cloudProjects: [] });
      }
    },

    refreshCloudProjects: async () => {
      if (!get().user) return;
      const cloudProjects = await api.listProjects();
      set({ cloudProjects });
    },

    saveCurrentToCloud: async () => {
      const { user, project } = get();
      if (!user) {
        set({ activeModal: 'auth' });
        return;
      }
      const res = await api.saveCloudProject(project);
      const updated: ProjectData = {
        ...project,
        id: res.id,
        storageMode: 'cloud',
        updatedAt: res.updated_at,
      };
      persistCurrent(updated);
      set({ project: updated });
      await get().refreshCloudProjects();
      get().showToast(`Saved "${updated.name}" to Cloud`, 'success');
    },

    loadCloudProject: async (id) => {
      const res = await api.getCloudProject(id);
      const proj: ProjectData = {
        ...res.data,
        id: res.id,
        name: res.name,
        description: res.description,
        storageMode: 'cloud',
        shareToken: res.share_token,
        isPublic: res.is_public,
      };
      await get().loadProject(proj);
      get().showToast(`Opened cloud project "${proj.name}"`, 'info');
    },

    deleteCloudProject: async (id) => {
      await api.deleteCloudProject(id);
      await get().refreshCloudProjects();
      get().showToast('Deleted cloud project', 'info');
    },

    refreshComments: async () => {
      try {
        const comments = await api.listComments(get().project.id);
        set({ comments });
      } catch {
        set({ comments: [] });
      }
    },

    postComment: async (scope, content) => {
      const c = await api.createComment(get().project.id, scope, content);
      set((s) => ({ comments: [c, ...s.comments] }));
    },

    toggleResolveComment: async (commentId, resolved) => {
      const updated = await api.updateComment(get().project.id, commentId, { resolved });
      set((s) => ({ comments: s.comments.map((c) => (c.id === commentId ? updated : c)) }));
    },

    deleteComment: async (commentId) => {
      await api.deleteComment(get().project.id, commentId);
      set((s) => ({ comments: s.comments.filter((c) => c.id !== commentId) }));
    },
  };
});
