import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { ConversationsService } from './conversations.service';
import { Conversation } from './conversation.schema';
import { UsersService } from '../users/users.service';
import { EventsService } from '../events/events.service';

const userId = new Types.ObjectId().toString();
const recipientId = new Types.ObjectId().toString();

const mockConversationModel = {
  findOne: jest.fn(),
  save: jest.fn(),
  find: jest.fn(),
  findById: jest.fn(),
  findByIdAndUpdate: jest.fn(),
};

function MockConversationConstructor(data: Record<string, unknown>) {
  return {
    ...data,
    save: jest.fn().mockResolvedValue({
      ...data,
      populate: jest.fn().mockResolvedValue({ _id: 'conv-id', ...data }),
    }),
  };
}
Object.assign(MockConversationConstructor, mockConversationModel);

const mockUsersService = {
  findById: jest.fn(),
};

const mockEventsService = {
  notifyUser: jest.fn(),
};

describe('ConversationsService', () => {
  let service: ConversationsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConversationsService,
        {
          provide: getModelToken(Conversation.name),
          useValue: MockConversationConstructor,
        },
        { provide: UsersService, useValue: mockUsersService },
        { provide: EventsService, useValue: mockEventsService },
      ],
    }).compile();

    service = module.get<ConversationsService>(ConversationsService);
    jest.clearAllMocks();
  });

  describe('findOrCreate', () => {
    it('should throw BadRequestException when user messages themselves', async () => {
      await expect(
        service.findOrCreate(userId, { recipientId: userId }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when recipient does not exist', async () => {
      mockUsersService.findById.mockResolvedValue(null);

      await expect(
        service.findOrCreate(userId, { recipientId }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should return existing conversation if one already exists', async () => {
      const existing = { _id: 'existing-conv' };
      mockUsersService.findById.mockResolvedValue({ _id: recipientId });
      mockConversationModel.findOne.mockResolvedValue(existing);

      const result = await service.findOrCreate(userId, { recipientId });

      expect(result).toEqual(existing);
      expect(mockEventsService.notifyUser).not.toHaveBeenCalled();
    });

    it('should create a new conversation and notify recipient', async () => {
      mockUsersService.findById.mockResolvedValue({ _id: recipientId });
      mockConversationModel.findOne.mockResolvedValue(null);

      const result = await service.findOrCreate(userId, { recipientId });

      expect(result).toBeDefined();
      expect(mockEventsService.notifyUser).toHaveBeenCalledWith(
        recipientId,
        'new_conversation',
        expect.anything(),
      );
    });
  });
});
