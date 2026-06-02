import { Controller, UseGuards } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { ordersContract } from '@rafi/contracts';
import { OrdersService } from './orders.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

const notFound = {
  status: 404 as const,
  body: { statusCode: 404, error: 'NotFound', message: 'Pedido no encontrado' },
};

@UseGuards(JwtAuthGuard)
@Controller()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @TsRestHandler(ordersContract)
  handler() {
    return tsRestHandler(ordersContract, {
      list: async ({ query }) => ({
        status: 200,
        body: await this.orders.list(query.page, query.pageSize, query.state),
      }),
      create: async ({ body }) => ({ status: 201, body: await this.orders.create(body) }),
      get: async ({ params }) => {
        try {
          return { status: 200, body: await this.orders.get(params.id) };
        } catch {
          return notFound;
        }
      },
      setState: async ({ params, body }) => {
        try {
          return { status: 200, body: await this.orders.setState(params.id, body.state) };
        } catch {
          return notFound;
        }
      },
      setPriority: async ({ params, body }) => {
        try {
          return { status: 200, body: await this.orders.setPriority(params.id, body.priority) };
        } catch {
          return notFound;
        }
      },
      setStage: async ({ params, body }) => {
        try {
          return { status: 200, body: await this.orders.setStage(params.id, body.prepStageId) };
        } catch {
          return notFound;
        }
      },
      setPayment: async ({ params, body }) => {
        try {
          return {
            status: 200,
            body: await this.orders.setPayment(params.id, body.paymentMethod, body.paid),
          };
        } catch {
          return notFound;
        }
      },
    });
  }
}
