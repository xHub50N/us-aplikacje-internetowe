import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticateToken } from '../middleware/auth.js';

export const usersRouter = Router();

usersRouter.use(authenticateToken);

// GET /api/users - lista zarejestrowanych użytkowników (np. do dodania do projektu)
usersRouter.get('/', async (req, res, next) => {
  const { search, limit } = req.query;
  const take = Math.min(Number(limit) || 100, 200);
  const searchStr = typeof search === 'string' ? search.trim() : '';

  try {
    const users = await prisma.user.findMany({
      where: searchStr
        ? {
            OR: [
              { name: { contains: searchStr, mode: 'insensitive' } },
              { email: { contains: searchStr, mode: 'insensitive' } },
            ],
          }
        : undefined,
      select: {
        id: true,
        name: true,
        email: true,
        avatarUrl: true,
        createdAt: true,
      },
      take,
      orderBy: { name: 'asc' },
    });

    res.json(users);
  } catch (error) {
    next(error);
  }
});
