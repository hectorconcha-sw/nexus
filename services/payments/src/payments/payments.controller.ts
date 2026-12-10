import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { IsInt, IsUUID, Min } from 'class-validator';
import { PaymentsService } from './payments.service';

class CreateIntentDto {
  @IsUUID()
  orderId!: string;

  @IsInt()
  @Min(1)
  amountCents!: number;
}

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('intent')
  @HttpCode(HttpStatus.CREATED)
  async createIntent(@Body() dto: CreateIntentDto) {
    return this.paymentsService.createPaymentIntent(dto.orderId, dto.amountCents);
  }
}
