export type SqlEngineType = 'postgresql' | 'sqlite' | 'duckdb';

export type ColumnDataType =
  | 'INTEGER'
  | 'BIGINT'
  | 'SMALLINT'
  | 'DECIMAL'
  | 'FLOAT'
  | 'BOOLEAN'
  | 'VARCHAR'
  | 'TEXT'
  | 'UUID'
  | 'DATE'
  | 'TIME'
  | 'TIMESTAMP'
  | 'JSON'
  | 'JSONB'
  | 'BYTEA';

export const COLUMN_DATA_TYPES: ColumnDataType[] = [
  'INTEGER',
  'BIGINT',
  'SMALLINT',
  'DECIMAL',
  'FLOAT',
  'BOOLEAN',
  'VARCHAR',
  'TEXT',
  'UUID',
  'DATE',
  'TIME',
  'TIMESTAMP',
  'JSON',
  'JSONB',
  'BYTEA',
];

export const TABLE_COLORS = [
  '#6366f1', // indigo
  '#f59e0b', // amber
  '#14b8a6', // teal
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#3b82f6', // blue
  '#10b981', // emerald
  '#64748b', // slate
];

export type ReferentialAction = 'RESTRICT' | 'CASCADE' | 'SET NULL' | 'NO ACTION';

export interface ColumnDef {
  id: string;
  name: string;
  type: ColumnDataType;
  length?: string; // e.g., "255" or "12,2"
  primaryKey: boolean;
  notNull: boolean;
  unique: boolean;
  autoIncrement: boolean;
  defaultValue?: string;
  comment?: string;
}

export interface IndexDef {
  id: string;
  name: string;
  columns: string[];
  unique: boolean;
}

export interface TableDef {
  id: string;
  name: string;
  description: string;
  color: string;
  x: number;
  y: number;
  columns: ColumnDef[];
  indexes: IndexDef[];
}

export interface ForeignKeyDef {
  id: string;
  name: string;
  sourceTableId: string;
  sourceColumnId: string;
  targetTableId: string;
  targetColumnId: string;
  onDelete: ReferentialAction;
  onUpdate: ReferentialAction;
}

export interface FrameDef {
  id: string;
  title: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface NoteDef {
  id: string;
  title: string;
  content: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SavedQuery {
  id: string;
  name: string;
  category: string;
  sql: string;
}

export interface VersionSnapshot {
  id: string;
  label: string;
  summary: string;
  createdAt: string;
  createdBy: string;
  tables: TableDef[];
  foreignKeys: ForeignKeyDef[];
  frames: FrameDef[];
  notes: NoteDef[];
}

export interface ProjectData {
  id: string;
  name: string;
  description: string;
  storageMode: 'local' | 'cloud';
  shareToken?: string | null;
  isPublic?: boolean;
  tables: TableDef[];
  foreignKeys: ForeignKeyDef[];
  frames: FrameDef[];
  notes: NoteDef[];
  savedQueries: SavedQuery[];
  versions: VersionSnapshot[];
  updatedAt: string;
}

export interface CommentItem {
  id: string;
  project_id: string;
  author_id: string;
  author_name: string;
  author_color: string;
  scope: string; // 'general' or table name
  content: string;
  resolved: boolean;
  created_at: string;
}

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  avatar_color: string;
  avatar_url?: string | null;
  provider?: 'local' | 'google' | 'github';
  created_at: string;
}

export interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
  durationMs: number;
  affectedRows?: number;
  statementType?: string;
  error?: string;
}

export interface ConsoleLogEntry {
  id: string;
  timestamp: string;
  category: 'ENGINE' | 'SCHEMA' | 'SQL' | 'SYNC' | 'ERROR';
  message: string;
  durationMs?: number;
}

export interface QueryHistoryEntry {
  id: string;
  sql: string;
  engine: SqlEngineType;
  timestamp: string;
  durationMs: number;
  rowCount: number;
  error?: string;
}

export interface LintIssue {
  id: string;
  severity: 'error' | 'warning';
  code: string;
  tableId: string;
  tableName: string;
  columnName?: string;
  message: string;
  suggestion: string;
  quickFix?: {
    label: string;
    type: 'add_index' | 'add_pk' | 'fix_fk_type';
    indexName?: string;
    columnName?: string;
  };
}

export type WorkspaceTab = 'erd' | 'sql' | 'data' | 'linter';
export type BottomTab = 'results' | 'console' | 'explain';
export type Language = 'en' | 'vi';
export type ThemeMode = 'dark' | 'light';
export type EdgeStyle = 'smoothstep' | 'default' | 'straight';
export type LayoutDirection = 'LR' | 'TB';

export interface StudioSettings {
  language: Language;
  theme: ThemeMode;
  accentColor: string;
  editorFontSize: number;
  editorTabSize: number;
  editorWordWrap: boolean;
  editorLineNumbers: boolean;
  autoFormatOnSave: boolean;
  erdGridStyle: 'dots' | 'lines' | 'none';
  erdEdgeStyle: EdgeStyle;
  erdLayoutDirection: LayoutDirection;
  erdSnapToGrid: boolean;
  erdShowMinimap: boolean;
  seedLocale: 'en' | 'vi';
  seedDefaultRows: number;
  queryTimeoutMs: number;
  aiProvider: 'offline' | 'gemini' | 'openai';
  aiApiKey: string;
}
