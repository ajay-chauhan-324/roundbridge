import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { createAiActionHandlers } from '../controllers/aiActions.controller.js'
import { postAiChat } from '../controllers/ai.controller.js'
import { createLegacyGuestGate } from '../middleware/legacyGuestGate.js'


// Each turn can trigger an upstream LLM call and a booking mutation — rate limited
// independently of the plain booking-creation limiter (Phase 13's abuse-prevention pass).
const aiChatRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
})

/** Anonymous guest AI — legacy, no client UI; disabled unless explicitly enabled. */
export function createAiRouter(options: { legacyGuestBookingEnabled: boolean }) {
  const aiRouter = Router()
  const gate = createLegacyGuestGate(options.legacyGuestBookingEnabled)
  const guestActions = createAiActionHandlers('guest')
  aiRouter.post('/chat', gate, aiChatRateLimit, postAiChat)
  aiRouter.post('/actions/:actionId/confirm', gate, aiChatRateLimit, guestActions.confirm)
  aiRouter.post('/actions/:actionId/decline', gate, aiChatRateLimit, guestActions.decline)
  return aiRouter
}
