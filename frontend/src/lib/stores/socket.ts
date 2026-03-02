import { writable } from 'svelte/store';
import { io, type Socket } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

let socket: Socket | null = null;

export const socketConnected = writable(false);

export function connectSocket(token: string): Socket {
  if (socket) {
    return socket;
  }

  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket'],
  });

  socket.on('connect', () => socketConnected.set(true));
  socket.on('disconnect', () => socketConnected.set(false));

  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
  socketConnected.set(false);
}

export function getSocket(): Socket | null {
  return socket;
}

export function sendSocketMessage(conversationId: string, content: string) {
  socket?.emit('send_message', { conversationId, content });
}
