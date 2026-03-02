import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type StoryDocument = Story & Document;

@Schema({ timestamps: true })
export class Story {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  author: Types.ObjectId;

  @Prop({ required: true })
  videoUrl: string;

  @Prop({ required: true })
  expiresAt: Date;
}

export const StorySchema = SchemaFactory.createForClass(Story);

StorySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
