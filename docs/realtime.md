# Real-time: Socket.IO and WebRTC

Socket.IO is served by the API server (`server/src/sockets/`) at path `/socket.io`. Handshakes
that carry an `Origin` header other than `CLIENT_ORIGIN` are refused (`allowRequest`);
non-browser clients without an `Origin` header are allowed, and `/meeting` still requires a
valid session.

## `/calendar` namespace (public, broadcast only)

Carries invalidation signals so open pages refetch through the REST API. Events are emitted by
`socketServer.ts` from in-process interview domain events (`events/interviewEvents.ts`):
`interview.created`, `interview.updated`, `interview.cancelled`, and `availability.changed`
(`reason: "schedule" | "blocked_slot"`).

Payloads are deliberately minimal (`toPublicInterviewEventPayload`): interviews on a recruiter's
calendar are announced only as `{ id, scope: "recruiter" }`, never with their times, so the
public namespace does not reveal recruiters' busy hours. Legacy global-calendar interviews carry
`id`, `startAt`, `endAt` and `status`.

Clients use `useRealtimeInvalidation` (`client/src/hooks/`) to map events to TanStack Query
invalidations.

## `/meeting` namespace (authenticated)

Signaling for the 1:1 meeting room. The handshake authenticates the `user_session` cookie with
the same session service as the REST API. Joining a room re-checks that the user is the
candidate (by account or verified email) or the owning recruiter of the interview.

| Client → server | Server → client |
|---|---|
| `meeting:join { meetingId }` | `meeting:joined { role, status, participants }`, `meeting:error { message }` |
| `meeting:signal { data }` (SDP / ICE) | `meeting:signal { data, from }` |
| `meeting:chat { message }` | `meeting:chat { message, from, at }` |
| `meeting:raise-hand { raised }` | `meeting:raise-hand { from, raised }` |
| `meeting:leave`, disconnect | `meeting:peer-joined { role }`, `meeting:peer-left { role }` |

Meeting state (`not_started → waiting → in_progress → ended`) and participant join/leave times
are stored on the interview.

## WebRTC

`client/src/features/meetings/hooks/useMeetingRoom.ts` creates an `RTCPeerConnection` with a
public STUN server (`stun:stun.l.google.com:19302`). Media flows peer-to-peer; the server only
relays signaling. There is no TURN relay, so peers behind symmetric or restrictive NATs may not
connect. Adding TURN means extending `ICE_SERVERS` with credentials issued by your own TURN
service (see `ROADMAP.md`).

## Scaling note

Socket.IO uses the default in-memory adapter and domain events are in-process. Running more
than one server instance requires a shared adapter (for example Redis) and sticky sessions.
