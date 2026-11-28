import type { AuthUser, CommentItem, ProjectData } from '../types/studio';

const TOKEN_KEY = 'tupleloom_auth_token';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...options, headers });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body?.error || `HTTP ${res.status}`);
  }
  return body as T;
}

export const api = {
  // Auth
  async getAuthProviders() {
    return apiFetch<{ google: boolean; github: boolean }>('/api/auth/providers');
  },

  async register(email: string, password: string, fullName: string) {
    const res = await apiFetch<{ user: AuthUser; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, full_name: fullName }),
    });
    setAuthToken(res.token);
    return res.user;
  },

  async login(email: string, password: string) {
    const res = await apiFetch<{ user: AuthUser; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    return res.user;
  },

  async me() {
    const res = await apiFetch<{ user: AuthUser }>('/api/auth/me');
    return res.user;
  },

  logout() {
    setAuthToken(null);
  },

  // Projects
  async listProjects() {
    const res = await apiFetch<{
      projects: {
        id: string;
        name: string;
        description: string;
        share_token: string | null;
        is_public: boolean;
        updated_at: string;
        summary: { tables: number; columns: number; foreignKeys: number };
      }[];
    }>('/api/projects');
    return res.projects;
  },

  async saveCloudProject(project: ProjectData) {
    return apiFetch<{ id: string; name: string; updated_at: string }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        id: project.id,
        name: project.name,
        description: project.description,
        data: project,
      }),
    });
  },

  async getCloudProject(id: string) {
    const res = await apiFetch<{
      project: {
        id: string;
        name: string;
        description: string;
        share_token: string | null;
        is_public: boolean;
        data: ProjectData;
      };
    }>(`/api/projects/${encodeURIComponent(id)}`);
    return res.project;
  },

  async deleteCloudProject(id: string) {
    return apiFetch<{ deleted: boolean }>(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  // Share
  async toggleShare(projectId: string, isPublic: boolean) {
    return apiFetch<{ id: string; is_public: boolean; share_token: string }>(
      `/api/projects/${encodeURIComponent(projectId)}/share`,
      {
        method: 'POST',
        body: JSON.stringify({ is_public: isPublic }),
      }
    );
  },

  async getSharedProject(token: string) {
    const res = await apiFetch<{
      project: {
        id: string;
        name: string;
        description: string;
        owner_name: string;
        share_token: string;
        data: ProjectData;
      };
    }>(`/api/share/${encodeURIComponent(token)}`);
    return res.project;
  },

  // Comments
  async listComments(projectId: string) {
    const res = await apiFetch<{ comments: CommentItem[] }>(
      `/api/projects/${encodeURIComponent(projectId)}/comments`
    );
    return res.comments;
  },

  async createComment(projectId: string, scope: string, content: string) {
    const res = await apiFetch<{ comment: CommentItem }>(
      `/api/projects/${encodeURIComponent(projectId)}/comments`,
      {
        method: 'POST',
        body: JSON.stringify({ scope, content }),
      }
    );
    return res.comment;
  },

  async updateComment(projectId: string, commentId: string, patch: { resolved?: boolean; content?: string }) {
    const res = await apiFetch<{ comment: CommentItem }>(
      `/api/projects/${encodeURIComponent(projectId)}/comments/${encodeURIComponent(commentId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
    return res.comment;
  },

  async deleteComment(projectId: string, commentId: string) {
    return apiFetch<{ deleted: boolean }>(
      `/api/projects/${encodeURIComponent(projectId)}/comments/${encodeURIComponent(commentId)}`,
      {
        method: 'DELETE',
      }
    );
  },
};
