const API_BASE_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;

export const getAuthToken = () => localStorage.getItem('pairmind_token');
export const setAuthToken = (token) => localStorage.setItem('pairmind_token', token);
export const removeAuthToken = () => {
  localStorage.removeItem('pairmind_token');
  localStorage.removeItem('pairmind_user');
};

export const getStoredUser = () => {
  try {
    const raw = localStorage.getItem('pairmind_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const setStoredUser = (user) => {
  localStorage.setItem('pairmind_user', JSON.stringify(user));
};

async function request(endpoint, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && !endpoint.includes('/auth/')) {
      removeAuthToken();
      window.dispatchEvent(new Event('pairmind_auth_expired'));
    }
    const error = new Error(data.error || data.message || `Request failed with status ${response.status}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const api = {
  // Auth
  register: (name, email, password) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) }),
  login: (email, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  getMe: () => request('/auth/me'),

  // Projects
  getProjects: () => request('/projects'),
  createProject: (name, description, language, maxParticipants = 10) =>
    request('/projects', {
      method: 'POST',
      body: JSON.stringify({
        name,
        description,
        language,
        max_participants: maxParticipants
      })
    }),
  getProject: (projectId) => request(`/projects/${projectId}`),
  deleteProject: (projectId) => request(`/projects/${projectId}`, { method: 'DELETE' }),

  // Files
  getProjectFiles: (projectId) => request(`/projects/${projectId}/files`),
  getFileContent: (projectId, filePath) =>
    request(`/projects/${projectId}/files/content?path=${encodeURIComponent(filePath)}`),
  createFile: (projectId, path, content = '') =>
    request(`/projects/${projectId}/files`, { method: 'POST', body: JSON.stringify({ path, content }) }),
  saveFileContent: (projectId, path, content) =>
    request(`/projects/${projectId}/files/content`, { method: 'POST', body: JSON.stringify({ path, content }) }),
  renameFile: (projectId, oldPath, newPath) =>
    request(`/projects/${projectId}/files/rename`, {
      method: 'PUT',
      body: JSON.stringify({ old_path: oldPath, new_path: newPath })
    }),
  deleteFile: (projectId, path) =>
    request(`/projects/${projectId}/files?path=${encodeURIComponent(path)}`, { method: 'DELETE' }),

  // Rooms & Participants
  joinRoom: (roomCode) =>
    request('/rooms/join', { method: 'POST', body: JSON.stringify({ room_code: roomCode }) }),
  getRoomDetails: (roomCode) => request(`/rooms/${roomCode}`),
  updateRoomCapacity: (roomCode, maxParticipants) =>
    request(`/rooms/${roomCode}/capacity`, {
      method: 'PUT',
      body: JSON.stringify({ max_participants: maxParticipants })
    }),
  getParticipants: (roomCode) => request(`/rooms/${roomCode}/participants`),
  updateParticipantRole: (roomCode, memberId, role) =>
    request(`/rooms/${roomCode}/participants/${memberId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role })
    }),
  updateParticipantPermissions: (roomCode, memberId, permissions) =>
    request(`/rooms/${roomCode}/participants/${memberId}/permissions`, {
      method: 'PUT',
      body: JSON.stringify({ permissions })
    }),
  removeParticipant: (roomCode, memberId) =>
    request(`/rooms/${roomCode}/participants/${memberId}`, { method: 'DELETE' }),

  // Chat
  getChatHistory: (roomCode) => request(`/chat/${roomCode}/messages`),

  // Code Execution
  runCode: (projectId, language, code, stdin = '') =>
    request('/code/run', {
      method: 'POST',
      body: JSON.stringify({ project_id: projectId, language, code, stdin })
    }),

  // Gemini AI Assistant
  getAIStatus: () => request('/ai/status'),
  debugCode: (projectId, { code, language, errorMessage = '', filePath = '', isSelection = false }) =>
    request('/ai/debug', {
      method: 'POST',
      body: JSON.stringify({
        project_id: projectId,
        code,
        language,
        error_message: errorMessage,
        file_path: filePath,
        is_selection: isSelection
      })
    }),
  improveCode: (projectId, { code, language, focusArea = '', filePath = '', isSelection = false }) =>
    request('/ai/improve', {
      method: 'POST',
      body: JSON.stringify({
        project_id: projectId,
        code,
        language,
        focus_area: focusArea,
        file_path: filePath,
        is_selection: isSelection
      })
    }),
  explainCode: (projectId, { code, language, mode = 'detailed', followUp = '', previousExplanation = null, filePath = '', isSelection = false }) =>
    request('/ai/explain', {
      method: 'POST',
      body: JSON.stringify({
        project_id: projectId,
        code,
        language,
        mode,
        follow_up: followUp,
        previous_explanation: previousExplanation,
        file_path: filePath,
        is_selection: isSelection
      })
    }),
  queryAI: (projectId, action, code, prompt = '', context = {}) =>
    request('/ai/query', {
      method: 'POST',
      body: JSON.stringify({ project_id: projectId, action, code, prompt, context })
    }),

  // GitHub Integration
  getGitHubStatus: () => request('/github/status'),
  connectGitHub: (token) => request('/github/connect', { method: 'POST', body: JSON.stringify({ token }) }),
  disconnectGitHub: () => request('/github/disconnect', { method: 'DELETE' }),
  getGitHubRepos: () => request('/github/repos'),
  createGitHubRepo: (name, description = '', isPrivate = false) =>
    request('/github/create-repo', {
      method: 'POST',
      body: JSON.stringify({ name, description, private: isPrivate })
    }),
  pushToGitHub: (projectId, repoFullName, commitMessage) =>
    request('/github/push', {
      method: 'POST',
      body: JSON.stringify({
        project_id: projectId,
        repo_full_name: repoFullName,
        commit_message: commitMessage
      })
    }),

  // Project Management: Tasks
  getTasks: (projectId, params = {}) => {
    const query = new URLSearchParams();
    if (params.status) query.append('status', params.status);
    if (params.priority) query.append('priority', params.priority);
    if (params.assignee_id) query.append('assignee_id', params.assignee_id);
    if (params.milestone_id) query.append('milestone_id', params.milestone_id);
    if (params.search) query.append('search', params.search);
    const qs = query.toString();
    return request(`/projects/${projectId}/tasks${qs ? `?${qs}` : ''}`);
  },
  createTask: (projectId, taskData) =>
    request(`/projects/${projectId}/tasks`, {
      method: 'POST',
      body: JSON.stringify(taskData)
    }),
  getTask: (taskId) => request(`/tasks/${taskId}`),
  updateTask: (taskId, taskData) =>
    request(`/tasks/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify(taskData)
    }),
  deleteTask: (taskId) => request(`/tasks/${taskId}`, { method: 'DELETE' }),
  updateTaskStatus: (taskId, status, orderIndex = null) =>
    request(`/tasks/${taskId}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, order_index: orderIndex })
    }),
  addTaskComment: (taskId, comment) =>
    request(`/tasks/${taskId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ comment })
    }),
  toggleTaskChecklist: (taskId, itemId, completed) =>
    request(`/tasks/${taskId}/checklist/toggle`, {
      method: 'POST',
      body: JSON.stringify({ item_id: itemId, completed })
    }),

  // Project Management: Milestones
  getMilestones: (projectId) => request(`/projects/${projectId}/milestones`),
  createMilestone: (projectId, milestoneData) =>
    request(`/projects/${projectId}/milestones`, {
      method: 'POST',
      body: JSON.stringify(milestoneData)
    }),
  updateMilestone: (milestoneId, milestoneData) =>
    request(`/milestones/${milestoneId}`, {
      method: 'PUT',
      body: JSON.stringify(milestoneData)
    }),
  deleteMilestone: (milestoneId) =>
    request(`/milestones/${milestoneId}`, { method: 'DELETE' }),

  // Project Activity Feed
  getProjectActivity: (projectId, limit = 50, eventType = null) => {
    const qs = new URLSearchParams({ limit });
    if (eventType) qs.append('event_type', eventType);
    return request(`/projects/${projectId}/activity?${qs.toString()}`);
  },

  // Team Analytics
  getProjectAnalytics: (projectId, range = 'all') =>
    request(`/projects/${projectId}/analytics?range=${encodeURIComponent(range)}`),

  // Documentation Generator
  getDocuments: (projectId) => request(`/projects/${projectId}/documents`),
  createDocument: (projectId, docData) =>
    request(`/projects/${projectId}/documents`, {
      method: 'POST',
      body: JSON.stringify(docData)
    }),
  getDocument: (documentId) => request(`/documents/${documentId}`),
  updateDocument: (documentId, docData) =>
    request(`/documents/${documentId}`, {
      method: 'PUT',
      body: JSON.stringify(docData)
    }),
  deleteDocument: (documentId) =>
    request(`/documents/${documentId}`, { method: 'DELETE' }),
  generateDocument: (projectId, docType, sourceFiles = [], customPrompt = '') =>
    request(`/projects/${projectId}/documents/generate`, {
      method: 'POST',
      body: JSON.stringify({
        document_type: docType,
        source_files: sourceFiles,
        custom_prompt: customPrompt
      })
    }),
  saveDocumentToProject: (documentId, filePath = '') =>
    request(`/documents/${documentId}/save-to-project`, {
      method: 'POST',
      body: JSON.stringify({ file_path: filePath })
    }),

  // User Profile & Own Works
  getUserWorks: () => request('/user/works'),
  updateUserProfile: (name, avatar) =>
    request('/user/profile', {
      method: 'PUT',
      body: JSON.stringify({ name, avatar })
    }),
  changeUserPassword: (currentPassword, newPassword) =>
    request('/user/password', {
      method: 'PUT',
      body: JSON.stringify({ current_password: currentPassword, new_password: newPassword })
    }),

  // Settings
  getSettings: () => request('/settings'),
  updateSettings: (settings) =>
    request('/settings', {
      method: 'PUT',
      body: JSON.stringify(settings)
    }),
  updateSingleSetting: (category, key, value) =>
    request(`/settings/${category}/${key}`, {
      method: 'PUT',
      body: JSON.stringify({ value })
    }),
  resetSettings: () => request('/settings/reset', { method: 'POST' }),
  exportSettings: () => request('/settings/export'),
  importSettings: (settingsData) =>
    request('/settings/import', {
      method: 'POST',
      body: JSON.stringify(settingsData)
    }),

  // Plugins & Extensions
  getPlugins: () => request('/plugins'),
  getPlugin: (pluginId) => request(`/plugins/${pluginId}`),
  installPlugin: (pluginId) =>
    request(`/plugins/${pluginId}/install`, { method: 'POST' }),
  uninstallPlugin: (pluginId) =>
    request(`/plugins/${pluginId}/uninstall`, { method: 'POST' }),
  togglePlugin: (pluginId, enabled) =>
    request(`/plugins/${pluginId}/toggle`, {
      method: 'PUT',
      body: JSON.stringify({ enabled })
    }),
  getPluginSettings: (pluginId) => request(`/plugins/${pluginId}/settings`),
  updatePluginSettings: (pluginId, settings) =>
    request(`/plugins/${pluginId}/settings`, {
      method: 'PUT',
      body: JSON.stringify({ settings })
    }),
  resetPluginSettings: (pluginId) =>
    request(`/plugins/${pluginId}/settings/reset`, { method: 'POST' }),
  formatCode: (code, language = 'python', options = {}) =>
    request('/plugins/format-code', {
      method: 'POST',
      body: JSON.stringify({ code, language, options })
    })
};
