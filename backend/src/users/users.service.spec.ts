import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ConflictException } from '@nestjs/common';
import { UsersService } from './users.service';
import { User } from './user.schema';

const mockUserModel = {
  findOne: jest.fn(),
  find: jest.fn(),
  findById: jest.fn(),
  save: jest.fn(),
};

// Constructor mock that returns an object with a save() method
function MockUserModelConstructor(dto: Record<string, unknown>) {
  return {
    ...dto,
    save: jest.fn().mockResolvedValue({ _id: 'new-id', ...dto }),
  };
}
Object.assign(MockUserModelConstructor, mockUserModel);

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getModelToken(User.name),
          useValue: MockUserModelConstructor,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should throw ConflictException if email or username is taken', async () => {
      mockUserModel.findOne.mockResolvedValue({ _id: 'existing' });

      await expect(
        service.create({
          username: 'taken',
          email: 'taken@example.com',
          password: 'password123',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should create and return a new user', async () => {
      mockUserModel.findOne.mockResolvedValue(null);

      const result = await service.create({
        username: 'newuser',
        email: 'new@example.com',
        password: 'password123',
      });

      expect(result).toBeDefined();
      expect(result.username).toBe('newuser');
    });
  });

  describe('findAll', () => {
    it('should return users excluding the given id', async () => {
      const users = [{ _id: 'user-2', username: 'other' }];
      mockUserModel.find.mockReturnValue({
        select: jest.fn().mockResolvedValue(users),
      });

      const result = await service.findAll('user-1');

      expect(mockUserModel.find).toHaveBeenCalledWith({
        _id: { $ne: 'user-1' },
      });
      expect(result).toEqual(users);
    });
  });

  describe('search', () => {
    it('should search users by username regex', async () => {
      const users = [{ _id: 'user-2', username: 'alice' }];
      mockUserModel.find.mockReturnValue({
        select: jest.fn().mockResolvedValue(users),
      });

      const result = await service.search('ali', 'user-1');

      expect(mockUserModel.find).toHaveBeenCalledWith({
        username: { $regex: 'ali', $options: 'i' },
        _id: { $ne: 'user-1' },
      });
      expect(result).toEqual(users);
    });
  });
});
