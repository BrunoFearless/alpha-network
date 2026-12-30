import {
  Controller, Get, Patch, Delete, Post,
  Body, Param, UseGuards, HttpCode, HttpStatus,
  UploadedFile, UseInterceptors, BadRequestException, Query,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UpdateModesDto } from './dto/update-modes.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) { }

  @Get('search')
  async search(@Query('q') q: string) {
    const profiles = await this.usersService.searchProfiles(q || '');
    return { success: true, data: profiles };
  }

  @Get('id/:id')
  async getProfileById(@Param('id') id: string) {
    const user = await this.usersService.findById(id);
    if (!user || !user.profile) {
      return { success: false, error: { message: 'Utilizador não encontrado.' } };
    }
    const { passwordHash, deletedAt, emailVerified, ...safeUser } = user as any;
    return { success: true, data: { ...user.profile, id: user.id, user: safeUser } };
  }

  @Get(':username')
  async getProfile(@Param('username') username: string) {
    const profile = await this.usersService.findByUsername(username);
    if (!profile) {
      return { success: false, error: { message: 'Utilizador não encontrado.' } };
    }
    const { user } = profile;
    const { passwordHash, deletedAt, emailVerified, ...safeUser } = user as any;
    return { success: true, data: { ...profile, id: profile.userId, user: safeUser } };
  }

  // ── Editar perfil ──────────────────────────────────────────────────
  @Patch('me')
  @UseGuards(JwtAuthGuard)
  async updateProfile(
    @CurrentUser() user: { id: string },
    @Body() dto: UpdateProfileDto,
  ) {
    const updated = await this.usersService.updateProfile(user.id, dto);
    return { success: true, data: updated };
  }

  // ── Upload de avatar ──────────────────────────────────────────────
  @Post('me/avatar')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 8 * 1024 * 1024 },
    fileFilter: (_, file, cb) => {
      const allowed = [
        'image/jpeg', 'image/png', 'image/gif',
        'image/webp', 'video/mp4', 'video/webm',
      ];
      if (!allowed.includes(file.mimetype)) {
        return cb(
          new BadRequestException('Formato não suportado. Usa JPG, PNG, GIF, WebP, MP4 ou WebM.'),
          false,
        );
      }
      cb(null, true);
    },
  }))
  async uploadAvatar(
    @CurrentUser() user: { id: string },
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Ficheiro em falta.');
    const url = await this.usersService.saveUserUpload(user.id, 'avatar', file);
    const updated = await this.usersService.updateProfile(user.id, { avatarUrl: url });
    return { success: true, data: updated };
  }

  // ── Upload de banner ───────────────────────────────────────────────
  @Post('me/banner')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 15 * 1024 * 1024 },
    fileFilter: (_, file, cb) => {
      const allowed = [
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
        'video/mp4', 'video/webm', 'video/quicktime',
      ];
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
    const url = await this.usersService.saveUserUpload(user.id, 'banner', file);
    const updated = await this.usersService.updateProfile(user.id, { bannerUrl: url });
    return { success: true, data: updated };
  }

  // ── Upload de Fundo Global (bgImage) ────────────────────────────────
  @Post('me/bgImage')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 15 * 1024 * 1024 },
    fileFilter: (_, file, cb) => {
      const allowed = [
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
        'video/mp4', 'video/webm', 'video/quicktime',
      ];
      if (!allowed.includes(file.mimetype)) {
        return cb(new BadRequestException('Formato não suportado.'), false);
      }
      cb(null, true);
    },
  }))
  async uploadBgImage(
    @CurrentUser() user: { id: string },
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Ficheiro em falta.');
    const url = await this.usersService.saveUserUpload(user.id, 'bgImage', file);
    
    // Store inside lazerData JSON
    const existing = await this.usersService.getProfile(user.id);
    const lazerData = { ...((existing?.lazerData as object) || {}), bgImageUrl: url };
    const updated = await this.usersService.updateProfile(user.id, { lazerData });
    return { success: true, data: { ...updated, bgImageUrl: url } };
  }


  // ── Upload de persona (transparent PNG for the 'Sobre' tab) ────────
  @Post('me/persona')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_, file, cb) => {
      const allowed = ['image/png', 'image/webp', 'image/gif'];
      if (!allowed.includes(file.mimetype)) {
        return cb(new BadRequestException('Persona: usa PNG, WebP ou GIF com transparência.'), false);
      }
      cb(null, true);
    },
  }))
  async uploadPersona(
    @CurrentUser() user: { id: string },
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Ficheiro em falta.');
    const url = await this.usersService.saveUserUpload(user.id, 'persona', file);
    // Store inside lazerData JSON — no migration needed
    const existing = await this.usersService.getProfile(user.id);
    const lazerData = { ...((existing?.lazerData as object) || {}), personaUrl: url };
    const updated = await this.usersService.updateProfile(user.id, { lazerData });
    return { success: true, data: { ...updated, personaUrl: url } };
  }

  // ── Upload de Papel de Parede do Main (ambientSettings.wallpaperUrl) ──
  @Post('me/ambient/wallpaper')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 25 * 1024 * 1024 },
    fileFilter: (_, file, cb) => {
      const allowed = [
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
        'video/mp4', 'video/webm', 'video/quicktime',
      ];
      if (!allowed.includes(file.mimetype)) {
        return cb(new BadRequestException('Formato de papel de parede não suportado.'), false);
      }
      cb(null, true);
    },
  }))
  async uploadAmbientWallpaper(
    @CurrentUser() user: { id: string },
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Ficheiro em falta.');
    const url = await this.usersService.saveUserUpload(user.id, 'ambient-wallpaper', file);
    const wallpaperType = file.mimetype.startsWith('video/') ? 'video' : 'image';
    const existing = await this.usersService.getProfile(user.id);
    const ambientSettings = {
      ...((existing?.ambientSettings as object) || {}),
      wallpaperUrl: url,
      wallpaperType,
    };
    const updated = await this.usersService.updateProfile(user.id, { ambientSettings });
    return { success: true, data: { ...updated, wallpaperUrl: url, wallpaperType } };
  }

  // ── Upload de Foreground do Main (ambientSettings.foregroundUrl) ──
  @Post('me/ambient/foreground')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 12 * 1024 * 1024 },
    fileFilter: (_, file, cb) => {
      const allowed = ['image/png', 'image/webp', 'image/gif', 'image/jpeg'];
      if (!allowed.includes(file.mimetype)) {
        return cb(new BadRequestException('Foreground: usa PNG, WebP, GIF ou JPG.'), false);
      }
      cb(null, true);
    },
  }))
  async uploadAmbientForeground(
    @CurrentUser() user: { id: string },
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Ficheiro em falta.');
    const url = await this.usersService.saveUserUpload(user.id, 'ambient-foreground', file);
    const existing = await this.usersService.getProfile(user.id);
    const ambientSettings = {
      ...((existing?.ambientSettings as object) || {}),
      foregroundUrl: url,
    };
    const updated = await this.usersService.updateProfile(user.id, { ambientSettings });
    return { success: true, data: { ...updated, foregroundUrl: url } };
  }

  // ── Activar/desactivar modos ───────────────────────────────────────
  @Patch('me/modes')
  @UseGuards(JwtAuthGuard)
  async updateModes(
    @CurrentUser() user: { id: string },
    @Body() dto: UpdateModesDto,
  ) {
    const updated = await this.usersService.updateActiveModes(user.id, dto.modes);
    return { success: true, data: updated };
  }

  // ── Apagar conta ───────────────────────────────────────────────────
  @Delete('me')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteAccount(@CurrentUser() user: { id: string }) {
    await this.usersService.softDeleteUser(user.id);
  }
}