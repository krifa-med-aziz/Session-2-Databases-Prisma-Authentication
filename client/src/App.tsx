import { FormEvent, useEffect, useState } from 'react';
import { API_URL, apiRequest, type HttpLog } from './api';

interface User {
  id: number;
  email: string;
  name: string;
  createdAt: string;
}

interface Task {
  id: number;
  title: string;
  done: boolean;
  createdAt: string;
  userId: number;
}

interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
}

function decodeJwtParts(token: string): DecodedJwt | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const decodeBase64Url = (segment: string) => {
      const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
      const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
      return JSON.parse(atob(padded)) as Record<string, unknown>;
    };
    return {
      header: decodeBase64Url(parts[0]),
      payload: decodeBase64Url(parts[1]),
      signature: parts[2],
    };
  } catch {
    return null;
  }
}

export default function App() {
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');

  // TEACHING: JWT lives in React memory only. Refreshing the page clears it.
  const [token, setToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authBanner, setAuthBanner] = useState<string | null>(null);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [taskTitle, setTaskTitle] = useState('');
  const [probeTaskId, setProbeTaskId] = useState('');
  const [logs, setLogs] = useState<HttpLog[]>([]);

  function pushLog(log: HttpLog) {
    setLogs((prev) => [log, ...prev.slice(0, 19)]);
  }

  function clearSession(reason?: string) {
    setToken(null);
    setCurrentUser(null);
    setTasks([]);
    if (reason) {
      setAuthBanner(reason);
    }
  }

  async function checkHealth() {
    const res = await apiRequest<{ ok: boolean }>('GET', '/health');
    pushLog(res.log);
    setBackendOnline(res.status !== 'NETWORK_ERROR' && res.ok);
  }

  async function loadProfileAndTasks(activeToken: string) {
    const me = await apiRequest<User>('GET', '/users/me', { token: activeToken });
    pushLog(me.log);

    if (me.status === 'NETWORK_ERROR') {
      setBackendOnline(false);
      return;
    }
    setBackendOnline(true);

    if (me.status === 401) {
      clearSession('Token rejected or expired (401). Signed-in state cleared.');
      return;
    }

    if (me.ok && me.data) {
      setCurrentUser(me.data);
      setAuthBanner(null);
      const list = await apiRequest<Task[]>('GET', '/tasks', { token: activeToken });
      pushLog(list.log);
      if (list.ok && list.data) {
        setTasks(list.data);
      }
    }
  }

  useEffect(() => {
    void checkHealth();
  }, []);

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthBanner(null);

    if (authMode === 'register') {
      const reg = await apiRequest<User>('POST', '/auth/register', {
        body: { email, name, password },
      });
      pushLog(reg.log);
      if (reg.status === 'NETWORK_ERROR') {
        setBackendOnline(false);
        return;
      }
      setBackendOnline(true);
      if (!reg.ok) {
        setAuthBanner(reg.errorMessage || 'Registration failed');
        return;
      }
      setAuthBanner(`Registered ${reg.data?.email}. Logging in...`);
    }

    const login = await apiRequest<{ token: string }>('POST', '/auth/login', {
      body: { email, password },
    });
    pushLog(login.log);
    if (login.status === 'NETWORK_ERROR') {
      setBackendOnline(false);
      return;
    }
    setBackendOnline(true);

    if (!login.ok || !login.data?.token) {
      setAuthBanner(login.errorMessage || 'Login failed');
      return;
    }

    setToken(login.data.token);
    await loadProfileAndTasks(login.data.token);
  }

  async function handleCreateTask(e: FormEvent) {
    e.preventDefault();
    if (!token || !taskTitle.trim()) return;

    // TEACHING: Notice we ONLY send { title }, never userId. The server reads userId from the JWT.
    const res = await apiRequest<Task>('POST', '/tasks', {
      token,
      body: { title: taskTitle.trim() },
    });
    pushLog(res.log);

    if (res.status === 401) {
      clearSession('Session expired (401). Please log in again.');
      return;
    }
    if (res.ok && res.data) {
      setTasks((prev) => [...prev, res.data!]);
      setTaskTitle('');
    }
  }

  async function handleToggleTask(task: Task) {
    if (!token) return;
    const res = await apiRequest<Task>('PATCH', `/tasks/${task.id}`, {
      token,
      body: { done: !task.done },
    });
    pushLog(res.log);

    if (res.status === 401) {
      clearSession('Session expired (401). Please log in again.');
      return;
    }
    if (res.ok && res.data) {
      setTasks((prev) => prev.map((t) => (t.id === res.data!.id ? res.data! : t)));
    }
  }

  async function handleDeleteTask(id: number) {
    if (!token) return;
    const res = await apiRequest<void>('DELETE', `/tasks/${id}`, { token });
    pushLog(res.log);

    if (res.status === 401) {
      clearSession('Session expired (401). Please log in again.');
      return;
    }
    if (res.ok) {
      setTasks((prev) => prev.filter((t) => t.id !== id));
    }
  }

  async function handleProbeTaskById(e: FormEvent) {
    e.preventDefault();
    if (!probeTaskId.trim()) return;
    const res = await apiRequest<Task>('GET', `/tasks/${probeTaskId.trim()}`, { token });
    pushLog(res.log);
    if (res.status === 401 && token) {
      clearSession('Session expired (401). Please log in again.');
    }
  }

  async function handleTestWithoutToken() {
    const res = await apiRequest<User>('GET', '/users/me');
    pushLog(res.log);
  }

  async function handleTestBadToken() {
    const res = await apiRequest<User>('GET', '/users/me', { token: 'invalid.jwt.token' });
    pushLog(res.log);
  }

  const decoded = token ? decodeJwtParts(token) : null;
  const latestLog = logs[0] ?? null;

  function stepState(step: 'client' | 'header' | 'middleware' | 'database') {
    if (!latestLog) return '';
    if (latestLog.status === 'NETWORK_ERROR') {
      return step === 'client' ? 'error' : '';
    }
    if (latestLog.status === 401) {
      if (step === 'client' || step === 'header') return 'active';
      if (step === 'middleware') return 'error';
      return '';
    }
    if (latestLog.status === 404 || latestLog.status === 400 || latestLog.status === 409) {
      if (step === 'database') return 'error';
      return 'success';
    }
    if (typeof latestLog.status === 'number' && latestLog.status >= 200 && latestLog.status < 300) {
      return 'success';
    }
    return '';
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1>Session 2 — Databases, Prisma & JWT Auth Workshop</h1>
          <p>Register two accounts, inspect JWTs, and verify per-user task isolation in PostgreSQL.</p>
        </div>
        <div className="status-row">
          <span className={`badge ${backendOnline ? 'ok' : 'err'}`}>
            {backendOnline === null ? 'Checking API...' : backendOnline ? 'API Online (:4000)' : 'Backend Unavailable'}
          </span>
          <span className={`badge ${currentUser ? 'ok' : 'warn'}`}>
            {currentUser ? `User #${currentUser.id}: ${currentUser.email}` : 'Unauthenticated'}
          </span>
          <button className="secondary" onClick={() => void checkHealth()}>
            Check /health
          </button>
        </div>
      </header>

      {backendOnline === false && (
        <div className="banner-error">
          <span>
            Backend unavailable at {API_URL}. Start PostgreSQL and run the Express server in Terminal 1.
          </span>
          <button className="secondary" onClick={() => void checkHealth()}>
            Retry
          </button>
        </div>
      )}

      <div className="grid">
        {/* Panel 1: Auth & JWT Decoder */}
        <section className="panel">
          <h2>1. Auth &amp; JWT Decoder</h2>
          <p className="panel-sub">Passwords are hashed with bcrypt. Login returns a signed JWT.</p>

          <div className="tabs">
            <button
              type="button"
              className={authMode === 'register' ? 'active' : 'secondary'}
              onClick={() => setAuthMode('register')}
            >
              Register
            </button>
            <button
              type="button"
              className={authMode === 'login' ? 'active' : 'secondary'}
              onClick={() => setAuthMode('login')}
            >
              Login
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="form-stack">
            {authMode === 'register' && (
              <input
                type="text"
                placeholder="Name (e.g. Alice)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            )}
            <input
              type="email"
              placeholder="Email (e.g. alice@example.com)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <input
              type="password"
              placeholder="Password (min 6 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button type="submit">{authMode === 'register' ? 'Register & Login' : 'Login'}</button>
          </form>

          {authBanner && <p className="muted" style={{ marginTop: 10 }}>{authBanner}</p>}

          {currentUser && (
            <div className="log-entry" style={{ marginTop: 12 }}>
              <div className="log-head">
                <span>GET /users/me</span>
                <button className="secondary" onClick={() => clearSession('Logged out.')}>
                  Logout
                </button>
              </div>
              <pre>{JSON.stringify(currentUser, null, 2)}</pre>
            </div>
          )}

          {decoded && (
            <div className="log-entry" style={{ marginTop: 12 }}>
              <div className="log-head">
                <span>Decoded JWT (Signed, Not Encrypted)</span>
              </div>
              <pre>Header: {JSON.stringify(decoded.header, null, 2)}</pre>
              <pre>Payload: {JSON.stringify(decoded.payload, null, 2)}</pre>
            </div>
          )}

          <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
            <button type="button" className="secondary" onClick={() => void handleTestWithoutToken()}>
              Call /users/me (No Token → 401)
            </button>
            <button type="button" className="secondary" onClick={() => void handleTestBadToken()}>
              Call /users/me (Bad Token → 401)
            </button>
          </div>
        </section>

        {/* Panel 2: Tasks & Cross-User 404 Probe */}
        <section className="panel">
          <h2>2. Owner-Scoped Tasks</h2>
          <p className="panel-sub">
            Frontend sends only <code>{`{ title }`}</code>; backend sets <code>userId</code> from JWT.
          </p>

          <form onSubmit={handleCreateTask} className="row">
            <input
              type="text"
              placeholder={token ? 'New task title...' : 'Log in first to create tasks'}
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              disabled={!token}
            />
            <button type="submit" disabled={!token}>
              Add Task
            </button>
          </form>

          <ul className="task-list">
            {!token && <li className="muted">Unauthenticated: log in to view your tasks.</li>}
            {token && tasks.length === 0 && <li className="muted">No tasks for this user yet.</li>}
            {tasks.map((task) => (
              <li key={task.id} className="task-item">
                <label className={`task-title ${task.done ? 'done' : ''}`}>
                  <input
                    type="checkbox"
                    checked={task.done}
                    onChange={() => void handleToggleTask(task)}
                    style={{ width: 'auto' }}
                  />
                  <span>
                    #{task.id} {task.title}
                  </span>
                </label>
                <div className="row">
                  <span className="task-meta">owner:{task.userId}</span>
                  <button className="danger" onClick={() => void handleDeleteTask(task.id)}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
            <p className="panel-sub" style={{ marginBottom: 8 }}>
              Cross-User Isolation Probe: request any Task ID (e.g. User A&apos;s ID while logged in as User B → 404).
            </p>
            <form onSubmit={handleProbeTaskById} className="row">
              <input
                type="number"
                min={1}
                placeholder="Task ID to probe (e.g. 1)"
                value={probeTaskId}
                onChange={(e) => setProbeTaskId(e.target.value)}
              />
              <button type="submit" className="secondary">
                GET /tasks/:id
              </button>
            </form>
          </div>
        </section>

        {/* Panel 3: Auth Flow Visualizer & Request Inspector */}
        <section className="panel">
          <h2>3. Auth Flow &amp; Request Inspector</h2>
          <p className="panel-sub">Watch how each request flows through middleware to PostgreSQL.</p>

          <div className="flow-steps">
            <div className={`flow-step ${stepState('client')}`}>
              <span>1. Browser (In-Memory Token)</span>
              <span>{token ? 'JWT present' : 'No JWT'}</span>
            </div>
            <div className={`flow-step ${stepState('header')}`}>
              <span>2. Authorization Header</span>
              <span>{latestLog?.sentAuthHeader ? 'Bearer <token>' : 'Omitted'}</span>
            </div>
            <div className={`flow-step ${stepState('middleware')}`}>
              <span>3. Express requireAuth Middleware</span>
              <span>{latestLog?.status === 401 ? '401 Rejected' : 'Verifies JWT_SECRET'}</span>
            </div>
            <div className={`flow-step ${stepState('database')}`}>
              <span>4. Prisma + PostgreSQL</span>
              <span>{latestLog ? `Status ${latestLog.status}` : 'Idle'}</span>
            </div>
          </div>

          <div className="log-list">
            {logs.length === 0 && <p className="muted">No requests yet.</p>}
            {logs.map((log) => (
              <div key={log.id} className="log-entry">
                <div className="log-head">
                  <span>
                    {log.method} {log.path}
                  </span>
                  <span>
                    {log.status} • {log.sentAuthHeader ? 'Bearer ✓' : 'No Auth'} • {log.timestamp}
                  </span>
                </div>
                {log.requestBody !== undefined && (
                  <pre>Req: {JSON.stringify(log.requestBody, null, 2)}</pre>
                )}
                <pre>Res: {JSON.stringify(log.responseBody, null, 2)}</pre>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
