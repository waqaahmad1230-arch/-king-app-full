import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sendWhatsAppCloudOrderNotification } from '../server/whatsappCloudApi.ts';

describe('KING SHOP WhatsApp Cloud API Service', () => {
  it('returns inactive reason when credentials are missing', async () => {
    const prevToken = process.env.WHATSAPP_CLOUD_API_TOKEN;
    const prevPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    delete process.env.WHATSAPP_CLOUD_API_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;

    const res = await sendWhatsAppCloudOrderNotification({
      orderRef: 'ORD-TEST-123',
      items: [{ name: 'Test Phone', quantity: 1, price: 50000 }],
      subtotal: 50000,
      discountAmount: 0,
      finalTotal: 50000,
      paymentMethod: 'COD',
    });

    assert.equal(res.sent, false);
    assert.ok(res.inactiveReason);

    if (prevToken) process.env.WHATSAPP_CLOUD_API_TOKEN = prevToken;
    if (prevPhoneId) process.env.WHATSAPP_PHONE_NUMBER_ID = prevPhoneId;
  });
});
