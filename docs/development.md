# Development

## Requirements

- Node.js `^20.19.0` or `>=22.12.0` to run the app; **Node 22+ to run the server tests**
  (`node --test` glob patterns). Developed on Node 24; CI uses Node 22 and 24. npm 10+.
- MongoDB **4.4+** running as a replica set. MongoDB 7.0 or 8.0 is recommended.
- Optional: Docker with Compose v2, `mongosh`, an OpenRouter API key, SMTP credentials.

## Native setup

```bash
# MongoDB single-node replica set (from the repository root; data stays in .mongo-data/)
mkdir -p .mongo-data/db .mongo-data/logs
mongod --replSet rs0 --port 27018 --dbpath .mongo-data/db --bind_ip 127.0.0.1 \
  --logpath .mongo-data/logs/mongod.log --logappend --wiredTigerCacheSizeGB 0.25 --oplogSize 64
mongosh --port 27018 --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27018"}]})'  # once

# Server
cd server
cp .env.example .env    # set JWT_SECRET (node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")
npm ci
npm run dev             # http://localhost:4000, reloads on change

# Client (second terminal)
cd client
npm ci
npm run dev             # http://localhost:5173, proxies /api and /socket.io to :4000
```

Without SMTP, emails (including verification links) are printed to the server console in
development. Either copy the link from the console or set `EMAIL_VERIFICATION=optional` in
`server/.env` for local work.

`--wiredTigerCacheSizeGB 0.25` keeps MongoDB's memory small; machines with little free memory
have seen `mongod` exit with "out of memory" without it.

### Useful scripts

| Where | Command | Purpose |
|---|---|---|
| server | `npm run seed:dev` / `npm run seed:dev:remove` | Synthetic recruiters, jobs, candidates and applications (local databases only) |
| server | `npm run admin:create -- admin@example.com` | Legacy admin account (prints a generated password) |
| both | `npm run typecheck` / `npm run lint` / `npm run build` | Static checks and production build |

## Docker

`docker-compose.yml` runs MongoDB 8.0 (as a single-node replica set, initialized
automatically), the API and the client behind nginx:

```bash
cp server/.env.example server/.env   # set JWT_SECRET; Compose overrides MONGODB_URI and CLIENT_ORIGIN
docker compose up --build
# app: http://localhost:5173   api: http://localhost:4000
```

- nginx serves the built client and proxies `/api` and `/socket.io` to the API, so the browser
  sees one origin. The stack runs in `NODE_ENV=development` because it is plain HTTP;
  verification links appear in `docker compose logs api` when SMTP is not configured.
- Data persists in the named volumes `roundbridge-mongo-data` and `roundbridge-uploads`.
  `docker compose down` keeps them; only `docker compose down -v` deletes them.
- Each service has a health check and a memory limit; the API starts after MongoDB is healthy
  and the client after the API is healthy. The API runs `node` directly, so `SIGTERM` triggers
  its graceful shutdown.
- MongoDB is published on `127.0.0.1:27017`. The replica set advertises the host `mongo`, so
  connect from the host with `directConnection=true`
  (`mongodb://127.0.0.1:27017/booking_system?directConnection=true`).
- Backend tests in a container: `docker compose --profile test run --rm server-tests`.
- The images also work on their own: `server/Dockerfile` (targets `runtime` and `test`) and
  `client/Dockerfile` (build argument `VITE_API_URL` for split-origin hosting).

## Tests

### Server (`node:test`)

```bash
cd server
npm test
# another instance:
TEST_MONGODB_URI='mongodb://127.0.0.1:27019/booking_system_test?replicaSet=rs0' npm test
```

- Requires a local replica set. The guard in `src/test/testDatabase.ts` refuses non-local hosts
  and database names that do not end in `_test`.
- Tests run sequentially and share one database. Give new fixtures unique emails and time
  windows, and clean up only the documents your test created.
- AI tests use a scripted fake provider; no API key or network access is needed.

### Client (Vitest + Testing Library)

```bash
cd client
npm test              # run once
npm run test:watch    # watch mode
npm run test:coverage # with V8 coverage report in coverage/
```

Tests live next to the code as `*.test.ts(x)` and run in jsdom. `src/test/setup.ts` registers
Testing Library matchers; API calls are mocked with `vi.fn()`/`vi.spyOn(globalThis, 'fetch')`.

### End-to-end (Playwright)

```bash
cd client
npx playwright install chromium   # once
npm run test:e2e
```

The E2E suite builds the client, serves it with `vite preview` and mocks the API at the network
layer (`page.route`), so it needs no backend, database or AI key. It covers public pages,
branding, registration and login flows, and security-sensitive rendering.

### Real-backend E2E (optional, local only)

`npm run test:e2e:real` drives the production build against a real local API and database:
registration with email verification (the link is read from the server log), candidate and
recruiter workspaces with seeded data, role guards and CSRF rejection. It is not part of CI.

```bash
# 1. A disposable database seeded with synthetic data (local hosts only)
cd server
MONGODB_URI='mongodb://127.0.0.1:27018/booking_system_e2e?replicaSet=rs0' npm run seed:dev
npm run build
# 2. The API, from a directory without a .env file (keeps real API keys and SMTP out of the run)
cd /tmp && MONGODB_URI='mongodb://127.0.0.1:27018/booking_system_e2e?replicaSet=rs0' \
  NODE_ENV=development JWT_SECRET=<any 32+ characters> CLIENT_ORIGIN=http://127.0.0.1:4173 \
  node <repo>/server/dist/server.js > /tmp/roundbridge-e2e.log 2>&1 &
# 3. The tests (builds are served by vite preview on :4173)
cd <repo>/client && npm run build
E2E_SERVER_LOG=/tmp/roundbridge-e2e.log npm run test:e2e:real
```

Drop the `booking_system_e2e` database afterwards; it contains only synthetic data.

## Code style

- TypeScript strict mode on both projects; oxlint for linting.
- LF line endings (`.gitattributes`); two-space indentation; no semicolons in client code;
  match the surrounding style.
- Keep controllers thin and business logic in services; reuse existing hooks and components.
