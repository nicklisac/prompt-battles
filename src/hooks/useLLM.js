import { useState, useCallback } from 'react';

export function useLLM() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const callLLM = useCallback(async (endpoint, modelName, systemPrompt, userPrompt, apiKey, enableThinking, options = {}) => {
    setIsLoading(true);
    setError(null);

    const maxCompletionTokens = options?.maxCompletionTokens ?? options?.max_completion_tokens ?? 4000;
    const reasoningEffort = options?.reasoningEffort ?? options?.reasoning_effort;
    const apiFormat = options?.apiFormat ?? 'openai';
    const apiKeyInQuery = options?.apiKeyInQuery ?? false;

    try {
      // Normalize endpoint: strip trailing slash to avoid double-slash URLs
      const normalizedEndpoint = endpoint.replace(/\/+$/, '');

      let url, headers, body, response;

      if (apiFormat === 'anthropic') {
        // Anthropic uses /v1/messages, not /chat/completions
        url = `${normalizedEndpoint}/v1/messages`;
        headers = {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        };
        body = {
          model: modelName,
          system: systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
          max_tokens: maxCompletionTokens,
        };
      } else {
        // OpenAI-compatible format (default)
        url = `${normalizedEndpoint}/chat/completions`;

        // Some providers (Google) need API key as query param
        if (apiKeyInQuery && apiKey) {
          url += `?key=${encodeURIComponent(apiKey)}`;
        }

        headers = { 'Content-Type': 'application/json' };
        if (apiKey && !apiKeyInQuery) headers['Authorization'] = `Bearer ${apiKey}`;

        // Build messages array
        const messages = [];
        if (systemPrompt) {
          messages.push({ role: 'system', content: systemPrompt });
        }
        messages.push({ role: 'user', content: userPrompt });

        body = {
          model: modelName,
          messages,
          max_tokens: maxCompletionTokens,
          max_completion_tokens: maxCompletionTokens,
          temperature: 1,
        };

        if (enableThinking && reasoningEffort) {
          body.reasoning_effort = reasoningEffort;
        }
      }

      response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(300000),
      });

      if (!response.ok) {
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

      // Parse response based on API format
      let content;
      if (apiFormat === 'anthropic') {
        content = data.content?.[0]?.text?.trim();
      } else {
        const msg = data.choices?.[0]?.message;
        content = msg?.content?.trim();
      }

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
