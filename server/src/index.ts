import 'dotenv/config';
import { Prisma } from '@prisma/client';
import cors from 'cors';
import express, { type Request, type Response } from 'express';
import { prisma } from './db.js';

// TEACHING: We use PostgreSQL + Prisma so tasks survive an Express restart.
// WHY: The old array existed only inside the Node.js process.
// DEMO: Create a task, restart Express, then request the task again.
const PORT = Number(process.env.PORT) || 4000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const app = express();

app.use(
  cors({
    origin: CLIENT_ORIGIN,
  })
);
app.use(express.json());

function parseId(raw: string | string[] | undefined): number | null {
  if (typeof raw !== 'string') return null;
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function isRecordNotFound(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025';
}

app.get('/health', (_req: Request, res: Response) => {
  res.json({ ok: true, stage: 'stage-3-prisma-tasks' });
});

app.get('/tasks', async (_req: Request, res: Response) => {
  try {
    const tasks = await prisma.task.findMany({
      orderBy: { id: 'asc' },
    });
    res.json(tasks);
  } catch {
    res.status(500).json({ error: 'Database error' });
  }
});

app.get('/tasks/:id', async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid task id' });
    return;
  }

  try {
    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.json(task);
  } catch {
    res.status(500).json({ error: 'Database error' });
  }
});

app.post('/tasks', async (req: Request, res: Response) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  if (!title) {
    res.status(400).json({ error: 'Title is required' });
    return;
  }

  try {
    const task = await prisma.task.create({
      data: { title },
    });
    res.status(201).json(task);
  } catch {
    res.status(500).json({ error: 'Database error' });
  }
});

app.patch('/tasks/:id', async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid task id' });
    return;
  }

  const data: { title?: string; done?: boolean } = {};

  if (typeof req.body?.title === 'string') {
    const trimmed = req.body.title.trim();
    if (!trimmed) {
      res.status(400).json({ error: 'Title cannot be empty' });
      return;
    }
    data.title = trimmed;
  }

  if (typeof req.body?.done === 'boolean') {
    data.done = req.body.done;
  }

  try {
    const task = await prisma.task.update({
      where: { id },
      data,
    });
    res.json(task);
  } catch (err) {
    if (isRecordNotFound(err)) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.status(500).json({ error: 'Database error' });
  }
});

app.delete('/tasks/:id', async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid task id' });
    return;
  }

  try {
    await prisma.task.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    if (isRecordNotFound(err)) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.status(500).json({ error: 'Database error' });
  }
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
