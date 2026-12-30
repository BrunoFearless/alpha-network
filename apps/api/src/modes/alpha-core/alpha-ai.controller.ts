// ════════════════════════════════════════════════════════════════════════════
// apps/api/src/modes/alpha-core/alpha-ai.controller.ts
// ════════════════════════════════════════════════════════════════════════════

import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, Query, UseGuards, HttpCode, HttpStatus,
  UploadedFile, UseInterceptors, BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AlphaAIService } from './alpha-ai.service';
import {
  CreateAlphaAIDtoClass,
  UpdateAlphaAIDtoClass,
  TrainingExampleDto,
  KnowledgeEntryDto,
  TriggerWordDto,
  CreateMemoryDto,
} from './dto/alpha-ai.dto';
import { AlphaMemoryService } from './memory.service';
import { UsersService } from '../../users/users.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('alpha/ai')
export class AlphaAIController {
  constructor(
    private readonly alphaAIService: AlphaAIService,
    private readonly usersService: UsersService,
    private readonly memoryService: AlphaMemoryService,
  ) {}

  // ── Perfil pessoal ─────────────────────────────────────────────────────

  /** GET /api/v1/alpha/ai/me — Obter a minha IA */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getMyAI(@CurrentUser() user: { id: string }) {
    const ai = await this.alphaAIService.getMyAI(user.id);
    return { success: true, data: ai };
  }

  /** POST /api/v1/alpha/ai — Criar a minha IA */
  @Post()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async createAI(@CurrentUser() user: { id: string }, @Body() dto: CreateAlphaAIDtoClass) {
    const ai = await this.alphaAIService.createAI(user.id, dto);
    return { success: true, data: ai };
  }

  /** PATCH /api/v1/alpha/ai — Actualizar a minha IA */
  @Patch()
  @UseGuards(JwtAuthGuard)
  async updateAI(@CurrentUser() user: { id: string }, @Body() dto: UpdateAlphaAIDtoClass) {
    const ai = await this.alphaAIService.updateAI(user.id, dto);
    return { success: true, data: ai };
  }

  // ── Upload de avatar ──────────────────────────────────────────────
  @Post('me/avatar')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 8 * 1024 * 1024 },
    fileFilter: (_, file, cb) => {
      const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!allowed.includes(file.mimetype)) {
        return cb(new BadRequestException('Formato não suportado. Usa JPG, PNG, GIF ou WebP.'), false);
      }
      cb(null, true);
    },
  }))
  async uploadAvatar(
    @CurrentUser() user: { id: string },
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Ficheiro em falta.');
    const url = await this.usersService.saveUserUpload(user.id, 'ai-avatar', file);
    const updated = await this.alphaAIService.updateAI(user.id, { avatarUrl: url });
    return { success: true, data: updated };
  }

  // ── Upload de banner ───────────────────────────────────────────────
  @Post('me/banner')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 15 * 1024 * 1024 },
    fileFilter: (_, file, cb) => {
      const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!allowed.includes(file.mimetype)) {
        return cb(new BadRequestException('Formato não suportado.'), false);
      }
      cb(null, true);
    },
  }))
  async uploadBanner(
    @CurrentUser() user: { id: string },
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Ficheiro em falta.');
    const url = await this.usersService.saveUserUpload(user.id, 'ai-banner', file);
    const updated = await this.alphaAIService.updateAI(user.id, { bannerUrl: url });
    return { success: true, data: updated };
  }

  /** DELETE /api/v1/alpha/ai — Apagar a minha IA */
  @Delete()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async deleteAI(@CurrentUser() user: { id: string }) {
    await this.alphaAIService.deleteAI(user.id);
    return { success: true, message: 'IA eliminada.' };
  }

  // ── System prompt gerado ───────────────────────────────────────────────

  /** GET /api/v1/alpha/ai/me/prompt — Ver o system prompt gerado */
  @Get('me/prompt')
  @UseGuards(JwtAuthGuard)
  async getPrompt(@CurrentUser() user: { id: string }) {
    const ai = await this.alphaAIService.getMyAI(user.id);
    if (!ai) return { success: false, error: 'IA não encontrada.' };
    const prompt = this.alphaAIService.buildSystemPrompt(ai);
    return { success: true, data: { prompt, tokenCount: Math.ceil(prompt.length / 4) } };
  }

  // ── Validação de botname ───────────────────────────────────────────────

  /** GET /api/v1/alpha/ai/check-botname?name=xxx */
  @Get('check-botname')
  async checkBotname(@Query('name') name: string) {
    const result = await this.alphaAIService.checkBotnameAvailable(name);
    return { success: true, data: result };
  }

  // ── Exemplos de treino ─────────────────────────────────────────────────

  /** POST /api/v1/alpha/ai/training — Adicionar exemplo */
  @Post('training')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async addTraining(@CurrentUser() user: { id: string }, @Body() dto: TrainingExampleDto) {
    const ai = await this.alphaAIService.addTrainingExample(user.id, dto);
    return { success: true, data: ai };
  }

  /** DELETE /api/v1/alpha/ai/training/:index — Remover exemplo por índice */
  @Delete('training/:index')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async removeTraining(
    @CurrentUser() user: { id: string },
    @Param('index') index: string,
  ) {
    const parsed = Number(index);
    if (!Number.isInteger(parsed) || parsed < 0) {
      throw new BadRequestException('Índice inválido.');
    }
    const ai = await this.alphaAIService.removeTrainingExample(user.id, parsed);
    return { success: true, data: ai };
  }

  // ── Conhecimento ───────────────────────────────────────────────────────

  /** POST /api/v1/alpha/ai/knowledge */
  @Post('knowledge')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async addKnowledge(@CurrentUser() user: { id: string }, @Body() dto: KnowledgeEntryDto) {
    const ai = await this.alphaAIService.addKnowledgeEntry(user.id, dto);
    return { success: true, data: ai };
  }

  /** DELETE /api/v1/alpha/ai/knowledge/:index */
  @Delete('knowledge/:index')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async removeKnowledge(
    @CurrentUser() user: { id: string },
    @Param('index') index: string,
  ) {
    const parsed = Number(index);
    if (!Number.isInteger(parsed) || parsed < 0) {
      throw new BadRequestException('Índice inválido.');
    }
    const ai = await this.alphaAIService.removeKnowledgeEntry(user.id, parsed);
    return { success: true, data: ai };
  }

  // ── Palavras-gatilho ───────────────────────────────────────────────────

  /** POST /api/v1/alpha/ai/triggers */
  @Post('triggers')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async addTrigger(@CurrentUser() user: { id: string }, @Body() dto: TriggerWordDto) {
    const ai = await this.alphaAIService.addTriggerWord(user.id, dto);
    return { success: true, data: ai };
  }

  // ── Perfis públicos ────────────────────────────────────────────────────

  /** GET /api/v1/alpha/ai/discover — Descobrir IAs públicas */
  @Get('discover')
  async discover(@Query('limit') limit?: string) {
    const raw = limit ? parseInt(limit, 10) : 20;
    const safeLimit = Number.isFinite(raw) ? Math.min(Math.max(raw, 1), 50) : 20;
    const ais = await this.alphaAIService.discoverPublicAIs(safeLimit);
    return { success: true, data: ais };
  }

  // ── Histórico de Chat (Fase 4) ──────────────────────────────────────────

  /** GET /api/v1/alpha/ai/history — Obter histórico de chat */
  @Get('history')
  @UseGuards(JwtAuthGuard)
  async getHistory(@CurrentUser() user: { id: string }, @Query('limit') limit?: string) {
    const raw = limit ? parseInt(limit, 10) : 50;
    const safeLimit = Number.isFinite(raw) ? Math.min(Math.max(raw, 1), 100) : 50;
    const history = await this.alphaAIService.getChatHistory(user.id, safeLimit);
    return { success: true, data: history };
  }

  /** DELETE /api/v1/alpha/ai/history — Limpar histórico */
  @Delete('history')
  @UseGuards(JwtAuthGuard)
  async clearHistory(@CurrentUser() user: { id: string }) {
    await this.alphaAIService.clearChatHistory(user.id);
    return { success: true, message: 'Histórico de chat limpo.' };
  }

  // ── Memórias persistentes (Fase 4) ────────────────────────────────────

  /** GET /api/v1/alpha/ai/memories — Listar memórias da minha IA */
  @Get('memories')
  @UseGuards(JwtAuthGuard)
  async listMemories(@CurrentUser() user: { id: string }) {
    const ai = await this.alphaAIService.getMyAI(user.id);
    if (!ai) return { success: true, data: [] };
    const memories = await this.memoryService.listMemories(ai.id);
    return { success: true, data: memories };
  }

  /** POST /api/v1/alpha/ai/memories — Adicionar memória manualmente */
  @Post('memories')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async addMemory(
    @CurrentUser() user: { id: string },
    @Body() body: CreateMemoryDto,
  ) {
    const ai = await this.alphaAIService.getMyAI(user.id);
    if (!ai) throw new BadRequestException('Cria a tua IA primeiro.');
    if (!body?.content?.trim()) throw new BadRequestException('Conteúdo da memória é obrigatório.');
    const memory = await this.memoryService.saveMemory(
      ai.id,
      body.content.trim(),
      body.type || 'fact',
      body.importance ?? 3,
    );
    return { success: true, data: memory };
  }

  /** DELETE /api/v1/alpha/ai/memories/:id — Remover memória */
  @Delete('memories/:id')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async deleteMemory(
    @CurrentUser() user: { id: string },
    @Param('id') memoryId: string,
  ) {
    const ai = await this.alphaAIService.getMyAI(user.id);
    if (!ai) return { success: true, data: { count: 0 } };
    const res = await this.memoryService.deleteMemory(ai.id, memoryId);
    return { success: true, data: res };
  }

  /** GET /api/v1/alpha/ai/:botname — Perfil público de uma IA */
  @Get(':botname')
  async getPublicAI(@Param('botname') botname: string) {
    const ai = await this.alphaAIService.getPublicAI(botname);
    return { success: true, data: ai };
  }
}
