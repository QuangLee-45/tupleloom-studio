import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, hashPassword, verifyPassword } from './db.js';
import { extractUser, requireAuth, signToken } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json({ limit: '15mb' }));

const AVATAR_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6', '#f97316'];

// Health
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'tupleloom-api', timestamp: new Date().toISOString() });
});

// ================= AUTH =================
app.post('/api/auth/register', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const fullName = String(req.body?.full_name || '').trim() || email.split('@')[0];

  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Valid email is required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'Email is already registered' });
  }

  const id = `usr_${crypto.randomBytes(6).toString('hex')}`;
  const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  db.prepare(
    'INSERT INTO users (id, email, full_name, password_hash, avatar_color) VALUES (?, ?, ?, ?, ?)'
  ).run(id, email, fullName, hashPassword(password), color);

  const user = db
    .prepare('SELECT id, email, full_name, avatar_color, created_at FROM users WHERE id = ?')
    .get(id);
  const token = signToken(user);
  res.status(201).json({ user, token });
});

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!row || !verifyPassword(password, row.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  const user = {
    id: row.id,
    email: row.email,
    full_name: row.full_name,
    avatar_color: row.avatar_color,
    created_at: row.created_at,
  };
  const token = signToken(user);
  res.json({ user, token });
});

app.get('/api/auth/me', (req, res) => {
  const user = extractUser(req);
  if (!user) return res.status(401).json({ error: 'Not signed in' });
  res.json({ user });
});

// ================= PROJECTS =================
app.get('/api/projects', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT id, owner_id, name, description, share_token, is_public, created_at, updated_at, data_json
       FROM projects WHERE owner_id = ? ORDER BY updated_at DESC`
    )
    .all(req.user.id);

  const projects = rows.map((r) => {
    let summary = { tables: 0, columns: 0, foreignKeys: 0 };
    try {
      const parsed = JSON.parse(r.data_json);
      const tables = Array.isArray(parsed.tables) ? parsed.tables : [];
      summary = {
        tables: tables.length,
        columns: tables.reduce((acc, t) => acc + (t.columns?.length || 0), 0),
        foreignKeys: Array.isArray(parsed.foreignKeys) ? parsed.foreignKeys.length : 0,
      };
    } catch {}
    return {
      id: r.id,
      owner_id: r.owner_id,
      name: r.name,
      description: r.description,
      share_token: r.share_token,
      is_public: Boolean(r.is_public),
      created_at: r.created_at,
      updated_at: r.updated_at,
      summary,
    };
  });
  res.json({ projects });
});

app.post('/api/projects', requireAuth, (req, res) => {
  const rawId = String(req.body?.id || '').trim();
  const id = rawId || `prj_${crypto.randomBytes(6).toString('hex')}`;
  const name = String(req.body?.name || 'Untitled Project').trim();
  const description = String(req.body?.description || '');
  const data = req.body?.data || {};
  const dataJson = JSON.stringify(data);
  const now = new Date().toISOString();

  const existing = db.prepare('SELECT id, owner_id FROM projects WHERE id = ?').get(id);
  if (existing) {
    if (existing.owner_id !== req.user.id) {
      // Fork under new ID if another user owns this ID
      const newId = `prj_${crypto.randomBytes(6).toString('hex')}`;
      db.prepare(
        `INSERT INTO projects (id, owner_id, name, description, data_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(newId, req.user.id, name, description, dataJson, now, now);
      return res.status(201).json({ id: newId, name, description, updated_at: now });
    }
    db.prepare(
      `UPDATE projects SET name = ?, description = ?, data_json = ?, updated_at = ? WHERE id = ?`
    ).run(name, description, dataJson, now, id);
    return res.json({ id, name, description, updated_at: now });
  }

  db.prepare(
    `INSERT INTO projects (id, owner_id, name, description, data_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, req.user.id, name, description, dataJson, now, now);

  res.status(201).json({ id, name, description, updated_at: now });
});

app.get('/api/projects/:id', (req, res) => {
  const user = extractUser(req);
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Project not found' });
  if (!row.is_public && (!user || user.id !== row.owner_id)) {
    return res.status(403).json({ error: 'Access denied' });
  }
  res.json({
    project: {
      id: row.id,
      owner_id: row.owner_id,
      name: row.name,
      description: row.description,
      share_token: row.share_token,
      is_public: Boolean(row.is_public),
      created_at: row.created_at,
      updated_at: row.updated_at,
      data: JSON.parse(row.data_json),
    },
  });
});

app.put('/api/projects/:id', requireAuth, (req, res) => {
  const row = db.prepare('SELECT id, owner_id FROM projects WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Project not found' });
  if (row.owner_id !== req.user.id) return res.status(403).json({ error: 'Not project owner' });

  const name = String(req.body?.name || 'Untitled Project').trim();
  const description = String(req.body?.description || '');
  const dataJson = JSON.stringify(req.body?.data || {});
  const now = new Date().toISOString();

  db.prepare(
    'UPDATE projects SET name = ?, description = ?, data_json = ?, updated_at = ? WHERE id = ?'
  ).run(name, description, dataJson, now, req.params.id);

  res.json({ id: req.params.id, name, description, updated_at: now });
});

app.delete('/api/projects/:id', requireAuth, (req, res) => {
  const row = db.prepare('SELECT id, owner_id FROM projects WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Project not found' });
  if (row.owner_id !== req.user.id) return res.status(403).json({ error: 'Not project owner' });

  db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
  db.prepare('DELETE FROM comments WHERE project_id = ?').run(req.params.id);
  db.prepare('DELETE FROM versions WHERE project_id = ?').run(req.params.id);
  res.json({ deleted: true });
});

// ================= SHARE =================
app.post('/api/projects/:id/share', requireAuth, (req, res) => {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Project not found' });
  if (row.owner_id !== req.user.id) return res.status(403).json({ error: 'Not project owner' });

  const isPublic = req.body?.is_public !== undefined ? (req.body.is_public ? 1 : 0) : 1;
  const shareToken = row.share_token || crypto.randomBytes(8).toString('hex');

  db.prepare('UPDATE projects SET is_public = ?, share_token = ?, updated_at = ? WHERE id = ?').run(
    isPublic,
    shareToken,
    new Date().toISOString(),
    req.params.id
  );

  res.json({
    id: req.params.id,
    is_public: Boolean(isPublic),
    share_token: shareToken,
  });
});

app.get('/api/share/:token', (req, res) => {
  const row = db
    .prepare(
      `SELECT p.*, u.full_name as owner_name
       FROM projects p JOIN users u ON p.owner_id = u.id
       WHERE p.share_token = ? AND p.is_public = 1`
    )
    .get(req.params.token);

  if (!row) return res.status(404).json({ error: 'Shared project not found or private' });

  res.json({
    project: {
      id: row.id,
      name: row.name,
      description: row.description,
      owner_name: row.owner_name,
      share_token: row.share_token,
      updated_at: row.updated_at,
      data: JSON.parse(row.data_json),
    },
  });
});

// ================= COMMENTS =================
app.get('/api/projects/:id/comments', (req, res) => {
  const rows = db
    .prepare('SELECT * FROM comments WHERE project_id = ? ORDER BY created_at DESC')
    .all(req.params.id);
  res.json({
    comments: rows.map((r) => ({
      ...r,
      resolved: Boolean(r.resolved),
    })),
  });
});

app.post('/api/projects/:id/comments', requireAuth, (req, res) => {
  const content = String(req.body?.content || '').trim();
  const scope = String(req.body?.scope || 'general').trim();
  if (!content) return res.status(400).json({ error: 'Comment content is required' });

  const id = `cmt_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO comments (id, project_id, author_id, author_name, author_color, scope, content, resolved, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(id, req.params.id, req.user.id, req.user.full_name, req.user.avatar_color, scope, content, now);

  res.status(201).json({
    comment: {
      id,
      project_id: req.params.id,
      author_id: req.user.id,
      author_name: req.user.full_name,
      author_color: req.user.avatar_color,
      scope,
      content,
      resolved: false,
      created_at: now,
    },
  });
});

app.patch('/api/projects/:id/comments/:commentId', requireAuth, (req, res) => {
  const row = db
    .prepare('SELECT * FROM comments WHERE id = ? AND project_id = ?')
    .get(req.params.commentId, req.params.id);
  if (!row) return res.status(404).json({ error: 'Comment not found' });

  const resolved = req.body?.resolved !== undefined ? (req.body.resolved ? 1 : 0) : row.resolved;
  const content = req.body?.content !== undefined ? String(req.body.content).trim() : row.content;

  db.prepare('UPDATE comments SET resolved = ?, content = ? WHERE id = ?').run(
    resolved,
    content,
    req.params.commentId
  );

  res.json({
    comment: {
      ...row,
      resolved: Boolean(resolved),
      content,
    },
  });
});

app.delete('/api/projects/:id/comments/:commentId', requireAuth, (req, res) => {
  const row = db
    .prepare('SELECT * FROM comments WHERE id = ? AND project_id = ?')
    .get(req.params.commentId, req.params.id);
  if (!row) return res.status(404).json({ error: 'Comment not found' });
  if (row.author_id !== req.user.id) {
    return res.status(403).json({ error: 'Only the author can delete this comment' });
  }
  db.prepare('DELETE FROM comments WHERE id = ?').run(req.params.commentId);
  res.json({ deleted: true });
});

// ================= VERSIONS =================
app.get('/api/projects/:id/versions', (req, res) => {
  const rows = db
    .prepare(
      'SELECT id, project_id, label, summary, created_by, created_at, data_json FROM versions WHERE project_id = ? ORDER BY created_at DESC'
    )
    .all(req.params.id);
  res.json({
    versions: rows.map((r) => ({
      id: r.id,
      project_id: r.project_id,
      label: r.label,
      summary: r.summary,
      created_by: r.created_by,
      created_at: r.created_at,
      data: JSON.parse(r.data_json),
    })),
  });
});

app.post('/api/projects/:id/versions', requireAuth, (req, res) => {
  const label = String(req.body?.label || 'Snapshot').trim();
  const summary = String(req.body?.summary || '');
  const dataJson = JSON.stringify(req.body?.data || {});
  const id = `ver_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO versions (id, project_id, label, summary, data_json, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, req.params.id, label, summary, dataJson, req.user.full_name, now);

  res.status(201).json({
    version: {
      id,
      project_id: req.params.id,
      label,
      summary,
      created_by: req.user.full_name,
      created_at: now,
      data: req.body?.data || {},
    },
  });
});

// Serve static frontend in production
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`[TupleLoom API] Listening on http://localhost:${PORT}`);
});
