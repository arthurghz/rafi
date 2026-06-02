import { Injectable, NotFoundException } from '@nestjs/common';
import type { OrderDto, OrderModality, OrderState } from '@rafi/contracts';
import { PrismaService } from '../infra/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

const INCLUDE = { items: true } as const;

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rt: RealtimeGateway,
  ) {}

  private toDto(o: any): OrderDto {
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
      assignedToId: o.assignedToId ?? null,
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

  async list(page: number, pageSize: number, state?: OrderState) {
    const where = state ? { state } : {};
    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: INCLUDE,
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.order.count({ where }),
    ]);
    return { data: rows.map((o) => this.toDto(o)), page, pageSize, total };
  }

  async get(id: number): Promise<OrderDto> {
    const o = await this.prisma.order.findUnique({ where: { id }, include: INCLUDE });
    if (!o) throw new NotFoundException();
    return this.toDto(o);
  }

  async create(input: {
    customerName: string;
    phone?: string;
    modality: OrderModality;
    note?: string;
    items: { productId: number; quantity: number }[];
  }): Promise<OrderDto> {
    const products = await this.prisma.product.findMany({
      where: { id: { in: input.items.map((i) => i.productId) } },
    });
    const byId = new Map(products.map((p) => [p.id, p]));

    let total = 0;
    const itemsCreate = input.items.map((i) => {
      const p = byId.get(i.productId);
      const price = (p?.priceGs ?? 0) * i.quantity; // server resolves price — never trust the client
      total += price;
      return { productId: p?.id, label: p?.name ?? 'Item', quantity: i.quantity, priceGs: price };
    });

    const firstStage = await this.prisma.prepStage.findFirst({ orderBy: { position: 'asc' } });
    const last = await this.prisma.order.findFirst({ orderBy: { code: 'desc' } });

    const order = await this.prisma.order.create({
      data: {
        code: (last?.code ?? 0) + 1,
        customerName: input.customerName.toUpperCase(),
        phone: input.phone,
        modality: input.modality,
        note: input.note,
        totalGs: total,
        prepStageId: firstStage?.id,
        items: { create: itemsCreate },
      },
      include: INCLUDE,
    });

    const dto = this.toDto(order);
    this.rt.emitOrderCreated(dto);
    return dto;
  }

  setState(id: number, state: OrderState) {
    return this.mutate(id, { state });
  }

  setPriority(id: number, priority: number) {
    return this.mutate(id, { priority });
  }

  setStage(id: number, prepStageId: number) {
    return this.mutate(id, { prepStageId });
  }

  setPayment(id: number, paymentMethod: string, paid: boolean) {
    return this.mutate(id, { paymentMethod, paid });
  }

  private async mutate(id: number, data: Record<string, unknown>): Promise<OrderDto> {
    const exists = await this.prisma.order.findUnique({ where: { id } });
    if (!exists) throw new NotFoundException();
    const o = await this.prisma.order.update({ where: { id }, data, include: INCLUDE });
    const dto = this.toDto(o);
    this.rt.emitOrderUpdated(dto);
    return dto;
  }
}
