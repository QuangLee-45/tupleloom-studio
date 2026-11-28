import type { ColumnDef, ForeignKeyDef, SqlEngineType, TableDef } from '../types/studio';

export type ExportFormat =
  | 'postgresql'
  | 'mysql'
  | 'mssql'
  | 'sqlite'
  | 'duckdb'
  | 'prisma'
  | 'drizzle'
  | 'typescript'
  | 'dbml';

/**
 * Topologically sort tables so referenced parent tables come before child tables.
 */
export function sortTablesByDependencies(
  tables: TableDef[],
  foreignKeys: ForeignKeyDef[]
): TableDef[] {
  const byId = new Map(tables.map((t) => [t.id, t]));
  const deps = new Map<string, Set<string>>();
  for (const t of tables) deps.set(t.id, new Set());
  for (const fk of foreignKeys) {
    if (fk.sourceTableId !== fk.targetTableId && deps.has(fk.sourceTableId) && byId.has(fk.targetTableId)) {
      deps.get(fk.sourceTableId)!.add(fk.targetTableId);
    }
  }

  const visited = new Set<string>();
  const visiting = new Set<string>();
  const sorted: TableDef[] = [];

  function visit(id: string) {
    if (visited.has(id) || visiting.has(id)) return;
    visiting.add(id);
    for (const depId of deps.get(id) || []) {
      visit(depId);
    }
    visiting.delete(id);
    visited.add(id);
    const tbl = byId.get(id);
    if (tbl) sorted.push(tbl);
  }

  for (const t of tables) visit(t.id);
  return sorted;
}

function quoteIdent(name: string, dialect: ExportFormat): string {
  if (dialect === 'mysql') return `\`${name}\``;
  if (dialect === 'mssql') return `[${name}]`;
  return `"${name}"`;
}

function mapColumnType(col: ColumnDef, dialect: ExportFormat): string {
  const len = col.length?.trim();

  if (dialect === 'postgresql') {
    if (col.autoIncrement && col.type === 'INTEGER') return 'SERIAL';
    if (col.autoIncrement && col.type === 'BIGINT') return 'BIGSERIAL';
    if (col.autoIncrement && col.type === 'SMALLINT') return 'SMALLSERIAL';
    switch (col.type) {
      case 'VARCHAR':
        return `VARCHAR(${len || '255'})`;
      case 'DECIMAL':
        return `DECIMAL(${len || '12,2'})`;
      case 'FLOAT':
        return 'DOUBLE PRECISION';
      default:
        return col.type;
    }
  }

  if (dialect === 'sqlite') {
    if (col.autoIncrement && col.primaryKey) return 'INTEGER';
    switch (col.type) {
      case 'INTEGER':
      case 'BIGINT':
      case 'SMALLINT':
      case 'BOOLEAN':
        return 'INTEGER';
      case 'DECIMAL':
      case 'FLOAT':
        return 'REAL';
      case 'BYTEA':
        return 'BLOB';
      default:
        return 'TEXT';
    }
  }

  if (dialect === 'duckdb') {
    switch (col.type) {
      case 'VARCHAR':
        return len ? `VARCHAR(${len})` : 'VARCHAR';
      case 'DECIMAL':
        return `DECIMAL(${len || '12,2'})`;
      case 'FLOAT':
        return 'DOUBLE';
      case 'JSONB':
        return 'JSON';
      case 'BYTEA':
        return 'BLOB';
      case 'UUID':
        return 'VARCHAR';
      default:
        return col.type;
    }
  }

  if (dialect === 'mysql') {
    switch (col.type) {
      case 'VARCHAR':
        return `VARCHAR(${len || '255'})`;
      case 'DECIMAL':
        return `DECIMAL(${len || '12,2'})`;
      case 'FLOAT':
        return 'DOUBLE';
      case 'UUID':
        return 'CHAR(36)';
      case 'JSONB':
        return 'JSON';
      case 'BYTEA':
        return 'LONGBLOB';
      case 'TIMESTAMP':
        return 'DATETIME';
      default:
        return col.type;
    }
  }

  if (dialect === 'mssql') {
    switch (col.type) {
      case 'VARCHAR':
        return `NVARCHAR(${len || '255'})`;
      case 'TEXT':
        return 'NVARCHAR(MAX)';
      case 'DECIMAL':
        return `DECIMAL(${len || '12,2'})`;
      case 'BOOLEAN':
        return 'BIT';
      case 'UUID':
        return 'UNIQUEIDENTIFIER';
      case 'TIMESTAMP':
        return 'DATETIME2';
      case 'JSON':
      case 'JSONB':
        return 'NVARCHAR(MAX)';
      case 'BYTEA':
        return 'VARBINARY(MAX)';
      default:
        return col.type;
    }
  }

  return col.type;
}

function formatDefault(defaultVal: string | undefined, dialect: ExportFormat): string {
  if (!defaultVal || !defaultVal.trim()) return '';
  const trimmed = defaultVal.trim();
  if (dialect === 'mssql' && trimmed.toUpperCase() === 'CURRENT_TIMESTAMP') {
    return ' DEFAULT GETUTCDATE()';
  }
  if (dialect === 'sqlite' && trimmed.toUpperCase() === 'CURRENT_TIMESTAMP') {
    return ' DEFAULT CURRENT_TIMESTAMP';
  }
  return ` DEFAULT ${trimmed}`;
}

export function generateSqlDDL(
  tables: TableDef[],
  foreignKeys: ForeignKeyDef[],
  dialect: 'postgresql' | 'mysql' | 'mssql' | 'sqlite' | 'duckdb',
  options?: { dropFirst?: boolean; includeIndexes?: boolean }
): string {
  const sorted = sortTablesByDependencies(tables, foreignKeys);
  const byId = new Map(tables.map((t) => [t.id, t]));
  const statements: string[] = [];

  if (options?.dropFirst) {
    for (const tbl of [...sorted].reverse()) {
      const q = quoteIdent(tbl.name, dialect);
      if (dialect === 'postgresql') {
        statements.push(`DROP TABLE IF EXISTS ${q} CASCADE;`);
      } else {
        statements.push(`DROP TABLE IF EXISTS ${q};`);
      }
    }
  }

  if (dialect === 'sqlite' && options?.dropFirst) {
    statements.unshift('PRAGMA foreign_keys = OFF;');
  }

  // DuckDB sequences for autoIncrement columns
  if (dialect === 'duckdb') {
    for (const tbl of sorted) {
      for (const col of tbl.columns) {
        if (col.autoIncrement) {
          statements.push(`DROP SEQUENCE IF EXISTS seq_${tbl.name}_${col.name};`);
          statements.push(`CREATE SEQUENCE seq_${tbl.name}_${col.name} START 1;`);
        }
      }
    }
  }

  for (const tbl of sorted) {
    const qTable = quoteIdent(tbl.name, dialect);
    const pkCols = tbl.columns.filter((c) => c.primaryKey);
    const singlePk = pkCols.length === 1 ? pkCols[0] : null;
    const lines: string[] = [];

    for (const col of tbl.columns) {
      const qCol = quoteIdent(col.name, dialect);
      let def = `  ${qCol} ${mapColumnType(col, dialect)}`;

      if (dialect === 'duckdb' && col.autoIncrement) {
        def += ` DEFAULT nextval('seq_${tbl.name}_${col.name}')`;
      }
      if (dialect === 'mysql' && col.autoIncrement) {
        def += ' AUTO_INCREMENT';
      }
      if (dialect === 'mssql' && col.autoIncrement) {
        def += ' IDENTITY(1,1)';
      }

      if (singlePk && singlePk.id === col.id) {
        def += ' PRIMARY KEY';
        if (dialect === 'sqlite' && col.autoIncrement) {
          def += ' AUTOINCREMENT';
        }
      }

      if (col.notNull && !(singlePk && singlePk.id === col.id)) {
        def += ' NOT NULL';
      } else if (col.notNull && dialect !== 'sqlite') {
        // PK already implies NOT NULL
      }

      if (col.unique && !col.primaryKey) {
        def += ' UNIQUE';
      }

      if (!(dialect === 'duckdb' && col.autoIncrement)) {
        def += formatDefault(col.defaultValue, dialect);
      }

      lines.push(def);
    }

    if (pkCols.length > 1) {
      lines.push(`  PRIMARY KEY (${pkCols.map((c) => quoteIdent(c.name, dialect)).join(', ')})`);
    }

    const tblFks = foreignKeys.filter((fk) => fk.sourceTableId === tbl.id);
    for (const fk of tblFks) {
      const srcCol = tbl.columns.find((c) => c.id === fk.sourceColumnId);
      const tgtTbl = byId.get(fk.targetTableId);
      const tgtCol = tgtTbl?.columns.find((c) => c.id === fk.targetColumnId);
      if (!srcCol || !tgtTbl || !tgtCol) continue;

      if (dialect === 'duckdb') {
        // DuckDB supports REFERENCES without ON DELETE CASCADE in some older WASM builds; keep standard FK clause
        lines.push(
          `  FOREIGN KEY (${quoteIdent(srcCol.name, dialect)}) REFERENCES ${quoteIdent(tgtTbl.name, dialect)}(${quoteIdent(tgtCol.name, dialect)})`
        );
      } else {
        const onDel = fk.onDelete && fk.onDelete !== 'NO ACTION' ? ` ON DELETE ${fk.onDelete}` : '';
        const onUpd = fk.onUpdate && fk.onUpdate !== 'NO ACTION' ? ` ON UPDATE ${fk.onUpdate}` : '';
        lines.push(
          `  CONSTRAINT ${quoteIdent(fk.name || `fk_${tbl.name}_${srcCol.name}`, dialect)} FOREIGN KEY (${quoteIdent(srcCol.name, dialect)}) REFERENCES ${quoteIdent(tgtTbl.name, dialect)}(${quoteIdent(tgtCol.name, dialect)})${onDel}${onUpd}`
        );
      }
    }

    statements.push(`CREATE TABLE ${qTable} (\n${lines.join(',\n')}\n);`);

    if (options?.includeIndexes !== false) {
      for (const idx of tbl.indexes) {
        if (!idx.columns.length) continue;
        const uniqueStr = idx.unique ? 'UNIQUE ' : '';
        const colsStr = idx.columns.map((c) => quoteIdent(c, dialect)).join(', ');
        statements.push(
          `CREATE ${uniqueStr}INDEX ${quoteIdent(idx.name, dialect)} ON ${qTable} (${colsStr});`
        );
      }
    }
  }

  if (dialect === 'sqlite' && options?.dropFirst) {
    statements.push('PRAGMA foreign_keys = ON;');
  }

  return statements.join('\n\n');
}

export function generateEngineSyncStatements(
  tables: TableDef[],
  foreignKeys: ForeignKeyDef[],
  engine: SqlEngineType
): string[] {
  const ddl = generateSqlDDL(tables, foreignKeys, engine, {
    dropFirst: true,
    includeIndexes: true,
  });
  return ddl
    .split(/;\s*\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => (s.endsWith(';') ? s : `${s};`));
}

function singularize(word: string): string {
  if (/ies$/i.test(word)) return word.replace(/ies$/i, 'y');
  if (/(ss|us|is)$/i.test(word)) return word;
  if (/s$/i.test(word) && word.length > 3) return word.slice(0, -1);
  return word;
}

function toPascalCase(str: string): string {
  const parts = str.split(/[_-\s]+/).filter(Boolean);
  if (parts.length === 0) return str;
  parts[parts.length - 1] = singularize(parts[parts.length - 1]);
  return parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('');
}

function toCamelCase(str: string): string {
  const parts = str.split(/[_-\s]+/).filter(Boolean);
  if (parts.length === 0) return str;
  return (
    parts[0].toLowerCase() +
    parts
      .slice(1)
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join('')
  );
}

export function generatePrismaSchema(tables: TableDef[], foreignKeys: ForeignKeyDef[]): string {
  const byId = new Map(tables.map((t) => [t.id, t]));
  const lines: string[] = [
    'generator client {',
    '  provider = "prisma-client-js"',
    '}',
    '',
    'datasource db {',
    '  provider = "postgresql"',
    '  url      = env("DATABASE_URL")',
    '}',
    '',
  ];

  for (const tbl of tables) {
    const modelName = toPascalCase(tbl.name);
    lines.push(`model ${modelName} {`);
    for (const col of tbl.columns) {
      let pType = 'String';
      switch (col.type) {
        case 'INTEGER':
        case 'SMALLINT':
          pType = 'Int';
          break;
        case 'BIGINT':
          pType = 'BigInt';
          break;
        case 'DECIMAL':
          pType = 'Decimal';
          break;
        case 'FLOAT':
          pType = 'Float';
          break;
        case 'BOOLEAN':
          pType = 'Boolean';
          break;
        case 'DATE':
        case 'TIME':
        case 'TIMESTAMP':
          pType = 'DateTime';
          break;
        case 'JSON':
        case 'JSONB':
          pType = 'Json';
          break;
        case 'BYTEA':
          pType = 'Bytes';
          break;
        default:
          pType = 'String';
      }
      const optional = col.notNull || col.primaryKey ? '' : '?';
      const attrs: string[] = [];
      if (col.primaryKey) attrs.push('@id');
      if (col.unique && !col.primaryKey) attrs.push('@unique');
      if (col.autoIncrement) attrs.push('@default(autoincrement())');
      else if (col.type === 'UUID' && col.primaryKey) attrs.push('@default(uuid())');
      else if (col.defaultValue?.toUpperCase() === 'CURRENT_TIMESTAMP') attrs.push('@default(now())');
      else if (col.defaultValue) attrs.push(`@default(${col.defaultValue.replace(/'/g, '"')})`);

      lines.push(`  ${col.name.padEnd(18)} ${(pType + optional).padEnd(12)} ${attrs.join(' ')}`.trimEnd());
    }

    // Outgoing FKs
    const outFks = foreignKeys.filter((fk) => fk.sourceTableId === tbl.id);
    for (const fk of outFks) {
      const srcCol = tbl.columns.find((c) => c.id === fk.sourceColumnId);
      const tgtTbl = byId.get(fk.targetTableId);
      const tgtCol = tgtTbl?.columns.find((c) => c.id === fk.targetColumnId);
      if (!srcCol || !tgtTbl || !tgtCol) continue;
      const relField = toCamelCase(singularize(tgtTbl.name));
      lines.push(
        `  ${relField.padEnd(18)} ${toPascalCase(tgtTbl.name)} @relation(fields: [${srcCol.name}], references: [${tgtCol.name}])`
      );
    }

    // Incoming FKs
    const inFks = foreignKeys.filter((fk) => fk.targetTableId === tbl.id);
    for (const fk of inFks) {
      const srcTbl = byId.get(fk.sourceTableId);
      if (!srcTbl) continue;
      lines.push(`  ${srcTbl.name.padEnd(18)} ${toPascalCase(srcTbl.name)}[]`);
    }

    for (const idx of tbl.indexes) {
      if (idx.unique) lines.push(`  @@unique([${idx.columns.join(', ')}], map: "${idx.name}")`);
      else lines.push(`  @@index([${idx.columns.join(', ')}], map: "${idx.name}")`);
    }
    lines.push(`  @@map("${tbl.name}")`);
    lines.push('}');
    lines.push('');
  }

  return lines.join('\n');
}

export function generateDrizzleSchema(tables: TableDef[], foreignKeys: ForeignKeyDef[]): string {
  const byId = new Map(tables.map((t) => [t.id, t]));
  const sorted = sortTablesByDependencies(tables, foreignKeys);
  const lines: string[] = [
    `import {`,
    `  pgTable, uuid, varchar, text, integer, bigint, smallint,`,
    `  decimal, doublePrecision, boolean, timestamp, date, time,`,
    `  json, jsonb, serial, bigserial, index, uniqueIndex`,
    `} from 'drizzle-orm/pg-core';`,
    '',
  ];

  for (const tbl of sorted) {
    const varName = toCamelCase(tbl.name);
    lines.push(`export const ${varName} = pgTable('${tbl.name}', {`);
    for (const col of tbl.columns) {
      let expr = '';
      if (col.autoIncrement && col.type === 'BIGINT') expr = `bigserial('${col.name}', { mode: 'number' })`;
      else if (col.autoIncrement) expr = `serial('${col.name}')`;
      else {
        switch (col.type) {
          case 'UUID':
            expr = `uuid('${col.name}')`;
            break;
          case 'VARCHAR':
            expr = `varchar('${col.name}', { length: ${Number(col.length) || 255} })`;
            break;
          case 'TEXT':
            expr = `text('${col.name}')`;
            break;
          case 'INTEGER':
            expr = `integer('${col.name}')`;
            break;
          case 'BIGINT':
            expr = `bigint('${col.name}', { mode: 'number' })`;
            break;
          case 'SMALLINT':
            expr = `smallint('${col.name}')`;
            break;
          case 'DECIMAL': {
            const [p, s] = (col.length || '12,2').split(',').map((n) => Number(n.trim()) || 0);
            expr = `decimal('${col.name}', { precision: ${p || 12}, scale: ${s || 2} })`;
            break;
          }
          case 'FLOAT':
            expr = `doublePrecision('${col.name}')`;
            break;
          case 'BOOLEAN':
            expr = `boolean('${col.name}')`;
            break;
          case 'TIMESTAMP':
            expr = `timestamp('${col.name}')`;
            break;
          case 'DATE':
            expr = `date('${col.name}')`;
            break;
          case 'TIME':
            expr = `time('${col.name}')`;
            break;
          case 'JSON':
            expr = `json('${col.name}')`;
            break;
          case 'JSONB':
            expr = `jsonb('${col.name}')`;
            break;
          default:
            expr = `text('${col.name}')`;
        }
      }

      if (col.primaryKey) expr += '.primaryKey()';
      if (col.notNull && !col.primaryKey) expr += '.notNull()';
      if (col.unique && !col.primaryKey) expr += '.unique()';
      if (col.defaultValue?.toUpperCase() === 'CURRENT_TIMESTAMP') expr += '.defaultNow()';
      else if (col.defaultValue) expr += `.default(${col.defaultValue})`;

      const fk = foreignKeys.find((f) => f.sourceTableId === tbl.id && f.sourceColumnId === col.id);
      if (fk) {
        const tgtTbl = byId.get(fk.targetTableId);
        const tgtCol = tgtTbl?.columns.find((c) => c.id === fk.targetColumnId);
        if (tgtTbl && tgtCol) {
          expr += `.references(() => ${toCamelCase(tgtTbl.name)}.${toCamelCase(tgtCol.name)}, { onDelete: '${fk.onDelete.toLowerCase()}' })`;
        }
      }
      lines.push(`  ${toCamelCase(col.name)}: ${expr},`);
    }

    if (tbl.indexes.length > 0) {
      lines.push(`}, (table) => [`);
      for (const idx of tbl.indexes) {
        const fn = idx.unique ? 'uniqueIndex' : 'index';
        const cols = idx.columns.map((c) => `table.${toCamelCase(c)}`).join(', ');
        lines.push(`  ${fn}('${idx.name}').on(${cols}),`);
      }
      lines.push(`]);`);
    } else {
      lines.push(`});`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

export function generateTypeScriptInterfaces(tables: TableDef[]): string {
  const lines: string[] = ['// Generated by TupleLoom Studio', ''];
  for (const tbl of tables) {
    const ifaceName = toPascalCase(tbl.name);
    if (tbl.description) lines.push(`/** ${tbl.description} */`);
    lines.push(`export interface ${ifaceName} {`);
    for (const col of tbl.columns) {
      let tsType = 'string';
      switch (col.type) {
        case 'INTEGER':
        case 'BIGINT':
        case 'SMALLINT':
        case 'DECIMAL':
        case 'FLOAT':
          tsType = 'number';
          break;
        case 'BOOLEAN':
          tsType = 'boolean';
          break;
        case 'DATE':
        case 'TIMESTAMP':
          tsType = 'Date | string';
          break;
        case 'JSON':
        case 'JSONB':
          tsType = 'Record<string, unknown>';
          break;
        case 'BYTEA':
          tsType = 'Uint8Array';
          break;
        default:
          tsType = 'string';
      }
      const nullable = col.notNull || col.primaryKey ? '' : ' | null';
      lines.push(`  ${col.name}: ${tsType}${nullable};`);
    }
    lines.push('}');
    lines.push('');
  }
  return lines.join('\n');
}

export function generateDBML(tables: TableDef[], foreignKeys: ForeignKeyDef[]): string {
  const byId = new Map(tables.map((t) => [t.id, t]));
  const lines: string[] = ['// DBML generated by TupleLoom Studio', ''];
  for (const tbl of tables) {
    lines.push(`Table ${tbl.name} {`);
    for (const col of tbl.columns) {
      const typeStr = col.length ? `${col.type.toLowerCase()}(${col.length})` : col.type.toLowerCase();
      const opts: string[] = [];
      if (col.primaryKey) opts.push('pk');
      if (col.autoIncrement) opts.push('increment');
      if (col.notNull) opts.push('not null');
      if (col.unique) opts.push('unique');
      if (col.defaultValue) opts.push(`default: \`${col.defaultValue}\``);
      const optStr = opts.length ? ` [${opts.join(', ')}]` : '';
      lines.push(`  ${col.name} ${typeStr}${optStr}`);
    }
    if (tbl.indexes.length > 0) {
      lines.push('');
      lines.push('  indexes {');
      for (const idx of tbl.indexes) {
        const cols = idx.columns.length > 1 ? `(${idx.columns.join(', ')})` : idx.columns[0];
        const attrs = [idx.unique ? 'unique' : '', `name: '${idx.name}'`].filter(Boolean).join(', ');
        lines.push(`    ${cols} [${attrs}]`);
      }
      lines.push('  }');
    }
    if (tbl.description) {
      lines.push(`  Note: '${tbl.description.replace(/'/g, "\\'")}'`);
    }
    lines.push('}');
    lines.push('');
  }

  for (const fk of foreignKeys) {
    const srcTbl = byId.get(fk.sourceTableId);
    const tgtTbl = byId.get(fk.targetTableId);
    const srcCol = srcTbl?.columns.find((c) => c.id === fk.sourceColumnId);
    const tgtCol = tgtTbl?.columns.find((c) => c.id === fk.targetColumnId);
    if (!srcTbl || !tgtTbl || !srcCol || !tgtCol) continue;
    lines.push(
      `Ref ${fk.name || `fk_${srcTbl.name}_${srcCol.name}`}: ${srcTbl.name}.${srcCol.name} > ${tgtTbl.name}.${tgtCol.name} [delete: ${fk.onDelete.toLowerCase()}]`
    );
  }
  return lines.join('\n');
}

export function generateInsertStatements(
  tableName: string,
  rows: Record<string, unknown>[],
  dialect: 'postgresql' | 'mysql' | 'mssql' | 'sqlite' | 'duckdb'
): string {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const qTbl = quoteIdent(tableName, dialect);
  const qCols = cols.map((c) => quoteIdent(c, dialect)).join(', ');
  const stmts: string[] = [];

  for (const row of rows) {
    const vals = cols
      .map((c) => {
        const v = row[c];
        if (v === null || v === undefined) return 'NULL';
        if (typeof v === 'number') return String(v);
        if (typeof v === 'boolean') return dialect === 'sqlite' || dialect === 'mssql' ? (v ? '1' : '0') : v ? 'TRUE' : 'FALSE';
        if (v instanceof Date) return `'${v.toISOString()}'`;
        if (typeof v === 'object') return `'${JSON.stringify(v).replace(/'/g, "''")}'`;
        return `'${String(v).replace(/'/g, "''")}'`;
      })
      .join(', ');
    stmts.push(`INSERT INTO ${qTbl} (${qCols}) VALUES (${vals});`);
  }
  return stmts.join('\n');
}

export function generateExportOutput(
  format: ExportFormat,
  tables: TableDef[],
  foreignKeys: ForeignKeyDef[],
  tableRowsMap?: Record<string, Record<string, unknown>[]>
): string {
  if (format === 'prisma') return generatePrismaSchema(tables, foreignKeys);
  if (format === 'drizzle') return generateDrizzleSchema(tables, foreignKeys);
  if (format === 'typescript') return generateTypeScriptInterfaces(tables);
  if (format === 'dbml') return generateDBML(tables, foreignKeys);

  let sql = generateSqlDDL(tables, foreignKeys, format, { dropFirst: false, includeIndexes: true });

  if (tableRowsMap) {
    const sorted = sortTablesByDependencies(tables, foreignKeys);
    const insertBlocks: string[] = [];
    for (const tbl of sorted) {
      const rows = tableRowsMap[tbl.name];
      if (rows && rows.length > 0) {
        insertBlocks.push(`-- Data for ${tbl.name}\n${generateInsertStatements(tbl.name, rows, format)}`);
      }
    }
    if (insertBlocks.length > 0) {
      sql += `\n\n${insertBlocks.join('\n\n')}`;
    }
  }

  return sql;
}
