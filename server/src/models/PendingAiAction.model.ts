import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose'

export const PENDING_AI_ACTION_STATUSES = ['pending', 'confirmed', 'declined'] as const

/**
 * A consequential AI tool call (book, reschedule, cancel, change an application's status,
 * block time) that the model has PROPOSED but a human has not yet approved.
 *
 * The model can never execute these directly: ai/tools.ts records the validated, authorized
 * arguments here and returns a confirmation card to the UI. Only an explicit request from
 * the signed-in user (POST .../ai/actions/:actionId/confirm) executes it, re-checking
 * authorization at that moment. This is the defense against indirect prompt injection —
 * text a model reads (a candidate's headline, a resume quote) can at most produce a
 * proposal the user sees and rejects.
 *
 * `actionId` is 128 bits of randomness and `ownerKey` binds the proposal to the identity of
 * the conversation that created it, so a proposal cannot be confirmed by anyone else.
 */
const pendingAiActionSchema = new Schema(
  {
    actionId: { type: String, required: true, unique: true },
    ownerKey: { type: String, required: true },
    mode: { type: String, required: true },
    toolName: { type: String, required: true },
    args: { type: Schema.Types.Mixed, required: true },
    summary: { type: String, required: true, maxlength: 1000 },
    status: { type: String, enum: PENDING_AI_ACTION_STATUSES, required: true, default: 'pending' },
    expiresAt: { type: Date, required: true },
  },
  // minimize: false — tools with no arguments store `{}`, which Mongoose would otherwise drop.
  { timestamps: true, minimize: false },
)

// MongoDB removes documents once expiresAt passes (checked roughly once a minute); the
// confirm path also checks expiresAt itself, so correctness never depends on TTL timing.
pendingAiActionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export type PendingAiActionAttrs = InferSchemaType<typeof pendingAiActionSchema>
export type PendingAiActionDocument = HydratedDocument<PendingAiActionAttrs>
export const PendingAiActionModel = model('PendingAiAction', pendingAiActionSchema)
