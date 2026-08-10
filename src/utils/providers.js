export const PROVIDERS = [
  {
    id: 'lm-studio',
    name: 'LM Studio',
    icon: '🏠',
    description: 'Local LLM server',
    defaultEndpoint: 'http://localhost:1234/v1',
    needsApiKey: false,
    corsNote: 'CORS enabled by default',
  },
  {
    id: 'ollama',
    name: 'Ollama',
    icon: '🐙',
    description: 'Local LLM server',
    defaultEndpoint: 'http://localhost:11434/v1',
    needsApiKey: false,
    corsNote: 'Set OLLAMA_ORIGINS="*" before starting',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    icon: '🤖',
    description: 'GPT-4, GPT-3.5, etc.',
    defaultEndpoint: 'https://api.openai.com/v1',
    needsApiKey: true,
    popularModels: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo'],
  },
  {
    id: 'together',
    name: 'Together AI',
    icon: '⚡',
    description: 'Fast cloud inference',
    defaultEndpoint: 'https://api.together.xyz/v1',
    needsApiKey: true,
    popularModels: ['meta-llama/Llama-3-70b-chat-hf', 'mistralai/Mixtral-8x7B-Instruct-v0.1'],
  },
  {
    id: 'groq',
    name: 'Groq',
    icon: '⚡',
    description: 'Ultra-fast inference',
    defaultEndpoint: 'https://api.groq.com/openai/v1',
    needsApiKey: true,
    popularModels: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768'],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    icon: '🌐',
    description: 'Multi-model gateway',
    defaultEndpoint: 'https://openrouter.ai/api/v1',
    needsApiKey: true,
    popularModels: ['anthropic/claude-3.5-sonnet', 'openai/gpt-4o', 'google/gemini-pro-1.5'],
  },
  {
    id: 'custom',
    name: 'Custom',
    icon: '⚙️',
    description: 'Any OpenAI-compatible endpoint',
    defaultEndpoint: '',
    needsApiKey: false,
  },
];

export function getProviderById(id) {
  return PROVIDERS.find(p => p.id === id) || PROVIDERS[0];
}
