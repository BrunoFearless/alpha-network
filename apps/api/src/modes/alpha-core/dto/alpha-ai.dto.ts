import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class TrainingExampleDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  user: string;

  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  ai: string;
}

export class KnowledgeEntryDto {
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title: string;

  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  content: string;
}

export class TriggerWordDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  trigger: string;

  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  response: string;
}

export class CreateMemoryDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  content: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  type?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  importance?: number;
}

export class CreateAlphaAIDtoClass {
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name: string;

  @IsString()
  @MinLength(3)
  @MaxLength(32)
  botname: string;

  @IsOptional() @IsString() @MaxLength(160) tagline?: string;
  @IsOptional() @IsString() @MaxLength(1000) bio?: string;
  @IsOptional() @IsString() @MaxLength(120) status?: string;
  @IsOptional() @IsString() @MaxLength(500) avatarUrl?: string;
  @IsOptional() @IsString() @MaxLength(500) bannerUrl?: string;
  @IsOptional() @IsString() @MaxLength(30) bannerColor?: string;
  @IsOptional() @IsString() @MaxLength(40) age?: string;
  @IsOptional() @IsString() @MaxLength(40) birthday?: string;
  @IsOptional() @IsString() @MaxLength(40) gender?: string;
  @IsOptional() @IsString() @MaxLength(1000) appearance?: string;
  @IsOptional() @IsString() @MaxLength(3000) backstory?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) personalityTraits?: string[];
  @IsOptional() @IsString() @MaxLength(80) tone?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) likes?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) dislikes?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) goals?: string[];
  @IsOptional() @IsString() @MaxLength(80) responseStyle?: string;
  @IsOptional() @IsString() @MaxLength(40) responseLength?: string;
  @IsOptional() @IsString() @MaxLength(6000) customSystemPrompt?: string;
  @IsOptional() @IsString() @MaxLength(4000) personalityPrompt?: string;
  @IsOptional() @IsString() @MaxLength(4000) knowledgePrompt?: string;
  @IsOptional() @IsString() @MaxLength(500) initialMessage?: string;
  @IsOptional() @IsString() @MaxLength(500) wakeupMessage?: string;
  @IsOptional() @IsString() @MaxLength(500) errorMessage?: string;
  @IsOptional() @IsString() @MaxLength(500) sleepMessage?: string;
  @IsOptional() @IsString() @MaxLength(20) language?: string;
  @IsOptional() @IsBoolean() memoryEnabled?: boolean;
  @IsOptional() @IsBoolean() isPublic?: boolean;
}

export class UpdateAlphaAIDtoClass {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(60) name?: string;
  @IsOptional() @IsString() @MinLength(3) @MaxLength(32) botname?: string;
  @IsOptional() @IsString() @MaxLength(160) tagline?: string;
  @IsOptional() @IsString() @MaxLength(1000) bio?: string;
  @IsOptional() @IsString() @MaxLength(120) status?: string;
  @IsOptional() @IsString() @MaxLength(500) avatarUrl?: string;
  @IsOptional() @IsString() @MaxLength(500) bannerUrl?: string;
  @IsOptional() @IsString() @MaxLength(30) bannerColor?: string;
  @IsOptional() @IsString() @MaxLength(40) age?: string;
  @IsOptional() @IsString() @MaxLength(40) birthday?: string;
  @IsOptional() @IsString() @MaxLength(40) gender?: string;
  @IsOptional() @IsString() @MaxLength(1000) appearance?: string;
  @IsOptional() @IsString() @MaxLength(3000) backstory?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) personalityTraits?: string[];
  @IsOptional() @IsString() @MaxLength(80) tone?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) likes?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) dislikes?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) goals?: string[];
  @IsOptional() @IsString() @MaxLength(80) responseStyle?: string;
  @IsOptional() @IsString() @MaxLength(40) responseLength?: string;
  @IsOptional() @IsString() @MaxLength(6000) customSystemPrompt?: string;
  @IsOptional() @IsString() @MaxLength(4000) personalityPrompt?: string;
  @IsOptional() @IsString() @MaxLength(4000) knowledgePrompt?: string;
  @IsOptional() @IsString() @MaxLength(500) initialMessage?: string;
  @IsOptional() @IsString() @MaxLength(500) wakeupMessage?: string;
  @IsOptional() @IsString() @MaxLength(500) errorMessage?: string;
  @IsOptional() @IsString() @MaxLength(500) sleepMessage?: string;
  @IsOptional() @IsString() @MaxLength(20) language?: string;
  @IsOptional() @IsBoolean() memoryEnabled?: boolean;
  @IsOptional() @IsBoolean() isPublic?: boolean;
}
