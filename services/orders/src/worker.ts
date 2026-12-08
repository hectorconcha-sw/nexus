import './tracing';
import { NativeConnection, Worker } from '@temporalio/worker';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { OrdersActivities } from './orders/orders.activities';
import { Logger } from '@nestjs/common';

async function run() {
  // 1. Boot up NestJS to get the Dependency Injection container
  const app = await NestFactory.createApplicationContext(AppModule);
  const activities = app.get(OrdersActivities);

  // 2. Connect to Temporal
  const connection = await NativeConnection.connect({
    address: process.env.TEMPORAL_ADDRESS || 'localhost:7233',
  });

  // 3. Create the Worker
  const worker = await Worker.create({
    connection,
    namespace: process.env.TEMPORAL_NAMESPACE || 'default',
    taskQueue: 'orders',
    // Webpack compiles the workflow code on the fly
    workflowsPath: require.resolve('./orders/orders.workflow'),
    activities: {
      reserveInventory: activities.reserveInventory.bind(activities),
      processPayment: activities.processPayment.bind(activities),
      releaseInventory: activities.releaseInventory.bind(activities),
    },
  });

  Logger.log('Temporal Worker started on task queue: orders', 'Worker');

  // 4. Run until the process is killed
  await worker.run();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
