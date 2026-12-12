import { defaultClasses, getModelForClass, modelOptions, prop, Ref } from '@typegoose/typegoose';
import { OfferEntity } from '../offer/offer.entity.js';
import { UserEntity } from '../user/user.entity.js';
import { CommentRating, CommentTextLength } from './comment.constant.js';

@modelOptions({ schemaOptions: { collection: 'comments', timestamps: true } })
export class CommentEntity extends defaultClasses.TimeStamps {
  @prop({ required: true, minlength: CommentTextLength.Min, maxlength: CommentTextLength.Max })
  public text!: string;

  @prop({ required: true, min: CommentRating.Min, max: CommentRating.Max, validate: Number.isInteger })
  public rating!: number;

  @prop({ required: true, default: Date.now })
  public publishedAt!: Date;

  @prop({ required: true, ref: () => UserEntity })
  public author!: Ref<UserEntity>;

  @prop({ required: true, ref: () => OfferEntity, index: true })
  public offer!: Ref<OfferEntity>;
}

export const CommentModel = getModelForClass(CommentEntity);
