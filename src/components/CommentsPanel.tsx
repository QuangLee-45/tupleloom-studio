import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  MessageSquare,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { useT } from '../i18n/translations';

export const CommentsPanel: React.FC = () => {
  const {
    project,
    selectedTableId,
    commentsOpen,
    setCommentsOpen,
    comments,
    postComment,
    toggleResolveComment,
    deleteComment,
    user,
    setActiveModal,
    settings,
    showToast,
  } = useStudioStore();
  const t = useT(settings.language);

  const [filter, setFilter] = useState<'open' | 'resolved' | 'all'>('open');
  const selectedTbl = project.tables.find((tb) => tb.id === selectedTableId);
  const [scope, setScope] = useState<string>(selectedTbl?.name || 'general');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!commentsOpen) return null;

  const filtered = comments.filter((c) => {
    if (filter === 'open') return !c.resolved;
    if (filter === 'resolved') return c.resolved;
    return true;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setActiveModal('auth');
      return;
    }
    if (!content.trim()) return;
    setSubmitting(true);
    try {
      await postComment(scope, content.trim());
      setContent('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to post comment', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <aside className="w-72 shrink-0 flex flex-col border-l border-slate-200 dark:border-[#1e263d] bg-slate-50 dark:bg-[#0d111e] overflow-hidden select-none">
      {/* Header */}
      <div className="h-11 px-3.5 flex items-center justify-between border-b border-slate-200 dark:border-[#1e263d]">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-white">
          <MessageSquare className="w-4 h-4 text-indigo-400" />
          <span>{t.comments}</span>
          <span className="text-[11px] font-mono text-slate-400">{comments.length}</span>
        </div>
        <button
          onClick={() => setCommentsOpen(false)}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-[#1c243d]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Filters */}
      <div className="px-3 py-2 flex items-center gap-1 border-b border-slate-200 dark:border-[#1a2236]">
        {(['open', 'resolved', 'all'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
              filter === tab
                ? 'bg-indigo-600/20 text-indigo-500 dark:text-indigo-300 border border-indigo-500/30'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {tab === 'open' ? t.open : tab === 'resolved' ? t.resolved : t.all}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {filtered.length === 0 ? (
          <div className="text-center text-xs text-slate-400 py-12">{t.noComments}</div>
        ) : (
          filtered.map((c) => (
            <div
              key={c.id}
              className={`p-2.5 rounded-xl border text-xs space-y-1.5 ${
                c.resolved
                  ? 'border-slate-200 dark:border-[#1b2236] bg-slate-100/60 dark:bg-[#111625]/60 opacity-75'
                  : 'border-slate-200 dark:border-[#242e4c] bg-white dark:bg-[#13192b]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                    style={{ backgroundColor: c.author_color || '#6366f1' }}
                  >
                    {c.author_name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {c.author_name}
                  </span>
                </div>
                <span className="px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400 font-mono text-[10px] shrink-0">
                  # {c.scope}
                </span>
              </div>

              <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed select-text">
                {c.content}
              </p>

              <div className="flex items-center justify-between pt-1 text-[10px] text-slate-400">
                <span>{new Date(c.created_at).toLocaleString()}</span>
                {user && (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => toggleResolveComment(c.id, !c.resolved)}
                      className="flex items-center gap-0.5 hover:text-emerald-400 transition"
                      title={c.resolved ? 'Reopen' : 'Mark resolved'}
                    >
                      {c.resolved ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Circle className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {user.id === c.author_id && (
                      <button
                        onClick={() => deleteComment(c.id)}
                        className="hover:text-rose-400 transition"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-slate-200 dark:border-[#1e263d] bg-white dark:bg-[#101525] space-y-2"
      >
        <select
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg text-xs font-mono bg-slate-50 dark:bg-[#151c30] border border-slate-200 dark:border-[#242e4c] text-slate-700 dark:text-slate-200"
        >
          <option value="general"># general</option>
          {project.tables.map((tb) => (
            <option key={tb.id} value={tb.name}>
              # {tb.name}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          <input
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onFocus={() => {
              if (!user) setActiveModal('auth');
            }}
            placeholder={user ? t.writeComment : t.signInToComment}
            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#151c30] border border-slate-200 dark:border-[#242e4c] text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={submitting}
            className="p-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition"
            title="Send comment"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </aside>
  );
};
