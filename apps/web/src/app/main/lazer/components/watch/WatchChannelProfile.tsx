'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useWatchStore, Video } from '@/store/watch.store';
import { useAuthStore } from '@/store/auth.store';
import { useLazerStore } from '@/store/lazer.store';
import { resolveUrl } from '@/lib/api';
import { VisionVideoCard, VisionShortCard, fmtViews } from './VisionVideoCard';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

interface WatchChannelProfileProps {
  author: {
    id: string;
    name?: string;
    username?: string;
    avatarUrl?: string;
  };
  onBack: () => void;
  onSelectVideo: (video: Video) => void;
  onUploadClick: () => void;
  savedVideoIds?: Set<string>;
  onToggleSaveVideo?: (videoId: string, e?: React.MouseEvent) => void;
  onEditVideo?: (video: Video) => void;
  onDeleteVideo?: (videoId: string) => void;
}

export function WatchChannelProfile({
  author,
  onBack,
  onSelectVideo,
  onUploadClick,
  savedVideoIds = new Set(),
  onToggleSaveVideo,
  onEditVideo,
  onDeleteVideo,
}: WatchChannelProfileProps) {
  const { user: authUser, accessToken } = useAuthStore();
  const { fetchUserVideos, videos: allVideos } = useWatchStore();
  const { isFriend, hasSentRequest, sendFriendRequest, cancelFriendRequest, removeFriend } = useLazerStore();

  const [authorProfile, setAuthorProfile] = useState<any>(null);
  const [channelVideos, setChannelVideos] = useState<Video[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(true);
  const [activeTab, setActiveTab] = useState<'videos' | 'shorts' | 'saved' | 'about'>('videos');

  const isOwnChannel = authUser?.id === author.id;

  // Fetch full user profile
  useEffect(() => {
    if (author?.id) {
      fetch(`${API}/api/v1/users/id/${author.id}`)
        .then((res) => res.json())
        .then((json) => {
          if (json.success && json.data) {
            setAuthorProfile(json.data);
          }
        })
        .catch((err) => console.error('Error fetching channel profile:', err));
    }
  }, [author?.id]);

  // Fetch channel videos
  useEffect(() => {
    if (author?.id) {
      setLoadingVideos(true);
      fetchUserVideos(author.id)
        .then((vids) => {
          setChannelVideos(vids || []);
        })
        .finally(() => setLoadingVideos(false));
    }
  }, [author?.id, fetchUserVideos]);

  // Channel metrics
  const horizontalVideos = useMemo(() => {
    return channelVideos.filter((v) => v.format !== 'vertical');
  }, [channelVideos]);

  const shortsVideos = useMemo(() => {
    return channelVideos.filter((v) => v.format === 'vertical');
  }, [channelVideos]);

  const savedVideosList = useMemo(() => {
    if (!isOwnChannel) return [];
    return allVideos.filter((v) => savedVideoIds.has(v.id));
  }, [allVideos, savedVideoIds, isOwnChannel]);

  const totalViews = useMemo(() => {
    return channelVideos.reduce((acc, v) => acc + (v.views || 0), 0);
  }, [channelVideos]);

  const totalLikes = useMemo(() => {
    return channelVideos.reduce((acc, v) => acc + (v.likesCount || 0), 0);
  }, [channelVideos]);

  const displayName = authorProfile?.displayName || author.name || author.username || 'Canal Alpha';
  const username = authorProfile?.username || author.username || 'canal';
  const avatarUrl = authorProfile?.avatarUrl || author.avatarUrl;
  const bannerUrl = authorProfile?.bannerUrl;
  const bio = authorProfile?.bio || 'Canal oficial e estúdio de criações no Alpha Watch.';

  const friendshipStatus = isFriend(author.id) ? 'friend' : hasSentRequest(author.id) ? 'sent' : 'none';

  const handleSubscribeToggle = () => {
    if (friendshipStatus === 'friend') removeFriend(author.id);
    else if (friendshipStatus === 'sent') cancelFriendRequest(author.id);
    else sendFriendRequest(author.id);
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-300 w-full max-w-7xl mx-auto pb-20">
      {/* ── 1. Top Breadcrumb & Navigation Bar ── */}
      <div className="flex items-center justify-between gap-3 px-1">
        <button
          onClick={onBack}
          className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-bold transition-all hover:scale-105 active:scale-95 cursor-pointer shadow-sm group"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            className="group-hover:-translate-x-0.5 transition-transform"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
          <span>Voltar ao Cinema</span>
        </button>

        <div className="flex items-center gap-2 text-xs font-bold text-white/50">
          <span>Alpha Watch</span>
          <span>/</span>
          <span className="text-white truncate max-w-[200px]">{displayName}</span>
        </div>
      </div>

      {/* ── 2. Cinematic Channel Cover & Identity Hero ── */}
      <div className="relative rounded-[2.5rem] overflow-hidden border border-white/15 bg-white/[0.03] backdrop-blur-3xl shadow-2xl">
        {/* Channel Banner Background */}
        <div
          className="relative w-full h-40 sm:h-52 md:h-64 bg-cover bg-center overflow-hidden"
          style={{
            backgroundImage: bannerUrl
              ? `url(${resolveUrl(bannerUrl)})`
              : 'linear-gradient(135deg, rgba(239,68,68,0.25) 0%, rgba(139,92,246,0.2) 50%, rgba(18,22,32,0.95) 100%)',
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-[#121620] via-black/40 to-transparent" />
          <div className="absolute inset-0 bg-black/20 backdrop-blur-[2px]" />
        </div>

        {/* Channel Identity Info Box */}
        <div className="relative px-6 sm:px-10 pb-8 -mt-16 sm:-mt-20 flex flex-col md:flex-row items-center md:items-end justify-between gap-6 z-10">
          <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5 text-center sm:text-left">
            {/* Big Channel Avatar */}
            <div className="relative w-24 h-24 sm:w-32 sm:h-32 rounded-3xl overflow-hidden border-4 border-[#121620] bg-white/10 shadow-2xl shrink-0 group">
              {avatarUrl ? (
                <img src={resolveUrl(avatarUrl)} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-tr from-[#ef4444] to-[#8b5cf6] text-white font-black text-3xl">
                  {displayName[0]?.toUpperCase() || 'C'}
                </div>
              )}
            </div>

            {/* Title, Handle & Bio */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">{displayName}</h1>
                <span
                  className="w-5 h-5 rounded-full bg-[#ef4444] flex items-center justify-center text-white text-[10px] font-black shadow-[0_0_10px_rgba(239,68,68,0.5)]"
                  title="Canal Verificado Alpha"
                >
                  ✓
                </span>
              </div>

              <p className="text-xs font-bold text-white/40 tracking-wider">@{username}</p>

              {bio && <p className="text-xs text-white/70 max-w-xl leading-relaxed mt-1 font-medium">{bio}</p>}

              {/* Stats badges */}
              <div className="flex items-center justify-center sm:justify-start gap-2.5 sm:gap-3 mt-2 flex-wrap text-[11px] font-black uppercase tracking-wider text-white/50">
                <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white">
                  {horizontalVideos.length} {horizontalVideos.length === 1 ? 'Vídeo' : 'Vídeos'}
                </span>
                <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white">
                  {shortsVideos.length} Shorts
                </span>
                <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white">
                  {fmtViews(totalViews)} Visualizações
                </span>
                {totalLikes > 0 && (
                  <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white">
                    {fmtViews(totalLikes)} Curtidas
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Action Buttons (Subscribe or Studio Upload) */}
          <div className="flex items-center gap-3 shrink-0 self-center md:self-end">
            {isOwnChannel ? (
              <button
                onClick={onUploadClick}
                className="flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-[#ef4444] to-[#dc2626] hover:brightness-110 text-white text-xs font-black uppercase tracking-wider shadow-[0_0_20px_rgba(239,68,68,0.4)] transition-all hover:scale-105 active:scale-95 cursor-pointer"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polygon points="23 7 16 12 23 17 23 7" />
                  <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                </svg>
                <span>+ Publicar Vídeo</span>
              </button>
            ) : (
              <button
                onClick={handleSubscribeToggle}
                className={`flex items-center gap-2 px-7 py-3 rounded-full text-xs font-black uppercase tracking-widest transition-all hover:scale-105 active:scale-95 shadow-xl border cursor-pointer ${
                  friendshipStatus === 'friend'
                    ? 'bg-[#ef4444]/20 text-[#ef4444] border-[#ef4444]/40 hover:bg-[#ef4444]/30'
                    : friendshipStatus === 'sent'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                    : 'bg-white text-black hover:bg-white/90 border-transparent shadow-[0_0_20px_rgba(255,255,255,0.3)]'
                }`}
              >
                <span>
                  {friendshipStatus === 'friend'
                    ? 'Inscrito ✓'
                    : friendshipStatus === 'sent'
                    ? 'Pendente'
                    : '+ Inscrever-se'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* ── 3. Channel Tab Track ── */}
        <div className="flex items-center gap-2 px-6 sm:px-10 border-t border-white/10 bg-black/20 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('videos')}
            className={`py-4 px-4 font-black text-xs uppercase tracking-wider transition-all relative cursor-pointer border-none bg-transparent ${
              activeTab === 'videos' ? 'text-white' : 'text-white/40 hover:text-white/70'
            }`}
          >
            <span>Vídeos ({horizontalVideos.length})</span>
            {activeTab === 'videos' && (
              <div className="absolute bottom-0 inset-x-2 h-1 bg-[#ef4444] rounded-t-full shadow-[0_0_10px_#ef4444]" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('shorts')}
            className={`py-4 px-4 font-black text-xs uppercase tracking-wider transition-all relative cursor-pointer border-none bg-transparent ${
              activeTab === 'shorts' ? 'text-white' : 'text-white/40 hover:text-white/70'
            }`}
          >
            <span>Alpha Shorts ({shortsVideos.length})</span>
            {activeTab === 'shorts' && (
              <div className="absolute bottom-0 inset-x-2 h-1 bg-[#ef4444] rounded-t-full shadow-[0_0_10px_#ef4444]" />
            )}
          </button>

          {isOwnChannel && (
            <button
              onClick={() => setActiveTab('saved')}
              className={`py-4 px-4 font-black text-xs uppercase tracking-wider transition-all relative cursor-pointer border-none bg-transparent ${
                activeTab === 'saved' ? 'text-white' : 'text-white/40 hover:text-white/70'
              }`}
            >
              <span>Minha Lista ({savedVideosList.length})</span>
              {activeTab === 'saved' && (
                <div className="absolute bottom-0 inset-x-2 h-1 bg-[#ef4444] rounded-t-full shadow-[0_0_10px_#ef4444]" />
              )}
            </button>
          )}

          <button
            onClick={() => setActiveTab('about')}
            className={`py-4 px-4 font-black text-xs uppercase tracking-wider transition-all relative cursor-pointer border-none bg-transparent ${
              activeTab === 'about' ? 'text-white' : 'text-white/40 hover:text-white/70'
            }`}
          >
            <span>Sobre o Canal</span>
            {activeTab === 'about' && (
              <div className="absolute bottom-0 inset-x-2 h-1 bg-[#ef4444] rounded-t-full shadow-[0_0_10px_#ef4444]" />
            )}
          </button>
        </div>
      </div>

      {/* ── 4. Tab Panels Content ── */}
      {loadingVideos ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-3xl bg-white/5 animate-pulse aspect-video" />
          ))}
        </div>
      ) : activeTab === 'videos' ? (
        horizontalVideos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center rounded-3xl bg-white/[0.02] border border-white/5 p-8">
            <div className="w-16 h-16 rounded-3xl bg-white/5 flex items-center justify-center text-white/30 mb-4">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18" />
                <line x1="7" y1="2" x2="7" y2="22" />
                <line x1="17" y1="2" x2="17" y2="22" />
                <line x1="2" y1="12" x2="22" y2="12" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-white">Nenhum vídeo publicado ainda</h3>
            <p className="text-xs text-white/40 max-w-sm mt-1">
              {isOwnChannel
                ? 'Comece a publicar vídeos para preencher o catálogo do seu canal!'
                : 'Este canal ainda não publicou nenhum vídeo cinematográfico.'}
            </p>
            {isOwnChannel && (
              <button
                onClick={onUploadClick}
                className="mt-4 px-6 py-2.5 rounded-full bg-[#ef4444] text-white text-xs font-bold hover:scale-105 active:scale-95 transition-all cursor-pointer shadow-lg"
              >
                + Publicar Primeiro Vídeo
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {horizontalVideos.map((video) => (
              <VisionVideoCard
                key={video.id}
                video={video}
                onSelect={onSelectVideo}
                isSaved={savedVideoIds.has(video.id)}
                onToggleSave={onToggleSaveVideo}
                isOwner={isOwnChannel || authUser?.id === video.authorId}
                onEdit={onEditVideo}
                onDelete={onDeleteVideo}
              />
            ))}
          </div>
        )
      ) : activeTab === 'shorts' ? (
        shortsVideos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center rounded-3xl bg-white/[0.02] border border-white/5 p-8">
            <div className="w-16 h-16 rounded-3xl bg-white/5 flex items-center justify-center text-white/30 mb-4">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-white">Nenhum short vertical publicado</h3>
            <p className="text-xs text-white/40 max-w-sm mt-1">
              Shorts são vídeos verticais (formato 9:16) rápidos e dinâmicos para a comunidade.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {shortsVideos.map((short) => (
              <VisionShortCard
                key={short.id}
                video={short}
                onSelect={onSelectVideo}
                className="w-full"
              />
            ))}
          </div>
        )
      ) : activeTab === 'saved' ? (
        savedVideosList.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center rounded-3xl bg-white/[0.02] border border-white/5 p-8">
            <h3 className="text-base font-bold text-white">Sua lista está vazia</h3>
            <p className="text-xs text-white/40 max-w-sm mt-1">
              Salve vídeos no Alpha Watch clicando no botão de marcador para assistir mais tarde.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {savedVideosList.map((video) => (
              <VisionVideoCard
                key={video.id}
                video={video}
                onSelect={onSelectVideo}
                isSaved={true}
                onToggleSave={onToggleSaveVideo}
                isOwner={authUser?.id === video.authorId}
                onEdit={onEditVideo}
                onDelete={onDeleteVideo}
              />
            ))}
          </div>
        )
      ) : (
        /* Sobre o Canal */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 rounded-3xl p-6 sm:p-8 bg-white/[0.03] border border-white/10 backdrop-blur-2xl flex flex-col gap-4">
            <h3 className="text-lg font-black text-white tracking-tight">Descrição do Canal</h3>
            <p className="text-sm text-white/70 leading-relaxed font-medium whitespace-pre-line">
              {authorProfile?.bio || 'Este canal ainda não definiu uma biografia oficial.'}
            </p>
          </div>

          <div className="rounded-3xl p-6 sm:p-8 bg-white/[0.03] border border-white/10 backdrop-blur-2xl flex flex-col gap-4">
            <h3 className="text-sm font-black text-white tracking-tight uppercase tracking-wider">Estatísticas</h3>
            <div className="flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-white/5">
                <span className="text-white/40 font-semibold">Membro desde</span>
                <span className="text-white font-bold">
                  {authorProfile?.createdAt
                    ? new Date(authorProfile.createdAt).toLocaleDateString('pt-BR', {
                        month: 'long',
                        year: 'numeric',
                      })
                    : 'N/D'}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/5">
                <span className="text-white/40 font-semibold">Total de Vídeos</span>
                <span className="text-white font-bold">{channelVideos.length}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/5">
                <span className="text-white/40 font-semibold">Visualizações Acumuladas</span>
                <span className="text-white font-bold">{totalViews.toLocaleString('pt-BR')}</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-white/40 font-semibold">Curtidas Recebidas</span>
                <span className="text-white font-bold">{totalLikes.toLocaleString('pt-BR')}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
