import { api } from './api.js';

export const registerRequest = async ({ name, email, password }) => {
  const { data } = await api.post('/api/auth/register', { name, email, password });
  return data;
};

export const loginRequest = async ({ email, password }) => {
  const { data } = await api.post('/api/auth/login', { email, password });
  return data;
};

export const getMeRequest = async () => {
  const { data } = await api.get('/api/auth/me');
  return data;
};
