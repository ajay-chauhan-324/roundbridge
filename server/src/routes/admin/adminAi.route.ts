import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { createAiActionHandlers } from '../../controllers/aiActions.controller.js'
import { postAdminAiChat } from '../../controllers/admin/adminAi.controller.js'
import { requireAdminAuth } from '../../middleware/adminAuth.js'

export const adminAiRouter = Router()

// Matches every sibling AI chat route (ai.route.ts, userAi.route.ts, recruiterAi.route.ts) —
// this one was missing it, an inconsistent gap against upstream LLM cost abuse.
const aiChatRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
})

adminAiRouter.use(requireAdminAuth)
adminAiRouter.post('/chat', aiChatRateLimit, postAdminAiChat)

const adminActions = createAiActionHandlers('admin')
adminAiRouter.post('/actions/:actionId/confirm', aiChatRateLimit, adminActions.confirm)
adminAiRouter.post('/actions/:actionId/decline', aiChatRateLimit, adminActions.decline)
