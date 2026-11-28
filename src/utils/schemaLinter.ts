import type { ForeignKeyDef, LintIssue, TableDef } from '../types/studio';

export function lintSchema(tables: TableDef[], foreignKeys: ForeignKeyDef[]): LintIssue[] {
  const issues: LintIssue[] = [];
  const tableById = new Map(tables.map((t) => [t.id, t]));
  const seenTableNames = new Set<string>();

  for (const table of tables) {
    const lowerName = table.name.trim().toLowerCase();
    if (!lowerName) {
      issues.push({
        id: `empty_name_${table.id}`,
        severity: 'error',
        code: 'EMPTY_TABLE_NAME',
        tableId: table.id,
        tableName: table.name || '(unnamed)',
        message: 'Table has an empty name.',
        suggestion: 'Assign a valid SQL identifier name to this table.',
      });
    } else if (seenTableNames.has(lowerName)) {
      issues.push({
        id: `dup_table_${table.id}`,
        severity: 'error',
        code: 'DUPLICATE_TABLE_NAME',
        tableId: table.id,
        tableName: table.name,
        message: `Duplicate table name "${table.name}".`,
        suggestion: 'Rename one of the tables so every table name is unique.',
      });
    }
    seenTableNames.add(lowerName);

    // Must have at least 1 primary key
    const pks = table.columns.filter((c) => c.primaryKey);
    if (pks.length === 0) {
      issues.push({
        id: `missing_pk_${table.id}`,
        severity: 'error',
        code: 'MISSING_PRIMARY_KEY',
        tableId: table.id,
        tableName: table.name,
        message: `Table "${table.name}" does not have a PRIMARY KEY column.`,
        suggestion: 'Add an `id` primary key column to uniquely identify rows and support joins/updates.',
        quickFix: {
          label: 'Add `id` PK',
          type: 'add_pk',
        },
      });
    }

    // Duplicate columns
    const seenCols = new Set<string>();
    for (const col of table.columns) {
      const cLower = col.name.trim().toLowerCase();
      if (!cLower) {
        issues.push({
          id: `empty_col_${col.id}`,
          severity: 'error',
          code: 'EMPTY_COLUMN_NAME',
          tableId: table.id,
          tableName: table.name,
          message: `Table "${table.name}" contains a column with an empty name.`,
          suggestion: 'Name every column with a valid identifier.',
        });
      } else if (seenCols.has(cLower)) {
        issues.push({
          id: `dup_col_${col.id}`,
          severity: 'error',
          code: 'DUPLICATE_COLUMN',
          tableId: table.id,
          tableName: table.name,
          columnName: col.name,
          message: `Duplicate column "${col.name}" in table "${table.name}".`,
          suggestion: 'Rename or remove the duplicate column.',
        });
      }
      seenCols.add(cLower);
    }
  }

  // Foreign key checks
  for (const fk of foreignKeys) {
    const srcTbl = tableById.get(fk.sourceTableId);
    const tgtTbl = tableById.get(fk.targetTableId);
    if (!srcTbl || !tgtTbl) continue;

    const srcCol = srcTbl.columns.find((c) => c.id === fk.sourceColumnId);
    const tgtCol = tgtTbl.columns.find((c) => c.id === fk.targetColumnId);
    if (!srcCol || !tgtCol) continue;

    // 1. Type mismatch check
    if (srcCol.type !== tgtCol.type) {
      issues.push({
        id: `fk_type_${fk.id}`,
        severity: 'error',
        code: 'FK_TYPE_MISMATCH',
        tableId: srcTbl.id,
        tableName: srcTbl.name,
        columnName: srcCol.name,
        message: `Foreign key "${srcTbl.name}.${srcCol.name}" (${srcCol.type}) does not match "${tgtTbl.name}.${tgtCol.name}" (${tgtCol.type}).`,
        suggestion: `Change "${srcTbl.name}.${srcCol.name}" type to ${tgtCol.type}.`,
        quickFix: {
          label: `Set to ${tgtCol.type}`,
          type: 'fix_fk_type',
          columnName: srcCol.name,
        },
      });
    }

    // 2. Unindexed FK warning (exact check that catches order_items.order_id and order_items.product_id!)
    const isCoveredByIndex =
      srcCol.primaryKey ||
      srcCol.unique ||
      srcTbl.indexes.some((idx) => idx.columns[0]?.toLowerCase() === srcCol.name.toLowerCase());

    if (!isCoveredByIndex) {
      const suggestedIndex = `idx_${srcTbl.name}_${srcCol.name}`;
      issues.push({
        id: `unindexed_fk_${fk.id}`,
        severity: 'warning',
        code: 'UNINDEXED_FOREIGN_KEY',
        tableId: srcTbl.id,
        tableName: srcTbl.name,
        columnName: srcCol.name,
        message: `Foreign key column "${srcTbl.name}.${srcCol.name}" has no covering index.`,
        suggestion: `Create index "${suggestedIndex}" on ${srcTbl.name}(${srcCol.name}) to speed up JOINs and cascading deletes.`,
        quickFix: {
          label: `Add index (${suggestedIndex})`,
          type: 'add_index',
          indexName: suggestedIndex,
          columnName: srcCol.name,
        },
      });
    }
  }

  return issues;
}
