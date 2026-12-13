import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticateToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AppError } from '../lib/errors.js';
import { sendProjectInvitationEmail } from '../lib/email.js';
import { sseManager } from '../lib/sse.js';
import { createNotification } from '../lib/notifications.js';
import {
  numericIdParamSchema,
  createProjectSchema,
  updateProjectSchema,
  addProjectMemberSchema,
  projectMemberParamsSchema,
  createTagSchema,
  updateTagSchema,
  projectTagParamsSchema,
  createSprintSchema,
  updateSprintSchema,
  projectSprintParamsSchema,
} from '../schemas/index.js';

export const projectsRouter = Router();

// Wymagaj uwierzytelnienia dla wszystkich tras projektów
projectsRouter.use(authenticateToken);

// Pomocnik sprawdzający członkostwo użytkownika w projekcie
async function getProjectMembership(projectId: number, userId: number) {
  return prisma.projectMember.findUnique({
    where: {
      projectId_userId: { projectId, userId },
    },
    include: {
      project: {
        include: {
          user: true,
        },
      },
    },
  });
}

// GET /api/projects - lista projektów, których użytkownik jest właścicielem lub członkiem
projectsRouter.get('/', async (req, res, next) => {
  const userId = req.user!.id;

  try {
    const projects = await prisma.project.findMany({
      where: {
        OR: [
          { userId }, // Właściciel
          { members: { some: { userId } } }, // Członek
        ],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, avatarUrl: true },
            },
          },
        },
        tags: true,
        sprints: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            name: true,
            status: true,
            startDate: true,
            endDate: true,
            projectId: true,
          },
        },
        _count: {
          select: { tasks: true, members: true },
        },
      },
    });

    res.json(projects);
  } catch (error) {
    next(error);
  }
});

// POST /api/projects - utworzenie nowego projektu (i dodanie twórcy jako OWNER w members)
projectsRouter.post(
  '/',
  validate({ body: createProjectSchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const { name, description } = req.body;

    try {
      const project = await prisma.project.create({
        data: {
          name,
          description: description ?? null,
          userId,
          members: {
            create: {
              userId,
              role: 'OWNER',
            },
          },
        },
        include: {
          members: {
            include: {
              user: {
                select: { id: true, name: true, email: true, avatarUrl: true },
              },
            },
          },
        },
      });

      res.status(201).json(project);
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/projects/:id - szczegóły projektu (weryfikacja członkostwa)
projectsRouter.get(
  '/:id',
  validate({ params: numericIdParamSchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const projectId = req.params.id as unknown as number;

    try {
      const membership = await getProjectMembership(projectId, userId);
      if (!membership) {
        throw AppError.notFound('Project not found');
      }

      const project = await prisma.project.findUnique({
        where: { id: projectId },
        include: {
          user: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
          members: {
            include: {
              user: {
                select: { id: true, name: true, email: true, avatarUrl: true },
              },
            },
            orderBy: { createdAt: 'asc' },
          },
          tasks: {
            orderBy: { createdAt: 'desc' },
          },
          tags: true,
        },
      });

      res.json(project);
    } catch (error) {
      next(error);
    }
  }
);

// PUT /api/projects/:id oraz PATCH /api/projects/:id - edycja projektu (tylko OWNER)
const updateProjectHandler = async (req: any, res: any, next: any) => {
  const userId = req.user!.id;
  const projectId = req.params.id as unknown as number;
  const { name, description } = req.body;

  try {
    const membership = await getProjectMembership(projectId, userId);
    if (!membership) {
      throw AppError.notFound('Project not found');
    }

    if (membership.role !== 'OWNER' && membership.project.userId !== userId) {
      throw AppError.forbidden('Only project owners can modify project details');
    }

    const updated = await prisma.project.update({
      where: { id: projectId },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(description !== undefined ? { description: description ?? null } : {}),
      },
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          },
        },
      },
    });

    sseManager.broadcast('project:updated', { project: updated, projectId: updated.id });

    res.json(updated);
  } catch (error) {
    next(error);
  }
};

projectsRouter.put(
  '/:id',
  validate({ params: numericIdParamSchema, body: updateProjectSchema }),
  updateProjectHandler
);

projectsRouter.patch(
  '/:id',
  validate({ params: numericIdParamSchema, body: updateProjectSchema }),
  updateProjectHandler
);

// DELETE /api/projects/:id - usunięcie projektu (tylko właściciel)
projectsRouter.delete(
  '/:id',
  validate({ params: numericIdParamSchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const projectId = req.params.id as unknown as number;

    try {
      const project = await prisma.project.findFirst({
        where: {
          id: projectId,
          userId, // Tylko autor/właściciel projektu
        },
      });

      if (!project) {
        throw AppError.notFound('Project not found or you are not its owner');
      }

      await prisma.project.delete({
        where: { id: projectId },
      });

      sseManager.broadcast('project:deleted', { projectId });

      res.json({ message: 'Project deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/projects/:id/members - lista członków projektu
projectsRouter.get(
  '/:id/members',
  validate({ params: numericIdParamSchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const projectId = req.params.id as unknown as number;

    try {
      const membership = await getProjectMembership(projectId, userId);
      if (!membership) {
        throw AppError.notFound('Project not found');
      }

      const members = await prisma.projectMember.findMany({
        where: { projectId },
        include: {
          user: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
        },
        orderBy: { createdAt: 'asc' },
      });

      res.json(members);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/projects/:id/members - dodanie użytkownika do projektu po e-mailu (tylko OWNER)
projectsRouter.post(
  '/:id/members',
  validate({ params: numericIdParamSchema, body: addProjectMemberSchema }),
  async (req, res, next) => {
    const requesterId = req.user!.id;
    const projectId = req.params.id as unknown as number;
    const { email, userId: targetUserId, role = 'MEMBER' } = req.body;

    try {
      const membership = await getProjectMembership(projectId, requesterId);
      if (!membership) {
        throw AppError.notFound('Project not found');
      }

      if (membership.role !== 'OWNER' && membership.project.userId !== requesterId) {
        throw AppError.forbidden('Only project owners can invite members');
      }

      // Znajdź użytkownika po id lub e-mailu
      const targetUser = await prisma.user.findUnique({
        where: targetUserId !== undefined ? { id: targetUserId } : { email },
      });

      if (!targetUser) {
        throw AppError.notFound('User was not found');
      }

      // Sprawdź czy już jest członkiem
      const existingMember = await prisma.projectMember.findUnique({
        where: {
          projectId_userId: { projectId, userId: targetUser.id },
        },
      });

      if (existingMember) {
        throw AppError.conflict('User is already a member of this project');
      }

      const newMember = await prisma.projectMember.create({
        data: {
          projectId,
          userId: targetUser.id,
          role,
        },
        include: {
          user: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
        },
      });

      // Powiadomienie e-mail (asynchroniczne, bez blokowania odpowiedzi)
      void sendProjectInvitationEmail({
        to: targetUser.email,
        recipientName: targetUser.name,
        projectName: membership.project.name,
        inviterName: membership.project.user?.name || 'Właściciel projektu',
      });

      void createNotification({
        userId: targetUser.id,
        title: 'Zaproszenie do projektu',
        message: `${membership.project.user?.name || 'Właściciel'} dodał(a) Cię do projektu "${membership.project.name}" z rolą ${role}.`,
        type: 'PROJECT_INVITATION',
        link: `/projects/${projectId}`,
      });

      sseManager.broadcast('project:members_updated', { projectId });

      res.status(201).json(newMember);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/projects/:id/members/:userId - usunięcie członka z projektu (lub opuszczenie projektu)
projectsRouter.delete(
  '/:id/members/:userId',
  validate({ params: projectMemberParamsSchema }),
  async (req, res, next) => {
    const requesterId = req.user!.id;
    const projectId = req.params.id as unknown as number;
    const targetUserId = req.params.userId as unknown as number;

    try {
      const requesterMembership = await getProjectMembership(projectId, requesterId);
      if (!requesterMembership) {
        throw AppError.notFound('Project not found');
      }

      // Właściciel projektu nie może zostać usunięty z projektu
      if (requesterMembership.project.userId === targetUserId) {
        throw AppError.badRequest('Project owner cannot be removed from the project');
      }

      // Usuwać może: sam użytkownik (opuszczenie projektu) LUB właściciel projektu (OWNER)
      const isSelf = requesterId === targetUserId;
      const isOwner = requesterMembership.role === 'OWNER';

      if (!isSelf && !isOwner) {
        throw AppError.forbidden('You do not have permission to remove this member');
      }

      const targetMembership = await prisma.projectMember.findUnique({
        where: {
          projectId_userId: { projectId, userId: targetUserId },
        },
      });

      if (!targetMembership) {
        throw AppError.notFound('Member not found in project');
      }

      await prisma.projectMember.delete({
        where: {
          projectId_userId: { projectId, userId: targetUserId },
        },
      });

      sseManager.broadcast('project:members_updated', { projectId });

      res.json({ message: 'Member removed successfully' });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/projects/:id/tags - pobranie tagów projektu
projectsRouter.get(
  '/:id/tags',
  validate({ params: numericIdParamSchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const projectId = req.params.id as unknown as number;

    try {
      const membership = await getProjectMembership(projectId, userId);
      if (!membership) {
        throw AppError.notFound('Project not found');
      }

      const tags = await prisma.tag.findMany({
        where: { projectId },
        orderBy: { name: 'asc' },
        include: {
          _count: { select: { tasks: true } },
        },
      });

      res.json(tags);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/projects/:id/tags - dodanie nowego tagu do projektu (tylko OWNER i MEMBER)
projectsRouter.post(
  '/:id/tags',
  validate({ params: numericIdParamSchema, body: createTagSchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const projectId = req.params.id as unknown as number;
    const { name, color } = req.body;

    try {
      const membership = await getProjectMembership(projectId, userId);
      if (!membership) {
        throw AppError.notFound('Project not found');
      }
      if (membership.role === 'VIEWER') {
        throw AppError.forbidden('Viewers cannot create tags');
      }

      const existingTag = await prisma.tag.findFirst({
        where: {
          projectId,
          name: { equals: name, mode: 'insensitive' },
        },
      });
      if (existingTag) {
        throw AppError.conflict('Tag with this name already exists in this project');
      }

      const tag = await prisma.tag.create({
        data: {
          name,
          color: color || '#6366f1',
          projectId,
        },
      });

      sseManager.broadcast('project:tags_updated', { projectId });

      res.status(201).json(tag);
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/projects/:id/tags/:tagId - aktualizacja tagu (tylko OWNER i MEMBER)
projectsRouter.patch(
  '/:id/tags/:tagId',
  validate({ params: projectTagParamsSchema, body: updateTagSchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const projectId = req.params.id as unknown as number;
    const tagId = req.params.tagId as unknown as number;
    const { name, color } = req.body;

    try {
      const membership = await getProjectMembership(projectId, userId);
      if (!membership) {
        throw AppError.notFound('Project not found');
      }
      if (membership.role === 'VIEWER') {
        throw AppError.forbidden('Viewers cannot update tags');
      }

      const tag = await prisma.tag.findUnique({
        where: { id: tagId },
      });
      if (!tag || tag.projectId !== projectId) {
        throw AppError.notFound('Tag not found in this project');
      }

      if (name && name.toLowerCase() !== tag.name.toLowerCase()) {
        const existing = await prisma.tag.findFirst({
          where: {
            projectId,
            name: { equals: name, mode: 'insensitive' },
            id: { not: tagId },
          },
        });
        if (existing) {
          throw AppError.conflict('Tag with this name already exists in this project');
        }
      }

      const updatedTag = await prisma.tag.update({
        where: { id: tagId },
        data: {
          ...(name ? { name } : {}),
          ...(color ? { color } : {}),
        },
      });

      sseManager.broadcast('project:tags_updated', { projectId });

      res.json(updatedTag);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/projects/:id/tags/:tagId - usunięcie tagu (tylko OWNER i MEMBER)
projectsRouter.delete(
  '/:id/tags/:tagId',
  validate({ params: projectTagParamsSchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const projectId = req.params.id as unknown as number;
    const tagId = req.params.tagId as unknown as number;

    try {
      const membership = await getProjectMembership(projectId, userId);
      if (!membership) {
        throw AppError.notFound('Project not found');
      }
      if (membership.role === 'VIEWER') {
        throw AppError.forbidden('Viewers cannot delete tags');
      }

      const tag = await prisma.tag.findUnique({
        where: { id: tagId },
      });
      if (!tag || tag.projectId !== projectId) {
        throw AppError.notFound('Tag not found in this project');
      }

      await prisma.tag.delete({
        where: { id: tagId },
      });

      sseManager.broadcast('project:tags_updated', { projectId });

      res.json({ message: 'Tag deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/projects/:id/sprints - lista sprintów w projekcie
projectsRouter.get(
  '/:id/sprints',
  validate({ params: numericIdParamSchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const projectId = req.params.id as unknown as number;

    try {
      const membership = await getProjectMembership(projectId, userId);
      if (!membership) {
        throw AppError.notFound('Project not found');
      }

      const sprints = await prisma.sprint.findMany({
        where: { projectId },
        orderBy: { createdAt: 'desc' },
        include: {
          project: { select: { id: true, name: true } },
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
      });

      const formatted = sprints.map((sprint) => {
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
      });

      res.json(formatted);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/projects/:id/sprints - utworzenie nowego sprintu (tylko OWNER i MEMBER)
projectsRouter.post(
  '/:id/sprints',
  validate({ params: numericIdParamSchema, body: createSprintSchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const projectId = req.params.id as unknown as number;
    const { name, goal, startDate, endDate, status } = req.body;

    try {
      const membership = await getProjectMembership(projectId, userId);
      if (!membership) {
        throw AppError.notFound('Project not found');
      }
      if (membership.role === 'VIEWER') {
        throw AppError.forbidden('Viewers cannot create sprints');
      }

      const sprint = await prisma.sprint.create({
        data: {
          name,
          goal: goal ?? null,
          startDate: startDate ?? null,
          endDate: endDate ?? null,
          status: status ?? 'PLANNED',
          projectId,
        },
        include: {
          project: { select: { id: true, name: true } },
          tasks: {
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
      });

      const formatted = {
        ...sprint,
        stats: {
          totalTasks: 0,
          completedTasks: 0,
          activeTasks: 0,
          completionRate: 0,
        },
      };

      sseManager.broadcast('sprint:created', { sprint: formatted, projectId });

      res.status(201).json(formatted);
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/projects/:id/sprints/:sprintId - aktualizacja sprintu (tylko OWNER i MEMBER)
projectsRouter.patch(
  '/:id/sprints/:sprintId',
  validate({ params: projectSprintParamsSchema, body: updateSprintSchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const projectId = req.params.id as unknown as number;
    const sprintId = req.params.sprintId as unknown as number;
    const { name, goal, startDate, endDate, status, moveIncompleteToBacklog } = req.body;

    try {
      const membership = await getProjectMembership(projectId, userId);
      if (!membership) {
        throw AppError.notFound('Project not found');
      }
      if (membership.role === 'VIEWER') {
        throw AppError.forbidden('Viewers cannot update sprints');
      }

      const existing = await prisma.sprint.findUnique({
        where: { id: sprintId },
      });
      if (!existing || existing.projectId !== projectId) {
        throw AppError.notFound('Sprint not found in this project');
      }

      // Weryfikacja dat w połączeniu z istniejącymi wartościami
      const finalStartDate = startDate !== undefined ? startDate : existing.startDate;
      const finalEndDate = endDate !== undefined ? endDate : existing.endDate;
      if (finalStartDate && finalEndDate && finalEndDate < finalStartDate) {
        throw AppError.badRequest('End date must be on or after start date');
      }

      // Jeśli kończymy sprint i wybrano przeniesienie nieukończonych zadań do backlogu
      if (status === 'COMPLETED' && moveIncompleteToBacklog) {
        await prisma.task.updateMany({
          where: {
            sprintId,
            completed: false,
          },
          data: {
            sprintId: null,
          },
        });
      }

      const updatedSprint = await prisma.sprint.update({
        where: { id: sprintId },
        data: {
          ...(name !== undefined ? { name } : {}),
          ...(goal !== undefined ? { goal: goal ?? null } : {}),
          ...(startDate !== undefined ? { startDate: startDate ?? null } : {}),
          ...(endDate !== undefined ? { endDate: endDate ?? null } : {}),
          ...(status !== undefined ? { status } : {}),
        },
        include: {
          project: { select: { id: true, name: true } },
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
      });

      const totalTasks = updatedSprint.tasks.length;
      const completedTasks = updatedSprint.tasks.filter((t) => t.completed).length;
      const formatted = {
        ...updatedSprint,
        stats: {
          totalTasks,
          completedTasks,
          activeTasks: totalTasks - completedTasks,
          completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        },
      };

      sseManager.broadcast('sprint:updated', { sprint: formatted, projectId });
      if (status === 'COMPLETED' && moveIncompleteToBacklog) {
        sseManager.broadcast('task:updated', { projectId });
      }

      res.json(formatted);
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/projects/:id/sprints/:sprintId - usunięcie sprintu (tylko OWNER i MEMBER)
projectsRouter.delete(
  '/:id/sprints/:sprintId',
  validate({ params: projectSprintParamsSchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const projectId = req.params.id as unknown as number;
    const sprintId = req.params.sprintId as unknown as number;

    try {
      const membership = await getProjectMembership(projectId, userId);
      if (!membership) {
        throw AppError.notFound('Project not found');
      }
      if (membership.role === 'VIEWER') {
        throw AppError.forbidden('Viewers cannot delete sprints');
      }

      const existing = await prisma.sprint.findUnique({
        where: { id: sprintId },
      });
      if (!existing || existing.projectId !== projectId) {
        throw AppError.notFound('Sprint not found in this project');
      }

      await prisma.sprint.delete({
        where: { id: sprintId },
      });

      sseManager.broadcast('sprint:deleted', { sprintId, projectId });
      sseManager.broadcast('task:updated', { projectId });

      res.json({ message: 'Sprint deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/projects/:id/activity - ostatnia historia aktywności w projekcie
projectsRouter.get(
  '/:id/activity',
  validate({ params: numericIdParamSchema }),
  async (req, res, next) => {
    const userId = req.user!.id;
    const projectId = req.params.id as unknown as number;

    try {
      const membership = await getProjectMembership(projectId, userId);
      if (!membership) {
        throw AppError.notFound('Project not found');
      }

      const activities = await prisma.activityLog.findMany({
        where: { projectId },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          user: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
          task: {
            select: { id: true, title: true },
          },
        },
      });

      res.json(activities);
    } catch (error) {
      next(error);
    }
  }
);
