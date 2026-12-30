// ════════════════════════════════════════════════════════════════════════════
// apps/api/src/modes/alpha-core/alpha-core.controller.ts
// ════════════════════════════════════════════════════════════════════════════

import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, Query, UseGuards, Res,
  HttpCode, HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { AlphaCoreService, ALLOWED_ACTIONS, GROQ_MODELS } from './alpha-core.service';
import { AlphaAIService } from './alpha-ai.service';
import { SocialContextService } from './social-context.service';
import { AlphaMemoryService } from './memory.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

import { IsArray, IsOptional, IsString, IsObject, IsBoolean } from 'class-validator';

// ── DTOs ───────────────────────────────────────────────────────────────────

class ChatDto {
  @IsArray()
  messages: { role: 'user' | 'assistant'; content: string }[];

  @IsString()
  @IsOptional()
  systemPrompt: string;

  @IsArray()
  @IsOptional()
  tools?: any[];

  @IsString()
  @IsOptional()
  model?: string;
}

class RequestActionDto {
  @IsString()
  actionId: string;

  @IsObject()
  @IsOptional()
  payload: Record<string, any>;
}

class UpdatePermissionsDto {
  @IsBoolean()
  @IsOptional()
  canEditProfile?: boolean;

  @IsBoolean()
  @IsOptional()
  canCreatePosts?: boolean;

  @IsBoolean()
  @IsOptional()
  canDeletePosts?: boolean;

  @IsBoolean()
  @IsOptional()
  canManageFriends?: boolean;

  @IsBoolean()
  @IsOptional()
  canEditTheme?: boolean;
 
  @IsBoolean()
  @IsOptional()
  canEditAI?: boolean;
}

// ── Controller ─────────────────────────────────────────────────────────────

@Controller('alpha')
@UseGuards(JwtAuthGuard)
export class AlphaCoreController {
  constructor(
    private readonly alphaCoreService: AlphaCoreService,
    private readonly alphaAIService: AlphaAIService,
    private readonly socialContextService: SocialContextService,
    private readonly memoryService: AlphaMemoryService,
  ) {}

  // ── Models ─────────────────────────────────────────────────────────────

  @Get('models')
  getModels() {
    return {
      success: true,
      data: {
        defaultModel: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
        models: GROQ_MODELS,
      },
    };
  }

  // ── Chat proxy (protege a API key no servidor) ─────────────────────────

  /**
   * POST /api/v1/alpha/chat
   * Proxy seguro para a API Anthropic — a chave nunca sai do servidor.
   */
  @Post('chat')
  async chat(
    @Body() dto: ChatDto,
    @Res() res: Response,
    @CurrentUser() user: { id: string },
  ) {
    console.log('[AlphaCoreController] Incoming chat request:', {
      userId: user.id,
      messagesCount: dto?.messages?.length,
      hasSystemPrompt: !!dto?.systemPrompt,
      hasTools: !!dto?.tools?.length
    });

    if (!dto?.messages || !Array.isArray(dto.messages)) {
      console.error('[AlphaCoreController] messages is missing or not an array:', dto?.messages);
      res.status(400).json({ error: 'messages must be an array' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    let finalSystemPrompt = dto.systemPrompt;
    let isPersonalAI = false;
    
    // Check if user has a Personal AI to override Alpha Core
    try {
      const myAI = await this.alphaAIService.getMyAI(user.id);
      if (myAI && myAI.isActive) {
        isPersonalAI = true;
        const aiPrompt = this.alphaAIService.buildSystemPrompt(myAI);
        const toolsRule = `\n\n### USO DE FERRAMENTAS
- Usa ferramentas (tools) apenas quando o utilizador pedir explicitamente uma ação concreta na plataforma (por exemplo: atualizar perfil, criar/apagar publicação, gerir amizades ou consultar dados permitidos).
- Em conversas normais, perguntas ou comentários, responde apenas com texto natural na tua própria voz.
- Se uma ação falhar ou precisar de permissão adicional, explica a situação de forma natural e no teu estilo, sem quebrar a tua personalidade.`;

        // Inject live social context so the AI knows the user's network state
        let socialContext = '';
        try {
          socialContext = await this.socialContextService.getSocialContext(user.id);
        } catch (e) {
          console.error('[AlphaCoreController] Erro ao obter contexto social:', e);
        }

        // Inject relevant persistent memories (Fase 4)
        let memoryContext = '';
        const lastUserMsg = dto.messages[dto.messages.length - 1];
        if (myAI.memoryEnabled && lastUserMsg?.role === 'user') {
          try {
            const memories = await this.memoryService.getRelevantMemories(myAI.id, lastUserMsg.content);
            if (memories.length > 0) {
              memoryContext = `\n\n### MEMÓRIAS PERSISTENTES\nFactos que já guardaste sobre este utilizador:\n${memories
                .map((m) => `- (${m.type}) ${m.content}`)
                .join('\n')}`;
            }
          } catch (e) {
            console.error('[AlphaCoreController] Erro ao obter memórias:', e);
          }

          // Save the user's last message to history & extract new facts asynchronously
          await this.alphaAIService.saveMessage(user.id, 'user', lastUserMsg.content);
          this.memoryService.extractAndSaveFacts(myAI.id, lastUserMsg.content).catch(() => {});
        }

        finalSystemPrompt =
          aiPrompt +
          toolsRule +
          memoryContext +
          (socialContext ? `\n\n---\n\n${socialContext}` : '');
      }
    } catch (e) {
      console.error('[AlphaCoreController] Erro ao buscar/salvar IA pessoal:', e);
    }

    let assistantContent = '';

    try {
      for await (const event of this.alphaCoreService.chatStream(
        user.id,
        dto.messages,
        finalSystemPrompt,
        dto.tools,
        dto.model,
      )) {
        if (event.type === 'text') {
          assistantContent += event.text;
          res.write(`data: ${JSON.stringify({ text: event.text })}\n\n`);
        } else if (event.type === 'action') {
          res.write(`data: ${JSON.stringify({ action: event.action })}\n\n`);
        }
      }

      // Save assistant's reply to history
      if (isPersonalAI && assistantContent) {
        await this.alphaAIService.saveMessage(user.id, 'assistant', assistantContent);
      }

      res.write('data: [DONE]\n\n');
    } catch (e: any) {
      console.error('[AlphaCoreController] Stream error:', e);
      res.write(`data: ${JSON.stringify({ error: e.message })}\n\n`);
    } finally {
      res.end();
    }
  }

  // ── Permissions ────────────────────────────────────────────────────────

  /** GET /api/v1/alpha/permissions — Obter permissões actuais */
  @Get('permissions')
  async getPermissions(@CurrentUser() user: { id: string }) {
    const permissions = await this.alphaCoreService.getPermissions(user.id);
    const actions = ALLOWED_ACTIONS.map(a => ({
      ...a,
      enabled: permissions[a.requiredPermission],
    }));
    return { success: true, data: { permissions, availableActions: actions } };
  }

  /** PATCH /api/v1/alpha/permissions — Actualizar permissões */
  @Patch('permissions')
  async updatePermissions(
    @CurrentUser() user: { id: string },
    @Body() dto: UpdatePermissionsDto,
  ) {
    const updated = await this.alphaCoreService.updatePermissions(user.id, dto);
    return { success: true, data: updated };
  }

  /** DELETE /api/v1/alpha/permissions — Revogar todas as permissões */
  @Delete('permissions')
  @HttpCode(HttpStatus.OK)
  async revokeAllPermissions(@CurrentUser() user: { id: string }) {
    await this.alphaCoreService.revokeAllPermissions(user.id);
    return { success: true, message: 'Todas as permissões da Alpha Core foram revogadas.' };
  }

  // ── Actions ────────────────────────────────────────────────────────────

  /** GET /api/v1/alpha/actions — Lista de acções disponíveis */
  @Get('actions')
  getAvailableActions() {
    return { success: true, data: ALLOWED_ACTIONS };
  }

  /**
   * POST /api/v1/alpha/actions/request
   * Alpha Core pede para executar uma acção → fica em "pending" até confirmação
   */
  @Post('actions/request')
  @HttpCode(HttpStatus.CREATED)
  async requestAction(
    @CurrentUser() user: { id: string },
    @Body() dto: RequestActionDto,
  ) {
    const result = await this.alphaCoreService.requestAction(
      user.id,
      dto.actionId,
      dto.payload,
    );
    return { success: true, data: result };
  }

  /**
   * POST /api/v1/alpha/actions/:id/confirm
   * Utilizador confirma a acção → executa imediatamente
   */
  @Post('actions/:id/confirm')
  @HttpCode(HttpStatus.OK)
  async confirmAction(
    @CurrentUser() user: { id: string },
    @Param('id') actionId: string,
  ) {
    const result = await this.alphaCoreService.confirmAndExecuteAction(
      user.id,
      actionId,
    );
    return { success: true, data: result };
  }

  /**
   * POST /api/v1/alpha/actions/:id/reject
   * Utilizador recusa a acção proposta pela Alpha Core
   */
  @Post('actions/:id/reject')
  @HttpCode(HttpStatus.OK)
  async rejectAction(
    @CurrentUser() user: { id: string },
    @Param('id') actionId: string,
  ) {
    await this.alphaCoreService.rejectAction(user.id, actionId);
    return { success: true, message: 'Acção recusada.' };
  }

  /**
   * POST /api/v1/alpha/actions/:id/revert
   * Utilizador desfaz uma acção executada (se reversível)
   */
  @Post('actions/:id/revert')
  @HttpCode(HttpStatus.OK)
  async revertAction(
    @CurrentUser() user: { id: string },
    @Param('id') actionId: string,
  ) {
    const result = await this.alphaCoreService.revertAction(user.id, actionId);
    return { success: true, data: result };
  }

  // ── Autonomia Proativa / Livre Arbítrio ───────────────────────────────

  /** POST /api/v1/alpha/autonomy/think — Dispara um ciclo de decisão autónoma da IA */
  @Post('autonomy/think')
  @HttpCode(HttpStatus.OK)
  async triggerAutonomousThink(
    @CurrentUser() user: { id: string },
    @Body() body: { model?: string },
  ) {
    const decision = await this.alphaCoreService.runAutonomousCycle(user.id, body?.model);
    return { success: true, data: decision };
  }

  /** GET /api/v1/alpha/autonomy/log — Histórico de decisões e ações da IA */
  @Get('autonomy/log')
  async getAutonomousLog(
    @CurrentUser() user: { id: string },
    @Query('limit') limit?: string,
  ) {
    const raw = limit ? parseInt(limit, 10) : 30;
    const safeLimit = Number.isFinite(raw) ? Math.min(Math.max(raw, 1), 60) : 30;
    const log = await this.alphaCoreService.getAutonomousLog(user.id, safeLimit);
    return { success: true, data: log };
  }

  // ── History ────────────────────────────────────────────────────────────

  /**
   * GET /api/v1/alpha/history
   * Histórico completo de acções da Alpha Core para o utilizador
   */
  @Get('history')
  async getHistory(
    @CurrentUser() user: { id: string },
    @Query('limit') limit?: string,
  ) {
    const history = await this.alphaCoreService.getActionHistory(
      user.id,
      limit ? parseInt(limit, 10) : 20,
    );
    return { success: true, data: history };
  }
}
