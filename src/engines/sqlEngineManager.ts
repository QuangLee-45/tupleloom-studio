import type { ForeignKeyDef, QueryResult, SqlEngineType, TableDef } from '../types/studio';
import { TABLE_COLORS } from '../types/studio';
import { generateEngineSyncStatements } from '../utils/sqlGenerator';

interface EngineInstance {
  engine: SqlEngineType;
  versionLabel: string;
  execMany: (statements: string[]) => Promise<number>;
  query: (sql: string) => Promise<QueryResult>;
  explain: (sql: string) => Promise<QueryResult>;
  reset: () => Promise<void>;
  importSqliteBytes?: (bytes: Uint8Array) => Promise<{ tables: TableDef[]; foreignKeys: ForeignKeyDef[] }>;
}

const instances: Partial<Record<SqlEngineType, EngineInstance>> = {};
const initPromises: Partial<Record<SqlEngineType, Promise<EngineInstance>>> = {};

function normalizeValue(val: unknown): unknown {
  if (typeof val === 'bigint') return Number(val);
  if (val instanceof Date) return val.toISOString();
  if (val instanceof Uint8Array) return `<${val.byteLength} bytes>`;
  return val;
}

async function createPostgresEngine(): Promise<EngineInstance> {
  const { PGlite } = await import('@electric-sql/pglite');
  let pg = new PGlite();
  await pg.waitReady;

  let versionLabel = 'PostgreSQL 16.4';
  try {
    const ver = await pg.query<{ version: string }>('SELECT version()');
    const m = ver.rows[0]?.version?.match(/PostgreSQL\s+([\d.]+)/i);
    if (m) versionLabel = `PostgreSQL ${m[1]}`;
  } catch {}

  const instance: EngineInstance = {
    engine: 'postgresql',
    versionLabel,
    async execMany(statements) {
      let applied = 0;
      for (const stmt of statements) {
        if (!stmt.trim()) continue;
        await pg.exec(stmt);
        applied++;
      }
      return applied;
    },
    async query(sql) {
      const start = performance.now();
      try {
        const trimmed = sql.trim();
        if (!trimmed) {
          return { columns: [], rows: [], rowCount: 0, durationMs: 0 };
        }
        const results = await pg.exec(trimmed);
        const durationMs = Math.round((performance.now() - start) * 100) / 100;
        const last = results[results.length - 1];
        if (!last) {
          return { columns: [], rows: [], rowCount: 0, durationMs };
        }
        const columns = last.fields.map((f) => f.name);
        const rows = last.rows.map((r) => {
          const obj: Record<string, unknown> = {};
          for (const k of Object.keys(r as Record<string, unknown>)) {
            obj[k] = normalizeValue((r as Record<string, unknown>)[k]);
          }
          return obj;
        });
        return {
          columns,
          rows,
          rowCount: rows.length,
          affectedRows: last.affectedRows,
          durationMs,
        };
      } catch (err) {
        const durationMs = Math.round((performance.now() - start) * 100) / 100;
        return {
          columns: [],
          rows: [],
          rowCount: 0,
          durationMs,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    },
    async explain(sql) {
      const clean = sql.trim().replace(/;+$/, '');
      const explainSql = /^EXPLAIN\b/i.test(clean) ? clean : `EXPLAIN ANALYZE ${clean}`;
      return instance.query(explainSql);
    },
    async reset() {
      await pg.close();
      pg = new PGlite();
      await pg.waitReady;
    },
  };
  return instance;
}

async function createSqliteEngine(): Promise<EngineInstance> {
  const initSqlJsModule = await import('sql.js');
  const initSqlJs = initSqlJsModule.default || (initSqlJsModule as unknown as typeof initSqlJsModule.default);
  const SQL = await initSqlJs({
    locateFile: () => '/wasm/sql-wasm.wasm',
  });
  let db = new SQL.Database();
  db.run('PRAGMA foreign_keys = ON;');

  let versionLabel = 'SQLite 3';
  try {
    const res = db.exec('SELECT sqlite_version()');
    const v = res[0]?.values?.[0]?.[0];
    if (v) versionLabel = `SQLite ${v}`;
  } catch {}

  const instance: EngineInstance = {
    engine: 'sqlite',
    versionLabel,
    async execMany(statements) {
      let applied = 0;
      for (const stmt of statements) {
        if (!stmt.trim()) continue;
        db.run(stmt);
        applied++;
      }
      return applied;
    },
    async query(sql) {
      const start = performance.now();
      try {
        const trimmed = sql.trim();
        if (!trimmed) return { columns: [], rows: [], rowCount: 0, durationMs: 0 };
        const res = db.exec(trimmed);
        const durationMs = Math.round((performance.now() - start) * 100) / 100;
        const last = res[res.length - 1];
        if (!last) {
          return {
            columns: [],
            rows: [],
            rowCount: 0,
            affectedRows: db.getRowsModified(),
            durationMs,
          };
        }
        const columns = last.columns;
        const rows = last.values.map((vals) => {
          const obj: Record<string, unknown> = {};
          columns.forEach((c, idx) => {
            obj[c] = normalizeValue(vals[idx]);
          });
          return obj;
        });
        return { columns, rows, rowCount: rows.length, durationMs };
      } catch (err) {
        const durationMs = Math.round((performance.now() - start) * 100) / 100;
        return {
          columns: [],
          rows: [],
          rowCount: 0,
          durationMs,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    },
    async explain(sql) {
      const clean = sql.trim().replace(/;+$/, '');
      const explainSql = /^EXPLAIN\b/i.test(clean) ? clean : `EXPLAIN QUERY PLAN ${clean}`;
      return instance.query(explainSql);
    },
    async reset() {
      db.close();
      db = new SQL.Database();
      db.run('PRAGMA foreign_keys = ON;');
    },
    async importSqliteBytes(bytes: Uint8Array) {
      db.close();
      db = new SQL.Database(bytes);
      db.run('PRAGMA foreign_keys = ON;');
      const tablesRes = db.exec(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
      );
      const tableNames: string[] = (tablesRes[0]?.values || []).map((v) => String(v[0]));
      const tables: TableDef[] = [];
      const pendingFks: { srcTbl: string; srcCol: string; tgtTbl: string; tgtCol: string; onDelete: string }[] = [];

      tableNames.forEach((name, idx) => {
        const colRes = db.exec(`PRAGMA table_info("${name}")`);
        const columns = (colRes[0]?.values || []).map((row) => {
          const colName = String(row[1]);
          const rawType = String(row[2] || 'TEXT').toUpperCase();
          const notNull = Number(row[3]) === 1;
          const defVal = row[4] !== null && row[4] !== undefined ? String(row[4]) : undefined;
          const pk = Number(row[5]) > 0;
          let mappedType: TableDef['columns'][number]['type'] = 'TEXT';
          if (rawType.includes('INT')) mappedType = 'INTEGER';
          else if (rawType.includes('REAL') || rawType.includes('FLOA') || rawType.includes('DOUB')) mappedType = 'FLOAT';
          else if (rawType.includes('DEC') || rawType.includes('NUM')) mappedType = 'DECIMAL';
          else if (rawType.includes('BOOL')) mappedType = 'BOOLEAN';
          else if (rawType.includes('BLOB')) mappedType = 'BYTEA';
          else if (rawType.includes('CHAR')) mappedType = 'VARCHAR';
          else if (rawType.includes('TIME') || rawType.includes('DATE')) mappedType = 'TIMESTAMP';
          return {
            id: `col_${name}_${colName}`,
            name: colName,
            type: mappedType,
            primaryKey: pk,
            notNull: pk || notNull,
            unique: false,
            autoIncrement: pk && mappedType === 'INTEGER',
            defaultValue: defVal,
          };
        });

        const fkRes = db.exec(`PRAGMA foreign_key_list("${name}")`);
        for (const row of fkRes[0]?.values || []) {
          pendingFks.push({
            srcTbl: name,
            tgtTbl: String(row[2]),
            srcCol: String(row[3]),
            tgtCol: String(row[4]),
            onDelete: String(row[6] || 'NO ACTION').toUpperCase(),
          });
        }

        tables.push({
          id: `tbl_${name}_${idx}`,
          name,
          description: 'Imported from SQLite database',
          color: TABLE_COLORS[idx % TABLE_COLORS.length],
          x: 60 + (idx % 3) * 340,
          y: 60 + Math.floor(idx / 3) * 280,
          columns,
          indexes: [],
        });
      });

      const foreignKeys: ForeignKeyDef[] = [];
      pendingFks.forEach((pfk, idx) => {
        const sTbl = tables.find((t) => t.name === pfk.srcTbl);
        const tTbl = tables.find((t) => t.name === pfk.tgtTbl);
        const sCol = sTbl?.columns.find((c) => c.name === pfk.srcCol);
        const tCol = tTbl?.columns.find((c) => c.name === pfk.tgtCol);
        if (sTbl && tTbl && sCol && tCol) {
          foreignKeys.push({
            id: `fk_imp_${idx}`,
            name: `fk_${sTbl.name}_${sCol.name}`,
            sourceTableId: sTbl.id,
            sourceColumnId: sCol.id,
            targetTableId: tTbl.id,
            targetColumnId: tCol.id,
            onDelete: (['CASCADE', 'RESTRICT', 'SET NULL', 'NO ACTION'].includes(pfk.onDelete)
              ? pfk.onDelete
              : 'NO ACTION') as ForeignKeyDef['onDelete'],
            onUpdate: 'NO ACTION',
          });
        }
      });

      return { tables, foreignKeys };
    },
  };
  return instance;
}

async function createDuckDbEngine(): Promise<EngineInstance> {
  const duckdb = await import('@duckdb/duckdb-wasm');
  const origin = window.location.origin;
  const MANUAL_BUNDLES = {
    mvp: {
      mainModule: `${origin}/wasm/duckdb-mvp.wasm`,
      mainWorker: `${origin}/wasm/duckdb-browser-mvp.worker.js`,
    },
    eh: {
      mainModule: `${origin}/wasm/duckdb-eh.wasm`,
      mainWorker: `${origin}/wasm/duckdb-browser-eh.worker.js`,
    },
  };

  const bundle = await duckdb.selectBundle(MANUAL_BUNDLES);
  const worker = new Worker(bundle.mainWorker!);
  const logger = new duckdb.VoidLogger();
  const db = new duckdb.AsyncDuckDB(logger, worker);
  await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
  let conn = await db.connect();

  let versionLabel = 'DuckDB WASM';
  try {
    const vRes = await conn.query('SELECT version() AS v');
    const vArr = vRes.toArray();
    if (vArr[0]?.v) versionLabel = `DuckDB ${vArr[0].v}`;
  } catch {}

  const instance: EngineInstance = {
    engine: 'duckdb',
    versionLabel,
    async execMany(statements) {
      let applied = 0;
      for (const stmt of statements) {
        if (!stmt.trim()) continue;
        await conn.query(stmt);
        applied++;
      }
      return applied;
    },
    async query(sql) {
      const start = performance.now();
      try {
        const trimmed = sql.trim();
        if (!trimmed) return { columns: [], rows: [], rowCount: 0, durationMs: 0 };
        const arrowTable = await conn.query(trimmed);
        const durationMs = Math.round((performance.now() - start) * 100) / 100;
        const columns = arrowTable.schema.fields.map((f) => f.name);
        const rawRows = arrowTable.toArray();
        const rows = rawRows.map((row: Record<string, unknown>) => {
          const obj: Record<string, unknown> = {};
          for (const col of columns) {
            obj[col] = normalizeValue(row[col]);
          }
          return obj;
        });
        return { columns, rows, rowCount: rows.length, durationMs };
      } catch (err) {
        const durationMs = Math.round((performance.now() - start) * 100) / 100;
        return {
          columns: [],
          rows: [],
          rowCount: 0,
          durationMs,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    },
    async explain(sql) {
      const clean = sql.trim().replace(/;+$/, '');
      const explainSql = /^EXPLAIN\b/i.test(clean) ? clean : `EXPLAIN ${clean}`;
      return instance.query(explainSql);
    },
    async reset() {
      await conn.close();
      const tbls = await db.connect();
      const existing = await tbls.query(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = 'main'"
      );
      for (const row of existing.toArray()) {
        try {
          await tbls.query(`DROP TABLE IF EXISTS "${row.table_name}"`);
        } catch {}
      }
      conn = tbls;
    },
  };
  return instance;
}

export async function getEngine(engine: SqlEngineType): Promise<EngineInstance> {
  if (instances[engine]) return instances[engine]!;
  if (!initPromises[engine]) {
    initPromises[engine] = (async () => {
      const inst =
        engine === 'postgresql'
          ? await createPostgresEngine()
          : engine === 'sqlite'
            ? await createSqliteEngine()
            : await createDuckDbEngine();
      instances[engine] = inst;
      return inst;
    })();
  }
  return initPromises[engine]!;
}

export async function syncSchemaToEngine(
  engine: SqlEngineType,
  tables: TableDef[],
  foreignKeys: ForeignKeyDef[]
): Promise<{ applied: number; durationMs: number; versionLabel: string }> {
  const start = performance.now();
  const inst = await getEngine(engine);
  const stmts = generateEngineSyncStatements(tables, foreignKeys, engine);
  const applied = await inst.execMany(stmts);
  const durationMs = Math.round((performance.now() - start) * 100) / 100;
  return { applied, durationMs, versionLabel: inst.versionLabel };
}
