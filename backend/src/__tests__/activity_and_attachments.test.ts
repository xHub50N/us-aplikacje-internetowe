import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../server.js';
import { prisma } from '../lib/prisma.js';

describe('Activity Log & Attachments API Integration Tests', () => {
  let ownerToken: string;
  let memberToken: string;
  let viewerToken: string;
  let outsiderToken: string;
  let ownerId: number;
  let memberId: number;
  let viewerId: number;
  let outsiderId: number;
  let projectId: number;
  let taskId: number;
  let attachmentId: number;

  beforeAll(async () => {
    const ts = Date.now();
    const ownerRes = await request(app).post('/api/auth/register').send({
      name: 'Audit Owner',
      email: `audit-owner-${ts}@example.com`,
      password: 'Password123!',
    });
    ownerToken = ownerRes.body.token;
    ownerId = ownerRes.body.user.id;

    const memberRes = await request(app).post('/api/auth/register').send({
      name: 'Audit Member',
      email: `audit-member-${ts}@example.com`,
      password: 'Password123!',
    });
    memberToken = memberRes.body.token;
    memberId = memberRes.body.user.id;

    const viewerRes = await request(app).post('/api/auth/register').send({
      name: 'Audit Viewer',
      email: `audit-viewer-${ts}@example.com`,
      password: 'Password123!',
    });
    viewerToken = viewerRes.body.token;
    viewerId = viewerRes.body.user.id;

    const outsiderRes = await request(app).post('/api/auth/register').send({
      name: 'Audit Outsider',
      email: `audit-outsider-${ts}@example.com`,
      password: 'Password123!',
    });
    outsiderToken = outsiderRes.body.token;
    outsiderId = outsiderRes.body.user.id;

    const projRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Projekt Audytu i Załączników' });
    projectId = projRes.body.id;

    await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ userId: memberId, role: 'MEMBER' });

    await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ userId: viewerId, role: 'VIEWER' });

    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Zadanie z historią i plikami',
        projectId,
        priority: 'LOW',
      });
    taskId = taskRes.body.id;
  });

  afterAll(async () => {
    await prisma.project.deleteMany({ where: { id: projectId } });
    await prisma.user.deleteMany({
      where: { id: { in: [ownerId, memberId, viewerId, outsiderId] } },
    });
  });

  it('Zapisuje historię aktywności przy utworzeniu, aktualizacji i ukończeniu zadania', async () => {
    const updateRes = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        priority: 'HIGH',
        assignedToId: memberId,
        completed: true,
      });
    expect(updateRes.status).toBe(200);

    // Chwila na zapis asynchronicznych logów aktywności
    await new Promise((r) => setTimeout(r, 80));

    const actRes = await request(app)
      .get(`/api/tasks/${taskId}/activity`)
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(actRes.status).toBe(200);
    const actions = actRes.body.map((a: any) => a.action);
    expect(actions).toContain('TASK_CREATED');
    expect(actions).toContain('TASK_UPDATED');
    expect(actions).toContain('TASK_ASSIGNED');
    expect(actions).toContain('TASK_COMPLETED');

    const projActRes = await request(app)
      .get(`/api/projects/${projectId}/activity`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(projActRes.status).toBe(200);
    expect(projActRes.body.length).toBeGreaterThanOrEqual(4);
  });

  it('POST /api/tasks/:id/attachments - odrzuca niebezpieczny typ MIME (text/html) (400)', async () => {
    const res = await request(app)
      .post(`/api/tasks/${taskId}/attachments`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        filename: 'xss.html',
        mimeType: 'text/html',
        contentBase64: Buffer.from('<script>alert(1)</script>').toString('base64'),
      });

    expect(res.status).toBe(400);
  });

  it('POST /api/tasks/:id/attachments - widz (VIEWER) NIE może dodawać załączników (403)', async () => {
    const res = await request(app)
      .post(`/api/tasks/${taskId}/attachments`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({
        filename: 'notatka.txt',
        mimeType: 'text/plain',
        contentBase64: Buffer.from('Test viewer upload').toString('base64'),
      });

    expect(res.status).toBe(403);
  });

  it('POST + GET + DOWNLOAD /api/tasks/:id/attachments - pełny przepływ wgrania i bezpiecznego pobrania pliku', async () => {
    const fileContent = 'Specyfikacja zadania — załącznik testowy 123';
    const uploadRes = await request(app)
      .post(`/api/tasks/${taskId}/attachments`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        filename: '../../specyfikacja.txt',
        mimeType: 'text/plain',
        contentBase64: Buffer.from(fileContent, 'utf-8').toString('base64'),
      });

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.filename).toBe('specyfikacja.txt');
    expect(uploadRes.body.size).toBe(Buffer.byteLength(fileContent, 'utf-8'));
    attachmentId = uploadRes.body.id;

    // Lista załączników dostępna dla VIEWERa
    const listRes = await request(app)
      .get(`/api/tasks/${taskId}/attachments`)
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.length).toBe(1);
    expect(listRes.body[0].id).toBe(attachmentId);

    // Pobranie pliku przez VIEWERa działa i zwraca oryginalną treść
    const dlRes = await request(app)
      .get(`/api/tasks/${taskId}/attachments/${attachmentId}/download`)
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(dlRes.status).toBe(200);
    expect(dlRes.text).toBe(fileContent);
    expect(dlRes.headers['x-content-type-options']).toBe('nosniff');

    // Osoba spoza projektu dostaje 404
    const outsiderRes = await request(app)
      .get(`/api/tasks/${taskId}/attachments/${attachmentId}/download`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(outsiderRes.status).toBe(404);
  });

  it('DELETE /api/tasks/:id/attachments/:attachmentId - VIEWER dostaje 403, a uploader/OWNER może usunąć plik', async () => {
    const viewerDel = await request(app)
      .delete(`/api/tasks/${taskId}/attachments/${attachmentId}`)
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(viewerDel.status).toBe(403);

    const ownerDel = await request(app)
      .delete(`/api/tasks/${taskId}/attachments/${attachmentId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerDel.status).toBe(200);

    await new Promise((r) => setTimeout(r, 80));

    const actRes = await request(app)
      .get(`/api/tasks/${taskId}/activity`)
      .set('Authorization', `Bearer ${ownerToken}`);
    const actions = actRes.body.map((a: any) => a.action);
    expect(actions).toContain('ATTACHMENT_ADDED');
    expect(actions).toContain('ATTACHMENT_DELETED');
  });
});
