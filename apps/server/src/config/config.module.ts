import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ConfigService } from './config.service';
import { ConfigController } from './config.controller';

@Module({
  imports: [AuthModule],
  controllers: [ConfigController],
  providers: [ConfigService],
})
export class ConfigModule {}
