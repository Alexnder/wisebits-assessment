import { Injectable, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { User, UserDocument } from './user.schema';
import { RegisterUserDto } from '../auth/dto/register-user.dto';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private userModel: Model<UserDocument>) {}

  async create(dto: RegisterUserDto): Promise<UserDocument> {
    const existing = await this.userModel.findOne({
      $or: [{ email: dto.email }, { username: dto.username }],
    });
    if (existing) {
      throw new ConflictException('Email or username already taken');
    }

    const hashed = await bcrypt.hash(dto.password, 10);
    const user = new this.userModel({ ...dto, password: hashed });
    return user.save();
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email: email.toLowerCase() });
  }

  async findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id);
  }

  async findAll(excludeId?: string): Promise<UserDocument[]> {
    const query = excludeId ? { _id: { $ne: excludeId } } : {};
    return this.userModel.find(query).select('-password');
  }

  async search(username: string, excludeId?: string): Promise<UserDocument[]> {
    const query: Record<string, unknown> = {
      username: { $regex: username, $options: 'i' },
    };
    if (excludeId) query._id = { $ne: excludeId };
    return this.userModel.find(query).select('-password');
  }
}
