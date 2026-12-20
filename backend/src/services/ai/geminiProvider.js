import { GoogleGenAI } from '@google/genai';
import { env, getIntegrationReadiness } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { parseModelJson } from '../../utils/jsonParser.js';

const DEFAULT_TIMEOUT_MS = 35000;
const MAX_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 1200;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isRetryableError = (error) => {
  const status = error?.status ?? error?.statusCode;
  if ([429, 500, 502, 503, 504].includes(status)) return true;
  const msg = String(error?.message || '').toLowerCase();
  return (
    msg.includes('rate limit') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('temporarily unavailable') ||
    msg.includes('overloaded') ||
    msg.includes('fetch failed')
  );
};

const withTimeout = (promise, timeoutMs) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const timeoutErr = new Error(`AI request timed out after ${timeoutMs}ms.`);
      timeoutErr.code = 'AI_TIMEOUT';
      reject(timeoutErr);
    }, timeoutMs);

    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
  });

const mapGeminiError = (error) => {
  const status = error?.status ?? error?.statusCode;
  const message = String(error?.message || 'Gemini API request failed.');

  if (status === 429 || message.toLowerCase().includes('quota')) {
    return new AppError(
      'Gemini API rate limit or free-tier quota reached. Please wait and try again.',
      429,
      'AI_RATE_LIMITED'
    );
  }
  if (status === 401 || status === 403 || message.toLowerCase().includes('api key')) {
    return new AppError(
      'Gemini API key is invalid or unauthorized. Check GEMINI_API_KEY in backend/.env.',
      502,
      'AI_UNAUTHORIZED'
    );
  }
  if (status === 404 || message.toLowerCase().includes('not found')) {
    return new AppError(
      `Configured Gemini model "${env.geminiModel}" was not found or is unavailable for this API key.`,
      502,
      'AI_MODEL_UNAVAILABLE'
    );
  }
  if (error?.code === 'AI_TIMEOUT') {
    return new AppError(
      'Gemini AI request timed out. Try a smaller pull request or retry shortly.',
      504,
      'AI_TIMEOUT'
    );
  }
  return new AppError(message, 502, 'AI_PROVIDER_ERROR');
};

export const createGeminiProvider = () => {
  const assertConfigured = () => {
    if (!getIntegrationReadiness().gemini) {
      throw new AppError(
        'GEMINI_API_KEY is not configured. Add your Google AI Studio key to backend/.env.',
        503,
        'GEMINI_UNCONFIGURED'
      );
    }
  };

  let clientInstance = null;
  const getClient = () => {
    assertConfigured();
    if (!clientInstance) {
      clientInstance = new GoogleGenAI({ apiKey: env.geminiApiKey });
    }
    return clientInstance;
  };

  return {
    name: 'gemini',
    model: env.geminiModel,
    isConfigured: () => getIntegrationReadiness().gemini,

    async generateStructuredJson({
      systemInstruction,
      userPrompt,
      schema,
      temperature = 0.1,
      timeoutMs = DEFAULT_TIMEOUT_MS,
      maxRetries = MAX_RETRIES,
    }) {
      const client = getClient();
      let lastError = null;
      let attempts = 0;

      for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
        attempts += 1;
        try {
          const response = await withTimeout(
            client.models.generateContent({
              model: env.geminiModel,
              contents: userPrompt,
              config: {
                systemInstruction,
                responseMimeType: 'application/json',
                temperature,
              },
            }),
            timeoutMs
          );

          const rawText = response?.text;
          const parsed = parseModelJson(rawText);
          const validated = schema.safeParse(parsed);

          if (!validated.success) {
            const issueSummary = validated.error.issues
              .slice(0, 3)
              .map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`)
              .join('; ');
            const schemaErr = new Error(
              `AI response failed schema validation (${issueSummary}).`
            );
            schemaErr.code = 'AI_SCHEMA_INVALID';
            throw schemaErr;
          }

          const usage = response?.usageMetadata || {};
          return {
            data: validated.data,
            model: env.geminiModel,
            attempts,
            tokenUsage: {
              promptTokens: Number(usage.promptTokenCount || 0),
              completionTokens: Number(usage.candidatesTokenCount || 0),
              totalTokens: Number(usage.totalTokenCount || 0),
            },
          };
        } catch (error) {
          lastError = error;
          const canRetry =
            attempt < maxRetries &&
            (isRetryableError(error) ||
              error?.code === 'AI_SCHEMA_INVALID' ||
              String(error?.message || '').includes('malformed JSON'));

          if (!canRetry) break;
          await sleep(RETRY_BASE_DELAY_MS * (attempt + 1));
        }
      }

      if (lastError?.code === 'AI_SCHEMA_INVALID') {
        throw new AppError(lastError.message, 502, 'AI_SCHEMA_INVALID');
      }
      throw mapGeminiError(lastError);
    },
  };
};
