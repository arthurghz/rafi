import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { KitchenService } from './kitchen.service';
import { KitchenController } from './kitchen.controller';

@Module({
  imports: [AuthModule],
  controllers: [KitchenController],
  providers: [KitchenService],
})
export class KitchenModule {}
