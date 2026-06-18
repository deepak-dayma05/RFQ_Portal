import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import equipmentRoutes from './routes/equipment';
import departmentsRoutes from './routes/departments';
import rfqRoutes from './routes/rfqs';
import ratesRoutes from './routes/rates';

const app = express();
const PORT = process.env.PORT ?? 3001;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/equipment',   equipmentRoutes);
app.use('/departments', departmentsRoutes);
app.use('/rfqs',        rfqRoutes);
app.use('/rates',       ratesRoutes);

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── Global error handler ─────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[Error]', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚒 RFQ Portal API running on http://localhost:${PORT}`);
});

export default app;
