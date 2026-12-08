import {
  Controller,
  Post,
  Body,
  Headers,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { Client } from '@temporalio/client';
import { checkoutWorkflow } from './orders.workflow';
import { z } from 'zod';

// 👇 Define the schema using Zod. No decorators, no magic.
const CheckoutSchema = z.object({
  orderId: z.string().uuid(),
  amountCents: z.number().int().positive(),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().positive(),
      }),
    )
    .min(1),
});

@Controller('orders')
export class OrdersController {
  constructor(private readonly temporalClient: Client) {}

  @Post('checkout')
  async checkout(@Body() body: unknown, @Headers('x-user-id') userId: string) {
    if (!userId) throw new UnauthorizedException('x-user-id header is required');

    // 👇 Validate the body using Zod
    const result = CheckoutSchema.safeParse(body);

    if (!result.success) {
      throw new BadRequestException(result.error.issues);
    }

    const dto = result.data; // Fully typed and validated!

    const handle = await this.temporalClient.workflow.start(checkoutWorkflow, {
      args: [dto.orderId, dto.items, dto.amountCents],
      taskQueue: 'orders',
      workflowId: `order-${dto.orderId}`,
    });

    return { workflowId: handle.workflowId };
  }
}
