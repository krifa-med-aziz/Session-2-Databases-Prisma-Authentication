# Client Teaching Notes — Visual Learning Dashboard

The frontend (`http://localhost:5173`) is a 3-panel teaching dashboard designed for live projection.

## Panel 1: Auth & JWT Decoder
- **Register / Login**: Register Alice (`alice@example.com`), then observe that `GET /users/me` returns `{ id, email, name, createdAt }` with **no `passwordHash`**.
- **Decoded JWT Box**: Shows the raw token split into **Header** and **Payload** (`userId`, `iat`, `exp`). Point out that anyone can base64-decode a JWT—it is **signed, not encrypted**.
- **401 Demo Buttons**:
  - Click **Call /users/me (No Token → 401)** to show `requireAuth` rejecting requests without an `Authorization: Bearer ...` header.
  - Click **Call /users/me (Bad Token → 401)** to show signature verification failing.

## Panel 2: Owner-Scoped Tasks & Cross-User Probe
- **Add Task**: Sends only `{ title }` in the request body—never `userId`. Point to the Request Inspector to prove it.
- **Two-User Isolation Demo**:
  1. Logged in as Alice, create a task (note its ID, e.g. `#1`).
  2. Click **Logout**, register/login as Bob (`bob@example.com`), and create a task (`#2`).
  3. Alice's task is invisible in Bob's list.
  4. Enter `1` in **Cross-User Isolation Probe** and click **GET /tasks/:id** → observe `404 Not Found` in the Inspector.

## Panel 3: Auth Flow Visualizer & Request Inspector
- **4-Step Pipeline**: Highlights green on `2xx`, or red at Step 3 (`Express requireAuth`) on `401` and Step 4 (`Prisma + PostgreSQL`) on `404`/`409`.
- **Backend Unavailable Banner**: Stop Express (`Ctrl+C`) and click **Check /health** to show the clear `Backend Unavailable` state.
