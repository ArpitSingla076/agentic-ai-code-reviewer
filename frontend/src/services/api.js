import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'aacr_auth_token';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const serverError = error.response?.data?.error;
    const message = serverError?.message || error.message || 'Request failed.';
    const wrapped = new Error(message);
    wrapped.code = serverError?.code;
    wrapped.status = error.response?.status;
    return Promise.reject(wrapped);
  }
);

export const fetchHealth = async () => {
  const { data } = await api.get('/api/health');
  return data;
};
