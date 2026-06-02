import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { DriverLocationDto, OrderDto } from '@rafi/contracts';

const ORDERS_ROOM = 'orders';

/**
 * Socket.IO gateway. JWT in the handshake auth; events mirror the REST DTOs
 * (order.created / order.updated carry an OrderDto). RF-PED-007.
 */
@Injectable()
@WebSocketGateway({ cors: { origin: true } })
export class RealtimeGateway implements OnGatewayConnection {
  @WebSocketServer() server!: Server;

  constructor(private readonly jwt: JwtService) {}

  handleConnection(socket: Socket) {
    const token =
      (socket.handshake.auth?.token as string | undefined) ??
      socket.handshake.headers?.authorization?.replace('Bearer ', '');
    try {
      const payload = this.jwt.verify(token ?? '', {
        secret: process.env.JWT_SECRET ?? 'dev-secret',
      });
      socket.data.user = payload;
      socket.join(ORDERS_ROOM);
    } catch {
      socket.emit('error', { message: 'unauthorized' });
      socket.disconnect(true);
    }
  }

  emitOrderCreated(order: OrderDto) {
    this.server.to(ORDERS_ROOM).emit('order.created', order);
  }

  emitOrderUpdated(order: OrderDto) {
    this.server.to(ORDERS_ROOM).emit('order.updated', order);
  }

  emitDriverLocation(loc: DriverLocationDto) {
    this.server.to(ORDERS_ROOM).emit('driver.location', loc);
  }
}
