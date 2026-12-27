import { env } from '../../config/env.js'
import { OpenRouterProvider } from './openRouterProvider.js'
import type { AiProvider } from './types.js'
import { DailyRequestBudget, withBudget } from './budget.js'

export * from './types.js'
export { AiBudgetExceededError } from './budget.js'

// One budget per process, shared by chat and ATS scoring (see config/env.ts).
const dailyBudget = new DailyRequestBudget(env.AI_DAILY_REQUEST_LIMIT)

/**
 * Extensible by design (CLAUDE.md §26): adding Gemini/OpenAI/Ollama later means adding a
 * case here and a sibling provider file — nothing in ai/tools.ts, ai/conversation.service.ts,
 * or any booking/availability service changes.
 */
export function getAiProvider(): AiProvider {
  switch (env.AI_PROVIDER) {
    case 'openrouter':
      return withBudget(new OpenRouterProvider(), dailyBudget)
  }
}
