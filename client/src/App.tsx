import { FormEvent, useEffect, useState } from 'react';

interface Task {
  id: number;
  title: string;
  done: boolean;
  createdAt: string;
}

interface HttpLog {
  id: number;
  method: string;
  path: string;
  status: number | 'NETWORK_ERROR';
  requestBody?: unknown;
  responseBody?: unknown;
  timestamp: string;
}

const API_URL = 'http://localhost:4000';

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState('');
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [logs, setLogs] = useState<HttpLog[]>([]);
  const [nextLogId, setNextLogId] = useState(1);

  async function request<T>(method: string, path: string, body?: unknown): Promise<T | null> {
    const logId = nextLogId;
    setNextLogId((n) => n + 1);

    try {
      const res = await fetch(`${API_URL}${path}`, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });

      setBackendOnline(true);

      const text = await res.text();
      const parsed = text ? JSON.parse(text) : null;

      setLogs((prev) => [
        {
          id: logId,
          method,
          path,
          status: res.status,
          requestBody: body,
          responseBody: parsed,
          timestamp: new Date().toLocaleTimeString(),
        },
        ...prev.slice(0, 14),
      ]);

      if (!res.ok) {
        return null;
      }

      return parsed as T;
    } catch {
      setBackendOnline(false);
      setLogs((prev) => [
        {
          id: logId,
          method,
          path,
          status: 'NETWORK_ERROR',
          requestBody: body,
          responseBody: { error: 'Backend unavailable at http://localhost:4000' },
          timestamp: new Date().toLocaleTimeString(),
        },
        ...prev.slice(0, 14),
      ]);
      return null;
    }
  }

  async function loadTasks() {
    const data = await request<Task[]>('GET', '/tasks');
    if (data) {
      setTasks(data);
    }
  }

  useEffect(() => {
    void loadTasks();
  }, []);

  async function handleCreateTask(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const created = await request<Task>('POST', '/tasks', { title: title.trim() });
    if (created) {
      setTasks((prev) => [...prev, created]);
      setTitle('');
    }
  }

  async function handleToggle(task: Task) {
    const updated = await request<Task>('PATCH', `/tasks/${task.id}`, { done: !task.done });
    if (updated) {
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    }
  }

  async function handleDelete(id: number) {
    await request('DELETE', `/tasks/${id}`);
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1>Session 2 — Stage 0: In-Memory Tasks Starter</h1>
          <p>Create tasks, then restart Express to watch in-memory state disappear.</p>
        </div>
        <div className="status-row">
          <span className={`badge ${backendOnline ? 'ok' : 'err'}`}>
            {backendOnline === null ? 'Checking API...' : backendOnline ? 'API Online (:4000)' : 'Backend Unavailable'}
          </span>
          <button className="secondary" onClick={() => void loadTasks()}>
            Refresh Tasks
          </button>
        </div>
      </header>

      {backendOnline === false && (
        <div className="banner-error">
          <span>Backend unavailable at http://localhost:4000. Start the Express server in terminal 1.</span>
          <button className="secondary" onClick={() => void loadTasks()}>
            Retry
          </button>
        </div>
      )}

      <div className="grid">
        <section className="panel">
          <h2>Tasks (In-Memory Array)</h2>
          <p className="panel-sub">Stored in a JavaScript array inside the Node.js process.</p>

          <form onSubmit={handleCreateTask} className="row">
            <input
              type="text"
              placeholder="New task title..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <button type="submit">Add Task</button>
          </form>

          <ul className="task-list">
            {tasks.length === 0 && <li className="muted">No tasks yet. Add one above.</li>}
            {tasks.map((task) => (
              <li key={task.id} className="task-item">
                <label className={`task-title ${task.done ? 'done' : ''}`}>
                  <input
                    type="checkbox"
                    checked={task.done}
                    onChange={() => void handleToggle(task)}
                    style={{ width: 'auto' }}
                  />
                  <span>
                    #{task.id} {task.title}
                  </span>
                </label>
                <button className="danger" onClick={() => void handleDelete(task.id)}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <h2>Live Request / Response Inspector</h2>
          <p className="panel-sub">Every fetch call to Express appears here.</p>
          <div className="log-list">
            {logs.length === 0 && <p className="muted">No requests yet.</p>}
            {logs.map((log) => (
              <div key={log.id} className="log-entry">
                <div className="log-head">
                  <span>
                    {log.method} {log.path}
                  </span>
                  <span>
                    {log.status} • {log.timestamp}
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
