/**
 * WhatsApp Business Cloud API Notification Service for KING SHOP
 * Handles automated order confirmation notifications to 923258448284 and customers.
 * Safely remains inactive if credentials (WHATSAPP_CLOUD_API_TOKEN, WHATSAPP_PHONE_NUMBER_ID) are not set.
 */

export interface WhatsAppCloudNotificationPayload {
  readonly orderRef: string;
  readonly customerName?: string;
  readonly customerPhone?: string;
  readonly deliveryAddress?: string;
  readonly items: readonly { readonly name: string; readonly quantity: number; readonly price: number }[];
  readonly subtotal: number;
  readonly discountAmount: number;
  readonly finalTotal: number;
  readonly paymentMethod: string;
}

export interface WhatsAppNotificationResult {
  readonly sent: boolean;
  readonly messageId?: string;
  readonly error?: string;
  readonly inactiveReason?: string;
}

export async function sendWhatsAppCloudOrderNotification(
  payload: WhatsAppCloudNotificationPayload,
  recipientPhone: string = '923258448284'
): Promise<WhatsAppNotificationResult> {
  const token = process.env.WHATSAPP_CLOUD_API_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!token || !phoneId) {
    return {
      sent: false,
      inactiveReason: 'Meta WhatsApp Cloud API credentials (WHATSAPP_CLOUD_API_TOKEN / WHATSAPP_PHONE_NUMBER_ID) not configured.',
    };
  }

  try {
    const itemsSummary = payload.items
      .map((i) => `• ${i.name} (x${i.quantity}) - Rs. ${i.price * i.quantity}`)
      .join('\n');

    const textBody = `🚨 *NEW KING SHOP ORDER* 🚨\n\n` +
      `*Order ID:* ${payload.orderRef}\n` +
      `*Customer:* ${payload.customerName || 'Valued Customer'}\n` +
      `*Phone:* ${payload.customerPhone || 'N/A'}\n` +
      `*Address:* ${payload.deliveryAddress || 'N/A'}\n` +
      `*Payment:* ${payload.paymentMethod}\n\n` +
      `*Items:*\n${itemsSummary}\n\n` +
      `*Subtotal:* Rs. ${payload.subtotal}\n` +
      `*Discount:* Rs. ${payload.discountAmount}\n` +
      `*Total:* Rs. ${payload.finalTotal}\n\n` +
      `_Automated notification via KING SHOP Cloud API_`;

    const url = `https://graph.facebook.com/v19.0/${phoneId}/messages`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: recipientPhone.replace(/\D/g, ''),
        type: 'text',
        text: { body: textBody },
      }),
    });

    const data = (await response.json()) as any;
    if (!response.ok) {
      return {
        sent: false,
        error: data?.error?.message || `HTTP ${response.status} error from WhatsApp API`,
      };
    }

    const messageId = data?.messages?.[0]?.id;
    return {
      sent: true,
      messageId,
    };
  } catch (err: any) {
    return {
      sent: false,
      error: err?.message || 'Network exception during WhatsApp Cloud API dispatch',
    };
  }
}
