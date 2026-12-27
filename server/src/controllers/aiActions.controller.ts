import type { NextFunction, Request, Response } from 'express'
import { z } from 'zod'
import type { AiContext } from '../ai/aiContext.js'
import { confirmPendingAction, declinePendingAction } from '../ai/tools.js'
import { AppError } from '../middleware/errorHandler.js'
import { verifiedEmailOf } from '../middleware/userAuth.js'

const actionIdSchema = z.string().regex(/^[a-f0-9]{32}$/)
const guestBodySchema = z.object({ manageToken: z.string().min(1).optional() })

function parseActionId(req: Request): string {
  const parsed = actionIdSchema.safeParse(req.params.actionId)
  if (!parsed.success) throw new AppError('ACTION_NOT_FOUND', 'This action has expired or was already handled.', 404)
  return parsed.data
}

/** The AI context is rebuilt from the CURRENT session for every confirmation — never from
 * anything stored with the proposal — so authorization reflects the caller right now. */
const CONTEXT_RESOLVERS: Record<AiContext['mode'], (req: Request) => AiContext> = {
  user: (req) => ({
    mode: 'user',
    userId: req.user!.userId,
    email: req.user!.email,
    verifiedEmail: verifiedEmailOf(req.user!),
  }),
  recruiter: (req) => ({
    mode: 'recruiter',
    userId: req.recruiter!.userId,
    email: req.recruiter!.email,
    companyId: req.recruiter!.companyId,
  }),
  admin: (req) => ({ mode: 'admin', adminId: req.admin!.adminId }),
  guest: (req) => ({ mode: 'guest', manageToken: guestBodySchema.parse(req.body ?? {}).manageToken }),
}

export function createAiActionHandlers(mode: AiContext['mode']) {
  const resolveContext = CONTEXT_RESOLVERS[mode]
  return {
    confirm: async (req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await confirmPendingAction(parseActionId(req), resolveContext(req))
        res.status(200).json({ reply: result.reply, actions: result.action ? [result.action] : [], succeeded: result.succeeded })
      } catch (error) {
        next(error)
      }
    },
    decline: async (req: Request, res: Response, next: NextFunction) => {
      try {
        await declinePendingAction(parseActionId(req), resolveContext(req))
        res.status(200).json({ ok: true })
      } catch (error) {
        next(error)
      }
    },
  }
}
