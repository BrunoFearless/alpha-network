import { IsIn, IsOptional, IsString } from "class-validator"

export class ToggleRequestDTO {
  @IsString()
  postId: string;

  @IsOptional()
  @IsIn(['upvote', 'downvote', 'like'])
  voteType?: 'upvote' | 'downvote' | 'like';
}
