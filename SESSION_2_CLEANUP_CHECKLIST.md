# Session 2 — Comment Cleanup Checklist

## Teaching-Only Comments (Safe to Remove After Rehearsal)
- `server/src/index.ts` (Stage 0 tag): `// TEACHING: Stage 0 stores tasks in a plain JavaScript array in memory.` and `// DEMO:` comments.
- `server/src/index.ts` (`main`):
  - `// TEACHING: Final Stage 10 server with PostgreSQL, Prisma, bcrypt, JWT auth, and per-user task isolation.`
  - `// TEACHING: bcrypt is one-way hashing. Never store the plain password.`
- `server/prisma/schema.prisma`:
  - `// TEACHING: Stage 4 introduces User and a one-to-many relation to Task.`
- `client/src/App.tsx`:
  - `// TEACHING: JWT lives in React memory only. Refreshing the page clears it.`
  - `// TEACHING: Notice we ONLY send { title }, never userId. The server reads userId from the JWT.`

## Security & Non-Obvious Comments (Keep)
- `server/src/db.ts`: `// TEACHING: Create ONE shared PrismaClient instance...` (prevents connection pool exhaustion).
- `server/src/auth.ts`:
  - Fail-fast `JWT_SECRET` check comment (explains why missing secret must crash startup).
  - `jwt.sign` payload comment (reminds devs never to put secrets/hashes in JWT payload).
  - Runtime `decoded.userId` validation comment (explains why we avoid unsafe `as` casts).
- `server/src/index.ts`:
  - `P2002` catch comment in `/auth/register` (explains race-condition-free duplicate email handling).
  - Identical `401` comment in `/auth/login` (explains preventing email enumeration).
  - `req.userId` scoping comments in `/tasks` (explains preventing IDOR / cross-user access).
