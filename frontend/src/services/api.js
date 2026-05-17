import axios from 'axios';

const API = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  timeout: 30000,
});

// Attach token to every request
API.interceptors.request.use(config => {
  const token = localStorage.getItem('smartspend_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally
API.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('smartspend_token');
      localStorage.removeItem('smartspend_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// Auth
export const authAPI = {
  register: (data) => API.post('/auth/register', data),
  login: (data) => API.post('/auth/login', data),
  me: () => API.get('/auth/me'),
  updateProfile: (data) => API.put('/auth/profile', data),
};

// Transactions
export const transactionAPI = {
  getAll: (params) => API.get('/transactions', { params }),
  getSummary: (params) => API.get('/transactions/summary', { params }),
  create: (data) => API.post('/transactions', data),
  update: (id, data) => API.put(`/transactions/${id}`, data),
  delete: (id) => API.delete(`/transactions/${id}`),
  bulkDelete: (ids) => API.delete('/transactions/bulk/delete', { data: { ids } }),
};

// Budgets
export const budgetAPI = {
  getAll: (params) => API.get('/budgets', { params }),
  create: (data) => API.post('/budgets', data),
  delete: (id) => API.delete(`/budgets/${id}`),
};

// Insights
export const insightsAPI = {
  get: () => API.get('/insights'),
};

// Upload
export const uploadAPI = {
  uploadStatement: (file, bankName) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('bankName', bankName);
    return API.post('/upload/statement', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000, // 2 min for large files
    });
  },
  preview: (file, bankName) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('bankName', bankName);
    return API.post('/upload/preview', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    });
  }
};

export default API;
