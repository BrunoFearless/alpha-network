'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Video } from '@/store/watch.store';
import { resolveUrl } from '@/lib/api';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
const healedDurationsCache = new Map<string, number>();

export function useHealedDuration(video: Pick<Video, 'id' | 'duration' | 'videoUrl'>): number {
  const [duration, setDuration] = useState<number>(() => {
    if (video.duration && video.duration > 0) return video.duration;
    return healedDurationsCache.get(video.id) || 0;
  });

  useEffect(() => {
    if (video.duration && video.duration > 0) {
      setDuration(video.duration);
      return;
    }
    const cached = healedDurationsCache.get(video.id);
    if (cached && cached > 0) {
      setDuration(cached);
      return;
    }
    if (!video.videoUrl) return;

    let cancelled = false;
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.src = resolveUrl(video.videoUrl);

    const cleanup = () => {
      v.removeEventListener('loadedmetadata', onLoaded);
      v.removeEventListener('error', onError);
      v.src = '';
    };

    const onLoaded = () => {
      if (!cancelled && v.duration && !isNaN(v.duration) && isFinite(v.duration) && v.duration > 0) {
        const d = Math.round(v.duration);
        healedDurationsCache.set(video.id, d);
        setDuration(d);
        fetch(`${API}/api/v1/watch/videos/${video.id}/duration`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ duration: d }),
        }).catch(() => {});
      }
      cleanup();
    };

    const onError = () => cleanup();

    v.addEventListener('loadedmetadata', onLoaded);
    v.addEventListener('error', onError);

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [video.id, video.duration, video.videoUrl]);

  return duration;
}

export function fmtDuration(s?: number): string {
  if (!s || isNaN(s) || s <= 0) return '0:00';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export function fmtViews(views?: number): string {
  if (!views) return '0';
  if (views >= 1000000) return `${(views / 1000000).toFixed(1)}M`;
  if (views >= 1000) return `${(views / 1000).toFixed(1)}k`;
  return String(views);
}

export function timeAgo(dateString?: string): string {
  if (!dateString) return 'recentemente';
  const diff = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  if (diff < 60) return 'agora';
  if (diff < 3600) return `há ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `há ${Math.floor(diff / 3600)} h`;
  if (diff < 2592000) return `há ${Math.floor(diff / 86400)} d`;
  if (diff < 31536000) return `há ${Math.floor(diff / 2592000)} meses`;
  return `há ${Math.floor(diff / 31536000)} anos`;
}

interface VisionVideoCardProps {
  video: Video;
  onSelect: (video: Video) => void;
  onAuthorClick?: (author: { id: string; name?: string; username?: string; avatarUrl?: string }) => void;
  isSaved?: boolean;
  onToggleSave?: (videoId: string, e: React.MouseEvent) => void;
  isOwner?: boolean;
  onEdit?: (video: Video) => void;
  onDelete?: (videoId: string) => void;
}

export function VisionVideoCard({
  video,
  onSelect,
  onAuthorClick,
  isSaved = false,
  onToggleSave,
  isOwner = false,
  onEdit,
  onDelete,
}: VisionVideoCardProps) {
  const duration = useHealedDuration(video);
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close popup menu when clicking outside
  useEffect(() => {
    if (!showMenu) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    };
    window.addEventListener('click', onClick);
    return () => window.removeEventListener('click', onClick);
  }, [showMenu]);

  const authorName = video.author?.profile?.displayName || video.author?.profile?.username || 'Canal Alpha';
  const authorAvatar = video.author?.profile?.avatarUrl;

  const handleAuthorClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onAuthorClick) {
      onAuthorClick({
        id: video.authorId,
        name: video.author?.profile?.displayName,
        username: video.author?.profile?.username,
        avatarUrl: video.author?.profile?.avatarUrl,
      });
    }
  };

  return (
    <div
      onClick={() => onSelect(video)}
      className="group relative flex flex-col rounded-3xl p-2 sm:p-2.5 transition-all duration-300 cursor-pointer bg-white/[0.02] hover:bg-white/[0.06] border border-white/5 hover:border-white/15 hover:shadow-[0_12px_32px_rgba(0,0,0,0.4)]"
    >
      {/* ── 1. 16:9 Cinematic Video Thumbnail ── */}
      <div className="relative aspect-video rounded-2xl overflow-hidden bg-black/40 border border-white/10 shadow-md">
        {video.thumbnailUrl ? (
          <img
            src={resolveUrl(video.thumbnailUrl)}
            alt={video.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#ef4444]/20 via-purple-600/15 to-transparent flex items-center justify-center">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="currentColor" className="text-white/20">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        )}

        {/* Ambient Dark Gradient on bottom */}
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/70 via-black/20 to-transparent pointer-events-none" />

        {/* Duration Badge (Always formatted, never stays 0:00 once probed) */}
        <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-md text-white text-[11px] font-mono font-bold tracking-tight border border-white/15 shadow-md">
          {fmtDuration(duration)}
        </div>

        {/* Center Hover Play Icon */}
        <div className="absolute inset-0 bg-white/[0.04] opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
          <div className="w-12 h-12 rounded-full bg-white/25 backdrop-blur-md border border-white/40 flex items-center justify-center text-white shadow-2xl group-hover:scale-110 transition-transform">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" className="ml-0.5">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        </div>

        {/* Top-Right Quick Action Overlay (Bookmark & Owner Edit) */}
        <div className="absolute top-2 right-2 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity z-10">
          {onToggleSave && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleSave(video.id, e);
              }}
              className={`w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-all shadow-md ${
                isSaved
                  ? 'bg-[#ef4444] text-white shadow-[0_0_12px_#ef4444]'
                  : 'bg-black/60 hover:bg-black/80 text-white/80 hover:text-white border border-white/20'
              }`}
              title={isSaved ? 'Remover da minha lista' : 'Salvar na Minha Lista'}
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill={isSaved ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
              </svg>
            </button>
          )}

          {isOwner && onEdit && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit(video);
              }}
              className="w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white/80 hover:text-white border border-white/20 flex items-center justify-center backdrop-blur-md transition-all shadow-md"
              title="Editar Vídeo"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* ── 2. Meta Info Row (VisionOS YouTube style) ── */}
      <div className="pt-3 pb-1 px-1 flex items-start gap-3">
        {/* Author Avatar (Clickable to open Channel Profile) */}
        <div
          onClick={handleAuthorClick}
          className="w-9 h-9 rounded-full overflow-hidden bg-white/10 shrink-0 mt-0.5 border border-white/20 hover:border-[#ef4444] hover:scale-105 transition-all cursor-pointer shadow-sm relative group/avatar"
          title={`Ver canal de ${authorName}`}
        >
          {authorAvatar ? (
            <img src={resolveUrl(authorAvatar)} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-xs font-black text-white/70 bg-gradient-to-tr from-[#ef4444]/40 to-purple-600/40">
              {authorName[0]?.toUpperCase() || 'C'}
            </div>
          )}
        </div>

        {/* Title, Channel and Stats */}
        <div className="flex-1 min-w-0 pr-1">
          {/* Video Title (2 lines max, bold, VisionOS style) */}
          <h3 className="text-sm font-bold text-white line-clamp-2 leading-snug group-hover:text-[#ef4444] transition-colors">
            {video.title}
          </h3>

          {/* Channel Name with Verified Checkmark */}
          <div
            onClick={handleAuthorClick}
            className="flex items-center gap-1.5 mt-1 text-xs font-medium text-white/60 hover:text-white transition-colors cursor-pointer w-fit group/author"
            title={`Ver canal de ${authorName}`}
          >
            <span className="truncate max-w-[180px] group-hover/author:underline">{authorName}</span>
            <span className="w-3.5 h-3.5 rounded-full bg-white/15 flex items-center justify-center text-white/80 text-[8px] font-black">
              ✓
            </span>
          </div>

          {/* Views & Time Ago */}
          <p className="text-[11px] text-white/40 font-medium mt-0.5">
            {fmtViews(video.views)} visualizações · {timeAgo(video.createdAt)}
          </p>
        </div>

        {/* 3-Dots Action Menu */}
        <div className="relative shrink-0 mt-0.5" ref={menuRef}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowMenu(!showMenu);
            }}
            className="w-7 h-7 rounded-full flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Mais opções"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="12" cy="12" r="2" />
              <circle cx="12" cy="5" r="2" />
              <circle cx="12" cy="19" r="2" />
            </svg>
          </button>

          {showMenu && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-8 w-44 rounded-2xl bg-neutral-900/95 border border-white/15 shadow-2xl backdrop-blur-2xl p-1.5 z-50 animate-in zoom-in-95 duration-150"
            >
              {onToggleSave && (
                <button
                  onClick={(e) => {
                    onToggleSave(video.id, e);
                    setShowMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-white/80 hover:text-white hover:bg-white/10 transition-colors text-left"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
                  </svg>
                  {isSaved ? 'Remover da Lista' : 'Salvar na Lista'}
                </button>
              )}

              <button
                onClick={handleAuthorClick}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-white/80 hover:text-white hover:bg-white/10 transition-colors text-left"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                Ver Canal
              </button>

              {isOwner && onEdit && (
                <button
                  onClick={() => {
                    onEdit(video);
                    setShowMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-white/80 hover:text-white hover:bg-white/10 transition-colors text-left"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                  </svg>
                  Editar Vídeo
                </button>
              )}

              {isOwner && onDelete && (
                <button
                  onClick={() => {
                    if (confirm('Tem certeza que deseja excluir este vídeo?')) {
                      onDelete(video.id);
                    }
                    setShowMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors text-left"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  </svg>
                  Excluir Vídeo
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface VisionShortCardProps {
  video: Video;
  onSelect: (video: Video) => void;
  onAuthorClick?: (author: { id: string; name?: string; username?: string; avatarUrl?: string }) => void;
  className?: string;
}

export function VisionShortCard({
  video,
  onSelect,
  onAuthorClick,
  className = 'w-[180px] sm:w-[200px] shrink-0',
}: VisionShortCardProps) {
  const duration = useHealedDuration(video);
  const authorName = video.author?.profile?.displayName || video.author?.profile?.username || 'Canal Alpha';

  return (
    <div
      onClick={() => onSelect(video)}
      className={`aspect-[9/16] rounded-[26px] overflow-hidden relative p-3 flex flex-col justify-between border border-white/10 hover:border-[#ef4444]/60 shadow-xl group hover:scale-[1.03] hover:shadow-[0_10px_30px_rgba(239,68,68,0.3)] transition-all cursor-pointer bg-black/40 ${className}`}
    >
      <img
        src={resolveUrl(video.thumbnailUrl || '')}
        alt={video.title}
        className="w-full h-full object-cover absolute inset-0 -z-10 group-hover:scale-110 transition-transform duration-700"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent -z-10" />

      <div className="flex items-center justify-between relative z-10">
        <span className="px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-[9px] font-black text-white uppercase tracking-wider border border-white/20">
          ⚡ {fmtDuration(duration)}
        </span>
      </div>

      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10 pointer-events-none">
        <div className="w-12 h-12 rounded-full bg-white/30 backdrop-blur-md border border-white/40 flex items-center justify-center text-white shadow-xl">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
        </div>
      </div>

      <div className="relative z-10 flex flex-col gap-1">
        <span className="text-xs font-black text-white leading-tight line-clamp-2 drop-shadow-md">
          {video.title}
        </span>
        <div className="flex items-center justify-between text-[10px] text-white/60 font-medium">
          {onAuthorClick ? (
            <span
              onClick={(e) => {
                e.stopPropagation();
                if (video.authorId) {
                  onAuthorClick({
                    id: video.authorId,
                    name: video.author?.profile?.displayName,
                    username: video.author?.profile?.username,
                    avatarUrl: video.author?.profile?.avatarUrl,
                  });
                }
              }}
              className="truncate max-w-[100px] hover:text-white hover:underline cursor-pointer"
            >
              {authorName}
            </span>
          ) : (
            <span>{fmtViews(video.views)} views</span>
          )}
          <span>{onAuthorClick ? fmtViews(video.views) : timeAgo(video.createdAt)}</span>
        </div>
      </div>
    </div>
  );
}
