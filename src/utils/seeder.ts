import type { ColumnDef, ForeignKeyDef, SqlEngineType, TableDef } from '../types/studio';
import { generateInsertStatements, sortTablesByDependencies } from './sqlGenerator';

const EN_FIRST = ['Liam', 'Olivia', 'Noah', 'Emma', 'Ethan', 'Ava', 'Lucas', 'Sophia', 'Mason', 'Mia', 'Aiden', 'Chloe'];
const EN_LAST = ['Nguyen', 'Carter', 'Patel', 'Kim', 'Brooks', 'Rivera', 'Chen', 'Walker', 'Foster', 'Bennett'];
const VI_FIRST = ['Minh', 'Linh', 'Quang', 'Anh', 'Huy', 'Trang', 'Khoa', 'Vy', 'Tuan', 'Ngoc', 'Duc', 'Thao'];
const VI_LAST = ['Nguyen', 'Tran', 'Le', 'Pham', 'Hoang', 'Vu', 'Dang', 'Bui', 'Do', 'Ho'];

const CATEGORIES_EN = [
  ['Mechanical Keyboards', 'mechanical-keyboards'],
  ['Audio & Headphones', 'audio-headphones'],
  ['Monitors & Displays', 'monitors-displays'],
  ['Smart Home', 'smart-home'],
  ['USB-C Accessories', 'usb-c-accessories'],
  ['Desk Ergonomics', 'desk-ergonomics'],
  ['Gaming Mice', 'gaming-mice'],
  ['Storage & NVMe', 'storage-nvme'],
];

const CATEGORIES_VI = [
  ['Bàn phím cơ', 'ban-phim-co'],
  ['Tai nghe & Âm thanh', 'tai-nghe-am-thanh'],
  ['Màn hình đồ họa', 'man-hinh-do-hoa'],
  ['Nhà thông minh', 'nha-thong-minh'],
  ['Phụ kiện USB-C', 'phu-kien-usb-c'],
  ['Công thái học', 'cong-thai-hoc'],
  ['Chuột Gaming', 'chuot-gaming'],
  ['Ổ cứng SSD NVMe', 'o-cung-ssd-nvme'],
];

const PRODUCTS_EN = [
  'Keychron Q1 Pro Wireless',
  'Sony WH-1000XM5 Studio',
  'Dell UltraSharp 27 4K',
  'Logitech MX Master 3S',
  'CalDigit TS4 Thunderbolt Dock',
  'Samsung 990 Pro 2TB NVMe',
  'Shure MV7 Podcast Mic',
  'Elgato Key Light Air',
  'Herman Miller Desk Mat',
  'Anker 140W GaN Charger',
  'Apple Studio Display Stand',
  'Bose QuietComfort Ultra',
];

const PRODUCTS_VI = [
  'Bàn phím cơ Keychron Q1 Pro',
  'Tai nghe Sony WH-1000XM5',
  'Màn hình Dell UltraSharp 27 4K',
  'Chuột Logitech MX Master 3S',
  'Hub Thunderbolt CalDigit TS4',
  'Ổ cứng Samsung 990 Pro 2TB',
  'Micro thu âm Shure MV7',
  'Đèn bàn làm việc Elgato Air',
  'Ghế công thái học Sihoo M57',
  'Sạc nhanh Anker 140W GaN',
  'Bàn nâng hạ thông minh Flexi',
  'Tai nghe Bose QuietComfort Ultra',
];

const ORDER_STATUSES = ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'];

function fakeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function generateColumnValue(
  table: TableDef,
  col: ColumnDef,
  rowIndex: number,
  locale: 'en' | 'vi'
): unknown {
  const name = col.name.toLowerCase();
  const tbl = table.name.toLowerCase();

  if (col.type === 'UUID') return fakeUuid();

  if (col.autoIncrement) return rowIndex + 1;

  if (name === 'email' || name.endsWith('_email')) {
    const f = (locale === 'vi' ? VI_FIRST : EN_FIRST)[rowIndex % 12].toLowerCase();
    const l = (locale === 'vi' ? VI_LAST : EN_LAST)[(rowIndex * 3) % 10].toLowerCase();
    return `${f}.${l}${rowIndex + 1}@example.com`;
  }

  if (name === 'full_name' || name === 'author_name' || (tbl === 'users' && name === 'name')) {
    if (locale === 'vi') {
      return `${VI_LAST[rowIndex % VI_LAST.length]} ${VI_FIRST[(rowIndex * 2) % VI_FIRST.length]}`;
    }
    return `${EN_FIRST[rowIndex % EN_FIRST.length]} ${EN_LAST[(rowIndex * 3) % EN_LAST.length]}`;
  }

  if (tbl === 'categories') {
    const list = locale === 'vi' ? CATEGORIES_VI : CATEGORIES_EN;
    const [catName, catSlug] = list[rowIndex % list.length];
    const suffix = rowIndex >= list.length ? ` ${rowIndex + 1}` : '';
    if (name === 'slug') return `${catSlug}${rowIndex >= list.length ? `-${rowIndex + 1}` : ''}`;
    if (name === 'name') return `${catName}${suffix}`;
  }

  if (tbl === 'products' && name === 'name') {
    const list = locale === 'vi' ? PRODUCTS_VI : PRODUCTS_EN;
    const base = list[rowIndex % list.length];
    return rowIndex >= list.length ? `${base} #${rowIndex + 1}` : base;
  }

  if (name === 'slug') return `item-slug-${rowIndex + 1}`;
  if (name === 'status') return ORDER_STATUSES[rowIndex % ORDER_STATUSES.length];
  if (name === 'plan') return ['free', 'pro', 'team', 'enterprise'][rowIndex % 4];
  if (name === 'role') return ['owner', 'admin', 'member', 'viewer'][rowIndex % 4];
  if (name.includes('price') || name.includes('amount') || name.includes('total')) {
    return Number((19.99 + ((rowIndex * 37.5) % 450)).toFixed(2));
  }
  if (name.includes('qty') || name.includes('quantity') || name.includes('stock')) {
    return name === 'quantity' ? (rowIndex % 4) + 1 : 10 + ((rowIndex * 13) % 150);
  }
  if (name.includes('cents')) {
    return [0, 2900, 9900, 29900][rowIndex % 4];
  }

  switch (col.type) {
    case 'INTEGER':
    case 'BIGINT':
    case 'SMALLINT':
      return rowIndex + 1;
    case 'DECIMAL':
    case 'FLOAT':
      return Number((10 + Math.random() * 200).toFixed(2));
    case 'BOOLEAN':
      return rowIndex % 2 === 0;
    case 'DATE':
      return new Date(Date.now() - rowIndex * 86400000 * 3).toISOString().slice(0, 10);
    case 'TIME':
      return `${String((9 + rowIndex) % 24).padStart(2, '0')}:30:00`;
    case 'TIMESTAMP':
      return new Date(Date.now() - rowIndex * 86400000 * 2).toISOString().replace('T', ' ').slice(0, 19);
    case 'JSON':
    case 'JSONB':
      return JSON.stringify({ seeded: true, index: rowIndex + 1 });
    case 'BYTEA':
      return null;
    default:
      return `${table.name}_${col.name}_${rowIndex + 1}`;
  }
}

export function generateSeedData(
  tables: TableDef[],
  foreignKeys: ForeignKeyDef[],
  rowsPerTable: number,
  locale: 'en' | 'vi',
  engine: SqlEngineType
): { statements: string[]; totalRows: number; previewByTable: Record<string, Record<string, unknown>[]> } {
  const sorted = sortTablesByDependencies(tables, foreignKeys);
  const tableById = new Map(tables.map((t) => [t.id, t]));
  const generatedByTableId = new Map<string, Record<string, unknown>[]>();
  const previewByTable: Record<string, Record<string, unknown>[]> = {};
  const statements: string[] = [];
  let totalRows = 0;

  for (const tbl of sorted) {
    const count = tbl.name === 'categories' ? Math.min(rowsPerTable, 8) : rowsPerTable;
    const rows: Record<string, unknown>[] = [];
    const tblFks = foreignKeys.filter((fk) => fk.sourceTableId === tbl.id);

    for (let i = 0; i < count; i++) {
      const row: Record<string, unknown> = {};
      for (const col of tbl.columns) {
        // Check if this column is a FK pointing to an already-generated table
        const fk = tblFks.find((f) => f.sourceColumnId === col.id);
        if (fk) {
          const parentRows = generatedByTableId.get(fk.targetTableId);
          const parentTbl = tableById.get(fk.targetTableId);
          const parentCol = parentTbl?.columns.find((c) => c.id === fk.targetColumnId);
          if (parentRows && parentRows.length > 0 && parentCol) {
            const pick = parentRows[(i * 3 + i) % parentRows.length];
            row[col.name] = pick[parentCol.name];
            continue;
          }
        }
        row[col.name] = generateColumnValue(tbl, col, i, locale);
      }

      // If order_items, align unit_price with chosen product price when available
      if (tbl.name === 'order_items' && row.product_id) {
        const prodTbl = tables.find((t) => t.name === 'products');
        if (prodTbl) {
          const prodRows = generatedByTableId.get(prodTbl.id) || [];
          const matched = prodRows.find((p) => p.id === row.product_id);
          if (matched && typeof matched.price === 'number') {
            row.unit_price = matched.price;
          }
        }
      }

      rows.push(row);
    }

    generatedByTableId.set(tbl.id, rows);
    previewByTable[tbl.name] = rows;
    totalRows += rows.length;

    const sql = generateInsertStatements(tbl.name, rows, engine);
    if (sql) {
      statements.push(...sql.split('\n').filter(Boolean));
    }
  }

  return { statements, totalRows, previewByTable };
}
