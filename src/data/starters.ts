import type { ProjectData } from '../types/studio';

export function createEcommerceStarter(): ProjectData {
  const tables = [
    {
      id: 'tbl_users',
      name: 'users',
      description: 'Registered customer and staff accounts',
      color: '#6366f1',
      x: 56,
      y: 78,
      columns: [
        {
          id: 'col_users_id',
          name: 'id',
          type: 'UUID' as const,
          primaryKey: true,
          notNull: true,
          unique: false,
          autoIncrement: false,
        },
        {
          id: 'col_users_email',
          name: 'email',
          type: 'VARCHAR' as const,
          length: '255',
          primaryKey: false,
          notNull: true,
          unique: true,
          autoIncrement: false,
        },
        {
          id: 'col_users_full_name',
          name: 'full_name',
          type: 'VARCHAR' as const,
          length: '120',
          primaryKey: false,
          notNull: true,
          unique: false,
          autoIncrement: false,
        },
        {
          id: 'col_users_created_at',
          name: 'created_at',
          type: 'TIMESTAMP' as const,
          primaryKey: false,
          notNull: true,
          unique: false,
          autoIncrement: false,
          defaultValue: 'CURRENT_TIMESTAMP',
        },
      ],
      indexes: [
        {
          id: 'idx_users_email_id',
          name: 'idx_users_email',
          columns: ['email'],
          unique: true,
        },
      ],
    },
    {
      id: 'tbl_categories',
      name: 'categories',
      description: 'Product catalog taxonomy and URL slugs',
      color: '#10b981',
      x: 56,
      y: 374,
      columns: [
        {
          id: 'col_categories_id',
          name: 'id',
          type: 'INTEGER' as const,
          primaryKey: true,
          notNull: true,
          unique: false,
          autoIncrement: true,
        },
        {
          id: 'col_categories_name',
          name: 'name',
          type: 'VARCHAR' as const,
          length: '100',
          primaryKey: false,
          notNull: true,
          unique: true,
          autoIncrement: false,
        },
        {
          id: 'col_categories_slug',
          name: 'slug',
          type: 'VARCHAR' as const,
          length: '120',
          primaryKey: false,
          notNull: true,
          unique: true,
          autoIncrement: false,
        },
      ],
      indexes: [],
    },
    {
      id: 'tbl_products',
      name: 'products',
      description: 'Sellable SKUs with pricing and inventory stock',
      color: '#14b8a6',
      x: 416,
      y: 356,
      columns: [
        {
          id: 'col_products_id',
          name: 'id',
          type: 'UUID' as const,
          primaryKey: true,
          notNull: true,
          unique: false,
          autoIncrement: false,
        },
        {
          id: 'col_products_category_id',
          name: 'category_id',
          type: 'INTEGER' as const,
          primaryKey: false,
          notNull: true,
          unique: false,
          autoIncrement: false,
        },
        {
          id: 'col_products_name',
          name: 'name',
          type: 'VARCHAR' as const,
          length: '180',
          primaryKey: false,
          notNull: true,
          unique: false,
          autoIncrement: false,
        },
        {
          id: 'col_products_price',
          name: 'price',
          type: 'DECIMAL' as const,
          length: '12,2',
          primaryKey: false,
          notNull: true,
          unique: false,
          autoIncrement: false,
        },
        {
          id: 'col_products_stock_qty',
          name: 'stock_qty',
          type: 'INTEGER' as const,
          primaryKey: false,
          notNull: true,
          unique: false,
          autoIncrement: false,
          defaultValue: '0',
        },
      ],
      indexes: [
        {
          id: 'idx_products_cat_id',
          name: 'idx_products_category_id',
          columns: ['category_id'],
          unique: false,
        },
      ],
    },
    {
      id: 'tbl_orders',
      name: 'orders',
      description: 'Customer checkout orders and totals',
      color: '#f59e0b',
      x: 416,
      y: 66,
      columns: [
        {
          id: 'col_orders_id',
          name: 'id',
          type: 'UUID' as const,
          primaryKey: true,
          notNull: true,
          unique: false,
          autoIncrement: false,
        },
        {
          id: 'col_orders_user_id',
          name: 'user_id',
          type: 'UUID' as const,
          primaryKey: false,
          notNull: true,
          unique: false,
          autoIncrement: false,
        },
        {
          id: 'col_orders_status',
          name: 'status',
          type: 'VARCHAR' as const,
          length: '32',
          primaryKey: false,
          notNull: true,
          unique: false,
          autoIncrement: false,
          defaultValue: "'pending'",
        },
        {
          id: 'col_orders_total_amount',
          name: 'total_amount',
          type: 'DECIMAL' as const,
          length: '12,2',
          primaryKey: false,
          notNull: true,
          unique: false,
          autoIncrement: false,
        },
        {
          id: 'col_orders_created_at',
          name: 'created_at',
          type: 'TIMESTAMP' as const,
          primaryKey: false,
          notNull: true,
          unique: false,
          autoIncrement: false,
          defaultValue: 'CURRENT_TIMESTAMP',
        },
      ],
      indexes: [
        {
          id: 'idx_orders_user_id_obj',
          name: 'idx_orders_user_id',
          columns: ['user_id'],
          unique: false,
        },
      ],
    },
    {
      id: 'tbl_order_items',
      name: 'order_items',
      description: 'Individual product line items inside an order',
      color: '#f97316',
      x: 784,
      y: 204,
      columns: [
        {
          id: 'col_oi_id',
          name: 'id',
          type: 'BIGINT' as const,
          primaryKey: true,
          notNull: true,
          unique: false,
          autoIncrement: true,
        },
        {
          id: 'col_oi_order_id',
          name: 'order_id',
          type: 'UUID' as const,
          primaryKey: false,
          notNull: true,
          unique: false,
          autoIncrement: false,
        },
        {
          id: 'col_oi_product_id',
          name: 'product_id',
          type: 'UUID' as const,
          primaryKey: false,
          notNull: true,
          unique: false,
          autoIncrement: false,
        },
        {
          id: 'col_oi_quantity',
          name: 'quantity',
          type: 'INTEGER' as const,
          primaryKey: false,
          notNull: true,
          unique: false,
          autoIncrement: false,
        },
        {
          id: 'col_oi_unit_price',
          name: 'unit_price',
          type: 'DECIMAL' as const,
          length: '12,2',
          primaryKey: false,
          notNull: true,
          unique: false,
          autoIncrement: false,
        },
      ],
      indexes: [],
    },
  ];

  const foreignKeys = [
    {
      id: 'fk_orders_users',
      name: 'fk_orders_user_id',
      sourceTableId: 'tbl_orders',
      sourceColumnId: 'col_orders_user_id',
      targetTableId: 'tbl_users',
      targetColumnId: 'col_users_id',
      onDelete: 'CASCADE' as const,
      onUpdate: 'NO ACTION' as const,
    },
    {
      id: 'fk_products_categories',
      name: 'fk_products_category_id',
      sourceTableId: 'tbl_products',
      sourceColumnId: 'col_products_category_id',
      targetTableId: 'tbl_categories',
      targetColumnId: 'col_categories_id',
      onDelete: 'RESTRICT' as const,
      onUpdate: 'NO ACTION' as const,
    },
    {
      id: 'fk_order_items_orders',
      name: 'fk_order_items_order_id',
      sourceTableId: 'tbl_order_items',
      sourceColumnId: 'col_oi_order_id',
      targetTableId: 'tbl_orders',
      targetColumnId: 'col_orders_id',
      onDelete: 'CASCADE' as const,
      onUpdate: 'NO ACTION' as const,
    },
    {
      id: 'fk_order_items_products',
      name: 'fk_order_items_product_id',
      sourceTableId: 'tbl_order_items',
      sourceColumnId: 'col_oi_product_id',
      targetTableId: 'tbl_products',
      targetColumnId: 'col_products_id',
      onDelete: 'RESTRICT' as const,
      onUpdate: 'NO ACTION' as const,
    },
  ];

  const frames = [
    {
      id: 'frm_identity',
      title: 'Identity & Auth',
      color: '#6366f1',
      x: 24,
      y: 28,
      width: 344,
      height: 274,
    },
    {
      id: 'frm_catalog',
      title: 'Product Catalog',
      color: '#10b981',
      x: 24,
      y: 318,
      width: 704,
      height: 298,
    },
    {
      id: 'frm_orders',
      title: 'Orders & Checkout',
      color: '#f59e0b',
      x: 384,
      y: 28,
      width: 710,
      height: 448,
    },
  ];

  const notes = [
    {
      id: 'note_indexing',
      title: 'NOTE',
      content: 'Index orders.user_id and products.category_id for faster JOIN performance.',
      color: '#f59e0b',
      x: 784,
      y: 52,
      width: 278,
      height: 118,
    },
  ];

  const savedQueries = [
    {
      id: 'qry_customer_ltv',
      name: 'Customer Lifetime Spend',
      category: 'Analytics',
      sql: `SELECT
  u.id,
  u.full_name,
  u.email,
  COUNT(o.id) AS total_orders,
  COALESCE(SUM(o.total_amount), 0) AS lifetime_spend
FROM users u
LEFT JOIN orders o ON o.user_id = u.id
GROUP BY u.id, u.full_name, u.email
ORDER BY lifetime_spend DESC;`,
    },
    {
      id: 'qry_top_products',
      name: 'Top Selling Products',
      category: 'Analytics',
      sql: `SELECT
  p.name AS product_name,
  c.name AS category_name,
  COALESCE(SUM(oi.quantity), 0) AS units_sold,
  COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS gross_revenue
FROM products p
JOIN categories c ON c.id = p.category_id
LEFT JOIN order_items oi ON oi.product_id = p.id
GROUP BY p.id, p.name, c.name
ORDER BY gross_revenue DESC
LIMIT 15;`,
    },
    {
      id: 'qry_order_lines',
      name: 'Order Line-Item Detail',
      category: 'Operations',
      sql: `SELECT
  o.id AS order_id,
  o.status,
  u.full_name AS customer,
  p.name AS product,
  oi.quantity,
  oi.unit_price,
  (oi.quantity * oi.unit_price) AS line_total
FROM orders o
JOIN users u ON u.id = o.user_id
JOIN order_items oi ON oi.order_id = o.id
JOIN products p ON p.id = oi.product_id
ORDER BY o.created_at DESC
LIMIT 50;`,
    },
  ];

  const now = new Date().toISOString();

  return {
    id: 'ws_ecommerce_starter',
    name: 'E-Commerce Core',
    description: 'Core relational schema for an e-commerce store with users, catalog, orders, and line items.',
    storageMode: 'local',
    tables,
    foreignKeys,
    frames,
    notes,
    savedQueries,
    versions: [
      {
        id: 'ver_v1_starter',
        label: 'v1.0 — Initial Starter',
        summary: '5 tables, 22 columns, 4 foreign keys',
        createdAt: now,
        createdBy: 'System',
        tables: structuredClone(tables),
        foreignKeys: structuredClone(foreignKeys),
        frames: structuredClone(frames),
        notes: structuredClone(notes),
      },
    ],
    updatedAt: now,
  };
}

export function createSaasStarter(): ProjectData {
  const tables = [
    {
      id: 'tbl_orgs',
      name: 'organizations',
      description: 'Multi-tenant workspaces',
      color: '#6366f1',
      x: 60,
      y: 80,
      columns: [
        { id: 'c_org_id', name: 'id', type: 'UUID' as const, primaryKey: true, notNull: true, unique: false, autoIncrement: false },
        { id: 'c_org_name', name: 'name', type: 'VARCHAR' as const, length: '120', primaryKey: false, notNull: true, unique: false, autoIncrement: false },
        { id: 'c_org_plan', name: 'plan', type: 'VARCHAR' as const, length: '32', primaryKey: false, notNull: true, unique: false, autoIncrement: false, defaultValue: "'free'" },
        { id: 'c_org_created', name: 'created_at', type: 'TIMESTAMP' as const, primaryKey: false, notNull: true, unique: false, autoIncrement: false, defaultValue: 'CURRENT_TIMESTAMP' },
      ],
      indexes: [],
    },
    {
      id: 'tbl_members',
      name: 'members',
      description: 'Organization users & RBAC roles',
      color: '#14b8a6',
      x: 420,
      y: 80,
      columns: [
        { id: 'c_mem_id', name: 'id', type: 'UUID' as const, primaryKey: true, notNull: true, unique: false, autoIncrement: false },
        { id: 'c_mem_org', name: 'organization_id', type: 'UUID' as const, primaryKey: false, notNull: true, unique: false, autoIncrement: false },
        { id: 'c_mem_email', name: 'email', type: 'VARCHAR' as const, length: '255', primaryKey: false, notNull: true, unique: true, autoIncrement: false },
        { id: 'c_mem_role', name: 'role', type: 'VARCHAR' as const, length: '32', primaryKey: false, notNull: true, unique: false, autoIncrement: false, defaultValue: "'member'" },
      ],
      indexes: [{ id: 'idx_mem_org', name: 'idx_members_org_id', columns: ['organization_id'], unique: false }],
    },
    {
      id: 'tbl_subs',
      name: 'subscriptions',
      description: 'Stripe billing state per organization',
      color: '#f59e0b',
      x: 420,
      y: 340,
      columns: [
        { id: 'c_sub_id', name: 'id', type: 'UUID' as const, primaryKey: true, notNull: true, unique: false, autoIncrement: false },
        { id: 'c_sub_org', name: 'organization_id', type: 'UUID' as const, primaryKey: false, notNull: true, unique: true, autoIncrement: false },
        { id: 'c_sub_status', name: 'status', type: 'VARCHAR' as const, length: '32', primaryKey: false, notNull: true, unique: false, autoIncrement: false, defaultValue: "'active'" },
        { id: 'c_sub_mrr', name: 'mrr_cents', type: 'INTEGER' as const, primaryKey: false, notNull: true, unique: false, autoIncrement: false, defaultValue: '0' },
      ],
      indexes: [],
    },
  ];
  const foreignKeys = [
    { id: 'fk_mem_org', name: 'fk_members_org', sourceTableId: 'tbl_members', sourceColumnId: 'c_mem_org', targetTableId: 'tbl_orgs', targetColumnId: 'c_org_id', onDelete: 'CASCADE' as const, onUpdate: 'NO ACTION' as const },
    { id: 'fk_sub_org', name: 'fk_subs_org', sourceTableId: 'tbl_subs', sourceColumnId: 'c_sub_org', targetTableId: 'tbl_orgs', targetColumnId: 'c_org_id', onDelete: 'CASCADE' as const, onUpdate: 'NO ACTION' as const },
  ];
  const now = new Date().toISOString();
  return {
    id: 'ws_saas_starter',
    name: 'SaaS Multi-Tenant',
    description: 'Organizations, RBAC members, and recurring billing subscriptions.',
    storageMode: 'local',
    tables,
    foreignKeys,
    frames: [{ id: 'frm_saas', title: 'Tenant Core', color: '#6366f1', x: 24, y: 32, width: 720, height: 520 }],
    notes: [],
    savedQueries: [
      {
        id: 'q_mrr',
        name: 'Active MRR by Plan',
        category: 'Analytics',
        sql: `SELECT o.plan, COUNT(s.id) AS active_orgs, SUM(s.mrr_cents) / 100.0 AS total_mrr\nFROM organizations o\nJOIN subscriptions s ON s.organization_id = o.id\nWHERE s.status = 'active'\nGROUP BY o.plan;`,
      },
    ],
    versions: [
      {
        id: 'ver_saas_1',
        label: 'v1.0 — Initial Starter',
        summary: '3 tables, 12 columns, 2 foreign keys',
        createdAt: now,
        createdBy: 'System',
        tables: structuredClone(tables),
        foreignKeys: structuredClone(foreignKeys),
        frames: [],
        notes: [],
      },
    ],
    updatedAt: now,
  };
}

export function createBlankProject(name = 'Untitled Schema'): ProjectData {
  const now = new Date().toISOString();
  return {
    id: `ws_${Math.random().toString(36).slice(2, 10)}`,
    name,
    description: '',
    storageMode: 'local',
    tables: [],
    foreignKeys: [],
    frames: [],
    notes: [],
    savedQueries: [],
    versions: [
      {
        id: 'ver_init',
        label: 'v1.0 — Created',
        summary: 'Empty workspace',
        createdAt: now,
        createdBy: 'User',
        tables: [],
        foreignKeys: [],
        frames: [],
        notes: [],
      },
    ],
    updatedAt: now,
  };
}
