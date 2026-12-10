import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PaymentsService {
  private readonly stripe: Stripe | null = null;
  private readonly logger = new Logger(PaymentsService.name);
  private readonly isMockMode: boolean;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const stripeKey = this.config.get<string>('STRIPE_SECRET_KEY');

    // If the key is missing or starts with 'sk_test_mock', use mock mode
    this.isMockMode = !stripeKey || stripeKey.includes('mock');

    if (!this.isMockMode && stripeKey) {
      this.stripe = new Stripe(stripeKey);
    } else {
      this.logger.warn('Stripe is running in MOCK mode (no valid API key provided)');
    }
  }

  async createPaymentIntent(orderId: string, amountCents: number) {
    try {
      let stripeId: string;
      let clientSecret: string;

      if (this.isMockMode) {
        // Generate mock data for local development
        stripeId = `pi_mock_${Date.now()}`;
        clientSecret = `pi_mock_secret_${Date.now()}`;
      } else {
        // Real Stripe API call
        const paymentIntent = await this.stripe!.paymentIntents.create({
          amount: amountCents,
          currency: 'usd',
          metadata: { orderId },
        });
        stripeId = paymentIntent.id;
        clientSecret = paymentIntent.client_secret!;
      }

      // Save to database (using upsert for idempotency)
      const transaction = await this.prisma.transaction.upsert({
        where: { orderId },
        create: {
          orderId,
          amountCents,
          stripeId,
          clientSecret,
          status: 'pending',
        },
        update: {
          stripeId,
          clientSecret,
          status: 'pending',
        },
      });

      return transaction;
    } catch (error) {
      this.logger.error('Failed to create payment intent', error);
      throw new InternalServerErrorException('Failed to create payment intent');
    }
  }
}
