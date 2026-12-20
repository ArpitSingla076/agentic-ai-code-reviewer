import { createGeminiProvider } from './geminiProvider.js';

let cachedProvider = null;

/**
 * Provider abstraction so another AI backend can be added later
 * without changing review orchestration services.
 */
export const getAiProvider = (providerName = 'gemini') => {
  if (cachedProvider && cachedProvider.name === providerName) {
    return cachedProvider;
  }

  switch (providerName) {
    case 'gemini':
      cachedProvider = createGeminiProvider();
      return cachedProvider;
    default:
      throw new Error(`Unsupported AI provider: ${providerName}`);
  }
};
