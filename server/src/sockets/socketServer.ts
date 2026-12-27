import type { Server as HttpServer } from 'node:http'
import { Server as SocketIOServer } from 'socket.io'
import { env } from '../config/env.js'
import {
  interviewEvents,
  toPublicInterviewEventPayload,
  type AvailabilityChangedPayload,
  type InterviewEventPayload,
  type PublicInterviewEventPayload,
} from '../events/interviewEvents.js'
import { initMeetingNamespace } from './meetingNamespace.js'

/**
 * Real-time sync. Broadcasts to every connected client on the `/calendar` namespace rather
 * than scoping to per-month rooms — this project targets a single business/calendar context
 * with a small number of concurrent viewers, not a high-traffic multi-tenant platform, so the
 * added complexity of room scoping isn't justified here.
 *
 * The database remains authoritative: clients treat every event purely as an invalidation
 * signal and re-fetch from the REST API rather than trusting the event payload as final
 * state — so duplicate or out-of-order events are safe by construction.
 */
export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: { origin: env.CLIENT_ORIGIN, credentials: true },
    // `cors` above only governs HTTP long-polling; a WebSocket upgrade is never subject to
    // CORS. Without this check any website could open a socket that carries a visitor's
    // session cookie (cross-site WebSocket hijacking) — the /meeting namespace authenticates
    // with that cookie. Requests without an Origin header (non-browser clients) cannot carry
    // a victim's cookies, so they are allowed, mirroring middleware/csrfProtection.ts.
    allowRequest: (req, callback) => {
      const origin = req.headers.origin
      callback(null, origin === undefined || origin === new URL(env.CLIENT_ORIGIN).origin)
    },
  })

  const calendarNamespace = io.of('/calendar')

  function broadcast(eventName: string, payload: PublicInterviewEventPayload | AvailabilityChangedPayload) {
    calendarNamespace.emit(eventName, payload)
  }

  interviewEvents.on('interview.created', (payload: InterviewEventPayload) =>
    broadcast('interview.created', toPublicInterviewEventPayload(payload)),
  )
  interviewEvents.on('interview.updated', (payload: InterviewEventPayload) =>
    broadcast('interview.updated', toPublicInterviewEventPayload(payload)),
  )
  interviewEvents.on('interview.cancelled', (payload: InterviewEventPayload) =>
    broadcast('interview.cancelled', toPublicInterviewEventPayload(payload)),
  )
  interviewEvents.on('availability.changed', (payload: AvailabilityChangedPayload) => broadcast('availability.changed', payload))

  initMeetingNamespace(io)

  return io
}
