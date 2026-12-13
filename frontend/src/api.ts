const API_BASE_URL =
  process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

function getToken(): string | null {
  return localStorage.getItem('token') || sessionStorage.getItem('token');
}

function getRefreshToken(): string | null {
  return localStorage.getItem('refreshToken') || sessionStorage.getItem('refreshToken');
}

export function setTokens(
  tokens: {
    token?: string | null;
    refreshToken?: string | null;
  },
  rememberMe: boolean = true
) {
  const targetStorage = rememberMe ? localStorage : sessionStorage;
  const otherStorage = rememberMe ? sessionStorage : localStorage;

  if (tokens.token) {
    targetStorage.setItem('token', tokens.token);
    otherStorage.removeItem('token');
  } else if (tokens.token === null) {
    localStorage.removeItem('token');
    sessionStorage.removeItem('token');
  }

  if (tokens.refreshToken) {
    targetStorage.setItem('refreshToken', tokens.refreshToken);
    otherStorage.removeItem('refreshToken');
  } else if (tokens.refreshToken === null) {
    localStorage.removeItem('refreshToken');
    sessionStorage.removeItem('refreshToken');
  }
}

// Dla kompatybilności wstecznej
export function setToken(token: string | null) {
  setTokens({ token });
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    setTokens({ token: null, refreshToken: null });
    return null;
  }

  try {
    const refreshResponse = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });

    if (refreshResponse.ok) {
      const refreshData = await refreshResponse.json();
      const wasInLocalStorage = !!localStorage.getItem('refreshToken');
      setTokens(
        {
          token: refreshData.token,
          refreshToken: refreshData.refreshToken,
        },
        wasInLocalStorage
      );
      return refreshData.token as string;
    } else {
      setTokens({ token: null, refreshToken: null });
      window.dispatchEvent(new Event('auth:unauthorized'));
      return null;
    }
  } catch {
    setTokens({ token: null, refreshToken: null });
    window.dispatchEvent(new Event('auth:unauthorized'));
    return null;
  }
}

const noRefreshEndpoints = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/forgot-password',
  '/auth/reset-password',
];

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  let token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  // Jeśli token wygasł (401) i zapytanie dotyczy chronionego endpointu:
  if (response.status === 401 && !noRefreshEndpoints.includes(endpoint)) {
    if (!refreshPromise) {
      refreshPromise = refreshAccessToken().finally(() => {
        refreshPromise = null;
      });
    }

    const newToken = await refreshPromise;
    if (newToken) {
      headers['Authorization'] = `Bearer ${newToken}`;
      response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
      });
    }
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || 'Wystąpił błąd żądania');
  }

  return data as T;
}

export interface User {
  id: number;
  email: string;
  name: string;
  avatarUrl?: string | null;
}

export interface Tag {
  id: number;
  name: string;
  color: string;
  projectId: number;
  createdAt?: string;
  project?: {
    id: number;
    name: string;
  };
  _count?: {
    tasks?: number;
  };
}

export type ProjectRole = 'OWNER' | 'MEMBER' | 'VIEWER';

export interface ProjectMember {
  id: number;
  role: ProjectRole;
  createdAt: string;
  projectId: number;
  userId: number;
  user: {
    id: number;
    email: string;
    name: string;
    avatarUrl?: string | null;
  };
}

export type SprintStatus = 'PLANNED' | 'ACTIVE' | 'COMPLETED';

export interface SprintSummary {
  id: number;
  name: string;
  status: SprintStatus;
  startDate?: string | null;
  endDate?: string | null;
  projectId: number;
}

export interface SprintTaskItem {
  id: number;
  title: string;
  completed: boolean;
  priority: Priority;
  dueDate: string | null;
  projectId: number;
  assignedToId?: number | null;
  assignedTo?: {
    id: number;
    name: string;
    email: string;
    avatarUrl?: string | null;
  } | null;
}

export interface Sprint {
  id: number;
  name: string;
  goal: string | null;
  startDate: string | null;
  endDate: string | null;
  status: SprintStatus;
  createdAt: string;
  projectId: number;
  project?: {
    id: number;
    name: string;
  };
  tasks: SprintTaskItem[];
  stats: {
    totalTasks: number;
    completedTasks: number;
    activeTasks: number;
    completionRate: number;
  };
}

export interface Project {
  id: number;
  name: string;
  description: string | null;
  createdAt: string;
  userId: number;
  user?: {
    id: number;
    email: string;
    name: string;
  };
  members?: ProjectMember[];
  tags?: Tag[];
  sprints?: SprintSummary[];
  _count?: {
    tasks: number;
    members?: number;
  };
}

export type Priority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface Task {
  id: number;
  title: string;
  description: string | null;
  completed: boolean;
  priority: Priority;
  dueDate: string | null;
  createdAt: string;
  projectId: number;
  userId: number;
  assignedToId?: number | null;
  sprintId?: number | null;
  sprint?: {
    id: number;
    name: string;
    status: SprintStatus;
  } | null;
  tags?: Tag[];
  user?: {
    id: number;
    email: string;
    name: string;
    avatarUrl?: string | null;
  };
  assignedTo?: {
    id: number;
    email: string;
    name: string;
    avatarUrl?: string | null;
  } | null;
  project?: {
    id: number;
    name: string;
  };
  _count?: {
    comments: number;
    attachments?: number;
  };
}

export type ActivityAction =
  | 'TASK_CREATED'
  | 'TASK_UPDATED'
  | 'TASK_COMPLETED'
  | 'TASK_REOPENED'
  | 'TASK_ASSIGNED'
  | 'TASK_SPRINT_CHANGED'
  | 'COMMENT_ADDED'
  | 'ATTACHMENT_ADDED'
  | 'ATTACHMENT_DELETED';

export interface ActivityLogItem {
  id: number;
  action: ActivityAction;
  details: string;
  createdAt: string;
  projectId: number;
  taskId?: number | null;
  userId: number;
  user: {
    id: number;
    name: string;
    email: string;
    avatarUrl?: string | null;
  };
}

export interface TaskAttachment {
  id: number;
  filename: string;
  mimeType: string;
  size: number;
  createdAt: string;
  taskId: number;
  uploadedById: number;
  uploadedBy: {
    id: number;
    name: string;
    email: string;
    avatarUrl?: string | null;
  };
}

export interface TaskComment {
  id: number;
  content: string;
  createdAt: string;
  taskId: number;
  userId: number;
  user: {
    id: number;
    name: string;
    email: string;
    avatarUrl?: string | null;
  };
}

export interface TaskQueryParams {
  projectId?: number;
  completed?: boolean;
  priority?: Priority;
  assignedToId?: number;
  assignedToMe?: boolean;
  tagId?: number;
  sprintId?: number | 'none';
  search?: string;
  sortBy?: 'createdAt' | 'dueDate' | 'title' | 'priority';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface SearchResults {
  tasks: Task[];
  projects: Project[];
  tags: Tag[];
}

export type NotificationType =
  | 'TASK_ASSIGNED'
  | 'TASK_COMMENT'
  | 'PROJECT_INVITATION'
  | 'STATUS_CHANGED';

export interface Notification {
  id: number;
  userId: number;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  link?: string | null;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const api = {
  auth: {
    register: (body: { name: string; email: string; password: string }) =>
      request<{ user: User; token: string; refreshToken: string }>(
        '/auth/register',
        {
          method: 'POST',
          body: JSON.stringify(body),
        }
      ),
    login: (body: { email: string; password: string }) =>
      request<{ user: User; token: string; refreshToken: string }>(
        '/auth/login',
        {
          method: 'POST',
          body: JSON.stringify(body),
        }
      ),
    me: () => request<{ user: User }>('/auth/me'),
    updateProfile: (body: { name?: string; avatarUrl?: string | null }) =>
      request<{ user: User }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    changePassword: (body: { currentPassword: string; newPassword: string }) =>
      request<{ message: string }>('/auth/change-password', {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    forgotPassword: (body: { email: string }) =>
      request<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    resetPassword: (body: { token: string; password: string }) =>
      request<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    logout: () => {
      const refreshToken = getRefreshToken();
      return request<{ message: string }>('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
    },
  },
  projects: {
    getAll: () => request<Project[]>('/projects'),
    getById: (id: number) => request<Project>(`/projects/${id}`),
    create: (body: { name: string; description?: string }) =>
      request<Project>('/projects', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (id: number, body: { name?: string; description?: string | null }) =>
      request<Project>(`/projects/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    delete: (id: number) =>
      request<{ message: string }>(`/projects/${id}`, {
        method: 'DELETE',
      }),
    getMembers: (id: number) =>
      request<ProjectMember[]>(`/projects/${id}/members`),
    addMember: (id: number, body: { email?: string; userId?: number; role?: ProjectRole }) =>
      request<ProjectMember>(`/projects/${id}/members`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    removeMember: (projectId: number, userId: number) =>
      request<{ message: string }>(`/projects/${projectId}/members/${userId}`, {
        method: 'DELETE',
      }),
    getTags: (projectId: number) =>
      request<Tag[]>(`/projects/${projectId}/tags`),
    createTag: (projectId: number, body: { name: string; color?: string }) =>
      request<Tag>(`/projects/${projectId}/tags`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    updateTag: (projectId: number, tagId: number, body: { name?: string; color?: string }) =>
      request<Tag>(`/projects/${projectId}/tags/${tagId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    deleteTag: (projectId: number, tagId: number) =>
      request<{ message: string }>(`/projects/${projectId}/tags/${tagId}`, {
        method: 'DELETE',
      }),
  },
  tasks: {
    getAll: async (params?: TaskQueryParams) => {
      const query = new URLSearchParams();
      if (params?.projectId) {
        query.append('projectId', params.projectId.toString());
      }
      if (params?.completed !== undefined) {
        query.append('completed', params.completed.toString());
      }
      if (params?.priority) {
        query.append('priority', params.priority);
      }
      if (params?.assignedToId) {
        query.append('assignedToId', params.assignedToId.toString());
      }
      if (params?.assignedToMe !== undefined) {
        query.append('assignedToMe', params.assignedToMe.toString());
      }
      if (params?.tagId) {
        query.append('tagId', params.tagId.toString());
      }
      if (params?.sprintId !== undefined) {
        query.append('sprintId', params.sprintId.toString());
      }
      if (params?.search) {
        query.append('search', params.search);
      }
      if (params?.sortBy) {
        query.append('sortBy', params.sortBy);
      }
      if (params?.sortOrder) {
        query.append('sortOrder', params.sortOrder);
      }
      if (params?.page !== undefined) {
        query.append('page', params.page.toString());
      }
      if (params?.limit !== undefined) {
        query.append('limit', params.limit.toString());
      }
      const qs = query.toString();
      const res = await request<PaginatedResponse<Task> | Task[]>(`/tasks${qs ? `?${qs}` : ''}`);
      if (Array.isArray(res)) {
        return {
          items: res,
          total: res.length,
          page: 1,
          limit: res.length,
          totalPages: 1,
        };
      }
      return res;
    },
    getById: (id: number) => request<Task>(`/tasks/${id}`),
    create: (body: {
      title: string;
      description?: string;
      priority?: Priority;
      dueDate?: string | null;
      projectId: number;
      assignedToId?: number | null;
      sprintId?: number | null;
      tagIds?: number[];
    }) =>
      request<Task>('/tasks', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (
      id: number,
      body: {
        title?: string;
        description?: string | null;
        completed?: boolean;
        priority?: Priority;
        dueDate?: string | null;
        projectId?: number;
        assignedToId?: number | null;
        sprintId?: number | null;
        tagIds?: number[];
      }
    ) =>
      request<Task>(`/tasks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    delete: (id: number) =>
      request<{ message: string }>(`/tasks/${id}`, {
        method: 'DELETE',
      }),
    getComments: (taskId: number) =>
      request<TaskComment[]>(`/tasks/${taskId}/comments`),
    addComment: (taskId: number, body: { content: string }) =>
      request<TaskComment>(`/tasks/${taskId}/comments`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    deleteComment: (taskId: number, commentId: number) =>
      request<{ message: string }>(`/tasks/${taskId}/comments/${commentId}`, {
        method: 'DELETE',
      }),
    getActivity: (taskId: number) =>
      request<ActivityLogItem[]>(`/tasks/${taskId}/activity`),
    getAttachments: (taskId: number) =>
      request<TaskAttachment[]>(`/tasks/${taskId}/attachments`),
    uploadAttachment: (
      taskId: number,
      body: { filename: string; mimeType: string; contentBase64: string }
    ) =>
      request<TaskAttachment>(`/tasks/${taskId}/attachments`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    downloadAttachment: async (taskId: number, attachmentId: number, filename: string) => {
      const token = getToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(
        `${API_BASE_URL}/tasks/${taskId}/attachments/${attachmentId}/download`,
        { headers }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Nie udało się pobrać załącznika');
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    },
    deleteAttachment: (taskId: number, attachmentId: number) =>
      request<{ message: string }>(`/tasks/${taskId}/attachments/${attachmentId}`, {
        method: 'DELETE',
      }),
  },
  search: (query: string) =>
    request<SearchResults>(`/search?q=${encodeURIComponent(query)}`),
  notifications: {
    getAll: async (params?: { unreadOnly?: boolean; limit?: number }) => {
      const query = new URLSearchParams();
      if (params?.unreadOnly !== undefined) query.append('unreadOnly', params.unreadOnly.toString());
      if (params?.limit !== undefined) query.append('limit', params.limit.toString());
      const qs = query.toString();
      return request<{ items: Notification[]; unreadCount: number }>(`/notifications${qs ? `?${qs}` : ''}`);
    },
    markAsRead: (id: number) =>
      request<Notification>(`/notifications/${id}/read`, { method: 'PATCH' }),
    markAllAsRead: () =>
      request<{ updatedCount: number }>('/notifications/read-all', { method: 'PATCH' }),
    delete: (id: number) =>
      request<{ message: string }>(`/notifications/${id}`, { method: 'DELETE' }),
  },
  users: {
    getAll: (params?: { search?: string; limit?: number }) => {
      const query = new URLSearchParams();
      if (params?.search) query.append('search', params.search);
      if (params?.limit) query.append('limit', params.limit.toString());
      const qs = query.toString();
      return request<User[]>(`/users${qs ? `?${qs}` : ''}`);
    },
  },
  sprints: {
    getAll: (params?: { projectId?: number; status?: SprintStatus }) => {
      const query = new URLSearchParams();
      if (params?.projectId) query.append('projectId', params.projectId.toString());
      if (params?.status) query.append('status', params.status);
      const qs = query.toString();
      return request<Sprint[]>(`/sprints${qs ? `?${qs}` : ''}`);
    },
    getByProject: (projectId: number) =>
      request<Sprint[]>(`/projects/${projectId}/sprints`),
    create: (
      projectId: number,
      body: {
        name: string;
        goal?: string | null;
        startDate?: string | null;
        endDate?: string | null;
        status?: SprintStatus;
      }
    ) =>
      request<Sprint>(`/projects/${projectId}/sprints`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (
      projectId: number,
      sprintId: number,
      body: {
        name?: string;
        goal?: string | null;
        startDate?: string | null;
        endDate?: string | null;
        status?: SprintStatus;
        moveIncompleteToBacklog?: boolean;
      }
    ) =>
      request<Sprint>(`/projects/${projectId}/sprints/${sprintId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    delete: (projectId: number, sprintId: number) =>
      request<{ message: string }>(`/projects/${projectId}/sprints/${sprintId}`, {
        method: 'DELETE',
      }),
  },
};

export function createEventSource(): EventSource | null {
  const token = getToken();
  if (!token) return null;
  return new EventSource(`${API_BASE_URL}/events?token=${encodeURIComponent(token)}`);
}
