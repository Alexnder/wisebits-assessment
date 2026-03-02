import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Conversation, ConversationDocument } from './conversation.schema';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { UsersService } from '../users/users.service';
import { EventsService } from '../events/events.service';

@Injectable()
export class ConversationsService {
  constructor(
    @InjectModel(Conversation.name)
    private conversationModel: Model<ConversationDocument>,
    private usersService: UsersService,
    private eventsService: EventsService,
  ) {}

  async findOrCreate(
    userId: string,
    dto: CreateConversationDto,
  ): Promise<ConversationDocument> {
    if (userId === dto.recipientId) {
      throw new BadRequestException('Cannot create conversation with yourself');
    }

    const recipient = await this.usersService.findById(dto.recipientId);
    if (!recipient) throw new NotFoundException('Recipient not found');

    const existing = await this.conversationModel.findOne({
      participants: {
        $all: [new Types.ObjectId(userId), new Types.ObjectId(dto.recipientId)],
      },
    });
    if (existing) return existing;

    const conversation = new this.conversationModel({
      participants: [
        new Types.ObjectId(userId),
        new Types.ObjectId(dto.recipientId),
      ],
    });
    const saved = await conversation.save();
    const populated = await saved.populate('participants', '-password');
    this.eventsService.notifyUser(
      dto.recipientId,
      'new_conversation',
      populated,
    );
    return populated;
  }

  async findAllForUser(userId: string): Promise<ConversationDocument[]> {
    return this.conversationModel
      .find({ participants: new Types.ObjectId(userId) })
      .populate('participants', '-password')
      .populate('lastMessage')
      .sort({ updatedAt: -1 });
  }

  async findById(id: string): Promise<ConversationDocument | null> {
    return this.conversationModel
      .findById(id)
      .populate('participants', '-password')
      .populate('lastMessage');
  }

  async updateLastMessage(
    conversationId: string,
    messageId: Types.ObjectId,
  ): Promise<void> {
    await this.conversationModel.findByIdAndUpdate(conversationId, {
      lastMessage: messageId,
      updatedAt: new Date(),
    });
  }
}
