import { TABLE_COLORS, type ColumnDataType, type ColumnDef, type ForeignKeyDef, type TableDef } from '../types/studio';

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function normalizeSqlType(raw: string): { type: ColumnDataType; length?: string; autoIncrement?: boolean } {
  const upper = raw.trim().toUpperCase();
  const match = upper.match(/^([A-Z0-9_\s]+?)(?:\(([^)]+)\))?$/);
  const base = (match?.[1] || upper).trim();
  const length = match?.[2]?.trim();

  if (base === 'SERIAL') return { type: 'INTEGER', autoIncrement: true };
  if (base === 'BIGSERIAL') return { type: 'BIGINT', autoIncrement: true };
  if (base === 'SMALLSERIAL') return { type: 'SMALLINT', autoIncrement: true };
  if (base.includes('BIGINT')) return { type: 'BIGINT' };
  if (base.includes('SMALLINT') || base.includes('TINYINT')) return { type: 'SMALLINT' };
  if (base === 'INT' || base === 'INTEGER' || base === 'INT4') return { type: 'INTEGER' };
  if (base.includes('DECIMAL') || base.includes('NUMERIC')) return { type: 'DECIMAL', length: length || '12,2' };
  if (base.includes('FLOAT') || base.includes('DOUBLE') || base === 'REAL') return { type: 'FLOAT' };
  if (base.includes('BOOL') || base === 'BIT') return { type: 'BOOLEAN' };
  if (base.includes('UUID') || base === 'UNIQUEIDENTIFIER') return { type: 'UUID' };
  if (base.includes('TIMESTAMP') || base.includes('DATETIME')) return { type: 'TIMESTAMP' };
  if (base === 'DATE') return { type: 'DATE' };
  if (base === 'TIME') return { type: 'TIME' };
  if (base === 'JSONB') return { type: 'JSONB' };
  if (base === 'JSON') return { type: 'JSON' };
  if (base.includes('BYTEA') || base.includes('BLOB') || base.includes('BINARY')) return { type: 'BYTEA' };
  if (base.includes('CHAR')) return { type: 'VARCHAR', length: length || '255' };
  return { type: 'TEXT' };
}

function splitTopLevelCommas(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  let inSingle = false;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === "'" && body[i - 1] !== '\\') inSingle = !inSingle;
    if (!inSingle) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (ch === ',' && depth === 0) {
        if (current.trim()) parts.push(current.trim());
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function unquote(name: string): string {
  return name.trim().replace(/^["`\[\s]+|["`\]\s]+$/g, '');
}

export function parseSqlDDL(sql: string): { tables: TableDef[]; foreignKeys: ForeignKeyDef[] } {
  // Strip -- comments and /* */ comments
  const cleaned = sql
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/--[^\n]*/g, '');

  const tables: TableDef[] = [];
  const pendingFks: {
    sourceTable: string;
    sourceCol: string;
    targetTable: string;
    targetCol: string;
    name?: string;
    onDelete?: ForeignKeyDef['onDelete'];
  }[] = [];

  const createTableRegex =
    /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:["`\[]?\w+["`\]]?\.)?(["`\[]?\w+["`\]]?)\s*\(([\s\S]*?)\)\s*;/gi;

  let m: RegExpExecArray | null;
  let idx = 0;
  while ((m = createTableRegex.exec(cleaned)) !== null) {
    const tableName = unquote(m[1]);
    const body = m[2];
    const items = splitTopLevelCommas(body);
    const columns: ColumnDef[] = [];
    const compositePks: string[] = [];

    for (const item of items) {
      const upper = item.toUpperCase().trim();

      // Table-level PRIMARY KEY (a, b)
      if (/^(?:CONSTRAINT\s+\S+\s+)?PRIMARY\s+KEY\s*\(/i.test(upper)) {
        const pkMatch = item.match(/PRIMARY\s+KEY\s*\(([^)]+)\)/i);
        if (pkMatch) {
          pkMatch[1].split(',').forEach((c) => compositePks.push(unquote(c)));
        }
        continue;
      }

      // Table-level FOREIGN KEY
      const fkMatch = item.match(
        /(?:CONSTRAINT\s+(["`\[]?\w+["`\]]?)\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+(?:["`\[]?\w+["`\]]?\.)?(["`\[]?\w+["`\]]?)\s*\(([^)]+)\)(?:\s+ON\s+DELETE\s+(CASCADE|RESTRICT|SET\s+NULL|NO\s+ACTION))?/i
      );
      if (fkMatch) {
        pendingFks.push({
          name: fkMatch[1] ? unquote(fkMatch[1]) : undefined,
          sourceTable: tableName,
          sourceCol: unquote(fkMatch[2]),
          targetTable: unquote(fkMatch[3]),
          targetCol: unquote(fkMatch[4]),
          onDelete: (fkMatch[5]?.toUpperCase().replace(/\s+/, ' ') as ForeignKeyDef['onDelete']) || 'NO ACTION',
        });
        continue;
      }

      // Skip CHECK / UNIQUE table constraints
      if (/^(?:CONSTRAINT\s+\S+\s+)?(?:UNIQUE|CHECK|INDEX|KEY)\b/i.test(upper)) {
        continue;
      }

      // Column definition
      const colMatch = item.match(/^(["`\[]?\w+["`\]]?)\s+([A-Za-z0-9_]+(?:\s+PRECISION|\s+VARYING)?(?:\s*\([^)]+\))?)([\s\S]*)$/i);
      if (!colMatch) continue;

      const colName = unquote(colMatch[1]);
      const rawType = colMatch[2];
      const rest = colMatch[3] || '';
      const norm = normalizeSqlType(rawType);

      const primaryKey = /\bPRIMARY\s+KEY\b/i.test(rest);
      const notNull = primaryKey || /\bNOT\s+NULL\b/i.test(rest);
      const unique = /\bUNIQUE\b/i.test(rest);
      const autoIncrement =
        Boolean(norm.autoIncrement) || /\b(?:AUTOINCREMENT|AUTO_INCREMENT|IDENTITY)\b/i.test(rest);

      const defMatch = rest.match(/\bDEFAULT\s+('(?:''|[^'])*'|\S+)/i);
      const defaultValue = defMatch ? defMatch[1] : undefined;

      // Inline REFERENCES
      const inlineRef = rest.match(
        /\bREFERENCES\s+(?:["`\[]?\w+["`\]]?\.)?(["`\[]?\w+["`\]]?)\s*\(([^)]+)\)(?:\s+ON\s+DELETE\s+(CASCADE|RESTRICT|SET\s+NULL|NO\s+ACTION))?/i
      );
      if (inlineRef) {
        pendingFks.push({
          sourceTable: tableName,
          sourceCol: colName,
          targetTable: unquote(inlineRef[1]),
          targetCol: unquote(inlineRef[2]),
          onDelete: (inlineRef[3]?.toUpperCase().replace(/\s+/, ' ') as ForeignKeyDef['onDelete']) || 'NO ACTION',
        });
      }

      columns.push({
        id: uid('col'),
        name: colName,
        type: norm.type,
        length: norm.length,
        primaryKey,
        notNull,
        unique,
        autoIncrement,
        defaultValue,
      });
    }

    if (compositePks.length) {
      for (const col of columns) {
        if (compositePks.includes(col.name)) {
          col.primaryKey = true;
          col.notNull = true;
        }
      }
    }

    tables.push({
      id: uid('tbl'),
      name: tableName,
      description: '',
      color: TABLE_COLORS[idx % TABLE_COLORS.length],
      x: 60 + (idx % 3) * 340,
      y: 60 + Math.floor(idx / 3) * 280,
      columns,
      indexes: [],
    });
    idx++;
  }

  // Parse CREATE [UNIQUE] INDEX
  const idxRegex =
    /CREATE\s+(UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?(["`\[]?\w+["`\]]?)\s+ON\s+(?:["`\[]?\w+["`\]]?\.)?(["`\[]?\w+["`\]]?)\s*\(([^)]+)\)/gi;
  let im: RegExpExecArray | null;
  while ((im = idxRegex.exec(cleaned)) !== null) {
    const isUnique = Boolean(im[1]);
    const idxName = unquote(im[2]);
    const tblName = unquote(im[3]);
    const cols = im[4].split(',').map((c) => unquote(c.replace(/\s+(ASC|DESC)$/i, '')));
    const tbl = tables.find((t) => t.name.toLowerCase() === tblName.toLowerCase());
    if (tbl) {
      tbl.indexes.push({
        id: uid('idx'),
        name: idxName,
        columns: cols,
        unique: isUnique,
      });
    }
  }

  // Resolve FKs
  const foreignKeys: ForeignKeyDef[] = [];
  for (const fk of pendingFks) {
    const srcTbl = tables.find((t) => t.name.toLowerCase() === fk.sourceTable.toLowerCase());
    const tgtTbl = tables.find((t) => t.name.toLowerCase() === fk.targetTable.toLowerCase());
    if (!srcTbl || !tgtTbl) continue;
    const srcCol = srcTbl.columns.find((c) => c.name.toLowerCase() === fk.sourceCol.toLowerCase());
    const tgtCol = tgtTbl.columns.find((c) => c.name.toLowerCase() === fk.targetCol.toLowerCase());
    if (!srcCol || !tgtCol) continue;
    foreignKeys.push({
      id: uid('fk'),
      name: fk.name || `fk_${srcTbl.name}_${srcCol.name}`,
      sourceTableId: srcTbl.id,
      sourceColumnId: srcCol.id,
      targetTableId: tgtTbl.id,
      targetColumnId: tgtCol.id,
      onDelete: fk.onDelete || 'NO ACTION',
      onUpdate: 'NO ACTION',
    });
  }

  return { tables, foreignKeys };
}
