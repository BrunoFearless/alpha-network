// ════════════════════════════════════════════════════════════════════════════
// apps/api/src/modes/alpha-core/alpha-core.module.ts
// ════════════════════════════════════════════════════════════════════════════

import { Module } from '@nestjs/common';
import { AlphaCoreController } from './alpha-core.controller';
import { AlphaCoreService } from './alpha-core.service';
import { AlphaAIController } from './alpha-ai.controller';
import { AlphaAIService } from './alpha-ai.service';
import { SocialContextService } from './social-context.service';
import { EmbeddingsService } from './embeddings.service';
import { AlphaMemoryService } from './memory.service';
import { UsersModule } from '../../users/users.module';
import { AuthModule } from '../../auth/auth.module';

@Module({
  imports: [UsersModule, AuthModule],
  controllers: [AlphaCoreController, AlphaAIController],
  providers: [
    AlphaCoreService,
    AlphaAIService,
    SocialContextService,
    EmbeddingsService,
    AlphaMemoryService,
  ],
  exports: [
    AlphaCoreService,
    AlphaAIService,
    SocialContextService,
    AlphaMemoryService,
  ],
})
export class AlphaCoreModule {}
