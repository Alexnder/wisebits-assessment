import { Injectable } from '@nestjs/common';
import { Server } from 'socket.io';
import { StoryDocument } from '../stories/story.schema';

@Injectable()
export class EventsService {
  private server: Server | null = null;
  private userSocketMap = new Map<string, string>();

  setServer(server: Server) {
    this.server = server;
  }

  registerUser(userId: string, socketId: string) {
    this.userSocketMap.set(userId, socketId);
  }

  unregisterUser(userId: string) {
    this.userSocketMap.delete(userId);
  }

  getSocketId(userId: string): string | undefined {
    return this.userSocketMap.get(userId);
  }

  notifyUser(userId: string, event: string, payload: unknown) {
    const socketId = this.userSocketMap.get(userId);
    if (socketId && this.server) {
      this.server.to(socketId).emit(event, payload);
    }
  }

  broadcastNewStory(story: StoryDocument) {
    this.server?.emit('new_story', story);
  }
}
