import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import type { LanguageModel } from 'ai';

export const DEFAULT_MODEL = 'anthropic:claude-sonnet-5-5';

/** "anthropic:<model-id>" | "google:<model-id>" → AI SDK language model. */
export function resolveModel(spec: string = DEFAULT_MODEL, env: NodeJS.ProcessEnv = process.env): LanguageModel {
  const [provider, ...rest] = spec.split(':');
  const modelId = rest.join(':');
  if (!modelId) throw new Error(`QA_AGENT_MODEL must look like "anthropic:<model-id>", got "${spec}"`);

  switch (provider) {
    case 'anthropic': {
      if (!env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is not set (see .env.example)');
      return createAnthropic({ apiKey: env.ANTHROPIC_API_KEY })(modelId);
    }
    case 'google': {
      if (!env.GOOGLE_GENERATIVE_AI_API_KEY) throw new Error('GOOGLE_GENERATIVE_AI_API_KEY is not set (see .env.example)');
      return createGoogleGenerativeAI({ apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY })(modelId);
    }
    default:
      throw new Error(`Unknown provider "${provider}" (use anthropic or google)`);
  }
}