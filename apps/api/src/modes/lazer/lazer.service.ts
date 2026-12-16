// ══════════════════════════════════════════════════════════
// CORREÇÃO DO LAZER SERVICE
// apps/api/src/modes/lazer/lazer.service.ts
//
// PROBLEMA RAIZ: getFeed() e getUserPosts() não incluíam
// author.profile no include do Prisma, então o frontend
// recebia posts sem as informações do autor.
//
// CORREÇÃO: Adicionar include: { author: { include: { profile: true } } }
// em todas as queries que retornam posts.
// ══════════════════════════════════════════════════════════

import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePostLazerDto } from './dto/createPost-lazer.dto';
import { UpdatePostLazerDto } from './dto/updatePost-lazer.dto';
import { CreateCommentsLazerDto } from './dto/createComments-lazer.dto';
import { ToggleRequestDTO } from './dto/toggleRequest-lazer.dto';

// Reutilizável: sempre incluir author.profile, reactions, community e tropes nos posts
const POST_INCLUDE = {
  author: {
    include: {
      profile: true,
    },
  },
  community: {
    select: {
      id: true,
      name: true,
      iconEmoji: true,
      iconUrl: true,
      accentColor: true,
      isPublic: true,
    },
  },
  reactions: {
    select: {
      userId: true,
      type: true,
    },
  },
  _count: {
    select: {
      reactions: true,
      comments: true,
      forks: true,
    },
  },
  forkedFrom: {
    include: {
      author: {
        include: {
          profile: true,
        },
      },
    },
  },
  tropes: true,
} as const;

const COMMENT_INCLUDE = {
  author: {
    include: {
      profile: true,
    },
  },
} as const;

@Injectable()
export class LazerService {
  constructor(private readonly prisma: PrismaService) {}

  private buildVisibilityWhere(userId?: string) {
    const orConditions: any[] = [
      { communityId: null },
      { community: { isPublic: true } },
    ];
    if (userId) {
      orConditions.push({
        community: {
          OR: [
            { ownerId: userId },
            { members: { some: { userId } } },
          ],
        },
      });
    }
    return { OR: orConditions };
  }

  private formatPost(post: any, userId?: string) {
    if (!post) return post;
    const reactionsList: Array<{ userId: string; type: string }> = post.reactions || [];
    let upvotes = 0;
    let downvotes = 0;
    let myVote: 'upvote' | 'downvote' | null = null;

    for (const r of reactionsList) {
      if (r.type === 'downvote') {
        downvotes += 1;
        if (userId && r.userId === userId) myVote = 'downvote';
      } else {
        upvotes += 1;
        if (userId && r.userId === userId) myVote = 'upvote';
      }
    }

    const { reactions, ...rest } = post;
    return {
      ...rest,
      upvotes,
      downvotes,
      score: upvotes - downvotes,
      myVote,
      isLiked: myVote === 'upvote',
    };
  }

  async createPost(dto: any, userId: string) {
    const tropeConnections: { id: string }[] = [];

    if (dto.tropeNames && dto.tropeNames.length > 0) {
      for (const name of dto.tropeNames) {
        const cleanName = name.replace('#', '').trim();
        if (!cleanName) continue;
        
        const trope = await this.prisma.lazerTrope.findUnique({ where: { name: cleanName } });
        if (trope) {
          tropeConnections.push({ id: trope.id });
        }
      }
    }

    const post = await this.prisma.lazerPost.create({
      data: {
        content: dto.content,
        imageUrl: Array.isArray(dto.imageUrl) ? JSON.stringify(dto.imageUrl) : dto.imageUrl,
        isSparkle: dto.isSparkle ?? false,
        titleFont: dto.titleFont,
        titleColor: dto.titleColor,
        authorId: userId,
        communityId: dto.communityId || null,
        forkedFromId: dto.forkedFromId || null,
        tropes: tropeConnections.length > 0 ? { connect: tropeConnections } : undefined,
      },
      include: POST_INCLUDE,
    });
    return { success: true, data: this.formatPost(post, userId) };
  }

  async getFeed(cursor?: string, limit = 20, communityId?: string, userId?: string) {
    if (communityId) {
      const community = await this.prisma.lazerCommunity.findUnique({
        where: { id: communityId },
        include: userId ? { members: { where: { userId }, select: { id: true } } } : undefined,
      });
      if (community && !community.isPublic) {
        const isMember = userId && (community.ownerId === userId || (community as any).members?.length > 0);
        if (!isMember) return { success: true, data: [] };
      }
    }

    const posts = await this.prisma.lazerPost.findMany({
      where: {
        deletedAt: null,
        ...(communityId ? { communityId } : this.buildVisibilityWhere(userId)),
      },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
      take: limit,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      include: POST_INCLUDE,
    });
    return { success: true, data: posts.map(p => this.formatPost(p, userId)) };
  }

  async findOnePost(id: string, userId?: string) {
    const post = await this.prisma.lazerPost.findUnique({
      where: { id },
      include: POST_INCLUDE,
    });
    if (!post) throw new NotFoundException('Post não encontrado.');
    return { success: true, data: this.formatPost(post, userId) };
  }

  async getUserPosts(userId: string, requesterId?: string) {
    const posts = await this.prisma.lazerPost.findMany({
      where: {
        authorId: userId,
        deletedAt: null,
        ...this.buildVisibilityWhere(requesterId),
      },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
      include: POST_INCLUDE,
    });
    return { success: true, data: posts.map(p => this.formatPost(p, requesterId)) };
  }

  async updatePost(id: string, dto: any, userId: string) {
    const post = await this.prisma.lazerPost.findUnique({ where: { id } });
    if (!post) throw new NotFoundException('Post não encontrado.');
    if (post.authorId !== userId) throw new ForbiddenException('Sem permissão.');

    let tropeConnections: { id: string }[] | undefined = undefined;

    if (dto.tropeNames) {
      tropeConnections = [];
      for (const name of dto.tropeNames) {
        const cleanName = name.replace('#', '').trim();
        if (!cleanName) continue;
        
        const trope = await this.prisma.lazerTrope.findUnique({ where: { name: cleanName } });
        if (trope) {
          tropeConnections.push({ id: trope.id });
        }
      }
    }

    const updated = await this.prisma.lazerPost.update({
      where: { id },
      data: {
        content: dto.content,
        imageUrl: Array.isArray(dto.imageUrl) ? JSON.stringify(dto.imageUrl) : dto.imageUrl,
        titleFont: dto.titleFont,
        titleColor: dto.titleColor,
        tropes: tropeConnections ? { set: tropeConnections } : undefined,
      },
      include: POST_INCLUDE,
    });
    return { success: true, data: updated };
  }

  async deletePost(id: string, userId: string) {
    const post = await this.prisma.lazerPost.findUnique({ where: { id } });
    if (!post) throw new NotFoundException('Post não encontrado.');
    if (post.authorId !== userId) throw new ForbiddenException('Sem permissão.');

    // Soft delete
    await this.prisma.lazerPost.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { success: true };
  }

  async pinPost(id: string, userId: string) {
    const post = await this.prisma.lazerPost.findUnique({ where: { id } });
    if (!post) throw new NotFoundException('Post não encontrado.');
    if (post.authorId !== userId) throw new ForbiddenException('Sem permissão.');

    const updated = await this.prisma.lazerPost.update({
      where: { id },
      data: { isPinned: !post.isPinned },
      include: POST_INCLUDE,
    });
    return { success: true, data: updated };
  }

  // ── Tropes ─────────────────────────────────────────────────────────

  async getAllTropes() {
    const tropes = await this.prisma.lazerTrope.findMany({
      orderBy: { name: 'asc' }
    });
    return { success: true, data: tropes };
  }

  async createTrope(name: string, description?: string, iconEmoji?: string, category?: string) {
    // Check if it exists
    const existing = await this.prisma.lazerTrope.findUnique({ where: { name } });
    if (existing) return { success: true, data: existing };

    const trope = await this.prisma.lazerTrope.create({
      data: {
        name,
        description,
        iconEmoji: iconEmoji || '✨',
        category: category || 'General',
      }
    });
    return { success: true, data: trope };
  }

  async getTrendingTropes(userId?: string) {
    // Aggregation for Tropes used across public network posts, public communities,
    // and private communities where the current user is a member.
    const since = new Date();
    since.setDate(since.getDate() - 7);

    const posts = await this.prisma.lazerPost.findMany({
      where: {
        deletedAt: null,
        createdAt: { gte: since },
        ...this.buildVisibilityWhere(userId),
      },
      include: {
        tropes: true,
        reactions: { select: { type: true } },
        _count: {
          select: { reactions: true, comments: true },
        },
      },
    });

    const metricsMap = new Map<string, { trope: any; sparkles: number; talking: number; count: number }>();

    posts.forEach(post => {
      const upvotes = post.reactions.filter(r => r.type !== 'downvote').length;
      post.tropes.forEach(trope => {
        if (!metricsMap.has(trope.id)) {
          metricsMap.set(trope.id, { trope, sparkles: 0, talking: 0, count: 0 });
        }
        const data = metricsMap.get(trope.id)!;
        data.sparkles += upvotes;
        data.talking += post._count.comments;
        data.count += 1;
      });
    });

    const trending = Array.from(metricsMap.values())
      .map(item => ({
        ...item.trope,
        metrics: {
          sparkles: item.sparkles,
          talking: item.talking,
          postCount: item.count,
        },
        score: item.count * 10 + item.sparkles * 2 + item.talking * 5,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 50);

    return { success: true, data: trending };
  }

  async getTrendingDiscussions(
    userId?: string,
    opts?: { trope?: string; limit?: number; scope?: 'all' | 'network' | 'communities' },
  ) {
    const cleanTrope = opts?.trope?.replace('#', '').trim();
    const limit = Math.min(Math.max(opts?.limit || 20, 1), 50);
    const scope = opts?.scope || 'all';

    const where: any = {
      deletedAt: null,
      ...this.buildVisibilityWhere(userId),
    };

    if (scope === 'network') {
      where.communityId = null;
    } else if (scope === 'communities') {
      where.communityId = { not: null };
    }

    if (cleanTrope) {
      where.tropes = {
        some: {
          name: { equals: cleanTrope, mode: 'insensitive' },
        },
      };
    }

    const candidates = await this.prisma.lazerPost.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: POST_INCLUDE,
    });

    const nowMs = Date.now();
    const ranked = candidates
      .map(post => {
        const formatted = this.formatPost(post, userId);
        const ageHours = Math.max(0, (nowMs - new Date(post.createdAt).getTime()) / 3_600_000);
        const commentsCount = post._count?.comments || 0;
        const engagement = (formatted.score * 2.2) + (commentsCount * 3.5) + (post.communityId ? 1.5 : 0);
        const heatScore = (engagement + 1) / Math.pow(ageHours + 2, 1.15);
        return {
          ...formatted,
          heatScore: Number(heatScore.toFixed(2)),
        };
      })
      .sort((a, b) => b.heatScore - a.heatScore)
      .slice(0, limit);

    return { success: true, data: ranked };
  }

  // ── Watching Now / Simulcasts ──────────────────────────────────────

  async getWatchingNow() {
    // 1. Catálogo simulado (Simulcast Schedule)
    const CATALOG = [
      { id: 'solo', title: 'Solo Leveling', ep: 'EP 12', genre: 'Ação', emoji: '⚔️' },
      { id: 'frieren', title: 'Frieren: Beyond Journey\'s End', ep: 'EP 28', genre: 'Aventura', emoji: '🌿' },
      { id: 'dandadan', title: 'Dandadan', ep: 'EP 4', genre: 'Comédia', emoji: '👻' },
      { id: 'blue_lock', title: 'Blue Lock', ep: 'EP 18', genre: 'Desporto', emoji: '⚽' },
      { id: 'kaiju', title: 'Kaiju No. 8', ep: 'EP 1', genre: 'Ação', emoji: '🦖' },
    ];

    const yesterday = new Date();
    yesterday.setHours(yesterday.getHours() - 24);

    // 2. Procurar check-ins das últimas 24h
    const recentCheckIns = await this.prisma.lazerCheckIn.findMany({
      where: { createdAt: { gte: yesterday } },
      include: {
        user: { include: { profile: true } }
      },
      orderBy: { createdAt: 'desc' },
    });

    // 3. Agrupar por título e retirar avatares, incluindo títulos customizados dos utilizadores
    const resultMap = new Map<string, any>();

    CATALOG.forEach(item => {
      resultMap.set(item.title, { ...item, totalCheckIns: 0, recentAvatars: [] });
    });

    // Preencher títulos customizados que não estão no catálogo
    recentCheckIns.forEach(c => {
      if (!resultMap.has(c.title)) {
        resultMap.set(c.title, {
          id: c.id, // usamos o id do checkin como chave temporária
          title: c.title,
          ep: c.episode,
          genre: c.genre || 'Comunidade',
          emoji: c.emoji || '👀',
          totalCheckIns: 0,
          recentAvatars: []
        });
      }
    });

    // Contabilizar users únicos por título
    Array.from(resultMap.keys()).forEach(title => {
      const checkInsForTitle = recentCheckIns.filter(c => c.title === title);
      const uniqueUsers = Array.from(new Map(checkInsForTitle.map(c => [c.userId, c.user])).values());
      const avatars = (uniqueUsers as any[]).slice(0, 3).map(u => u?.profile?.avatarUrl).filter(Boolean);
      const item = resultMap.get(title);
      
      item.totalCheckIns = uniqueUsers.length;
      item.recentAvatars = avatars;
    });

    const result = Array.from(resultMap.values());
    // Ordenar para meter os mais vistos no topo
    result.sort((a, b) => b.totalCheckIns - a.totalCheckIns);

    // Se a lista ficar gigante devido aos custom, top 10 chega
    return { success: true, data: result.slice(0, 10) };
  }

  async createCheckIn(userId: string, title: string, episode: string, emoji: string, genre?: string) {
    const recentDate = new Date();
    recentDate.setHours(recentDate.getHours() - 2);

    const existing = await this.prisma.lazerCheckIn.findFirst({
      where: { userId, title, createdAt: { gte: recentDate } }
    });

    if (existing) {
      return { success: true, data: existing };
    }

    const checkIn = await this.prisma.lazerCheckIn.create({
      data: { userId, title, episode, emoji, genre }
    });

    return { success: true, data: checkIn };
  }

  // ── Reactions ─────────────────────────────────────────────────────

  async toggleReaction(dto: ToggleRequestDTO, userId: string) {
    const requestedType = dto.voteType || 'like';
    const existing = await this.prisma.lazerReaction.findFirst({
      where: { postId: dto.postId, userId },
    });

    let myVote: 'upvote' | 'downvote' | null = null;

    if (existing) {
      const normalizedExisting = existing.type === 'downvote' ? 'downvote' : 'upvote';
      const normalizedRequested = requestedType === 'downvote' ? 'downvote' : 'upvote';

      if (!dto.voteType || normalizedExisting === normalizedRequested) {
        await this.prisma.lazerReaction.delete({ where: { id: existing.id } });
        myVote = null;
      } else {
        await this.prisma.lazerReaction.update({
          where: { id: existing.id },
          data: { type: normalizedRequested },
        });
        myVote = normalizedRequested;
      }
    } else {
      const targetType = requestedType === 'downvote' ? 'downvote' : requestedType === 'upvote' ? 'upvote' : 'like';
      await this.prisma.lazerReaction.create({
        data: { postId: dto.postId, userId, type: targetType },
      });
      myVote = targetType === 'downvote' ? 'downvote' : 'upvote';
    }

    const allReactions = await this.prisma.lazerReaction.findMany({
      where: { postId: dto.postId },
      select: { type: true },
    });
    const upvotes = allReactions.filter(r => r.type !== 'downvote').length;
    const downvotes = allReactions.length - upvotes;

    return {
      success: true,
      data: {
        liked: myVote === 'upvote',
        myVote,
        upvotes,
        downvotes,
        score: upvotes - downvotes,
        reactionCount: upvotes,
      },
    };
  }

  // ── Comments ──────────────────────────────────────────────────────

  async getComments(postId: string) {
    const comments = await this.prisma.lazerComment.findMany({
      where: { postId },
      orderBy: { createdAt: 'asc' },
      include: COMMENT_INCLUDE, // ← CRITICAL: includes author.profile
    });
    return { success: true, data: comments };
  }

  async createComment(postId: string, dto: CreateCommentsLazerDto, userId: string) {
    const comment = await this.prisma.lazerComment.create({
      data: {
        postId,
        content: dto.content,
        parentId: dto.parentId ?? null,
        authorId: userId,
      },
      include: COMMENT_INCLUDE, // ← CRITICAL: includes author.profile
    });
    return { success: true, data: comment };
  }

  async updateComment(commentId: string, userId: string, dto: CreateCommentsLazerDto) {
    const comment = await this.prisma.lazerComment.findUnique({
      where: { id: commentId },
    });
    if (!comment) throw new NotFoundException('Comentário não encontrado.');
    if (comment.authorId !== userId) throw new ForbiddenException('Sem permissão.');

    const updated = await this.prisma.lazerComment.update({
      where: { id: commentId },
      data: { content: dto.content },
      include: COMMENT_INCLUDE,
    });
    return { success: true, data: updated };
  }

  async deleteComment(commentId: string, userId: string) {
    const comment = await this.prisma.lazerComment.findUnique({
      where: { id: commentId },
      include: { post: true },
    });
    if (!comment) throw new NotFoundException('Comentário não encontrado.');

    const isAuthor = comment.authorId === userId;
    const isPostOwner = comment.post?.authorId === userId;
    if (!isAuthor && !isPostOwner) throw new ForbiddenException('Sem permissão.');

    await this.prisma.lazerComment.delete({ where: { id: commentId } });
    return { success: true };
  }

  // ── YouTube Proxy ────────────────────────────────────────────────────

  async searchYouTube(query: string, maxResults = 12) {
    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey) return { success: false, data: [], message: 'YouTube API key not configured.' };

    const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&q=${encodeURIComponent(query)}&maxResults=${maxResults}&key=${apiKey}&safeSearch=none`;

    try {
      const res = await fetch(url);
      const json = await res.json() as any;
      
      // DIAGNÓSTICO DE QUOTA: Se a quota exceder, usamos o Motor de Emergência
      const isQuotaError = !res.ok && (json.error?.message?.includes('quota') || json.error?.code === 403);
      
      if (isQuotaError) {
        // PLAYLIST ALPHA CURADA (Fallback)
        const curatedVideos = [
          { id: 'm6GndzK0aXk', title: 'Solo Leveling - Official Trailer', channel: 'Alpha Curated', thumbnail: 'https://img.youtube.com/vi/m6GndzK0aXk/mqdefault.jpg' },
          { id: 'KxI_vU1I2xU', title: 'Frieren: Beyond Journey\'s End - Opening', channel: 'Alpha Curated', thumbnail: 'https://img.youtube.com/vi/KxI_vU1I2xU/mqdefault.jpg' },
          { id: 'tW8XyOqWz9U', title: 'Dandadan - Official Trailer', channel: 'Alpha Curated', thumbnail: 'https://img.youtube.com/vi/tW8XyOqWz9U/mqdefault.jpg' },
          { id: '4V7X6MclF44', title: 'Blue Lock VS. U-20 JAPAN - PV', channel: 'Alpha Curated', thumbnail: 'https://img.youtube.com/vi/4V7X6MclF44/mqdefault.jpg' },
          { id: '7n3_vj5XvWw', title: 'Kaiju No. 8 - Official Trailer', channel: 'Alpha Curated', thumbnail: 'https://img.youtube.com/vi/7n3_vj5XvWw/mqdefault.jpg' },
          { id: 'ZRtdQ81jPUQ', title: 'Oshi No Ko - Opening | YOASOBI', channel: 'Alpha Curated', thumbnail: 'https://img.youtube.com/vi/ZRtdQ81jPUQ/mqdefault.jpg' },
        ];
        return { success: true, data: curatedVideos, message: 'Alpha Emergency Engine Active (Quota Reached)' };
      }

      if (!res.ok) return { success: false, data: [], message: json.error?.message || 'YouTube API error.' };

      const videos = (json.items || []).map((item: any) => ({
        id: item.id.videoId,
        title: item.snippet.title,
        channel: item.snippet.channelTitle,
        thumbnail: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url,
        publishedAt: item.snippet.publishedAt,
        description: item.snippet.description,
      }));
      return { success: true, data: videos };
    } catch (e) {
      return { success: false, data: [], message: 'Failed to reach YouTube API.' };
    }
  }

  async getChannelVideos(channelId: string, maxResults = 8) {
    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey) return { success: false, data: [], message: 'YouTube API key not configured.' };

    const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${channelId}&order=date&type=video&maxResults=${maxResults}&key=${apiKey}`;

    try {
      const res = await fetch(url);
      const json = await res.json() as any;
      if (!res.ok) return { success: false, data: [], message: json.error?.message || 'YouTube API error.' };

      const videos = (json.items || []).map((item: any) => ({
        id: item.id.videoId,
        title: item.snippet.title,
        channel: item.snippet.channelTitle,
        thumbnail: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url,
        publishedAt: item.snippet.publishedAt,
        description: item.snippet.description,
      }));
      return { success: true, data: videos };
    } catch (e) {
      return { success: false, data: [], message: 'Failed to reach YouTube API.' };
    }
  }

  async getNotifications(userId: string) {
    const notifs = await (this.prisma as any).lazerNotification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return { success: true, data: notifs };
  }

  async markNotificationRead(id: string, userId: string) {
    await (this.prisma as any).lazerNotification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
    return { success: true };
  }
}