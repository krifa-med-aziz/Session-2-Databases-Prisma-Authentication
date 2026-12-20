import cors from 'cors';
import express, { type Request, type Response } from 'express';

// TEACHING: Stage 0 stores tasks in a plain JavaScript array in memory.
// WHY: We start simple so students can see the core problem: process memory is temporary.
// DEMO: Create a task, restart Express (Ctrl+C -> npm run dev), and watch the task vanish.
interface Task {
  id: number;
  title: string;
  done: boolean;
  createdAt: string;
}

const PORT = Number(process.env.PORT) || 4000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const app = express();

app.use(
  cors({
    origin: CLIENT_ORIGIN,
  })
);
app.use(express.json());

// TEACHING: This array lives only inside this Node.js process.
const tasks: Task[] = [];
let nextId = 1;

app.get('/health', (_req: Request, res: Response) => {
  res.json({ ok: true, stage: 'stage-0-in-memory' });
});

app.get('/tasks', (_req: Request, res: Response) => {
  res.json(tasks);
});

app.get('/tasks/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid task id' });
    return;
  }

  const task = tasks.find((item) => item.id === id);
  if (!task) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }

  res.json(task);
});

app.post('/tasks', (req: Request, res: Response) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  if (!title) {
    res.status(400).json({ error: 'Title is required' });
    return;
  }

  const task: Task = {
    id: nextId++,
    title,
    done: false,
    createdAt: new Date().toISOString(),
  };

  tasks.push(task);
  res.status(201).json(task);
});

app.patch('/tasks/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid task id' });
    return;
  }

  const task = tasks.find((item) => item.id === id);
  if (!task) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }

  if (typeof req.body?.title === 'string') {
    const trimmed = req.body.title.trim();
    if (!trimmed) {
      res.status(400).json({ error: 'Title cannot be empty' });
      return;
    }
    task.title = trimmed;
  }

  if (typeof req.body?.done === 'boolean') {
    task.done = req.body.done;
  }

  res.json(task);
});

app.delete('/tasks/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid task id' });
    return;
  }

  const index = tasks.findIndex((item) => item.id === id);
  if (index === -1) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }

  tasks.splice(index, 1);
  res.status(204).send();
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
