import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../server.js';
import { prisma } from '../lib/prisma.js';

describe('Tags and Global Search Integration Tests', () => {
  let ownerToken: string;
  let ownerUser: { id: number; email: string };
  let memberToken: string;
  let memberUser: { id: number; email: string };
  let viewerToken: string;
  let viewerUser: { id: number; email: string };

  let testProjectId: number;
  let createdTagId: number;
  let createdTaskId: number;

  beforeAll(async () => {
    // Rejestracja właściciela
    const ownerRes = await request(app).post('/api/auth/register').send({
      name: 'Tags Owner',
      email: `tags-owner-${Date.now()}@example.com`,
      password: 'Password123!',
    });
    ownerToken = ownerRes.body.token;
    ownerUser = ownerRes.body.user;

    // Rejestracja członka
    const memberRes = await request(app).post('/api/auth/register').send({
      name: 'Tags Member',
      email: `tags-member-${Date.now()}@example.com`,
      password: 'Password123!',
    });
    memberToken = memberRes.body.token;
    memberUser = memberRes.body.user;

    // Rejestracja widza
    const viewerRes = await request(app).post('/api/auth/register').send({
      name: 'Tags Viewer',
      email: `tags-viewer-${Date.now()}@example.com`,
      password: 'Password123!',
    });
    viewerToken = viewerRes.body.token;
    viewerUser = viewerRes.body.user;

    // Utworzenie projektu testowego
    const projectRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Projekt Tagów i Wyszukiwarki',
        description: 'Projekt do testowania tagów oraz command palette',
      });
    testProjectId = projectRes.body.id;

    // Dodanie członka
    await request(app)
      .post(`/api/projects/${testProjectId}/members`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: memberUser.email, role: 'MEMBER' });

    // Dodanie widza
    await request(app)
      .post(`/api/projects/${testProjectId}/members`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: viewerUser.email, role: 'VIEWER' });
  });

  afterAll(async () => {
    if (testProjectId) {
      await prisma.project.deleteMany({ where: { id: testProjectId } });
    }
    await prisma.user.deleteMany({
      where: {
        id: { in: [ownerUser?.id, memberUser?.id, viewerUser?.id].filter(Boolean) as number[] },
      },
    });
  });

  it('POST /api/projects/:id/tags - członek (MEMBER) może utworzyć tag', async () => {
    const res = await request(app)
      .post(`/api/projects/${testProjectId}/tags`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        name: 'Frontend',
        color: '#3b82f6',
      });

    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Frontend');
    expect(res.body.color).toBe('#3b82f6');
    expect(res.body.projectId).toBe(testProjectId);
    createdTagId = res.body.id;
  });

  it('POST /api/projects/:id/tags - odrzuca duplikat nazwy tagu w projekcie (409)', async () => {
    const res = await request(app)
      .post(`/api/projects/${testProjectId}/tags`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'frontend',
        color: '#ef4444',
      });

    expect(res.status).toBe(409);
  });

  it('POST /api/projects/:id/tags - widz (VIEWER) NIE może tworzyć tagów (403)', async () => {
    const res = await request(app)
      .post(`/api/projects/${testProjectId}/tags`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({
        name: 'Backend',
        color: '#10b981',
      });

    expect(res.status).toBe(403);
  });

  it('GET /api/projects/:id/tags - pobiera listę tagów projektu', async () => {
    const res = await request(app)
      .get(`/api/projects/${testProjectId}/tags`)
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(1);
    expect(res.body[0].name).toBe('Frontend');
  });

  it('PATCH /api/projects/:id/tags/:tagId - edycja nazwy i koloru tagu', async () => {
    const res = await request(app)
      .patch(`/api/projects/${testProjectId}/tags/${createdTagId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'UI/UX',
        color: '#8b5cf6',
      });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe('UI/UX');
    expect(res.body.color).toBe('#8b5cf6');
  });

  it('POST /api/tasks - tworzy zadanie z przypisanym tagiem', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        title: 'Zadanie z tagiem UI/UX',
        description: 'Opis zadania do testów wyszukiwarki i tagów',
        projectId: testProjectId,
        tagIds: [createdTagId],
      });

    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Zadanie z tagiem UI/UX');
    expect(Array.isArray(res.body.tags)).toBe(true);
    expect(res.body.tags.length).toBe(1);
    expect(res.body.tags[0].name).toBe('UI/UX');
    createdTaskId = res.body.id;
  });

  it('GET /api/tasks?tagId=... - filtruje zadania po tagu', async () => {
    const res = await request(app)
      .get(`/api/tasks?projectId=${testProjectId}&tagId=${createdTagId}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].id).toBe(createdTaskId);
  });

  it('PATCH /api/tasks/:id - aktualizuje tagi zadania', async () => {
    // Utwórz drugi tag
    const secondTagRes = await request(app)
      .post(`/api/projects/${testProjectId}/tags`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Pilne', color: '#ef4444' });

    const secondTagId = secondTagRes.body.id;

    const res = await request(app)
      .patch(`/api/tasks/${createdTaskId}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        tagIds: [createdTagId, secondTagId],
      });

    expect(res.status).toBe(200);
    expect(res.body.tags.length).toBe(2);
  });

  it('GET /api/search?q=... - globalna wyszukiwarka zwraca pasujące zadania, projekty i tagi', async () => {
    const res = await request(app)
      .get('/api/search?q=UI/UX')
      .set('Authorization', `Bearer ${memberToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('tasks');
    expect(res.body).toHaveProperty('projects');
    expect(res.body).toHaveProperty('tags');

    expect(res.body.tasks.some((t: any) => t.id === createdTaskId)).toBe(true);
    expect(res.body.tags.some((t: any) => t.id === createdTagId)).toBe(true);
  });

  it('DELETE /api/projects/:id/tags/:tagId - usunięcie tagu', async () => {
    const res = await request(app)
      .delete(`/api/projects/${testProjectId}/tags/${createdTagId}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);

    // Sprawdź czy zadanie nadal istnieje
    const taskRes = await request(app)
      .get(`/api/tasks/${createdTaskId}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(taskRes.status).toBe(200);
    expect(taskRes.body.tags.length).toBe(1); // Pozostał tylko drugi tag ("Pilne")
  });
});
