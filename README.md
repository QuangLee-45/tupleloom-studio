# TupleLoom Studio — Multi-Engine SQL & Collaborative ERD Studio

Fullstack clone/re-implementation featuring:
- **3 real in-browser WebAssembly SQL Engines:** PostgreSQL (`@electric-sql/pglite`), SQLite (`sql.js`), DuckDB (`@duckdb/duckdb-wasm`).
- **Interactive ERD Canvas (`@xyflow/react`):** Tables, Frames, Sticky Notes, drag-to-link Foreign Keys, Auto-Layout (`dagre`), Minimap, Undo/Redo.
- **SQL Playground, Data Browser & Smart Seeder, Schema Linter (with 1-click index quick-fixes).**
- **Import / Export:** SQL DDL (PostgreSQL, MySQL 8, SQL Server, SQLite), Prisma, Drizzle ORM, TypeScript, DBML, PNG/SVG, SQLite `.db`, CSV/JSON.
- **Fullstack Backend (`server/`):** Express + Node built-in `node:sqlite` for Auth (Register/Login), Cloud Projects, Shareable Links (`?share=<token>`), and real-time persisted Comments.

## Quick Start

```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173/?project=ws_ecommerce_starter`
- Backend API: `http://localhost:4000/api/health`
- Demo Cloud Account: `demo@tupleloom.local` / `demo1234`
