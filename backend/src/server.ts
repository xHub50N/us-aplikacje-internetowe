import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { prisma } from './lib/prisma.js';
import { config } from './lib/config.js';
import { authRouter } from './routes/auth.js';
import { projectsRouter } from './routes/projects.js';
import { tasksRouter } from './routes/tasks.js';
import { searchRouter } from './routes/search.js';
import { notificationsRouter } from './routes/notifications.js';
import { usersRouter } from './routes/users.js';
import { sprintsRouter } from './routes/sprints.js';
import { eventsRouter } from './routes/events.js';
import { errorHandler } from './middleware/errorHandler.js';
import { AppError } from './lib/errors.js';

const app = express();

// Nagłówki bezpieczeństwa HTTP
app.use(helmet());

// CORS i obsługa JSON (limit 8mb na bezpieczny upload załączników do 5MB w base64)
app.use(cors());
app.use(express.json({ limit: '8mb' }));

// Ogólny rate limiter dla zapytań do API
const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
});

app.use('/api', generalApiLimiter);

// Trasy uwierzytelniania
app.use('/api/auth', authRouter);

// Trasy projektów
app.use('/api/projects', projectsRouter);

// Trasy zadań
app.use('/api/tasks', tasksRouter);

// Globalna wyszukiwarka
app.use('/api/search', searchRouter);

// Centrum powiadomień
app.use('/api/notifications', notificationsRouter);

// Użytkownicy w systemie
app.use('/api/users', usersRouter);

// Sprinty i planowanie iteracji
app.use('/api/sprints', sprintsRouter);

// Trasy zdarzeń w czasie rzeczywistym (SSE)
app.use('/api/events', eventsRouter);

// Sprawdzenie połączenia z PostgreSQL
app.get('/api/health', async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.json({
      status: 'ok',
      database: 'connected',
    });
  } catch (error) {
    next(error);
  }
});

// Obsługa nieznalezionych tras API (404)
app.use('/api', (_req, _res, next) => {
  next(AppError.notFound('API route not found'));
});

// Centralny error handler
app.use(errorHandler);



let server: ReturnType<typeof app.listen> | undefined;

if (process.env.NODE_ENV !== 'test') {
  server = app.listen(config.port, () => {
    console.log(`Server running at http://localhost:${config.port}`);
  });
}

async function shutdown() {
  if (server) {
    server.close();
  }
  await prisma.$disconnect();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

export { app };
