import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../server.js';
import { prisma } from '../lib/prisma.js';

describe('Notifications API Integration Tests', () => {
  let userAToken: string;
  let userA: { id: number; email: string; name: string };
  let userBToken: string;
  let userB: { id: number; email: string; name: string };

  let testProjectId: number;
  let testTaskId: number;
  let testNotificationId: number;

  beforeAll(async () => {
    // Rejestracja Użytkownika A (Właściciel)
    const userARes = await request(app).post('/api/auth/register').send({
      name: 'User A',
      email: `user-a-${Date.now()}@example.com`,
      password: 'Password123!',
    });
    userAToken = userARes.body.token;
    userA = userARes.body.user;

    // Rejestracja Użytkownika B (Członek zespołu)
    const userBRes = await request(app).post('/api/auth/register').send({
      name: 'User B',
      email: `user-b-${Date.now()}@example.com`,
      password: 'Password123!',
    });
    userBToken = userBRes.body.token;
    userB = userBRes.body.user;

    // Utworzenie projektu przez Użytkownika A
    const projectRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: 'Projekt Powiadomień',
        description: 'Testowanie centrum powiadomień',
      });
    testProjectId = projectRes.body.id;
  });

  afterAll(async () => {
    if (testProjectId) {
      await prisma.project.deleteMany({ where: { id: testProjectId } });
    }
    await prisma.notification.deleteMany({
      where: {
        userId: { in: [userA?.id, userB?.id].filter(Boolean) as number[] },
      },
    });
    await prisma.user.deleteMany({
      where: {
        id: { in: [userA?.id, userB?.id].filter(Boolean) as number[] },
      },
    });
  });

  it('GET /api/notifications - początkowo brak powiadomień dla Użytkownika B', async () => {
    const res = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${userBToken}`);

    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([]);
    expect(res.body.unreadCount).toBe(0);
  });

  it('POST /api/projects/:id/members - zaproszenie do projektu tworzy powiadomienie dla Użytkownika B', async () => {
    const addMemberRes = await request(app)
      .post(`/api/projects/${testProjectId}/members`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ email: userB.email, role: 'MEMBER' });

    expect(addMemberRes.status).toBe(201);

    // Sprawdź powiadomienia Użytkownika B
    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${userBToken}`);

    expect(notifRes.status).toBe(200);
    expect(notifRes.body.items.length).toBe(1);
    expect(notifRes.body.unreadCount).toBe(1);
    expect(notifRes.body.items[0].type).toBe('PROJECT_INVITATION');
    testNotificationId = notifRes.body.items[0].id;
  });

  it('POST /api/tasks - przypisanie zadania tworzy powiadomienie TASK_ASSIGNED dla Użytkownika B', async () => {
    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        title: 'Zadanie dla Użytkownika B',
        description: 'Opis zadania testowego',
        projectId: testProjectId,
        assignedToId: userB.id,
      });

    expect(taskRes.status).toBe(201);
    testTaskId = taskRes.body.id;

    // Sprawdź powiadomienia Użytkownika B
    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${userBToken}`);

    expect(notifRes.status).toBe(200);
    expect(notifRes.body.items.length).toBe(2);
    expect(notifRes.body.unreadCount).toBe(2);
    expect(notifRes.body.items[0].type).toBe('TASK_ASSIGNED');
  });

  it('POST /api/tasks/:id/comments - komentarz Użytkownika B powiadamia autora zadania (Użytkownika A)', async () => {
    const commentRes = await request(app)
      .post(`/api/tasks/${testTaskId}/comments`)
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ content: 'Rozpocząłem pracę nad tym zadaniem.' });

    expect(commentRes.status).toBe(201);

    // Sprawdź powiadomienia Użytkownika A
    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${userAToken}`);

    expect(notifRes.status).toBe(200);
    expect(notifRes.body.items.length).toBe(1);
    expect(notifRes.body.items[0].type).toBe('TASK_COMMENT');
  });

  it('PATCH /api/notifications/:id/read - Użytkownik B oznacza powiadomienie jako przeczytane', async () => {
    const res = await request(app)
      .patch(`/api/notifications/${testNotificationId}/read`)
      .set('Authorization', `Bearer ${userBToken}`);

    expect(res.status).toBe(200);
    expect(res.body.read).toBe(true);

    const checkRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${userBToken}`);

    expect(checkRes.body.unreadCount).toBe(1); // jedno z dwóch zostało przeczytane
  });

  it('PATCH /api/notifications/:id/read - odmowa dostępu do cudzego powiadomienia (404)', async () => {
    const res = await request(app)
      .patch(`/api/notifications/${testNotificationId}/read`)
      .set('Authorization', `Bearer ${userAToken}`); // Użytkownik A próbuje oznaczyć powiadomienie Użytkownika B

    expect(res.status).toBe(404);
  });

  it('PATCH /api/notifications/read-all - oznacza wszystkie powiadomienia jako przeczytane', async () => {
    const res = await request(app)
      .patch('/api/notifications/read-all')
      .set('Authorization', `Bearer ${userBToken}`);

    expect(res.status).toBe(200);
    expect(res.body.updatedCount).toBe(1);

    const checkRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${userBToken}`);

    expect(checkRes.body.unreadCount).toBe(0);
  });

  it('DELETE /api/notifications/:id - usunięcie powiadomienia przez właściciela', async () => {
    const res = await request(app)
      .delete(`/api/notifications/${testNotificationId}`)
      .set('Authorization', `Bearer ${userBToken}`);

    expect(res.status).toBe(200);

    const checkRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${userBToken}`);

    expect(checkRes.body.items.some((n: any) => n.id === testNotificationId)).toBe(false);
  });
});
