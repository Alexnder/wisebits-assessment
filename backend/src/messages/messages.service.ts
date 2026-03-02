import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Message, MessageDocument } from './message.schema';
import { ConversationsService } from '../conversations/conversations.service';
import { SendMessageDto } from './dto/send-message.dto';
import type { UserDocument } from '../users/user.schema';

function isParticipant(
  participants: (Types.ObjectId | UserDocument)[],
  userId: string,
): boolean {
  return participants.some((p) => {
    if (p instanceof Types.ObjectId) return p.toString() === userId;
    return p._id.toString() === userId;
  });
}

@Injectable()
export class MessagesService {
  constructor(
    @InjectModel(Message.name) private messageModel: Model<MessageDocument>,
    private conversationsService: ConversationsService,
  ) {}

  async send(userId: string, dto: SendMessageDto): Promise<MessageDocument> {
    const conversation = await this.conversationsService.findById(
      dto.conversationId,
    );
    if (!conversation) throw new NotFoundException('Conversation not found');

    if (!isParticipant(conversation.participants, userId))
      throw new ForbiddenException('Not a participant');

    const message = new this.messageModel({
      conversation: new Types.ObjectId(dto.conversationId),
      sender: new Types.ObjectId(userId),
      content: dto.content,
    });
    const saved = await message.save();
    await this.conversationsService.updateLastMessage(
      dto.conversationId,
      saved._id,
    );
    return saved.populate('sender', '-password');
  }

  async getParticipantIds(conversationId: string): Promise<string[]> {
    const conversation =
      await this.conversationsService.findById(conversationId);
    if (!conversation) return [];
    return conversation.participants.map((p) => p._id.toString());
  }

  async findByConversation(
    conversationId: string,
    userId: string,
  ): Promise<MessageDocument[]> {
    const conversation =
      await this.conversationsService.findById(conversationId);
    if (!conversation) throw new NotFoundException('Conversation not found');

    if (!isParticipant(conversation.participants, userId)) {
      throw new ForbiddenException('Not a participant');
    }

    return this.messageModel
      .find({ conversation: new Types.ObjectId(conversationId) })
      .populate('sender', '-password')
      .sort({ createdAt: 1 });
  }
}
