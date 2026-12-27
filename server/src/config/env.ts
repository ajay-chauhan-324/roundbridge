import 'dotenv/config'
import { z } from 'zod'

/**
 * Fail-fast environment validation. Every later phase (DB connection, AI
 * provider keys, JWT secrets) adds fields here rather than reading
 * process.env directly elsewhere in the codebase.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGIN: z.url().default('http://localhost:5173'),
  // Must point at a replica set (directly or via Atlas, which is a replica set by
  // default) — conflict-safe booking (CLAUDE.md §13) relies on multi-document
  // transactions, which a standalone mongod does not support.
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  // Number of reverse-proxy hops in front of this server (e.g. 1 behind a single load
  // balancer/nginx). Controls Express's `trust proxy` setting, which determines how many
  // X-Forwarded-For hops are trusted when deriving req.ip — used by express-rate-limit to
  // key limits per real client. Defaults to 0 (trust nothing, use the raw socket address) —
  // correct for local dev and direct exposure, but MUST be set to match the real deployment
  // topology in production, since trusting a hop that isn't actually there lets a client
  // spoof X-Forwarded-For to bypass rate limiting entirely.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
  // Signs BOTH session cookies (user_session and admin_session). Each token is bound to its
  // own auth system by audience + role + a database lookup (services/session.service.ts),
  // so sharing one secret does not let one system's token authenticate the other. Generate with:
  // node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),

  // 'required' (default): new accounts must verify their email before signing in, and
  // registration responses never reveal whether an email already has an account.
  // 'optional': legacy behavior — registration signs the user in immediately. Use only when no
  // SMTP provider is configured, since 'required' needs real email delivery in production.
  // In BOTH modes, records are only ever linked to an account by email once it is verified.
  EMAIL_VERIFICATION: z.enum(['required', 'optional']).default('required'),

  // The legacy anonymous booking endpoint (POST /api/v1/interviews) and anonymous guest AI
  // (/api/v1/ai/chat) have no client UI in the recruitment platform. Disabled by default
  // because they let anonymous callers send email and consume AI quota. Manage-link routes
  // (/api/v1/interviews/manage/:token) are unaffected by this flag.
  LEGACY_GUEST_BOOKING_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),

  // Process-wide ceiling on upstream AI provider calls per UTC day (chat turns and ATS
  // scoring combined) so one user cannot exhaust a shared quota or run up cost. 0 = no limit.
  AI_DAILY_REQUEST_LIMIT: z.coerce.number().int().min(0).default(500),

  // Optional (Phase 10). Without these, notifications log to the console instead of
  // sending real email — a deliberate credential-free default, not a missing feature.
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
  SMTP_FROM: z.string().min(1).optional(),

  // Phase 7 (AI conversation layer). Selects which provider adapter services/ai/providers
  // dispatches to — the booking/availability services never know this exists (CLAUDE.md
  // §16). Optional/undefined key means the AI endpoints respond 503 rather than the whole
  // server failing to boot, the same credential-free-default pattern used for SMTP.
  AI_PROVIDER: z.enum(['openrouter']).default('openrouter'),
  OPENROUTER_API_KEY: z.string().min(1).optional(),
  // A free-tier model with tool-calling support, verified against OpenRouter's live model
  // catalog at implementation time. Configurable because free-tier model availability
  // shifts over time — swap this without a code change if it's ever deprecated.
  OPENROUTER_MODEL: z.string().min(1).default('nvidia/nemotron-3-ultra-550b-a55b:free'),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  console.error('Invalid environment configuration:', z.treeifyError(parsed.error))
  process.exit(1)
}

export const env = parsed.data
