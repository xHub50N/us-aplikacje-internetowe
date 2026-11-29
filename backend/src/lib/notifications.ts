import { NotificationType } from '@prisma/client';
import { prisma } from './prisma.js';
import { sseManager } from './sse.js';

interface CreateNotificationInput {
  userId: number;
  title: string;
  message: string;
  type: NotificationType;
  link?: string;
}

export async function createNotification(input: CreateNotificationInput) {
  try {
    const notification = await prisma.notification.create({
      data: {
        userId: input.userId,
        title: input.title,
        message: input.message,
        type: input.type,
        link: input.link ?? null,
      },
    });

    // Emisja zdarzenia w czasie rzeczywistym do konkretnego użytkownika przez SSE
    sseManager.broadcastToUser(input.userId, 'notification:new', notification);

    return notification;
  } catch (error) {
    console.error('Nie udało się utworzyć powiadomienia:', error);
    return null;
  }
}
