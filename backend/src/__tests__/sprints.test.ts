import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../server.js';
import { prisma } from '../lib/prisma.js';

describe('Sprints API Integration Tests', () => {
  let ownerToken: string;
  let memberToken: string;
  let viewerToken: string;
  let ownerId: number;
  let memberId: number;
  let viewerId: number;
  let projectId: number;
  let sprintId: number;
  let taskDoneId: number;
  let taskActiveId: number;

  beforeAll(async () => {
    const ts = Date.now();
    const ownerRes = await request(app).post('/api/auth/register').send({
      name: 'Sprint Owner',
      email: `sprint-owner-${ts}@example.com`,
      password: 'Password123!',
    });
    ownerToken = ownerRes.body.token;
    ownerId = ownerRes.body.user.id;

    const memberRes = await request(app).post('/api/auth/register').send({
      name: 'Sprint Member',
      email: `sprint-member-${ts}@example.com`,
      password: 'Password123!',
    });
    memberToken = memberRes.body.token;
    memberId = memberRes.body.user.id;

    const viewerRes = await request(app).post('/api/auth/register').send({
      name: 'Sprint Viewer',
      email: `sprint-viewer-${ts}@example.com`,
      password: 'Password123!',
    });
    viewerToken = viewerRes.body.token;
    viewerId = viewerRes.body.user.id;

    const projRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Projekt Sprintów' });
    projectId = projRes.body.id;

    await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ userId: memberId, role: 'MEMBER' });

    await request(app)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ userId: viewerId, role: 'VIEWER' });
  });

  afterAll(async () => {
    await prisma.project.deleteMany({ where: { id: projectId } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, memberId, viewerId] } } });
  });

  it('POST /api/projects/:id/sprints - członek (MEMBER) może utworzyć sprint', async () => {
    const res = await request(app)
      .post(`/api/projects/${projectId}/sprints`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        name: 'Sprint 1',
        goal: 'Dowieźć moduł logowania i sprintów',
        startDate: new Date('2026-12-01T00:00:00.000Z').toISOString(),
        endDate: new Date('2026-12-14T23:59:59.000Z').toISOString(),
        status: 'PLANNED',
      });

    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Sprint 1');
    expect(res.body.status).toBe('PLANNED');
    expect(res.body.stats.totalTasks).toBe(0);
    sprintId = res.body.id;
  });

  it('POST /api/projects/:id/sprints - widz (VIEWER) NIE może tworzyć sprintów (403)', async () => {
    const res = await request(app)
      .post(`/api/projects/${projectId}/sprints`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ name: 'Nieautoryzowany Sprint' });

    expect(res.status).toBe(403);
  });

  it('POST /api/tasks + GET /api/tasks?sprintId=... - przypisanie i filtrowanie zadań po sprincie oraz backlogu', async () => {
    const t1 = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Ukończone zadanie w sprincie',
        projectId,
        sprintId,
        completed: true,
      });
    expect(t1.status).toBe(201);
    expect(t1.body.sprintId).toBe(sprintId);
    taskDoneId = t1.body.id;

    const t2 = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Otwarte zadanie w sprincie',
        projectId,
        sprintId,
        completed: false,
      });
    expect(t2.status).toBe(201);
    taskActiveId = t2.body.id;

    const tBacklog = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Zadanie w backlogu',
        projectId,
      });
    expect(tBacklog.status).toBe(201);
    expect(tBacklog.body.sprintId).toBeNull();

    const sprintTasksRes = await request(app)
      .get(`/api/tasks?projectId=${projectId}&sprintId=${sprintId}`)
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(sprintTasksRes.status).toBe(200);
    expect(sprintTasksRes.body.length).toBe(2);

    const backlogTasksRes = await request(app)
      .get(`/api/tasks?projectId=${projectId}&sprintId=none`)
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(backlogTasksRes.status).toBe(200);
    expect(backlogTasksRes.body.length).toBe(1);
    expect(backlogTasksRes.body[0].title).toBe('Zadanie w backlogu');
  });

  it('GET /api/sprints - zwraca sprint ze statystykami ukończenia', async () => {
    const res = await request(app)
      .get(`/api/sprints?projectId=${projectId}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].stats).toEqual({
      totalTasks: 2,
      completedTasks: 1,
      activeTasks: 1,
      completionRate: 50,
    });
  });

  it('PATCH /api/projects/:id/sprints/:sprintId - uruchomienie i zakończenie sprintu z przeniesieniem otwartych zadań do backlogu', async () => {
    const startRes = await request(app)
      .patch(`/api/projects/${projectId}/sprints/${sprintId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'ACTIVE' });
    expect(startRes.status).toBe(200);
    expect(startRes.body.status).toBe('ACTIVE');

    const completeRes = await request(app)
      .patch(`/api/projects/${projectId}/sprints/${sprintId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'COMPLETED', moveIncompleteToBacklog: true });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.status).toBe('COMPLETED');
    // Tylko ukończone zadanie zostało w sprincie
    expect(completeRes.body.stats.totalTasks).toBe(1);
    expect(completeRes.body.stats.completedTasks).toBe(1);

    // Otwarte zadanie powinno mieć teraz sprintId = null
    const activeTaskRes = await request(app)
      .get(`/api/tasks/${taskActiveId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(activeTaskRes.status).toBe(200);
    expect(activeTaskRes.body.sprintId).toBeNull();

    // Ukończone zadanie nadal ma sprintId
    const doneTaskRes = await request(app)
      .get(`/api/tasks/${taskDoneId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(doneTaskRes.status).toBe(200);
    expect(doneTaskRes.body.sprintId).toBe(sprintId);
  });

  it('DELETE /api/projects/:id/sprints/:sprintId - usunięcie sprintu odłącza zadania bez ich usuwania', async () => {
    const delRes = await request(app)
      .delete(`/api/projects/${projectId}/sprints/${sprintId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(delRes.status).toBe(200);

    const doneTaskRes = await request(app)
      .get(`/api/tasks/${taskDoneId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(doneTaskRes.status).toBe(200);
    expect(doneTaskRes.body.sprintId).toBeNull();
  });
});
