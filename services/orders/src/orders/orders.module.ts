import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller';
import { OrdersActivities } from './orders.activities';
import { Connection, Client } from '@temporalio/client';

@Module({
  controllers: [OrdersController],
  providers: [
    OrdersActivities,
    {
      provide: Client,
      useFactory: async () => {
        const connection = await Connection.connect({
          address: process.env.TEMPORAL_ADDRESS || 'localhost:7233',
        });
        return new Client({
          connection,
          namespace: process.env.TEMPORAL_NAMESPACE || 'default',
        });
      },
    },
  ],
})
export class OrdersModule {}
