import { useCallback, useEffect, useState } from 'react';
import { fetchHealth } from '../services/api.js';

export function useApiHealth() {
  const [health, setHealth] = useState(null);
  const [status, setStatus] = useState('checking');
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setStatus('checking');
    setError('');

    try {
      const data = await fetchHealth();
      setHealth(data);
      setStatus('connected');
    } catch (err) {
      setHealth(null);
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Unable to reach backend API.');
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { health, status, error, refresh };
}
