import { useState, useCallback, useEffect } from 'react';

const STORAGE_KEY = 'pb_saved_configs';

export function useSavedConfigs() {
  const [configs, setConfigs] = useState([]);
  const [loadingModels, setLoadingModels] = useState(null); // provider id being fetched
  const [models, setModels] = useState({}); // provider id -> model list

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setConfigs(JSON.parse(saved));
    } catch { /* ignore */ }
  }, []);

  const saveConfig = useCallback((config) => {
    // config: { id, name, providerId, endpoint, apiKey, modelName, maxTokens, reasoningEffort, enableThinking }
    setConfigs(prev => {
      const filtered = prev.filter(c => c.id !== config.id);
      const updated = [config, ...filtered];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const deleteConfig = useCallback((id) => {
    setConfigs(prev => {
      const updated = prev.filter(c => c.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const fetchModels = useCallback(async (endpoint, apiKey) => {
    if (!endpoint) return [];
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
      
      const normalizedEndpoint = endpoint.replace(/\/+$/, '');
      const url = `${normalizedEndpoint}/models`;
      
      const response = await fetch(url, { method: 'GET', headers });
      if (!response.ok) return [];
      
      const data = await response.json();
      return data.data?.map(m => m.id || m).filter(Boolean) || [];
    } catch {
      return [];
    }
  }, []);

  return { configs, saveConfig, deleteConfig, fetchModels, loadingModels, models };
}
