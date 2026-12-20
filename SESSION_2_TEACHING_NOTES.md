# Session 2 — Teaching Notes (Databases, Prisma & Authentication)

## Installed Versions & Prisma Note
- **Node.js**: `v26.5.0`
- **Prisma**: `6.19.3` (`prisma@^6`, `@prisma/client@^6`). We use Prisma 6 so `schema.prisma` holds `url = env("DATABASE_URL")` directly and `npx prisma migrate dev` / `new PrismaClient()` work without extra driver-adapter boilerplate.
- **bcrypt**: `^6.0.0` (native prebuilt binaries work on Windows + Node 26).

---

## Stage-by-Stage Guide

### Stage 0 — In-Memory Starter (`git checkout stage-0`)
- **Files**: `server/src/index.ts`, `client/src/App.tsx`
- **What to point at**: `const tasks: Task[] = []` in `server/src/index.ts`.
- **Live Demo**: Start server + client, create 2 tasks, press `Ctrl+C` on Express and restart `npm run dev:server`, refresh UI → tasks are gone.
- **Teaching point**: Process memory is temporary.

### Stage 1 — PostgreSQL in Docker
- **Command**:
  ```bash
  docker run --name workshop-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=workshop -p 5432:5432 -d postgres:16
  ```
- **Flags**: `--name` names the container; `-e` sets initial password/DB (local disposable workshop only!); `-p 5432:5432` maps host port to container Postgres; `-d` runs detached.
- **Inspect**: `docker ps`, `docker logs workshop-pg`, `docker stop workshop-pg`, `docker start workshop-pg`, `docker rm -f workshop-pg`.

### Stage 2 & 3 — Prisma 6 + Task CRUD (`git checkout stage-3-prisma-tasks`)
- **Files**: `server/prisma/schema.prisma`, `server/src/db.ts`, `server/src/index.ts`
- **Commands**:
  ```bash
  cd server
  npx prisma migrate dev --name init
  npx prisma studio
  ```
- **What to point at**:
  - `schema.prisma`: `Task` model (`id`, `title`, `done`, `createdAt`).
  - `db.ts`: One shared `PrismaClient` singleton (never one per request).
  - `index.ts`: `findMany`, `findUnique`, `create`, `update`, `delete`, plus `P2025` → HTTP `404`.
- **Checkpoint Prompts**:
  1. "What do you predict will happen after restarting Express?"
  2. "Which Prisma method performs this operation?"
  3. "Where can we see the persisted row?" (Prisma Studio)

### Stage 4 — User Model & One-to-Many Relation
- **Files**: `server/prisma/schema.prisma`
- **Commands**:
  ```bash
  cd server
  npx prisma migrate dev --name add-user-and-relation
  # If old unowned tasks exist in local dev DB:
  # npx prisma migrate reset
  ```
- **What to point at**: `User.email @unique`, `Task.userId`, `@relation(fields: [userId], references: [id])`. Explain primary key, unique constraint, foreign key, and that `migrate reset` destroys dev data (workshop DB only).

### Stage 5 — JWT Configuration
- **Files**: `server/.env`, `server/.env.example`, `server/src/auth.ts`
- **What to point at**: Fail-fast check at startup (`if (!rawSecret) throw new Error(...)`). Never hardcode secrets or expose them to `client/`.

### Stage 6 — `POST /auth/register`
- **Request**: `POST /auth/register` `{ "email": "alice@example.com", "name": "Alice", "password": "secret-password" }`
- **Responses**:
  - `201`: `{ "id": 1, "email": "alice@example.com", "name": "Alice", "createdAt": "..." }` (no `passwordHash`!)
  - `400`: `{ "error": "Valid email, name, and password (at least 6 characters) are required" }`
  - `409`: `{ "error": "Email already registered" }` (caught via Prisma `P2002`, no race condition)

### Stage 7 — `POST /auth/login`
- **Request**: `POST /auth/login` `{ "email": "alice@example.com", "password": "secret-password" }`
- **Responses**:
  - `200`: `{ "token": "eyJ..." }`
  - `401`: `{ "error": "Invalid email or password" }` (same for wrong password AND unknown email)
- **What to point at**: JWT has Header, Payload, Signature. It is **signed, not encrypted** — paste it into the UI's JWT Decoder!

### Stage 8 — Auth Middleware & `GET /users/me`
- **Files**: `server/src/auth.ts`, `server/src/index.ts`
- **Flow**: Read `Authorization: Bearer <token>` → `jwt.verify` → runtime check on `decoded.userId` → attach `req.userId` → `next()`.
- **Responses**: `401` if missing/bad/expired; `200` with user (no `passwordHash`).

### Stage 9 & 10 — Owner-Scoped Tasks & Response Hygiene (`git checkout main`)
- **Files**: `server/src/index.ts`
- **What to point at**:
  - `POST /tasks` uses `userId: req.userId!`, ignoring any `userId` in `req.body`.
  - `GET /tasks` filters `where: { userId: req.userId }`.
  - `GET/PATCH/DELETE /tasks/:id` scopes by both `id` and `userId`, returning `404` for another user's task.

---

## Common Errors & Fixes
| Symptom | Cause | Fix |
|---|---|---|
| `Missing required environment variable: JWT_SECRET` | `server/.env` missing or `JWT_SECRET` empty | Copy `server/.env.example` to `server/.env` |
| `Can't reach database server at localhost:5432` | Docker container not running | `docker start workshop-pg` |
| `P2025` on `PATCH`/`DELETE` | Task doesn't exist or belongs to another user | Mapped to `404 Task not found` |
| `401 Invalid or expired token` in UI | Token expired or tampered | Log in again; UI clears in-memory state |
