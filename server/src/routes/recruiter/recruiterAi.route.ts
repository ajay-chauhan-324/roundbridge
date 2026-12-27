import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { createAiActionHandlers } from '../../controllers/aiActions.controller.js'
import { requireRecruiterAuth } from '../../middleware/recruiterAuth.js'
import { postRecruiterAiChat } from '../../controllers/recruiter/recruiterAi.controller.js'

export const recruiterAiRouter = Router()

const aiChatRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
})

recruiterAiRouter.use(requireRecruiterAuth)
recruiterAiRouter.post('/chat', aiChatRateLimit, postRecruiterAiChat)

const recruiterActions = createAiActionHandlers('recruiter')
recruiterAiRouter.post('/actions/:actionId/confirm', aiChatRateLimit, recruiterActions.confirm)
recruiterAiRouter.post('/actions/:actionId/decline', aiChatRateLimit, recruiterActions.decline)
