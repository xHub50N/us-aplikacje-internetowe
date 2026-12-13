import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticateToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { sprintQuerySchema } from '../schemas/index.js';

export const sprintsRouter = Router();

sprintsRouter.use(authenticateToken);

const STATUS_ORDER: Record<string, number> = {
  ACTIVE: 0,
  PLANNED: 1,
  COMPLETED: 2,
};

// GET /api/sprints - lista sprintów z projektów, do których użytkownik ma dostęp
sprintsRouter.get(
  '/',
  validate({ query: sprintQuerySchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const { projectId, status } = req.query as unknown as {
      projectId?: number;
      status?: 'PLANNED' | 'ACTIVE' | 'COMPLETED';
    };

    try {
      const parsedProjectId = projectId !== undefined ? Number(projectId) : undefined;

      const sprints = await prisma.sprint.findMany({
        where: {
          project: {
            OR: [{ userId }, { members: { some: { userId } } }],
          },
          ...(parsedProjectId !== undefined ? { projectId: parsedProjectId } : {}),
          ...(status !== undefined ? { status } : {}),
        },
        include: {
          project: {
            select: { id: true, name: true },
          },
          tasks: {
            orderBy: [{ completed: 'asc' }, { createdAt: 'desc' }],
            select: {
              id: true,
              title: true,
              completed: true,
              priority: true,
              dueDate: true,
              projectId: true,
              assignedToId: true,
              assignedTo: {
                select: { id: true, name: true, email: true, avatarUrl: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const formatted = sprints
        .map((sprint) => {
          const totalTasks = sprint.tasks.length;
          const completedTasks = sprint.tasks.filter((t) => t.completed).length;
          return {
            ...sprint,
            stats: {
              totalTasks,
              completedTasks,
              activeTasks: totalTasks - completedTasks,
              completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
            },
          };
        })
        .sort((a, b) => {
          const diff = (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
          if (diff !== 0) return diff;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });

      res.json(formatted);
    } catch (error) {
      next(error);
    }
  }
);
