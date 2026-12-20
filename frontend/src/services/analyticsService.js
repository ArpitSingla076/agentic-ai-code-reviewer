import { api } from './api.js';

export const fetchAnalyticsOverview = async () => {
  const { data } = await api.get('/api/analytics/overview');
  return data.overview;
};

export const fetchSeverityAnalytics = async () => {
  const { data } = await api.get('/api/analytics/severity');
  return data;
};

export const fetchActivityAnalytics = async () => {
  const { data } = await api.get('/api/analytics/activity');
  return data.activity || [];
};
