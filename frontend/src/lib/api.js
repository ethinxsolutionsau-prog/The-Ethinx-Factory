import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API_BASE = `${BACKEND_URL}/api`;

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
  requestPasswordReset: (email) => api.post('/auth/password-reset-request', { email }),
  resetPassword: (data) => api.post('/auth/password-reset', data),
};

export const profileAPI = {
  update: (data) => api.put('/profile', data),
};

export const workflowsAPI = {
  list: () => api.get('/workflows'),
  get: (id) => api.get(`/workflows/${id}`),
  create: (data) => api.post('/workflows', data),
  update: (id, data) => api.put(`/workflows/${id}`, data),
  delete: (id) => api.delete(`/workflows/${id}`),
};

export const runsAPI = {
  list: (workflowId = null) => api.get('/runs', { params: workflowId ? { workflow_id: workflowId } : {} }),
  get: (id) => api.get(`/runs/${id}`),
  create: (workflowId) => api.post('/runs', { workflow_id: workflowId }),
};

export const settingsAPI = {
  get: () => api.get('/settings'),
  updateAPIKeys: (data) => api.put('/settings/api-keys', data),
  updatePreferences: (data) => api.put('/settings/preferences', data),
};

export const dashboardAPI = {
  get: () => api.get('/dashboard'),
};

export const promptTemplatesAPI = {
  list: () => api.get('/prompt-templates'),
  get: (id) => api.get(`/prompt-templates/${id}`),
  create: (data) => api.post('/prompt-templates', data),
  update: (id, data) => api.put(`/prompt-templates/${id}`, data),
  delete: (id) => api.delete(`/prompt-templates/${id}`),
};

export default api;
