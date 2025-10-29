import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import authRouter from './routes/auth';
import { connectDB } from './db';

const app = express();

// CORS allowlist from env (comma-separated)
const rawOrigins = (process.env.CORS_ORIGINS || '').trim();
const allowAll = rawOrigins === '*' || rawOrigins.toLowerCase() === 'true';
const originList = rawOrigins
  ? rawOrigins.split(',').map((o) => o.trim()).filter(Boolean)
  : [];

app.use(
  cors({
    origin: allowAll ? true : originList,
    credentials: false,
  })
);

app.use(express.json());

app.get('/healthz', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/auth', authRouter);

// Error handler
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  // eslint-disable-next-line no-console
  console.error('[ERROR]', err);
  res.status(500).json({ error: 'Internal server error' });
});

const port = Number(process.env.PORT || 3000);
const mongoUri = process.env.MONGODB_URI || 'mongodb://mongo:27017/min_auth';

connectDB(mongoUri).then(() => {
  app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`[AuthCore] Server running on http://0.0.0.0:${port}`);
  });
});


