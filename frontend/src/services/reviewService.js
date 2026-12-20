import { api } from './api.js';

export const startReview = async (pullRequestId, mode = 'multi_stage') => {
  const { data } = await api.post(
    '/api/reviews',
    { pullRequestId, mode },
    { timeout: 15000 }
  );
  return data;
};

export const fetchReviews = async () => {
  const { data } = await api.get('/api/reviews');
  return data;
};

export const fetchReviewById = async (reviewId) => {
  const { data } = await api.get(`/api/reviews/${reviewId}`);
  return data;
};

export const fetchReviewStatus = async (reviewId) => {
  const { data } = await api.get(`/api/reviews/${reviewId}/status`);
  return data;
};
