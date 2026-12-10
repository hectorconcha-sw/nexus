import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { CheckoutItem } from './orders.types'; // 👈 Import type

export interface IOrdersActivities {
  // 👇 Replace any[] with CheckoutItem[]
  reserveInventory(orderId: string, items: CheckoutItem[], amountCents: number): Promise<string>;
  processPayment(orderId: string, amountCents: number): Promise<string>;
  releaseInventory(reservationId: string): Promise<void>;
}

@Injectable()
export class OrdersActivities implements IOrdersActivities {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  // 👇 Replace any[] with CheckoutItem[]
  async reserveInventory(
    orderId: string,
    items: CheckoutItem[],
    amountCents: number,
  ): Promise<string> {
    const existing = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { status: true },
    });
    if (existing?.status === 'PAID') return 'already_reserved';

    await this.prisma.order.upsert({
      where: { id: orderId },
      create: {
        id: orderId,
        userId: 'user-123',
        status: 'PENDING',
        totalCents: amountCents,
        items: {
          // 👇 Replace any with CheckoutItem
          create: items.map((item: CheckoutItem) => ({
            productId: item.productId,
            productName: item.name || 'Unknown Product',
            unitPriceCents: item.priceCents || 0,
            quantity: item.quantity,
          })),
        },
      },
      update: {},
    });

    const inventoryApi = this.config.get<string>('INVENTORY_API');
    const item = items[0];
    if (!item) throw new Error('No items provided');

    const res = await fetch(`${inventoryApi}/reserve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId: item.productId,
        quantity: item.quantity,
      }),
    });

    if (!res.ok) {
      throw new Error(`Inventory reservation failed: ${res.status} ${await res.text()}`);
    }

    const data = (await res.json()) as { id: string };
    return data.id;
  }

  async processPayment(orderId: string, amountCents: number): Promise<string> {
    // 1. Idempotency check
    const existing = await this.prisma.payment.findUnique({ where: { orderId } });
    if (existing?.status === 'SUCCEEDED') return existing.id;

    const paymentsApi = this.config.get<string>('PAYMENTS_API');

    // 2. Call the Payments Service
    const res = await fetch(`${paymentsApi}/intent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, amountCents }),
    });

    if (!res.ok) {
      throw new Error(`Payment initiation failed: ${res.status} ${await res.text()}`);
    }

    const data = (await res.json()) as { id: string; status: string };

    // For this local test, we will assume the payment succeeded instantly.
    // In a real Stripe flow, the workflow would pause here and wait for a webhook Signal.

    const paymentId = data.id;

    // 3. Update the local Orders database
    await this.prisma.payment.upsert({
      where: { orderId },
      create: { orderId, amountCents, status: 'SUCCEEDED', providerRef: paymentId },
      update: { status: 'SUCCEEDED', providerRef: paymentId },
    });

    await this.prisma.order.update({
      where: { id: orderId },
      data: { status: 'PAID' },
    });

    return paymentId;
  }

  async releaseInventory(reservationId: string): Promise<void> {
    const inventoryApi = this.config.get<string>('INVENTORY_API');
    await fetch(`${inventoryApi}/reserve/${reservationId}/release`, {
      method: 'POST',
    });
  }
}
