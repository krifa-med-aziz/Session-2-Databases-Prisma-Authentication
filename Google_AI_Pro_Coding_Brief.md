# Google AI Pro — Coding Agent Brief
## Session 2: Databases, Prisma & Authentication

### Your role
Act as a senior Node.js, TypeScript, Express, PostgreSQL and Prisma engineer, and as a teaching assistant. Prepare a correct, minimal, teachable implementation for a backend workshop.

I will build and demonstrate this project live. The code must be staged, easy to explain, and initially include short teaching comments. Do not turn this into a large production architecture or refactor the project.

## 1. Goal and constraints

**There is no Session 1 codebase to continue. Build the complete workshop project from zero.** Do not assume that a repository, Express API, package.json, frontend or starter files already exist. First inspect the working directory. If it is empty, scaffold the project. If it contains files, inspect them and preserve anything relevant instead of overwriting it.

Create a complete, runnable educational application with:
- a backend API: Express + TypeScript;
- a database: PostgreSQL in Docker;
- database access: Prisma;
- password hashing: bcrypt;
- authentication: JWT;
- a visual frontend that lets students see and interact with the concepts.

By the end:
- Tasks persist in PostgreSQL instead of an in-memory array.
- Prisma is used as the ORM/database access layer.
- Users can register and log in.
- Passwords are stored as bcrypt hashes, never plain text.
- Login issues a signed JWT with an expiry.
- Middleware verifies Bearer tokens.
- `GET /users/me` returns the authenticated user.
- Tasks belong to users; users can only access their own tasks.
- Students can use the UI to register, log in, create tasks and observe that each account sees only its own tasks.
- The UI visually explains the request/authentication flow and displays useful API request/response feedback.

### Recommended project stack
- Backend: Node.js, Express and TypeScript.
- Database: PostgreSQL in Docker.
- ORM: Prisma.
- Password hashing: bcrypt (or bcryptjs only if native bcrypt is impractical in the target environment; explain the choice).
- JWT: jsonwebtoken.
- Frontend: React + TypeScript + Vite.
- Styling: simple responsive CSS or a lightweight styling solution already present in the environment. Do not add a large UI framework unless it materially reduces complexity.
- API communication: browser `fetch` or a small lightweight client.
- Local development: frontend and backend run as separate development processes.

Use a simple monorepo-style layout with a backend folder and a frontend folder, for example:
- `server/` — Express API, Prisma schema and migrations.
- `client/` — React/Vite visual interface.
- root README and, if useful, root scripts to start both processes.

This is a deliberate exception to the earlier “flat backend for Session 2” constraint: because the project is being created from zero and now includes a frontend, keep the **backend source itself flat and easy to teach** (for example, a small number of files in `server/src`, not a layered controllers/services architecture). Do not prematurely introduce the Session 3 refactoring lesson.

The session is concept-first. Keep implementation compact and avoid unrelated features.

## 2. Inspect the environment and scaffold from zero
1. Inspect the current working directory, available runtime versions and installed tools.
2. Do not expect Session 1 code. If there is no project, create the complete project structure and initialize both backend and frontend.
3. If files already exist, inspect them and preserve relevant work. Never blindly overwrite or delete user files.
4. Decide and document compatible Node.js, TypeScript, Express, React, Vite and Prisma versions.
5. Before implementation, show a short plan and the proposed file tree.
6. Create all required configuration files, scripts, source files, environment examples, Prisma schema and frontend.
7. Ensure a new developer can follow the README from an empty checkout to a running local workshop.
8. If a critical environment limitation prevents a required step, explain it and provide a practical alternative.

**Prisma version warning:** Prisma setup has changed across major versions. Follow the official documentation for the exact version selected. Do not copy commands or configuration from an older tutorial. State the selected version and use its documented setup consistently.

## 3. Teaching comments
Add concise comments at meaningful changes using these markers:

```ts
// TEACHING: We use PostgreSQL so tasks survive an Express restart.
// WHY: The old array existed only inside the Node.js process.
// DEMO: Create a task, restart Express, then request the task again.
```

Use comments to tell me what to point at and why the change matters. Avoid commenting every line. Put extended explanations in `SESSION_2_TEACHING_NOTES.md`.

At the end, create a separate cleanup checklist identifying:
- teaching-only comments to remove after rehearsal;
- comments worth keeping because they explain security-sensitive or non-obvious behavior.

Do not remove teaching comments from the only implementation copy.

## 4. Staged build

### Stage 0 — Create the starter project
- Scaffold the backend Express + TypeScript application from zero.
- Scaffold the frontend React + TypeScript + Vite application from zero.
- Add root scripts or clear instructions to run the backend and frontend in separate terminals.
- Implement a minimal in-memory Tasks API first, before adding PostgreSQL.
- Implement a minimal frontend that calls this API and can create/list tasks.
- Demonstrate the initial limitation: restart the backend and the in-memory tasks disappear.
- Commit or checkpoint this working baseline before introducing the database.

Teaching point: “We are building the application in small steps. First see the limitation, then add the database to solve it.”

### Stage 1 — PostgreSQL in Docker
Use this local workshop setup unless the project has a reason to adjust it:

```bash
docker run --name workshop-pg \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=workshop \
  -p 5432:5432 \
  -d postgres:16
```

Explain each flag and provide commands to inspect status/logs, stop/start and remove the container. Explain that the sample password is for a local disposable workshop only, not production.

- Put `DATABASE_URL` in `.env`.
- Ensure `.env` is ignored by Git.
- Add `.env.example` with placeholders only.
- Never commit actual credentials or secrets.

### Stage 2 — Prisma and first Task model
Initial model fields:
- `id`: integer primary key, auto-increment;
- `title`: string;
- `done`: boolean, default false;
- `createdAt`: DateTime, default now.

Create and apply the first migration using commands that match the installed Prisma version. Generate/use Prisma Client as required by that version. Open Prisma Studio and show the table.

Explain:
- Prisma schema describes the intended database structure.
- A migration is a versioned structural change.
- PostgreSQL stores the actual records.
- Prisma Client is the typed API the application uses.

### Stage 3 — Replace in-memory CRUD with Prisma
Use appropriate Prisma operations:
- list: `findMany`;
- read one: `findUnique` or equivalent suitable for the current endpoint;
- create: `create`;
- update: `update`;
- delete: `delete`.

Requirements:
- Make handlers async.
- Use one shared PrismaClient instance, not one per request.
- Handle errors clearly.
- Map Prisma `P2025` (record not found) to HTTP 404 where appropriate.
- Preserve existing API behavior/response shapes where possible.
- Demonstrate that tasks survive an Express restart.
- Inspect a created row in Prisma Studio.

Checkpoint prompts:
1. “What do you predict will happen after restarting Express?”
2. “Which Prisma method performs this operation?”
3. “Where can we see the persisted row?”

### Stage 4 — Add User and relationship
Add User fields:
- `id`;
- `email` with a unique constraint;
- `name`;
- `passwordHash`.

Add one-to-many relation:
- one User has many Tasks;
- one Task belongs to one User;
- `Task.userId` references `User.id`.

Create/apply a migration. Explain primary key, unique constraint, foreign key and one-to-many.

**Existing task data warning:** old tasks have no owner. The workshop source plan allows `prisma migrate reset` in development for this stage. Explain clearly that reset destroys development data, and only use it against a disposable local workshop database. If the existing project makes a safe backfill simple, describe it as an alternative, but keep the taught path simple.

### Stage 5 — JWT configuration
- Add `JWT_SECRET` to `.env`.
- Add a placeholder to `.env.example`.
- Fail fast at startup if the secret is missing or empty.
- Never hardcode a production secret or expose it to client code.

### Stage 6 — `POST /auth/register`
Flow:
1. Validate required input (email, password, name according to project conventions).
2. Hash password with bcrypt and an appropriate work factor.
3. Store `passwordHash`, never the plain password.
4. Return `201 Created`.
5. Return the created user without `passwordHash`.

Expected failures:
- Invalid input: `400`.
- Duplicate email: `409`.

Handle Prisma unique constraint errors deliberately (e.g. `P2002` where relevant); do not rely only on a pre-check that can race.

Teaching point: hashing is one-way. Login verifies a candidate password against the stored hash; it does not decrypt the hash.

### Stage 7 — `POST /auth/login`
Flow:
1. Accept email and password.
2. Find user by email.
3. Compare submitted password with stored `passwordHash` using bcrypt compare.
4. If valid, sign a JWT with an expiry.
5. Return `200` with `{ token }`.
6. Never return `passwordHash`.

Expected failure:
- Wrong password and unknown email must return the same `401` response so the endpoint does not reveal which email addresses exist.

JWT requirements:
- Use `jsonwebtoken`.
- Include user ID and expiry (use the library's standard expiry mechanism).
- Explain header, payload and signature.
- JWT is signed, not encrypted; payload is readable.
- Never place passwords, hashes, JWT secrets or other secrets in the payload.
- Keep signing secret server-side.
- Verify signature and expiry in middleware.
- Validate the decoded payload shape; avoid unsafe casts that bypass verification.

### Stage 8 — Auth middleware and `GET /users/me`
Middleware must:
1. Read `Authorization`.
2. Require `Bearer <token>`.
3. Extract token.
4. Verify signature and expiry with server-side `JWT_SECRET`.
5. Validate expected user ID claim.
6. Attach authenticated user ID to the Express request in a type-safe way.
7. Call `next()` only when valid.
8. Return `401` for missing, malformed, expired or invalid tokens.

`GET /users/me`:
- protected by middleware;
- retrieve user using the authenticated request ID;
- return `200` without `passwordHash`;
- return a suitable not-found response if the user no longer exists.

### Stage 9 — Link tasks to their owner
- Protect `/tasks` endpoints with auth middleware.
- When creating a task, set `userId` from the authenticated request identity.
- Never trust `userId` from the request body or query string.
- List only tasks where `userId` matches the authenticated user.
- Read/update/delete must also scope the operation to the authenticated user.
- Another user's task must behave as `404 Not Found`, as required by the workshop plan.
- Preserve existing API response shapes where possible.

Teaching demo:
1. Register User A and User B.
2. Log in as A and create a task.
3. Log in as B and create a task.
4. List as A: only A's task appears.
5. List as B: only B's task appears.
6. B tries to access/update/delete A's task: `404`.

Explain why a `userId` supplied by the client is not trusted: the caller could change it to impersonate another owner.

### Stage 10 — Response hygiene and errors
Expected behavior:
| Case | Result |
|---|---|
| Valid registration | 201; no passwordHash |
| Invalid registration | 400 |
| Duplicate email | 409 |
| Valid login | 200 with token |
| Wrong password | 401 |
| Unknown email | Same 401 as wrong password |
| Missing/bad/expired token | 401 |
| Valid `/users/me` | 200; no passwordHash |
| Missing record / Prisma P2025 | 404 where appropriate |
| Missing JWT_SECRET | fail at startup |
| User A lists tasks | only A's tasks |
| User B lists tasks | only B's tasks |
| B accesses A's task | 404 |

Do not leak stack traces, secrets, SQL details or database internals in public error responses.

## 5. Exact live demo sequence
Prepare the project so I can demonstrate this order:
1. Show the original in-memory array and restart Express: data disappears.
2. Start PostgreSQL in Docker.
3. Apply Prisma migration and open Prisma Studio.
4. Create a task through API; inspect it in Studio.
5. Restart Express; show the task still exists.
6. Register User A and User B.
7. Attempt duplicate registration; show 409.
8. Log in as A; show token response.
9. Call `/users/me` without token (401), then with valid Bearer token (200).
10. Create a task as A and a task as B.
11. List tasks as A, then B; show isolation.
12. Attempt to access another user's task; show 404.
13. Point out that responses never expose `passwordHash`.

## Frontend/backend integration requirements

- Backend API should use a clear local development port (for example `4000`) and frontend a separate Vite port (for example `5173`); document the actual selected ports.
- Configure CORS for the exact local frontend origin.
- Add a health endpoint such as `GET /health` for readiness checks.
- The frontend must call the real backend endpoints for registration, login, `/users/me` and task CRUD.
- Use one small API helper so the Authorization header is consistently attached to protected requests.
- Handle expired/invalid token responses by showing a useful message and clearing the in-memory authenticated state.
- Keep the frontend free of direct database access. It must never connect to PostgreSQL or Prisma directly.
- Add a clear “Backend unavailable” state if the API is not running.
- Include exact commands to start PostgreSQL, backend and frontend, and explain which terminal runs each command.

### End-to-end acceptance tests
Verify the following manually or with automated tests:
1. Start with an empty database and open the UI.
2. Register User A from the UI; confirm success and that no password hash appears.
3. Log in as A; confirm the auth flow visualizer updates.
4. Create a task; confirm it appears in the UI and PostgreSQL/Prisma Studio.
5. Restart only the backend; log in again if needed and confirm the task still exists.
6. Register/log in as User B; confirm B cannot see A's task.
7. Attempt a protected request without a token; confirm 401 appears in the request inspector.
8. Attempt to access another user's task through the API; confirm 404.
9. Confirm the frontend never sends `userId` as the owner when creating a task.
10. Confirm no secrets or password hashes are exposed in the browser UI or frontend build.

## 6. Deliverables
Create:
1. Complete from-zero project with backend and frontend.
2. Working visual learning dashboard described in Section 3.
3. `SESSION_2_TEACHING_NOTES.md` containing:
   - stage-by-stage explanation;
   - files changed;
   - exact commands for the versions actually installed;
   - API requests to send;
   - expected status codes and sample response shapes;
   - common errors and fixes;
   - what to point at while teaching.
4. `SESSION_2_CLEANUP_CHECKLIST.md` listing teaching-only comments to remove and security comments to retain.
5. `CLIENT_TEACHING_NOTES.md` explaining how to use the UI to teach each concept.
6. Concise README setup instructions from a clean checkout.
7. A final project tree and test report.

Do not claim tests passed unless you actually ran them. If the environment prevents running PostgreSQL or integration tests, say exactly what could not be verified.

## 7. Out of scope — do not implement
- Refresh tokens;
- OAuth / Google login;
- cookies or server-side sessions;
- password reset;
- RBAC;
- transactions;
- query tuning / indexing;
- project restructuring (Session 3);
- unrelated frontend or product features.

## 8. Final response from you
When finished, report:
- versions used and any Prisma-version caveats;
- complete project tree, clearly separating backend and frontend;
- files created and exact install, migration and run commands;
- how to start PostgreSQL, backend and frontend in separate terminals;
- endpoint list and test matrix results;
- UI panels/features implemented and the recommended way to project/use them;
- assumptions and unverified items;
- the recommended live-demo order from the initial in-memory demo through database persistence and two-user authentication isolation.

Prioritize correctness, minimal code, understandable teaching comments and consistency with the existing Session 1 project.
