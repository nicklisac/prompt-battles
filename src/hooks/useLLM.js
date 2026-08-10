import { useState, useCallback } from 'react';

export function useLLM() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const callLLM = useCallback(async (endpoint, modelName, systemPrompt, userPrompt, apiKey, enableThinking, options = {}) => {
    setIsLoading(true);
    setError(null);

    const maxCompletionTokens = options?.maxCompletionTokens ?? options?.max_completion_tokens ?? 4000;
    const reasoningEffort = options?.reasoningEffort ?? options?.reasoning_effort;

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

      // Build messages array - some servers don't support system messages
      const messages = [];
      if (systemPrompt) {
        messages.push({ role: 'system', content: systemPrompt });
      }
      messages.push({ role: 'user', content: userPrompt });

      const body = {
        model: modelName,
        messages,
        // Use both field names for compatibility - servers ignore what they don't need
        max_tokens: maxCompletionTokens,
        max_completion_tokens: maxCompletionTokens,
        temperature: 1,
      };

      // Only add reasoning fields if explicitly enabled AND a reasoning effort is set
      if (enableThinking && reasoningEffort) {
        body.reasoning_effort = reasoningEffort;
      }

      // Normalize endpoint: strip trailing slash to avoid double-slash URLs
      const normalizedEndpoint = endpoint.replace(/\/+$/, '');
      const url = `${normalizedEndpoint}/chat/completions`;

      console.log('[LLM] Request URL:', url);
      console.log('[LLM] Request body:', JSON.stringify(body, null, 2));

      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(300000),
      });

      if (!response.ok) {
        // Try to parse the server's error message for better diagnostics
        let errorMessage = `LLM error: ${response.status} ${response.statusText}`;
        try {
          const errorData = await response.json();
          if (errorData.error?.message) {
            errorMessage = errorData.error.message;
          } else if (errorData.error) {
            errorMessage = typeof errorData.error === 'string' ? errorData.error : JSON.stringify(errorData.error);
          }
        } catch {
          // If we can't parse the error response, use the status text
        }
        throw new Error(errorMessage);
      }

      const data = await response.json();
      const msg = data.choices?.[0]?.message;
      let content = msg?.content?.trim();
      if (!content) throw new Error('Empty response from model');

      // Clean up SVG output - remove markdown code fences
      if (content.startsWith('```')) {
        content = content.replace(/^```\\w*\\s*/i, '').replace(/\\s*```$/i, '');
      }

      setIsLoading(false);
      return content;
    } catch (err) {
      setIsLoading(false);
      setError(err.message);
      throw err;
    }
  }, []);

  return { callLLM, isLoading, error };
}
