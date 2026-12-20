# Session 2: Databases, Prisma & Authentication

Complete, teachable workshop application built with **Express + TypeScript**, **PostgreSQL 16 (Docker)**, **Prisma 6**, **bcrypt**, **JWT (`jsonwebtoken`)**, and a **React + TypeScript + Vite** visual learning dashboard.

## Versions Used
- Node.js: `v26.5.0` (compatible with Node 20+)
- Express: `^4.21.2`
- TypeScript: `^5.7.2`
- Prisma / `@prisma/client`: `^6.19.3` (Prisma 6 chosen for classic `schema.prisma` + `DATABASE_URL` simplicity)
- `bcrypt`: `^6.0.0` (native prebuilt binaries verified on Windows + Node 26)
- `jsonwebtoken`: `^9.0.2`
- React: `^19.0.0` / Vite: `^6.0.5`

## Quick Start (Clean Checkout)

### 1. Install Dependencies
```bash
npm --prefix server install
npm --prefix client install
```

### 2. Configure Environment Variables
Copy `server/.env.example` to `server/.env`:
```bash
cp server/.env.example server/.env
```
`server/.env` defaults:
- `DATABASE_URL="postgresql://postgres:postgres@localhost:5432/workshop?schema=public"`
- `PORT=4000`
- `CLIENT_ORIGIN="http://localhost:5173"`
- `JWT_SECRET="workshop-dev-secret-change-me"` (never commit `.env` or use a weak secret in production)

### 3. Start PostgreSQL in Docker (Terminal 1 / Background)
```bash
docker run --name workshop-pg \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=workshop \
  -p 5432:5432 \
  -d postgres:16
```
Useful container commands:
- Status: `docker ps -a --filter name=workshop-pg`
- Logs: `docker logs -f workshop-pg`
- Stop / Start: `docker stop workshop-pg` / `docker start workshop-pg`
- Remove: `docker rm -f workshop-pg`

### 4. Apply Prisma Migrations
```bash
cd server
npx prisma migrate dev
```
Optional Prisma Studio (GUI table viewer):
```bash
cd server
npx prisma studio
```

### 5. Run Backend & Frontend (Separate Terminals)
- **Terminal 1 (Backend on `http://localhost:4000`)**:
  ```bash
  npm run dev:server
  ```
- **Terminal 2 (Frontend on `http://localhost:5173`)**:
  ```bash
  npm run dev:client
  ```

### 6. Run Automated Integration Tests
With PostgreSQL and the backend running on `http://localhost:4000`:
```bash
npm test
```

## Staged Git Tags for Live Teaching
- `stage-0`: In-memory Tasks array + React/Vite starter (demonstrates data loss on restart)
- `stage-3-prisma-tasks`: PostgreSQL + Prisma 6 Task CRUD (demonstrates persistence)
- `main`: Final Stage 10 (Users, bcrypt, JWT auth, `GET /users/me`, owner-scoped tasks, 3-panel learning UI)
