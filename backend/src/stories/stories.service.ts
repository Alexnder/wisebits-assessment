import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Story, StoryDocument } from './story.schema';
import { EventsService } from '../events/events.service';

@Injectable()
export class StoriesService {
  constructor(
    @InjectModel(Story.name) private storyModel: Model<StoryDocument>,
    private eventsService: EventsService,
  ) {}

  async create(userId: string, videoUrl: string): Promise<StoryDocument> {
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const story = new this.storyModel({
      author: new Types.ObjectId(userId),
      videoUrl,
      expiresAt,
    });
    const populated = await (
      await story.save()
    ).populate('author', '-password');
    this.eventsService.broadcastNewStory(populated);
    return populated;
  }

  async findActive(): Promise<StoryDocument[]> {
    return this.storyModel
      .find({ expiresAt: { $gt: new Date() } })
      .populate('author', '-password')
      .sort({ createdAt: -1 });
  }

  async findByUser(userId: string): Promise<StoryDocument[]> {
    return this.storyModel
      .find({
        author: new Types.ObjectId(userId),
        expiresAt: { $gt: new Date() },
      })
      .populate('author', '-password')
      .sort({ createdAt: -1 });
  }
}
