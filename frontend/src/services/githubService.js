import { api } from './api.js';

export const getGitHubStatus = async () => {
  const { data } = await api.get('/api/github/status');
  return data;
};

export const getGitHubConnectUrl = async () => {
  const { data } = await api.get('/api/github/connect');
  return data;
};

export const disconnectGitHub = async () => {
  const { data } = await api.post('/api/github/disconnect');
  return data;
};

export const fetchRepositories = async (search = '') => {
  const params = search.trim() ? { search: search.trim() } : {};
  const { data } = await api.get('/api/github/repositories', { params });
  return data;
};

export const fetchRepositoryPulls = async (repositoryId) => {
  const { data } = await api.get(`/api/github/repositories/${repositoryId}/pulls`);
  return data;
};

export const fetchPullRequestDetails = async (pullRequestId) => {
  const { data } = await api.get(`/api/github/pulls/${pullRequestId}`);
  return data;
};
