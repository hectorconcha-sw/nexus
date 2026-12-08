import { proxyActivities } from '@temporalio/workflow';
import type { IOrdersActivities } from './orders.activities';
import type { CheckoutItem } from './orders.types'; // 👈 Import type

const { reserveInventory, processPayment, releaseInventory } = proxyActivities<IOrdersActivities>({
  startToCloseTimeout: '1 minute',
  retry: { maximumAttempts: 3, backoffCoefficient: 2 },
});

// 👇 Replace any[] with CheckoutItem[]
export async function checkoutWorkflow(
  orderId: string,
  items: CheckoutItem[],
  amountCents: number,
): Promise<string> {
  let reservationId: string | null = null;
  let paymentId: string | null = null;

  try {
    reservationId = await reserveInventory(orderId, items, amountCents);
    paymentId = await processPayment(orderId, amountCents);
    return `Order ${orderId} completed successfully`;
  } catch (error) {
    if (paymentId) {
      // Refund logic
    }
    if (reservationId) {
      await releaseInventory(reservationId);
    }
    // 👇 Add the `cause` property to satisfy preserve-caught-error
    throw new Error(`Checkout failed: ${error instanceof Error ? error.message : String(error)}`, {
      cause: error,
    });
  }
}
