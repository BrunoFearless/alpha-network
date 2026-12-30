import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EmbeddingsService } from './embeddings.service';

@Injectable()
export class AlphaMemoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddings: EmbeddingsService,
  ) {}

  async saveMemory(aiId: string, content: string, type = 'fact', importance = 1) {
    const clean = content.trim();
    if (!clean) return null;

    // Avoid duplicate memories with the same normalized content
    const existing = await this.prisma.alphaAiMemory.findFirst({
      where: {
        aiId,
        content: { equals: clean, mode: 'insensitive' },
      },
    });
    if (existing) return existing;

    let embedding: number[] = [];
    try {
      embedding = await this.embeddings.generate(clean);
    } catch {
      embedding = [];
    }

    return this.prisma.alphaAiMemory.create({
      data: {
        aiId,
        content: clean,
        type,
        importance: Math.min(Math.max(Math.round(importance), 1), 5),
        embedding,
      },
    });
  }

  async listMemories(aiId: string, limit = 50) {
    return this.prisma.alphaAiMemory.findMany({
      where: { aiId },
      orderBy: [{ importance: 'desc' }, { createdAt: 'desc' }],
      take: limit,
      select: {
        id: true,
        aiId: true,
        content: true,
        type: true,
        importance: true,
        createdAt: true,
      },
    });
  }

  async deleteMemory(aiId: string, memoryId: string) {
    return this.prisma.alphaAiMemory.deleteMany({
      where: { id: memoryId, aiId },
    });
  }

  async getRelevantMemories(aiId: string, query: string, limit = 6) {
    const allMemories = await this.prisma.alphaAiMemory.findMany({
      where: { aiId },
      orderBy: [{ importance: 'desc' }, { createdAt: 'desc' }],
      take: 100,
    });

    if (allMemories.length === 0) return [];

    let queryEmbedding: number[] = [];
    try {
      queryEmbedding = await this.embeddings.generate(query);
    } catch {
      queryEmbedding = [];
    }

    const keywords = this.extractKeywords(query);

    const scored = allMemories.map((m) => {
      const emb = Array.isArray(m.embedding) ? (m.embedding as number[]) : [];
      const vectorScore =
        queryEmbedding.length > 0 && emb.length === queryEmbedding.length
          ? this.embeddings.cosineSimilarity(queryEmbedding, emb)
          : 0;

      const lowerContent = m.content.toLowerCase();
      const keywordHits = keywords.filter((kw) => lowerContent.includes(kw)).length;
      const keywordScore = keywords.length > 0 ? keywordHits / keywords.length : 0;

      // Always keep high-importance memories slightly boosted
      const importanceBoost = (m.importance || 1) * 0.05;
      const score = Math.max(vectorScore, keywordScore * 0.85) + importanceBoost;

      return { ...m, score };
    });

    const filtered = scored
      .filter((m) => m.score >= 0.25 || m.importance >= 3)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    // Fallback to most important recent memories if nothing matched strongly
    return filtered.length > 0 ? filtered : allMemories.slice(0, Math.min(3, limit));
  }

  async extractAndSaveFacts(aiId: string, message: string) {
    if (!message || message.trim().length < 6) return;
    const patterns: Array<{ regex: RegExp; type: string; label: string }> = [
      { regex: /\b(?:o meu nome é|meu nome é|chamo-me|me chamo)\s+([^.,!?\n]{2,40})/i, type: 'identity', label: 'Nome' },
      { regex: /\b(?:eu )?gosto (?:muito )?de\s+([^.,!?\n]{2,60})/i, type: 'preference', label: 'Gosta de' },
      { regex: /\b(?:eu )?(?:não gosto|odeio) (?:de )?([^.,!?\n]{2,60})/i, type: 'dislike', label: 'Não gosta de' },
      { regex: /\b(?:meu aniversário é|faço anos (?:a|em))\s+([^.,!?\n]{2,40})/i, type: 'date', label: 'Aniversário' },
      { regex: /\b(?:moro em|vivo em)\s+([^.,!?\n]{2,50})/i, type: 'location', label: 'Localização' },
      { regex: /\b(?:lembra-te que|lembre-se que|guarda isto:|não te esqueças que)\s+([^!\n]{4,140})/i, type: 'fact', label: 'Nota' },
    ];

    for (const p of patterns) {
      const match = message.match(p.regex);
      if (match && match[1]) {
        const value = match[1].trim();
        await this.saveMemory(aiId, `${p.label}: ${value}`, p.type, 3);
      }
    }
  }

  private extractKeywords(text: string): string[] {
    const words = text
      .toLowerCase()
      .replace(/[.,/#!$%^&*;:{}=\-_`~()?"]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 3);
    return Array.from(new Set(words));
  }
}
