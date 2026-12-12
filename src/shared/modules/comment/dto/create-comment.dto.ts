import { IsInt, IsString, Length, Max, Min } from 'class-validator';
import { CommentRating, CommentTextLength } from '../comment.constant.js';

export class CreateCommentDto {
  @IsString()
  @Length(CommentTextLength.Min, CommentTextLength.Max)
  public text!: string;

  @IsInt()
  @Min(CommentRating.Min)
  @Max(CommentRating.Max)
  public rating!: number;

  public authorId!: string;

  public offerId!: string;
}
