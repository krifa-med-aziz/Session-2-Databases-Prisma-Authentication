import 'dotenv/config';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcrypt';
import cors from 'cors';
import express, { type Request, type Response } from 'express';
import { requireAuth, signAuthToken } from './auth.js';
import { prisma } from './db.js';

// TEACHING: Final Stage 10 server with PostgreSQL, Prisma, bcrypt, JWT auth, and per-user task isolation.
const PORT = Number(process.env.PORT) || 4000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const BCRYPT_ROUNDS = 10;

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

function isPrismaError(err: unknown, code: string): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === code;
}

app.get('/health', (_req: Request, res: Response) => {
  res.json({ ok: true, stage: 'stage-10-auth-and-ownership' });
});

// ---------------------------------------------------------------------------
// Stage 6 & 7: Authentication (Register & Login)
// ---------------------------------------------------------------------------

app.post('/auth/register', async (req: Request, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !email.includes('@') || !name || password.length < 6) {
    res.status(400).json({
      error: 'Valid email, name, and password (at least 6 characters) are required',
    });
    return;
  }

  try {
    // TEACHING: bcrypt is one-way hashing. Never store the plain password.
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const user = await prisma.user.create({
      data: { email, name, passwordHash },
      select: { id: true, email: true, name: true, createdAt: true },
    });

    res.status(201).json(user);
  } catch (err) {
    // TEACHING: Handle Prisma P2002 (unique constraint) directly to avoid race conditions.
    if (isPrismaError(err, 'P2002')) {
      res.status(409).json({ error: 'Email already registered' });
      return;
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/auth/login', async (req: Request, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required' });
    return;
  }

  try {
    const user = await prisma.user.findUnique({ where: { email } });

    // TEACHING: Return the exact same 401 for unknown email and wrong password
    // so attackers cannot enumerate which emails exist.
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const token = signAuthToken(user.id);
    res.status(200).json({ token });
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ---------------------------------------------------------------------------
// Stage 8: Authenticated User Profile
// ---------------------------------------------------------------------------

app.get('/users/me', requireAuth, async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { id: true, email: true, name: true, createdAt: true },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json(user);
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ---------------------------------------------------------------------------
// Stage 9: Owner-Scoped Tasks CRUD
// ---------------------------------------------------------------------------

app.get('/tasks', requireAuth, async (req: Request, res: Response) => {
  try {
    const tasks = await prisma.task.findMany({
      where: { userId: req.userId },
      orderBy: { id: 'asc' },
    });
    res.json(tasks);
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/tasks/:id', requireAuth, async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid task id' });
    return;
  }

  try {
    // TEACHING: Filter by both id AND req.userId so another user's task returns 404.
    const task = await prisma.task.findFirst({
      where: { id, userId: req.userId },
    });

    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }

    res.json(task);
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/tasks', requireAuth, async (req: Request, res: Response) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  if (!title) {
    res.status(400).json({ error: 'Title is required' });
    return;
  }

  try {
    // TEACHING: Always take userId from the verified JWT (req.userId), never from req.body.
    const task = await prisma.task.create({
      data: {
        title,
        userId: req.userId!,
      },
    });
    res.status(201).json(task);
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.patch('/tasks/:id', requireAuth, async (req: Request, res: Response) => {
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
      where: { id, userId: req.userId },
      data,
    });
    res.json(task);
  } catch (err) {
    if (isPrismaError(err, 'P2025')) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.delete('/tasks/:id', requireAuth, async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid task id' });
    return;
  }

  try {
    await prisma.task.delete({
      where: { id, userId: req.userId },
    });
    res.status(204).send();
  } catch (err) {
    if (isPrismaError(err, 'P2025')) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
