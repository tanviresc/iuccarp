import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('FR-38: Multi-channel notifications in English and Bangla with console stubs', () => {
  it('TC-FR-38-1: creates in-app, email, and SMS notifications in English and Bangla and marks delivery_status=sent', async () => {
    const { app, notificationService, emailLogs, smsLogs } = await createTestHarness();

    const enSent = await notificationService.send({
      userId: 1,
      email: '2024-3-60-001@std.ewubd.edu',
      mobileMasked: '+88017****0001',
      eventType: 'PROPOSAL_DECISION',
      channels: ['in_app', 'email', 'sms'],
      language: 'en',
      vars: { title: 'Smart Campus AI', status: 'Approved' },
    });

    expect(enSent).toHaveLength(3);
    expect(enSent.every((n) => n.deliveryStatus === 'sent' && n.language === 'en')).toBe(true);
    expect(emailLogs).toHaveLength(1);
    expect(smsLogs).toHaveLength(1);

    const bnSent = await notificationService.send({
      userId: 1,
      email: '2024-3-60-001@std.ewubd.edu',
      mobileMasked: '+88017****0001',
      eventType: 'ACCOUNT_VERIFICATION',
      channels: ['in_app', 'email'],
      language: 'bn',
      vars: { name: 'Arafat Hossain', status: 'সক্রিয়' },
    });

    expect(bnSent).toHaveLength(2);
    expect(bnSent[0]!.language).toBe('bn');
    expect(bnSent[0]!.title).toContain('অ্যাকাউন্ট');

    // User retrieves and marks notification as read via HTTP API
    const agent = request.agent(app);
    await agent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const listRes = await agent.get('/api/v1/notifications');
    expect(listRes.status).toBe(200);
    expect(listRes.body.items.length).toBeGreaterThanOrEqual(5);

    const firstId = listRes.body.items[0].notificationId;
    const readRes = await agent
      .patch(`/api/v1/notifications/${firstId}/read`)
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(readRes.status).toBe(200);
    expect(readRes.body.item.readAt).not.toBeNull();
  });
});
