import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { AppError } from './errors.js';

export const MAX_ATTACHMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set<string>([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'application/pdf',
  'text/plain',
  'text/csv',
  'text/markdown',
  'application/json',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/zip',
  'application/x-zip-compressed',
]);

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

export function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName).replace(/[\r\n\0<>:"/\\|?*]+/g, '_').trim();
  const safe = base.length > 0 ? base : 'attachment';
  return safe.slice(0, 180);
}

export async function saveAttachmentBuffer(
  buffer: Buffer,
  originalFilename: string
): Promise<{ storedName: string; sanitizedFilename: string }> {
  if (buffer.length === 0) {
    throw AppError.badRequest('Attachment file cannot be empty');
  }
  if (buffer.length > MAX_ATTACHMENT_SIZE_BYTES) {
    throw AppError.badRequest('Attachment exceeds maximum allowed size of 5 MB');
  }

  const sanitizedFilename = sanitizeFilename(originalFilename);
  const ext = path.extname(sanitizedFilename).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 16);
  const storedName = `${crypto.randomUUID()}${ext}`;

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const targetPath = path.resolve(UPLOADS_DIR, storedName);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw AppError.badRequest('Invalid file storage path');
  }

  await fs.writeFile(targetPath, buffer);
  return { storedName, sanitizedFilename };
}

export function resolveAttachmentPath(storedName: string): string {
  if (path.basename(storedName) !== storedName) {
    throw AppError.badRequest('Invalid attachment reference');
  }
  const fullPath = path.resolve(UPLOADS_DIR, storedName);
  if (!fullPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw AppError.badRequest('Invalid attachment reference');
  }
  return fullPath;
}

export async function deleteAttachmentFile(storedName: string): Promise<void> {
  try {
    const fullPath = resolveAttachmentPath(storedName);
    await fs.unlink(fullPath);
  } catch (err: any) {
    if (err?.code !== 'ENOENT') {
      console.error('Failed to delete attachment file:', err);
    }
  }
}
