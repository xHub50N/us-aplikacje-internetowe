import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name must not exceed 100 characters'),
  email: z.string().trim().toLowerCase().email('A valid email address is required'),
  password: z.string().min(8, 'Password must be at least 8 characters long').max(128, 'Password must not exceed 128 characters'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('A valid email address is required'),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('A valid email address is required'),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1, 'Reset token is required'),
  password: z.string().min(8, 'Password must be at least 8 characters long').max(128, 'Password must not exceed 128 characters'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().trim().min(1, 'Refresh token is required'),
});

export const logoutSchema = z.object({
  refreshToken: z.string().trim().optional(),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1, 'Name cannot be empty').max(100, 'Name must not exceed 100 characters').optional(),
  avatarUrl: z.string().trim().max(500000, 'Avatar payload is too large').nullable().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters long').max(128, 'New password must not exceed 128 characters'),
});

export const numericIdParamSchema = z.object({
  id: z
    .string()
    .regex(/^\d+$/, 'ID must be a positive integer')
    .transform((val) => Number(val))
    .refine((val) => Number.isInteger(val) && val > 0, 'ID must be a positive integer'),
});

export const createProjectSchema = z.object({
  name: z.string().trim().min(1, 'Project name is required').max(255, 'Project name must not exceed 255 characters'),
  description: z.string().trim().max(1000, 'Description must not exceed 1000 characters').nullable().optional(),
});

export const updateProjectSchema = z.object({
  name: z.string().trim().min(1, 'Project name cannot be empty').max(255, 'Project name must not exceed 255 characters').optional(),
  description: z.string().trim().max(1000, 'Description must not exceed 1000 characters').nullable().optional(),
});

export const projectRoleEnum = z.enum(['OWNER', 'MEMBER', 'VIEWER']);

export const addProjectMemberSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('A valid email address is required').optional(),
    userId: z.number().int().positive('User ID must be a positive integer').optional(),
    role: projectRoleEnum.optional(),
  })
  .refine((data) => data.email !== undefined || data.userId !== undefined, {
    message: 'Either email or userId must be provided',
  });

export const projectMemberParamsSchema = z.object({
  id: z
    .string()
    .regex(/^\d+$/, 'Project ID must be a positive integer')
    .transform((val) => Number(val)),
  userId: z
    .string()
    .regex(/^\d+$/, 'User ID must be a positive integer')
    .transform((val) => Number(val)),
});

export const createTagSchema = z.object({
  name: z.string().trim().min(1, 'Tag name is required').max(50, 'Tag name must not exceed 50 characters'),
  color: z
    .string()
    .trim()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Color must be a valid hex code (e.g. #6366f1)')
    .optional(),
});

export const updateTagSchema = z.object({
  name: z.string().trim().min(1, 'Tag name cannot be empty').max(50, 'Tag name must not exceed 50 characters').optional(),
  color: z
    .string()
    .trim()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Color must be a valid hex code (e.g. #6366f1)')
    .optional(),
});

export const projectTagParamsSchema = z.object({
  id: z
    .string()
    .regex(/^\d+$/, 'Project ID must be a positive integer')
    .transform((val) => Number(val)),
  tagId: z
    .string()
    .regex(/^\d+$/, 'Tag ID must be a positive integer')
    .transform((val) => Number(val)),
});

export const priorityEnum = z.enum(['LOW', 'MEDIUM', 'HIGH']);

export const createTaskSchema = z.object({
  title: z.string().trim().min(1, 'Task title is required').max(255, 'Task title must not exceed 255 characters'),
  description: z.string().trim().max(2000, 'Description must not exceed 2000 characters').nullable().optional(),
  completed: z.boolean().optional(),
  priority: priorityEnum.optional(),
  dueDate: z
    .string()
    .datetime({ message: 'dueDate must be a valid ISO 8601 date-time string' })
    .transform((val) => new Date(val))
    .nullable()
    .optional(),
  projectId: z.number().int().positive('Valid projectId is required'),
  assignedToId: z.number().int().positive('Invalid assignedToId').nullable().optional(),
  tagIds: z.array(z.number().int().positive('Invalid tag ID')).optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(1, 'Task title cannot be empty').max(255, 'Task title must not exceed 255 characters').optional(),
  description: z.string().trim().max(2000, 'Description must not exceed 2000 characters').nullable().optional(),
  completed: z.boolean().optional(),
  priority: priorityEnum.optional(),
  dueDate: z
    .string()
    .datetime({ message: 'dueDate must be a valid ISO 8601 date-time string' })
    .transform((val) => new Date(val))
    .nullable()
    .optional(),
  projectId: z.number().int().positive('Invalid projectId').optional(),
  assignedToId: z.number().int().positive('Invalid assignedToId').nullable().optional(),
  tagIds: z.array(z.number().int().positive('Invalid tag ID')).optional(),
});

export const taskQuerySchema = z.object({
  projectId: z
    .string()
    .regex(/^\d+$/, 'Invalid projectId query parameter')
    .transform((val) => Number(val))
    .optional(),
  completed: z
    .enum(['true', 'false'])
    .transform((val) => val === 'true')
    .optional(),
  priority: priorityEnum.optional(),
  assignedToId: z
    .string()
    .regex(/^\d+$/, 'Invalid assignedToId query parameter')
    .transform((val) => Number(val))
    .optional(),
  assignedToMe: z
    .enum(['true', 'false'])
    .transform((val) => val === 'true')
    .optional(),
  tagId: z
    .string()
    .regex(/^\d+$/, 'Invalid tagId query parameter')
    .transform((val) => Number(val))
    .optional(),
  search: z.string().trim().min(1).optional(),
  sortBy: z.enum(['createdAt', 'dueDate', 'title', 'priority']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  page: z
    .union([z.string().regex(/^\d+$/).transform(Number), z.number().int().positive()])
    .refine((val) => val >= 1, 'Page must be at least 1')
    .optional(),
  limit: z
    .union([z.string().regex(/^\d+$/).transform(Number), z.number().int().positive()])
    .refine((val) => val >= 1 && val <= 100, 'Limit must be between 1 and 100')
    .optional(),
});

export const createTaskCommentSchema = z.object({
  content: z.string().trim().min(1, 'Comment content cannot be empty').max(2000, 'Comment must not exceed 2000 characters'),
});

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1, 'Search query must not be empty').max(100, 'Search query too long'),
});

export const notificationQuerySchema = z.object({
  unreadOnly: z
    .enum(['true', 'false'])
    .transform((val) => val === 'true')
    .optional(),
  limit: z
    .union([z.string().regex(/^\d+$/).transform(Number), z.number().int().positive()])
    .refine((val) => val >= 1 && val <= 100, 'Limit must be between 1 and 100')
    .optional(),
});
