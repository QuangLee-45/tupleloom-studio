import React, { useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Database,
  FolderPlus,
  HardDrive,
  History,
  Keyboard,
  Link2,
  LogIn,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import { api } from '../../api/client';
import type { EdgeStyle, LayoutDirection } from '../../types/studio';

const ModalShell: React.FC<{ title: string; onClose: () => void; width?: string; children: React.ReactNode }> = ({
  title,
  onClose,
  width = 'max-w-lg',
  children,
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
    <div
      className={`w-full ${width} max-h-[85vh] rounded-2xl border border-slate-200 dark:border-[#242e4c] bg-white dark:bg-[#111627] shadow-2xl flex flex-col overflow-hidden`}
    >
      <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1f2842] flex items-center justify-between shrink-0">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h2>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-5">{children}</div>
    </div>
  </div>
);

export const SeedDataModal: React.FC = () => {
  const { settings, seedDatabase, setActiveModal, project } = useStudioStore();
  const [rows, setRows] = useState(settings.seedDefaultRows || 8);
  const [locale, setLocale] = useState<'en' | 'vi'>(settings.seedLocale);
  const [running, setRunning] = useState(false);

  const handleSeed = async () => {
    setRunning(true);
    try {
      await seedDatabase(rows, locale);
      setActiveModal(null);
    } finally {
      setRunning(false);
    }
  };

  return (
    <ModalShell title="Seed Realistic Sample Data" onClose={() => setActiveModal(null)}>
      <div className="space-y-4 text-xs">
        <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
          Generates referentially intact sample rows across all{' '}
          <strong className="text-slate-800 dark:text-white">{project.tables.length} tables</strong>{' '}
          in topological FK order and inserts them directly into the active WASM SQL engine.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Rows per table</span>
            <input
              type="number"
              min={1}
              max={100}
              value={rows}
              onChange={(e) => setRows(Math.max(1, Math.min(100, Number(e.target.value) || 5)))}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0e17] border border-slate-200 dark:border-[#242e4c] font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Data Locale</span>
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value as 'en' | 'vi')}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0e17] border border-slate-200 dark:border-[#242e4c]"
            >
              <option value="en">English (EN)</option>
              <option value="vi">Tiếng Việt (VI)</option>
            </select>
          </label>
        </div>

        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-600 dark:text-amber-300 flex items-center gap-2">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>
            Engine: <strong>Offline Smart Faker (Free)</strong> — FK-safe UUIDs, prices, emails, and line-item totals.
          </span>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            onClick={() => setActiveModal(null)}
            className="px-3 py-2 rounded-lg text-slate-500"
          >
            Cancel
          </button>
          <button
            onClick={handleSeed}
            disabled={running}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition"
          >
            <Database className="w-3.5 h-3.5" />
            {running ? 'Seeding...' : `Seed ~${rows * project.tables.length} Rows`}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const VersionHistoryModal: React.FC = () => {
  const { project, createVersionSnapshot, restoreVersionSnapshot, setActiveModal } = useStudioStore();
  const [label, setLabel] = useState(`v1.${project.versions.length}`);
  const [summary, setSummary] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    createVersionSnapshot(label, summary);
    setLabel(`v1.${project.versions.length + 1}`);
    setSummary('');
  };

  return (
    <ModalShell title="Version History" onClose={() => setActiveModal(null)} width="max-w-xl">
      <div className="space-y-4 text-xs">
        <form
          onSubmit={handleSave}
          className="p-3 rounded-xl border border-slate-200 dark:border-[#242e4c] bg-slate-50 dark:bg-[#0d111e] flex flex-wrap gap-2"
        >
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Snapshot label (e.g. v1.1 — Added indexes)"
            className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#141a2e] border border-slate-200 dark:border-[#263152]"
          />
          <input
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Optional summary..."
            className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#141a2e] border border-slate-200 dark:border-[#263152]"
          />
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-lg font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            Save Snapshot
          </button>
        </form>

        <div className="space-y-2">
          {project.versions.map((v) => (
            <div
              key={v.id}
              className="p-3 rounded-xl border border-slate-200 dark:border-[#222c49] bg-white dark:bg-[#141a2e] flex items-center justify-between gap-3"
            >
              <div className="space-y-0.5">
                <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <History className="w-3.5 h-3.5 text-indigo-400" />
                  {v.label}
                </div>
                <div className="text-[11px] text-slate-400">
                  {v.summary} · by {v.createdBy} · {new Date(v.createdAt).toLocaleString()}
                </div>
              </div>
              <button
                onClick={() => {
                  restoreVersionSnapshot(v.id);
                  setActiveModal(null);
                }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-indigo-500/40 text-indigo-500 dark:text-indigo-300 hover:bg-indigo-500/15 font-medium shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                Restore
              </button>
            </div>
          ))}
        </div>
      </div>
    </ModalShell>
  );
};

export const ShareModal: React.FC = () => {
  const { project, user, saveCurrentToCloud, setActiveModal, showToast, loadProject } = useStudioStore();
  const [shareUrl, setShareUrl] = useState(
    project.shareToken ? `${window.location.origin}/?share=${project.shareToken}` : ''
  );
  const [isPublic, setIsPublic] = useState(Boolean(project.isPublic));
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  React.useEffect(() => {
    if (!user) return;
    api
      .getCloudProject(project.id)
      .then((cp) => {
        if (cp.share_token) {
          setIsPublic(Boolean(cp.is_public));
          setShareUrl(`${window.location.origin}/?share=${cp.share_token}`);
          useStudioStore.setState((s) => ({
            project: { ...s.project, shareToken: cp.share_token, isPublic: cp.is_public },
          }));
        }
      })
      .catch(() => {});
  }, [user, project.id]);

  const handleEnableShare = async () => {
    if (!user) {
      setActiveModal('auth');
      return;
    }
    setBusy(true);
    try {
      await saveCurrentToCloud();
      const latestId = useStudioStore.getState().project.id;
      const res = await api.toggleShare(latestId, !isPublic);
      setIsPublic(res.is_public);
      const link = `${window.location.origin}/?share=${res.share_token}`;
      setShareUrl(link);
      useStudioStore.setState((s) => {
        const nextProj = { ...s.project, shareToken: res.share_token, isPublic: res.is_public };
        try {
          const raw = localStorage.getItem('tupleloom_local_projects_v1');
          const all = raw ? JSON.parse(raw) : {};
          all[nextProj.id] = nextProj;
          localStorage.setItem('tupleloom_local_projects_v1', JSON.stringify(all));
        } catch {}
        return { project: nextProj };
      });
      showToast(res.is_public ? 'Public share link enabled' : 'Share link set to private', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Share failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    showToast('Share link copied', 'success');
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.id}.tupleloom.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ModalShell title="Share & Collaborate" onClose={() => setActiveModal(null)}>
      <div className="space-y-4 text-xs">
        {!user ? (
          <div className="p-4 rounded-xl border border-indigo-500/30 bg-indigo-500/10 space-y-2">
            <div className="font-semibold text-indigo-400">Sign in for Cloud Share Links</div>
            <p className="text-slate-500 dark:text-slate-300">
              Sign in to save this project to the backend server, generate a live shareable URL, and collaborate with team comments.
            </p>
            <button
              onClick={() => setActiveModal('auth')}
              className="px-3.5 py-1.5 rounded-lg font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              Sign in / Register
            </button>
          </div>
        ) : (
          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#242e4c] bg-slate-50 dark:bg-[#0d111e] space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Link2 className="w-4 h-4 text-indigo-400" />
                  Public Cloud Link
                </div>
                <div className="text-[11px] text-slate-400">
                  Anyone with the link can open and explore this schema in their browser.
                </div>
              </div>
              <button
                onClick={handleEnableShare}
                disabled={busy}
                className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                  isPublic
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                }`}
              >
                {busy ? 'Saving...' : isPublic ? 'Public (Active)' : 'Create Share Link'}
              </button>
            </div>

            {shareUrl && isPublic && (
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={shareUrl}
                  className="flex-1 px-2.5 py-1.5 rounded-lg font-mono text-[11px] bg-white dark:bg-[#141a2e] border border-slate-200 dark:border-[#263152]"
                />
                <button
                  onClick={handleCopyLink}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            )}
          </div>
        )}

        <div className="pt-2 border-t border-slate-200 dark:border-[#1f2842] flex items-center justify-between">
          <span className="text-slate-400">Offline backup / transfer (.json)</span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadJson}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#263152] hover:border-indigo-500 font-medium"
            >
              Export JSON
            </button>
            <label className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#263152] hover:border-indigo-500 font-medium cursor-pointer">
              Import JSON
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const parsed = JSON.parse(await f.text());
                    if (parsed.tables) {
                      await loadProject(parsed);
                      setActiveModal(null);
                    }
                  } catch {
                    showToast('Invalid project JSON', 'error');
                  }
                }}
              />
            </label>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

export const AuthModal: React.FC = () => {
  const { setUser, setActiveModal, showToast, refreshComments } = useStudioStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [providers, setProviders] = useState<{ google: boolean; github: boolean }>({
    google: false,
    github: false,
  });

  React.useEffect(() => {
    api
      .getAuthProviders()
      .then(setProviders)
      .catch(() => {});
  }, []);

  const handleOAuth = (provider: 'google' | 'github') => {
    if (!providers[provider]) {
      setError(
        provider === 'google'
          ? 'Google OAuth chưa cấu hình env trên server (cần thêm GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET trên Render).'
          : 'GitHub OAuth chưa cấu hình env trên server (cần thêm GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET trên Render).'
      );
      return;
    }
    window.location.href = `/api/auth/${provider}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register(email, password, fullName);
      setUser(user);
      refreshComments().catch(() => {});
      showToast(`Welcome, ${user.full_name}!`, 'success');
      setActiveModal(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell
      title={mode === 'login' ? 'Sign in to TupleLoom Cloud' : 'Create TupleLoom Account'}
      onClose={() => setActiveModal(null)}
      width="max-w-md"
    >
      <div className="space-y-4 text-xs">
        {/* Social OAuth Buttons */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => handleOAuth('google')}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-[#283354] bg-white dark:bg-[#151c31] hover:border-indigo-500/60 hover:bg-slate-50 dark:hover:bg-[#1b2440] text-slate-800 dark:text-slate-100 font-medium transition shadow-sm"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
              />
            </svg>
            <span>Google</span>
          </button>

          <button
            type="button"
            onClick={() => handleOAuth('github')}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-[#283354] bg-white dark:bg-[#151c31] hover:border-indigo-500/60 hover:bg-slate-50 dark:hover:bg-[#1b2440] text-slate-800 dark:text-slate-100 font-medium transition shadow-sm"
          >
            <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24">
              <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
            </svg>
            <span>GitHub</span>
          </button>
        </div>

        <div className="relative flex items-center py-0.5">
          <div className="flex-grow border-t border-slate-200 dark:border-[#222c49]" />
          <span className="shrink mx-3 text-[11px] text-slate-400">or continue with email</span>
          <div className="flex-grow border-t border-slate-200 dark:border-[#222c49]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex p-1 rounded-lg bg-slate-100 dark:bg-[#0d111e] border border-slate-200 dark:border-[#242e4c]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-1.5 rounded-md font-medium transition flex items-center justify-center gap-1.5 ${
                mode === 'login' ? 'bg-indigo-600 text-white' : 'text-slate-400'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 py-1.5 rounded-md font-medium transition flex items-center justify-center gap-1.5 ${
                mode === 'register' ? 'bg-indigo-600 text-white' : 'text-slate-400'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Register
            </button>
          </div>

          {mode === 'register' && (
            <label className="block space-y-1">
              <span className="text-slate-500 dark:text-slate-400">Full Name</span>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jane Architect"
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0e17] border border-slate-200 dark:border-[#242e4c] focus:outline-none focus:border-indigo-500"
              />
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-slate-500 dark:text-slate-400">Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0e17] border border-slate-200 dark:border-[#242e4c] focus:outline-none focus:border-indigo-500"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-slate-500 dark:text-slate-400">Password</span>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0b0e17] border border-slate-200 dark:border-[#242e4c] focus:outline-none focus:border-indigo-500"
            />
          </label>

          {error && (
            <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 leading-relaxed">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-sm"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign in with Email' : 'Create Account'}
          </button>

          {mode === 'login' && (
            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setEmail('demo@tupleloom.local');
                  setPassword('demo1234');
                }}
                className="text-[11px] text-slate-400 hover:text-indigo-400 transition"
              >
                Quick fill demo account
              </button>
            </div>
          )}
        </form>
      </div>
    </ModalShell>
  );
};

export const ProjectsModal: React.FC = () => {
  const {
    project,
    getAllLocalProjects,
    loadProject,
    createNewProject,
    deleteLocalProject,
    cloudProjects,
    loadCloudProject,
    deleteCloudProject,
    saveCurrentToCloud,
    user,
    setActiveModal,
  } = useStudioStore();
  const [localList, setLocalList] = useState(() => getAllLocalProjects());

  return (
    <ModalShell title="Projects Home" onClose={() => setActiveModal(null)} width="max-w-2xl">
      <div className="space-y-5 text-xs">
        {/* Starter templates */}
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Create New Workspace
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <button
              onClick={async () => {
                await createNewProject('blank');
                setActiveModal(null);
              }}
              className="p-3 rounded-xl border border-slate-200 dark:border-[#242e4c] hover:border-indigo-500 text-left space-y-1 bg-slate-50 dark:bg-[#0d111e]"
            >
              <FolderPlus className="w-4 h-4 text-indigo-400" />
              <div className="font-semibold text-slate-900 dark:text-white">Blank Schema</div>
              <div className="text-[11px] text-slate-400">Start from scratch</div>
            </button>
            <button
              onClick={async () => {
                await createNewProject('ecommerce', 'E-Commerce Core');
                setActiveModal(null);
              }}
              className="p-3 rounded-xl border border-slate-200 dark:border-[#242e4c] hover:border-emerald-500 text-left space-y-1 bg-slate-50 dark:bg-[#0d111e]"
            >
              <Database className="w-4 h-4 text-emerald-400" />
              <div className="font-semibold text-slate-900 dark:text-white">E-Commerce Core</div>
              <div className="text-[11px] text-slate-400">5 tables · 4 FKs</div>
            </button>
            <button
              onClick={async () => {
                await createNewProject('saas', 'SaaS Multi-Tenant');
                setActiveModal(null);
              }}
              className="p-3 rounded-xl border border-slate-200 dark:border-[#242e4c] hover:border-amber-500 text-left space-y-1 bg-slate-50 dark:bg-[#0d111e]"
            >
              <Sparkles className="w-4 h-4 text-amber-400" />
              <div className="font-semibold text-slate-900 dark:text-white">SaaS Multi-Tenant</div>
              <div className="text-[11px] text-slate-400">Orgs, RBAC, Billing</div>
            </button>
          </div>
        </div>

        {/* Cloud Projects */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5 text-indigo-400" />
              Cloud Projects ({cloudProjects.length})
            </span>
            {user ? (
              <button
                onClick={saveCurrentToCloud}
                className="text-[11px] text-indigo-400 hover:underline font-medium"
              >
                + Save current to Cloud
              </button>
            ) : (
              <button
                onClick={() => setActiveModal('auth')}
                className="text-[11px] text-indigo-400 hover:underline font-medium"
              >
                Sign in to sync
              </button>
            )}
          </div>
          {cloudProjects.length === 0 ? (
            <div className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-[#242e4c] text-slate-400 text-center">
              {user ? 'No cloud projects saved yet.' : 'Sign in to store and share projects on the backend server.'}
            </div>
          ) : (
            <div className="space-y-1.5">
              {cloudProjects.map((cp) => (
                <div
                  key={cp.id}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-[#242e4c] bg-white dark:bg-[#141a2e] flex items-center justify-between"
                >
                  <button
                    onClick={async () => {
                      await loadCloudProject(cp.id);
                      setActiveModal(null);
                    }}
                    className="text-left flex-1"
                  >
                    <div className="font-semibold text-slate-900 dark:text-white">{cp.name}</div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      {cp.summary.tables} tables · {cp.summary.columns} cols · {cp.summary.foreignKeys} FKs
                    </div>
                  </button>
                  <button
                    onClick={() => deleteCloudProject(cp.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Local Projects */}
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-amber-400" />
            Local Browser Projects ({localList.length})
          </div>
          <div className="space-y-1.5">
            {localList.map((lp) => (
              <div
                key={lp.id}
                className={`p-2.5 rounded-xl border flex items-center justify-between ${
                  lp.id === project.id
                    ? 'border-indigo-500/60 bg-indigo-500/10'
                    : 'border-slate-200 dark:border-[#242e4c] bg-white dark:bg-[#141a2e]'
                }`}
              >
                <button
                  onClick={async () => {
                    await loadProject(lp);
                    setActiveModal(null);
                  }}
                  className="text-left flex-1"
                >
                  <div className="font-semibold text-slate-900 dark:text-white">{lp.name}</div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    {lp.tables.length} tables · {lp.foreignKeys.length} FKs
                  </div>
                </button>
                {localList.length > 1 && lp.id !== project.id && (
                  <button
                    onClick={() => {
                      deleteLocalProject(lp.id);
                      setLocalList(getAllLocalProjects());
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

export const SettingsModal: React.FC = () => {
  const { settings, updateSettings, setActiveModal } = useStudioStore();
  return (
    <ModalShell title="Studio Settings" onClose={() => setActiveModal(null)} width="max-w-xl">
      <div className="space-y-5 text-xs">
        {/* Appearance */}
        <section className="space-y-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
            <Settings className="w-3.5 h-3.5" />
            Appearance & Language
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-slate-400">Language</span>
              <select
                value={settings.language}
                onChange={(e) => updateSettings({ language: e.target.value as 'en' | 'vi' })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0e17] border border-slate-200 dark:border-[#242e4c]"
              >
                <option value="en">English (EN)</option>
                <option value="vi">Tiếng Việt (VI)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Theme</span>
              <select
                value={settings.theme}
                onChange={(e) => updateSettings({ theme: e.target.value as 'dark' | 'light' })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0e17] border border-slate-200 dark:border-[#242e4c]"
              >
                <option value="dark">Dark Studio</option>
                <option value="light">Light Clean</option>
              </select>
            </label>
          </div>
        </section>

        {/* ERD Canvas */}
        <section className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-[#1f2842]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400">
            ERD Canvas
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="text-slate-400">Grid Style</span>
              <select
                value={settings.erdGridStyle}
                onChange={(e) =>
                  updateSettings({ erdGridStyle: e.target.value as 'dots' | 'lines' | 'none' })
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0e17] border border-slate-200 dark:border-[#242e4c]"
              >
                <option value="dots">Dots</option>
                <option value="lines">Lines</option>
                <option value="none">None</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">FK Connectors</span>
              <select
                value={settings.erdEdgeStyle}
                onChange={(e) => updateSettings({ erdEdgeStyle: e.target.value as EdgeStyle })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0e17] border border-slate-200 dark:border-[#242e4c]"
              >
                <option value="smoothstep">Step</option>
                <option value="default">Curved</option>
                <option value="straight">Straight</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Auto-Layout</span>
              <select
                value={settings.erdLayoutDirection}
                onChange={(e) =>
                  updateSettings({ erdLayoutDirection: e.target.value as LayoutDirection })
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0e17] border border-slate-200 dark:border-[#242e4c]"
              >
                <option value="LR">Left → Right</option>
                <option value="TB">Top → Bottom</option>
              </select>
            </label>
          </div>
          <div className="flex items-center gap-5 pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.erdSnapToGrid}
                onChange={(e) => updateSettings({ erdSnapToGrid: e.target.checked })}
              />
              Snap to 16px grid
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.erdShowMinimap}
                onChange={(e) => updateSettings({ erdShowMinimap: e.target.checked })}
              />
              Show minimap
            </label>
          </div>
        </section>

        {/* SQL Editor */}
        <section className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-[#1f2842]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400">
            SQL Editor
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-slate-400">Font Size ({settings.editorFontSize}px)</span>
              <input
                type="range"
                min={11}
                max={18}
                value={settings.editorFontSize}
                onChange={(e) => updateSettings({ editorFontSize: Number(e.target.value) })}
                className="w-full accent-indigo-600"
              />
            </label>
            <div className="flex items-center gap-4 pt-4">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.editorLineNumbers}
                  onChange={(e) => updateSettings({ editorLineNumbers: e.target.checked })}
                />
                Line numbers
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.editorWordWrap}
                  onChange={(e) => updateSettings({ editorWordWrap: e.target.checked })}
                />
                Word wrap
              </label>
            </div>
          </div>
        </section>

        {/* AI Assistant / Seeding */}
        <section className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-[#1f2842]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400">
            Data Seeding & AI Provider
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-slate-400">Seed Provider</span>
              <select
                value={settings.aiProvider}
                onChange={(e) =>
                  updateSettings({
                    aiProvider: e.target.value as 'offline' | 'gemini' | 'openai',
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0e17] border border-slate-200 dark:border-[#242e4c]"
              >
                <option value="offline">Offline Smart Faker (Free)</option>
                <option value="gemini">Google Gemini</option>
                <option value="openai">OpenAI</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Default Seed Rows</span>
              <input
                type="number"
                min={1}
                max={100}
                value={settings.seedDefaultRows}
                onChange={(e) => updateSettings({ seedDefaultRows: Number(e.target.value) || 8 })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0b0e17] border border-slate-200 dark:border-[#242e4c]"
              />
            </label>
          </div>
        </section>
      </div>
    </ModalShell>
  );
};

export const ShortcutsModal: React.FC = () => {
  const setActiveModal = useStudioStore((s) => s.setActiveModal);
  const rows = [
    ['Ctrl + K', 'Open Command Palette'],
    ['Ctrl + Enter', 'Run SQL Query (in SQL Playground)'],
    ['Ctrl + Z', 'Undo schema edit'],
    ['Ctrl + Shift + Z', 'Redo schema edit'],
    ['Ctrl + J', 'Toggle bottom Console / Results drawer'],
    ['Ctrl + ,', 'Open Studio Settings'],
    ['?', 'Show Keyboard Shortcuts'],
    ['Esc', 'Close active modal'],
  ];
  return (
    <ModalShell title="Keyboard Shortcuts" onClose={() => setActiveModal(null)} width="max-w-md">
      <div className="space-y-2 text-xs">
        {rows.map(([keys, desc]) => (
          <div
            key={keys}
            className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-[#1c243b] last:border-0"
          >
            <span className="text-slate-600 dark:text-slate-300 flex items-center gap-2">
              <Keyboard className="w-3.5 h-3.5 text-slate-400" />
              {desc}
            </span>
            <kbd className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#1a2238] border border-slate-200 dark:border-[#283354] font-mono text-[11px] text-indigo-500 dark:text-indigo-300">
              {keys}
            </kbd>
          </div>
        ))}
      </div>
    </ModalShell>
  );
};

export const CommandPaletteModal: React.FC = () => {
  const store = useStudioStore();
  const [query, setQuery] = useState('');

  const actions = [
    { label: 'Add New Table', hint: 'ERD', run: () => store.addTable() },
    { label: 'Auto-Layout ERD Canvas', hint: 'ERD', run: () => store.autoLayout() },
    { label: 'Sync ERD → Active Database', hint: 'DB', run: () => store.syncDb() },
    { label: 'Seed Realistic Sample Data', hint: 'DB', run: () => store.setActiveModal('seed') },
    { label: 'Switch Engine → PostgreSQL (PGlite)', hint: 'Engine', run: () => store.switchEngine('postgresql') },
    { label: 'Switch Engine → SQLite (sql.js)', hint: 'Engine', run: () => store.switchEngine('sqlite') },
    { label: 'Switch Engine → DuckDB WASM', hint: 'Engine', run: () => store.switchEngine('duckdb') },
    { label: 'Open SQL Playground', hint: 'Tab', run: () => store.setActiveTab('sql') },
    { label: 'Open Data Browser', hint: 'Tab', run: () => store.setActiveTab('data') },
    { label: 'Open Schema Linter', hint: 'Tab', run: () => store.setActiveTab('linter') },
    { label: 'Export Schema (SQL / Prisma / Drizzle / PNG)', hint: 'Modal', run: () => store.setActiveModal('export') },
    { label: 'Import Schema / SQLite / CSV', hint: 'Modal', run: () => store.setActiveModal('import') },
    { label: 'Open Version History', hint: 'Modal', run: () => store.setActiveModal('versions') },
    { label: 'Share & Collaborate', hint: 'Modal', run: () => store.setActiveModal('share') },
    { label: 'Projects Home', hint: 'Modal', run: () => store.setActiveModal('projects') },
    { label: 'Studio Settings', hint: 'Modal', run: () => store.setActiveModal('settings') },
    ...store.project.tables.map((t) => ({
      label: `Inspect table: ${t.name}`,
      hint: 'Table',
      run: () => {
        store.setSelectedTableId(t.id);
        store.setActiveTab('erd');
      },
    })),
    ...store.project.savedQueries.map((q) => ({
      label: `Open query: ${q.name}`,
      hint: q.category,
      run: () => store.selectSavedQuery(q.id),
    })),
  ];

  const q = query.trim().toLowerCase();
  const filtered = actions.filter(
    (a) => !q || a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q)
  );

  return (
    <div
      onClick={() => store.setActiveModal(null)}
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] bg-black/55 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-[#263152] bg-white dark:bg-[#111627] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200 dark:border-[#1f2842]">
          <Search className="w-4 h-4 text-indigo-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tables, queries, engines, or actions..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
          />
          <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#1c243d] text-slate-400">
            ESC
          </kbd>
        </div>
        <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
          {filtered.map((a, idx) => (
            <button
              key={idx}
              onClick={() => {
                store.setActiveModal(null);
                a.run();
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs text-left text-slate-700 dark:text-slate-200 hover:bg-indigo-500/15 hover:text-indigo-500 dark:hover:text-indigo-300 transition"
            >
              <span>{a.label}</span>
              <span className="text-[10px] font-mono text-slate-400">{a.hint}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
