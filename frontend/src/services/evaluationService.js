import { api } from './api.js';

export const fetchEvaluationDataset = async () => {
  const { data } = await api.get('/api/evaluation/dataset');
  return data.cases || [];
};

export const fetchEvaluationResults = async () => {
  const { data } = await api.get('/api/evaluation/results');
  return data.runs || [];
};

export const runEvaluationBenchmark = async (caseLimit = 2) => {
  // Running multiple Gemini calls sequentially can take 30–180s depending on case count.
  const { data } = await api.post(
    '/api/evaluation/run',
    { caseLimit },
    { timeout: 180000 }
  );
  return data.run;
};
