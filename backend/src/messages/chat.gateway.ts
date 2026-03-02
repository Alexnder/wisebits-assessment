import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { UseFilters } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { MessagesService } from './messages.service';
import { EventsService } from '../events/events.service';
import { SendMessageDto } from './dto/send-message.dto';
import { WsExceptionFilter } from '../common/filters/ws-exception.filter';

interface JwtPayload {
  sub: string;
  username: string;
}

interface SocketData {
  userId: string | undefined;
  username: string | undefined;
}

interface AuthenticatedSocket extends Socket {
  data: SocketData;
}

@UseFilters(WsExceptionFilter)
@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  },
})
export class ChatGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
    private messagesService: MessagesService,
    private eventsService: EventsService,
  ) {}

  afterInit(server: Server) {
    this.eventsService.setServer(server);
  }

  handleConnection(client: AuthenticatedSocket) {
    try {
      const token =
        (client.handshake.auth as { token?: string })?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) {
        client.disconnect();
        return;
      }
      const payload = this.jwtService.verify<JwtPayload>(token, {
        secret: this.configService.get<string>('JWT_SECRET', 'changeme'),
      });
      client.data.userId = payload.sub;
      client.data.username = payload.username;
      this.eventsService.registerUser(payload.sub, client.id);
      console.log(`User ${payload.username} connected: ${client.id}`);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    if (client.data.userId) {
      this.eventsService.unregisterUser(client.data.userId);
      console.log(`User ${client.data.username} disconnected`);
    }
  }

  @SubscribeMessage('send_message')
  async handleSendMessage(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() dto: SendMessageDto,
  ) {
    if (!client.data.userId) {
      return;
    }

    try {
      const message = await this.messagesService.send(client.data.userId, dto);

      // Deliver to both participants directly by user ID.
      const participantIds = await this.messagesService.getParticipantIds(
        dto.conversationId,
      );
      for (const participantId of participantIds) {
        this.eventsService.notifyUser(participantId, 'new_message', message);
      }

      return { event: 'message_sent', data: message };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      client.emit('error', { message });
    }
  }
}
