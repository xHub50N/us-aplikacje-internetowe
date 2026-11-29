import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticateToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { searchQuerySchema } from '../schemas/index.js';

export const searchRouter = Router();

searchRouter.use(authenticateToken);

// GET /api/search?q=query - wyszukiwarka zadań, projektów i tagów w obrębie dostępnych projektów
searchRouter.get(
  '/',
  validate({ query: searchQuerySchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const query = (req.query.q as string).trim();

    try {
      const accessibleProjectsWhere = {
        OR: [
          { userId },
          { members: { some: { userId } } },
        ],
      };

      const [tasks, projects, tags] = await Promise.all([
        // Zadania w dostępnych projektach
        prisma.task.findMany({
          where: {
            project: accessibleProjectsWhere,
            OR: [
              { title: { contains: query, mode: 'insensitive' } },
              { description: { contains: query, mode: 'insensitive' } },
            ],
          },
          take: 15,
          orderBy: { createdAt: 'desc' },
          include: {
            project: { select: { id: true, name: true } },
            assignedTo: { select: { id: true, name: true, email: true, avatarUrl: true } },
            tags: { select: { tag: true } },
          },
        }),

        // Projekty użytkownika
        prisma.project.findMany({
          where: {
            ...accessibleProjectsWhere,
            OR: [
              { name: { contains: query, mode: 'insensitive' } },
              { description: { contains: query, mode: 'insensitive' } },
            ],
          },
          take: 8,
          orderBy: { createdAt: 'desc' },
          include: {
            _count: { select: { tasks: true, members: true } },
          },
        }),

        // Tagi w dostępnych projektach
        prisma.tag.findMany({
          where: {
            project: accessibleProjectsWhere,
            name: { contains: query, mode: 'insensitive' },
          },
          take: 10,
          orderBy: { name: 'asc' },
          include: {
            project: { select: { id: true, name: true } },
            _count: { select: { tasks: true } },
          },
        }),
      ]);

      const formattedTasks = tasks.map((t) => ({
        ...t,
        tags: t.tags ? t.tags.map((tagRel) => tagRel.tag) : [],
      }));

      res.json({
        tasks: formattedTasks,
        projects,
        tags,
      });
    } catch (error) {
      next(error);
    }
  }
);
