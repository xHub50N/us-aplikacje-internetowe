import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticateToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AppError } from '../lib/errors.js';
import { numericIdParamSchema, notificationQuerySchema } from '../schemas/index.js';

export const notificationsRouter = Router();

notificationsRouter.use(authenticateToken);

// GET /api/notifications - lista powiadomień użytkownika oraz liczba nieprzeczytanych
notificationsRouter.get(
  '/',
  validate({ query: notificationQuerySchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const { unreadOnly, limit = 30 } = req.query as unknown as {
      unreadOnly?: boolean;
      limit?: number;
    };

    try {
      const where = {
        userId,
        ...(unreadOnly ? { read: false } : {}),
      };

      const [items, unreadCount] = await Promise.all([
        prisma.notification.findMany({
          where,
          take: Math.min(100, Math.max(1, Number(limit))),
          orderBy: { createdAt: 'desc' },
        }),
        prisma.notification.count({
          where: {
            userId,
            read: false,
          },
        }),
      ]);

      res.json({
        items,
        unreadCount,
      });
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/notifications/:id/read - oznaczenie powiadomienia jako przeczytane
notificationsRouter.patch(
  '/:id/read',
  validate({ params: numericIdParamSchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const notificationId = req.params.id as unknown as number;

    try {
      const notification = await prisma.notification.findUnique({
        where: { id: notificationId },
      });

      if (!notification || notification.userId !== userId) {
        throw AppError.notFound('Notification not found');
      }

      const updated = await prisma.notification.update({
        where: { id: notificationId },
        data: { read: true },
      });

      res.json(updated);
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/notifications/read-all - oznaczenie wszystkich powiadomień użytkownika jako przeczytane
notificationsRouter.patch('/read-all', async (req, res, next) => {
  const userId = req.user!.id;

  try {
    const result = await prisma.notification.updateMany({
      where: {
        userId,
        read: false,
      },
      data: { read: true },
    });

    res.json({ updatedCount: result.count });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/notifications/:id - usunięcie powiadomienia
notificationsRouter.delete(
  '/:id',
  validate({ params: numericIdParamSchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const notificationId = req.params.id as unknown as number;

    try {
      const notification = await prisma.notification.findUnique({
        where: { id: notificationId },
      });

      if (!notification || notification.userId !== userId) {
        throw AppError.notFound('Notification not found');
      }

      await prisma.notification.delete({
        where: { id: notificationId },
      });

      res.json({ message: 'Notification deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
);
