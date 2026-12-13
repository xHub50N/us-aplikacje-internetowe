import type { ActivityAction } from '@prisma/client';
import { prisma } from './prisma.js';

interface LogActivityInput {
  projectId: number;
  taskId?: number | null;
  userId: number;
  action: ActivityAction;
  details: string;
}

export async function logActivity({
  projectId,
  taskId = null,
  userId,
  action,
  details,
}: LogActivityInput) {
  try {
    return await prisma.activityLog.create({
      data: {
        projectId,
        taskId,
        userId,
        action,
        details,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
    });
  } catch (error) {
    console.error('Failed to write activity log:', error);
    return null;
  }
}
