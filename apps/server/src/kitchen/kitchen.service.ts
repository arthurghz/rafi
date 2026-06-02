import { Injectable } from '@nestjs/common';
import type { KitchenStageDto, OrderDto } from '@rafi/contracts';
import { PrismaService } from '../infra/prisma.service';

@Injectable()
export class KitchenService {
  constructor(private readonly prisma: PrismaService) {}

  private toOrderDto(o: any): OrderDto {
    return {
      id: o.id,
      code: o.code,
      customerName: o.customerName,
      phone: o.phone ?? null,
      modality: o.modality,
      state: o.state,
      priority: o.priority,
      totalGs: o.totalGs,
      prepStageId: o.prepStageId ?? null,
      note: o.note ?? null,
      paymentMethod: o.paymentMethod ?? null,
      paid: o.paid ?? false,
      factura: o.factura ?? false,
      items: (o.items ?? []).map((it: any) => ({
        id: it.id,
        productId: it.productId ?? null,
        label: it.label,
        quantity: it.quantity,
        priceGs: it.priceGs,
      })),
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
    };
  }

  async board(): Promise<{ stages: KitchenStageDto[] }> {
    const stages = await this.prisma.prepStage.findMany({
      orderBy: { position: 'asc' },
    });

    const stagesWithOrders = await Promise.all(
      stages.map(async (s) => {
        const orders = await this.prisma.order.findMany({
          where: { prepStageId: s.id, state: { not: 'FINALIZADO' } },
          include: { items: true },
          orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
        });
        return {
          id: s.id,
          name: s.name,
          position: s.position,
          color: s.color ?? null,
          orders: orders.map((o) => this.toOrderDto(o)),
        };
      }),
    );

    return { stages: stagesWithOrders };
  }
}
