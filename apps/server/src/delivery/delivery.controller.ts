import { Controller, Req, UseGuards } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { deliveryContract } from '@rafi/contracts';
import { DeliveryService } from './delivery.service';
import { JwtAuthGuard, JwtUser } from '../auth/jwt-auth.guard';

const notFound = {
  status: 404 as const,
  body: { statusCode: 404, error: 'NotFound', message: 'Pedido no encontrado' },
};

@UseGuards(JwtAuthGuard)
@Controller()
export class DeliveryController {
  constructor(private readonly delivery: DeliveryService) {}

  @TsRestHandler(deliveryContract)
  handler(@Req() req: { user: JwtUser }) {
    return tsRestHandler(deliveryContract, {
      listZones: async () => ({ status: 200, body: await this.delivery.listZones() }),
      quote: async ({ body }) => ({
        status: 200,
        body: await this.delivery.quote(body.lat, body.lon),
      }),
      quoteByAddress: async ({ body }) => ({
        status: 200,
        body: await this.delivery.quoteByAddress(body.address),
      }),
      listDrivers: async () => ({ status: 200, body: await this.delivery.listDrivers() }),
      assignDriver: async ({ params, body }) => {
        try {
          return { status: 200, body: await this.delivery.assignDriver(params.id, body.driverId) };
        } catch {
          return notFound;
        }
      },
      myOrders: async () => ({ status: 200, body: await this.delivery.myOrders(req.user.sub) }),
      postLocation: async ({ body }) => ({
        status: 200,
        body: await this.delivery.postLocation(req.user.sub, body.lat, body.lon),
      }),
      locations: async () => ({ status: 200, body: await this.delivery.getLocations() }),
    });
  }
}
