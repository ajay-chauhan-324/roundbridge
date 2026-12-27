import { AiProviderError, type AiProvider } from './types.js'

/** Thrown when the process-wide daily AI request budget is exhausted. A subclass of
 * AiProviderError so every existing "AI unavailable" fallback (ATS scoring is best-effort,
 * chat returns a provider error) applies unchanged. */
export class AiBudgetExceededError extends AiProviderError {
  constructor(public readonly resetAt: Date) {
    super('The AI assistant has reached its daily usage limit.')
    this.name = 'AiBudgetExceededError'
  }
}

/**
 * Counts upstream provider calls per UTC day, in memory. This bounds how much shared quota
 * (or paid spend) any single user or script can consume per server instance; per-route rate
 * limits still apply on top. A multi-instance deployment would multiply the effective limit
 * by the instance count — acceptable for this project's single-instance deployment and
 * documented in docs/security.md.
 */
export class DailyRequestBudget {
  private day = ''
  private used = 0

  constructor(private readonly limit: number) {}

  private static utcDay(now: Date): string {
    return now.toISOString().slice(0, 10)
  }

  private static nextUtcMidnight(now: Date): Date {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1))
  }

  /** Reserves one request or throws AiBudgetExceededError. A limit of 0 disables the budget. */
  consume(now: Date = new Date()): void {
    if (this.limit === 0) return
    const today = DailyRequestBudget.utcDay(now)
    if (today !== this.day) {
      this.day = today
      this.used = 0
    }
    if (this.used >= this.limit) throw new AiBudgetExceededError(DailyRequestBudget.nextUtcMidnight(now))
    this.used += 1
  }
}

/** Wraps any provider so every complete() call first draws from the shared budget. */
export function withBudget(provider: AiProvider, budget: DailyRequestBudget): AiProvider {
  return {
    complete: (messages, tools) => {
      budget.consume()
      return provider.complete(messages, tools)
    },
  }
}
