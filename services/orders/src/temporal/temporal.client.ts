import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Client, Connection } from '@temporalio/client';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class TemporalClient implements OnModuleInit, OnModuleDestroy {
  private connection: Connection;
  public client: Client;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit() {
    this.connection = await Connection.connect({
      address: this.config.getOrThrow<string>('TEMPORAL_ADDRESS'),
    });
    this.client = new Client({
      connection: this.connection,
      namespace: this.config.getOrThrow<string>('TEMPORAL_NAMESPACE'),
    });
  }

  async onModuleDestroy() {
    await this.connection.close();
  }
}
