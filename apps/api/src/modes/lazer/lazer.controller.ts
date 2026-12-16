// ══════════════════════════════════════════════════════════
// CORREÇÃO DO LAZER CONTROLLER
// apps/api/src/modes/lazer/lazer.controller.ts
//
// O endpoint de eliminação de comentários estava incorreto.
// Era: @Post('posts/:id')  — conflitava com soft-delete de post
// Correto: @Delete('comments/:id')
//
// O ficheiro completo correto segue abaixo:
// ══════════════════════════════════════════════════════════

import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, Query, UseGuards, Request,
  HttpCode, HttpStatus, Res,
} from '@nestjs/common';
import { Response } from 'express';
import { LazerService } from './lazer.service';
import { CreatePostLazerDto } from './dto/createPost-lazer.dto';
import { UpdatePostLazerDto } from './dto/updatePost-lazer.dto';
import { CreateCommentsLazerDto } from './dto/createComments-lazer.dto';
import { ToggleRequestDTO } from './dto/toggleRequest-lazer.dto';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { SpotifyService } from './spotify.service';
import { DiscoverService } from './discover.service';
import { ProxyService } from './proxy.service';
import { Public } from '../../auth/decorators/public.decorator';

@Controller('lazer')
@UseGuards(JwtAuthGuard)
export class LazerController {
  constructor(
    private readonly lazerService: LazerService,
    private readonly spotifyService: SpotifyService,
    private readonly discoverService: DiscoverService,
    private readonly proxyService: ProxyService,
  ) {}

  // ── Discovery ──────────────────────────────────────────────────────

  @Public()
  @Get('discover/trending')
  getTrending(@Query('category') category: string) {
    if (category === 'anime') return this.discoverService.getTrendingAnime();
    if (category === 'manga') return this.discoverService.getTrendingMangas();
    if (category === 'games') return this.discoverService.getTrendingGames();
    if (category === 'cinema') return this.discoverService.getCinemaContent();
    return { success: false, error: 'Invalid category' };
  }

  @Public()
  @Get('discover/wiki/:title')
  getWikiArticle(@Param('title') title: string) {
    return this.discoverService.getWikipediaArticle(title);
  }

  @Public()
  @Get('discover/search')
  searchUniversal(@Query('q') query: string) {
    return this.discoverService.searchUniversal(query);
  }

  @Public()
  @Get('discover/web-search')
  searchSerperWeb(@Query('q') query: string) {
    return this.discoverService.searchSerperWeb(query);
  }

  @Public()
  @Get('discover/detail')
  getDetail(@Query('type') type: string, @Query('id') id: string, @Query('q') q?: string, @Query('page') page?: string) {
    return this.discoverService.getDetail(type, id, q, Number(page) || 1);
  }

  @Public()
  @Get('discover/reddit-trends')
  getRedditTrends(@Query('subreddit') subreddit?: string) {
    return this.discoverService.getRedditTrends(subreddit);
  }

  @Public()
  @Get('discover/gallery')
  getGallery(@Query('q') q: string, @Query('page') page?: string) {
    return this.discoverService.getAestheticGallery(q, page ? parseInt(page, 10) : 1);
  }

  @Public()
  @Public()
  @Get('discover/tags')
  getTagSuggestions(@Query('q') q: string) {
    return this.discoverService.getTagSuggestions(q);
  }

  // ── MangaDex Endpoints ──────────────────────────────────────────────
  
  @Public()
  @Get('discover/manga/search')
  searchMangaDex(@Query('q') q: string) {
    return this.discoverService.searchMangaDex(q);
  }

  @Public()
  @Get('discover/manga/:id/chapters')
  getMangaChapters(@Param('id') id: string) {
    return this.discoverService.getMangaChapters(id);
  }

  @Public()
  @Get('discover/manga/chapter/:id/pages')
  getMangaPages(@Param('id') id: string) {
    return this.discoverService.getChapterPages(id);
  }

  // ── Tropes ─────────────────────────────────────────────────────────

  @Get('tropes')
  getAllTropes() {
    return this.lazerService.getAllTropes();
  }

  @Get('tropes/trending')
  getTrendingTropes(@Request() req: any) {
    return this.lazerService.getTrendingTropes(req.user?.id);
  }

  @Get('discussions/trending')
  getTrendingDiscussions(
    @Request() req: any,
    @Query('trope') trope?: string,
    @Query('limit') limit?: string,
    @Query('scope') scope?: 'all' | 'network' | 'communities',
  ) {
    return this.lazerService.getTrendingDiscussions(req.user?.id, {
      trope,
      limit: limit ? parseInt(limit, 10) : 20,
      scope,
    });
  }

  @Post('tropes')
  @HttpCode(HttpStatus.CREATED)
  createTrope(
    @Body('name') name: string,
    @Body('description') description?: string,
    @Body('iconEmoji') iconEmoji?: string,
    @Body('category') category?: string,
  ) {
    return this.lazerService.createTrope(name, description, iconEmoji, category);
  }

  // ── Watching Now ───────────────────────────────────────────────────

  @Get('watching')
  getWatchingNow() {
    return this.lazerService.getWatchingNow();
  }

  @Post('watching/checkin')
  @HttpCode(HttpStatus.OK)
  createCheckIn(
    @Body('title') title: string,
    @Body('episode') episode: string,
    @Body('emoji') emoji: string,
    @Body('genre') genre: string,
    @Request() req: any
  ) {
    return this.lazerService.createCheckIn(req.user.id, title, episode, emoji, genre);
  }

  // ── Posts ──────────────────────────────────────────────────────────

  @Post('posts')
  @HttpCode(HttpStatus.CREATED)
  createPost(@Body() dto: CreatePostLazerDto, @Request() req: any) {
    return this.lazerService.createPost(dto, req.user.id);
  }

  @Get('feed')
  getFeed(
    @Request() req: any,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
    @Query('communityId') communityId?: string,
  ) {
    return this.lazerService.getFeed(cursor, limit ? parseInt(limit, 10) : 20, communityId, req.user?.id);
  }

  @Get('posts/:id')
  findOnePost(@Param('id') id: string, @Request() req: any) {
    return this.lazerService.findOnePost(id, req.user?.id);
  }

  @Post('posts/reactions')
  @HttpCode(HttpStatus.OK)
  toggleReaction(@Body() toggleRequest: ToggleRequestDTO, @Request() req: any) {
    return this.lazerService.toggleReaction(toggleRequest, req.user.id);
  }

  @Get('users/:userId/posts')
  @HttpCode(HttpStatus.OK)
  getUserPosts(@Param('userId') userId: string, @Request() req: any) {
    return this.lazerService.getUserPosts(userId, req.user?.id);
  }

  @Patch('posts/:id')
  @HttpCode(HttpStatus.OK)
  updatePost(
    @Param('id') id: string,
    @Body() updatePostLazerDto: UpdatePostLazerDto,
    @Request() req: any,
  ) {
    return this.lazerService.updatePost(id, updatePostLazerDto, req.user.id);
  }

  @Patch('posts/:id/pin')
  @HttpCode(HttpStatus.OK)
  pinPost(@Param('id') id: string, @Request() req: any) {
    return this.lazerService.pinPost(id, req.user.id);
  }

  // CORRETO: DELETE /lazer/posts/:id
  @Delete('posts/:id')
  @HttpCode(HttpStatus.OK)
  removePost(@Param('id') id: string, @Request() req: any) {
    return this.lazerService.deletePost(id, req.user.id);
  }

  // ── Comentários ────────────────────────────────────────────────────

  @Post('posts/:id/comments')
  @HttpCode(HttpStatus.CREATED)
  createComment(
    @Param('id') postId: string,
    @Body() dto: CreateCommentsLazerDto,
    @Request() req: any,
  ) {
    return this.lazerService.createComment(postId, dto, req.user.id);
  }

  @Get('posts/:id/comments')
  getComments(@Param('id') postId: string) {
    return this.lazerService.getComments(postId);
  }

  @Patch('comments/:id')
  updateComment(
    @Param('id') commentId: string,
    @Body() dto: CreateCommentsLazerDto,
    @Request() req: any,
  ) {
    return this.lazerService.updateComment(commentId, req.user.id, dto);
  }

  // CORRETO: DELETE /lazer/comments/:id
  @Delete('comments/:id')
  @HttpCode(HttpStatus.OK)
  deleteComment(@Param('id') commentId: string, @Request() req: any) {
    return this.lazerService.deleteComment(commentId, req.user.id);
  }

  // ── YouTube Proxy ─────────────────────────────────────────────────────

  @Get('youtube/search')
  searchYouTube(
    @Query('q') q: string,
    @Query('maxResults') maxResults?: string,
  ) {
    return this.lazerService.searchYouTube(q || 'anime trailer', maxResults ? parseInt(maxResults, 10) : 12);
  }

  @Get('youtube/channel/:channelId')
  getChannelVideos(
    @Param('channelId') channelId: string,
    @Query('maxResults') maxResults?: string,
  ) {
    return this.lazerService.getChannelVideos(channelId, maxResults ? parseInt(maxResults, 10) : 8);
  }

  // ── Spotify Integration ───────────────────────────────────────────────

  @Public()
  @Get('spotify/auth')
  getSpotifyAuthUrl(@Query('userId') userId: string, @Res() res: Response) {
    const url = this.spotifyService.getAuthUrl(userId);
    return res.redirect(url);
  }

  @Public()
  @Get('spotify/callback')
  async spotifyCallback(
    @Query('code') code: string, 
    @Query('state') userId: string,
    @Res() res: Response
  ) {
    await this.spotifyService.handleCallback(code, userId);
    // Redirect back to frontend
    return res.redirect('http://localhost:3000/main/lazer?spotify=success');
  }

  @Get('profile/:userId/playback')
  getSpotifyPlayback(@Param('userId') userId: string) {
    return this.spotifyService.getCurrentlyPlaying(userId);
  }

  // ── Alpha Shield Proxy ──────────────────────────────────────────────
  
  @Public()
  @Get('proxy')
  getProxy(@Query('target') target: string, @Res() res: Response, @Request() req: any) {
    return this.proxyService.streamProxy(target, res, req);
  }

  @Public()
  @Get('proxy/readability')
  async getReadability(@Query('target') target: string) {
    if (!target) return { success: false, error: 'Missing target URL' };
    return this.proxyService.extractArticle(target);
  }

  @Public()
  @Get('proxy/image')
  async getProxyImage(@Query('url') url: string, @Query('referer') referer: string, @Res() res: Response) {
    return this.proxyService.proxyImage(url, referer, res);
  }

  @Public()
  @Get('proxy/video')
  async getProxyVideo(@Query('target') target: string) {
    if (!target) return { success: false, error: 'Missing target URL' };
    return this.proxyService.extractVideo(target);
  }

  // ── Notifications ──────────────────────────────────────────────────

  @Get('me/notifications')
  getNotifications(@Request() req: any) {
    return this.lazerService.getNotifications(req.user.id);
  }

  @Post('me/notifications/:id/read')
  @HttpCode(HttpStatus.OK)
  markNotificationRead(@Param('id') id: string, @Request() req: any) {
    return this.lazerService.markNotificationRead(id, req.user.id);
  }
}