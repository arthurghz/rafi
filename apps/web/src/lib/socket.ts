import { io, type Socket } from 'socket.io-client';
import { tokenStore } from './api';

const url = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(url, {
      auth: { token: tokenStore.access },
      transports: ['websocket', 'polling'],
    });
  }
  return socket;
}

export function resetSocket() {
  socket?.disconnect();
  socket = null;
}
