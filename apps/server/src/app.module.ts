import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from './infra/prisma.module';
import { HealthController } from './infra/health.controller';
import { RealtimeModule } from './realtime/realtime.module';
import { AuthModule } from './auth/auth.module';
import { OrdersModule } from './orders/orders.module';
import { MenuModule } from './menu/menu.module';
import { KitchenModule } from './kitchen/kitchen.module';
import { DeliveryModule } from './delivery/delivery.module';
import { CustomersModule } from './customers/customers.module';
import { ReportsModule } from './reports/reports.module';
// Feature config module — aliased to avoid clashing with @nestjs/config's ConfigModule.
import { ConfigModule as RafiConfigModule } from './config/config.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET ?? 'dev-secret',
    }),
    PrismaModule,
    RealtimeModule,
    AuthModule,
    OrdersModule,
    MenuModule,
    KitchenModule,
    DeliveryModule,
    CustomersModule,
    ReportsModule,
    RafiConfigModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
