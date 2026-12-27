# Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Server exits: `JWT_SECRET` or `MONGODB_URI` invalid | Required variables missing or too short; see `server/.env.example`. |
| `Server at … reports maximum wire version 8, but this version of the Node.js Driver requires at least 9 (MongoDB 4.4)` | MongoDB 4.2 or older. Run MongoDB 4.4+ (7.0/8.0 recommended); see "Upgrading an existing local MongoDB 4.2 data directory" in [`database.md`](database.md). |
| Booking fails with a transaction or topology error | `MONGODB_URI` points at a standalone `mongod`. Start it with `--replSet rs0` and run `rs.initiate()` once. |
| `ReplicaSetNoPrimary` / server selection timeout | The replica set was never initiated, or `mongod` stopped. Check `rs.status()` and the log. |
| `mongod` exits with "out of memory" | Start it with `--wiredTigerCacheSizeGB 0.25 --oplogSize 64` and close memory-heavy programs. |
| `querySrv ECONNREFUSED` with an Atlas `mongodb+srv://` URI | DNS resolver issue on some networks. Verify with `nslookup -type=SRV _mongodb._tcp.<cluster-host>`; try another network or a local replica set. |
| Server tests refuse to start: "Refusing to run tests: TEST_MONGODB_URI must be a local database…" | `TEST_MONGODB_URI` must be a local host and a database name ending in `_test`. |
| Registration says "check your email" but no email arrives (local) | No SMTP configured: the link is printed in the server console. Or set `EMAIL_VERIFICATION=optional`. |
| Production startup warning about `EMAIL_VERIFICATION=required` | Configure `SMTP_*` or set `EMAIL_VERIFICATION=optional`; otherwise new accounts cannot be verified. |
| Login returns `EMAIL_NOT_VERIFIED` | The account was created with verification required; use "Send a new verification link". |
| `403 CSRF_REJECTED` | The request's `Origin`/`Referer` is not `CLIENT_ORIGIN`. Fix `CLIENT_ORIGIN` (exact scheme, host and port, no trailing slash). |
| CORS errors or logged out right after login on a deployed site | `CLIENT_ORIGIN` mismatch, or `NODE_ENV` is not `production` (cookies need `SameSite=None; Secure`). |
| `404` for every API call on a deployed client | The client was built without `VITE_API_URL`. |
| Deep links 404 on the static host | Configure an SPA fallback to `index.html` (`client/vercel.json` does this on Vercel). |
| Admins are signed out after upgrading | Expected once: admin sessions now require the new token audience. Sign in again. |
| AI replies "having trouble reaching its AI provider" | `OPENROUTER_API_KEY` missing or invalid, or a provider outage. Check the error `code`. |
| `AI_RATE_LIMITED` | The daily budget (`AI_DAILY_REQUEST_LIMIT`) or the OpenRouter free-tier quota is exhausted; wait for `resetAt` or raise the limit/add credits. |
| The assistant proposes an action but nothing happens | Consequential actions wait for the **Confirm** button. Proposals expire after 10 minutes; ask again. |
| "No interview currently ready to book" | The recruiter has not shortlisted the application, or the ready round is already scheduled. |
| A slot that looks free is unavailable | Check the recruiter's calendar: working hours, breaks, buffer, minimum notice and booking window all apply. |
| Upload rejected with `INVALID_FILE_CONTENT` | The file's bytes do not match its type (for example a renamed file). Export a real PDF or plain-text file. |
| Uploaded resumes disappear after a redeploy | Ephemeral disk; attach persistent storage (see [`deployment.md`](deployment.md#file-storage)). |
| No video from the other participant | Camera/microphone permission denied, or a restrictive NAT that STUN cannot traverse (no TURN relay configured). |
| Stray `**asterisks**` in AI replies | Some free models ignore the plain-text instruction; switch `OPENROUTER_MODEL`. |
