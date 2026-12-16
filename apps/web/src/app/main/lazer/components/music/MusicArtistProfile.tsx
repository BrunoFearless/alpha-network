'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useMusicStore, Track, Playlist } from '@/store/music.store';
import { useAuthStore } from '@/store/auth.store';
import { useLazerStore } from '@/store/lazer.store';
import { resolveUrl } from '@/lib/api';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

function fmtDuration(s?: number): string {
  if (!s || isNaN(s) || s <= 0) return '0:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}

interface MusicArtistProfileProps {
  artist: {
    id?: string;
    name: string;
    username?: string;
    avatarUrl?: string;
    bio?: string;
    genre?: string;
  };
  onBack: () => void;
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onPlayAll: (tracks: Track[]) => void;
  onUploadClick: () => void;
  onEditTrack?: (track: Track) => void;
  onDeleteTrack?: (trackId: string) => void;
  onAddToPlaylist?: (track: Track) => void;
  onOpenPlaylist?: (playlist: Playlist) => void;
}

export function MusicArtistProfile({
  artist,
  onBack,
  onPlayTrack,
  onPlayAll,
  onUploadClick,
  onEditTrack,
  onDeleteTrack,
  onAddToPlaylist,
  onOpenPlaylist,
}: MusicArtistProfileProps) {
  const { user: authUser, accessToken } = useAuthStore();
  const {
    tracks: allTracks,
    likedTracks,
    likeTrack,
    currentTrack,
    isPlaying,
    fetchUserTracks,
    fetchUserPlaylists,
  } = useMusicStore();
  const { isFriend, hasSentRequest, sendFriendRequest, cancelFriendRequest, removeFriend } = useLazerStore();

  const [artistProfile, setArtistProfile] = useState<any>(null);
  const [artistTracks, setArtistTracks] = useState<Track[]>([]);
  const [artistPlaylists, setArtistPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'tracks' | 'playlists' | 'liked' | 'about'>('tracks');

  const isOwnProfile = Boolean(authUser?.id && artist.id && authUser.id === artist.id);

  // Fetch full user profile & user data if artist has an ID
  useEffect(() => {
    let active = true;
    if (artist?.id) {
      setLoading(true);
      Promise.all([
        fetch(`${API}/api/v1/users/id/${artist.id}`).then((r) => r.json()).catch(() => null),
        fetchUserTracks(artist.id),
        fetchUserPlaylists(artist.id),
      ])
        .then(([userJson, userTrks, userPls]) => {
          if (!active) return;
          if (userJson?.success && userJson.data) {
            setArtistProfile(userJson.data);
          }
          if (Array.isArray(userTrks) && userTrks.length > 0) {
            setArtistTracks(userTrks);
          } else {
            // Fallback: match by artist name in store tracks
            const matched = allTracks.filter(
              (t) => t.artist?.trim().toLowerCase() === artist.name.trim().toLowerCase()
            );
            setArtistTracks(matched);
          }
          setArtistPlaylists(userPls || []);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      // No user id provided, match tracks by artist name
      const matched = allTracks.filter(
        (t) => t.artist?.trim().toLowerCase() === artist.name.trim().toLowerCase()
      );
      setArtistTracks(matched);
      setLoading(false);
    }
    return () => {
      active = false;
    };
  }, [artist.id, artist.name, allTracks, fetchUserTracks, fetchUserPlaylists]);

  const displayName = artistProfile?.displayName || artist.name;
  const username = artistProfile?.username || artist.username || 'artista';
  const avatarUrl = artistProfile?.avatarUrl || artist.avatarUrl;
  const bannerUrl = artistProfile?.bannerUrl;
  const bio = artistProfile?.bio || artist.bio || 'Perfil musical e discografia oficial no Alpha Music.';
  const genre = artist.genre;

  const totalPlays = useMemo(() => {
    return artistTracks.reduce((acc, t) => acc + (t.plays || 0), 0);
  }, [artistTracks]);

  const friendshipStatus = artist.id
    ? isFriend(artist.id)
      ? 'friend'
      : hasSentRequest(artist.id)
      ? 'sent'
      : 'none'
    : 'none';

  const handleFriendshipToggle = () => {
    if (!artist.id) return;
    if (friendshipStatus === 'friend') removeFriend(artist.id);
    else if (friendshipStatus === 'sent') cancelFriendRequest(artist.id);
    else sendFriendRequest(artist.id);
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-300 w-full max-w-7xl mx-auto pb-20 font-['Nunito',sans-serif]">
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
          <span>Voltar ao Alpha Music</span>
        </button>

        <div className="flex items-center gap-2 text-xs font-bold text-white/50">
          <span>Alpha Music</span>
          <span>/</span>
          <span className="text-white truncate max-w-[200px]">{displayName}</span>
        </div>
      </div>

      {/* ── 2. Artist Banner & Identity Hero ── */}
      <div className="relative rounded-[2.5rem] overflow-hidden border border-white/15 bg-white/[0.03] backdrop-blur-3xl shadow-2xl">
        {/* Banner Cover */}
        <div
          className="relative w-full h-44 sm:h-56 md:h-64 bg-cover bg-center overflow-hidden"
          style={{
            backgroundImage: bannerUrl
              ? `url(${resolveUrl(bannerUrl)})`
              : 'linear-gradient(135deg, rgba(30,215,96,0.3) 0%, rgba(16,185,129,0.2) 50%, rgba(18,22,32,0.95) 100%)',
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-[#121620] via-black/40 to-transparent" />
          <div className="absolute inset-0 bg-black/20 backdrop-blur-[2px]" />
        </div>

        {/* Artist Identity Bar */}
        <div className="relative px-6 sm:px-10 pb-8 -mt-16 sm:-mt-20 flex flex-col md:flex-row items-center md:items-end justify-between gap-6 z-10">
          <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5 text-center sm:text-left">
            {/* Big Circular Artist Avatar */}
            <div className="relative w-28 h-28 sm:w-36 sm:h-36 rounded-full overflow-hidden border-4 border-[#121620] bg-white/10 shadow-2xl shrink-0 group">
              {avatarUrl ? (
                <img src={resolveUrl(avatarUrl)} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-tr from-[#1ed760] to-emerald-700 text-black font-black text-3xl">
                  {displayName[0]?.toUpperCase() || 'M'}
                </div>
              )}
            </div>

            {/* Info details */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">{displayName}</h1>
                <span
                  className="w-5 h-5 rounded-full bg-[#1ed760] flex items-center justify-center text-black text-[10px] font-black shadow-[0_0_10px_rgba(30,215,96,0.5)]"
                  title="Artista Verificado"
                >
                  ✓
                </span>
                {genre && (
                  <span className="text-[10px] font-bold text-[#1ed760] bg-[#1ed760]/15 border border-[#1ed760]/30 px-2.5 py-0.5 rounded-full">
                    {genre}
                  </span>
                )}
              </div>

              <p className="text-xs font-bold text-white/40 tracking-wider">@{username}</p>

              {bio && <p className="text-xs text-white/70 max-w-xl leading-relaxed mt-1 font-medium">{bio}</p>}

              {/* Stats badges */}
              <div className="flex items-center justify-center sm:justify-start gap-2.5 sm:gap-3 mt-2 flex-wrap text-[11px] font-black uppercase tracking-wider text-white/50">
                <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white">
                  {artistTracks.length} {artistTracks.length === 1 ? 'Música' : 'Músicas'}
                </span>
                <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white">
                  {totalPlays.toLocaleString('pt-BR')} Plays
                </span>
                <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white">
                  {artistPlaylists.length} Playlists
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons (Play All, Follow or Upload Track) */}
          <div className="flex items-center gap-3 shrink-0 self-center md:self-end flex-wrap justify-center">
            {artistTracks.length > 0 && (
              <button
                onClick={() => onPlayAll(artistTracks)}
                className="flex items-center gap-2 px-6 py-3 rounded-full bg-[#1ed760] hover:bg-[#1db954] text-black font-black text-xs uppercase tracking-wider shadow-[0_0_20px_rgba(30,215,96,0.4)] transition-all hover:scale-105 active:scale-95 cursor-pointer"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
                <span>Tocar Tudo</span>
              </button>
            )}

            {isOwnProfile ? (
              <button
                onClick={onUploadClick}
                className="flex items-center gap-2 px-6 py-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-black uppercase tracking-wider shadow-lg transition-all hover:scale-105 active:scale-95 cursor-pointer"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                <span>+ Lançar Música</span>
              </button>
            ) : artist.id ? (
              <button
                onClick={handleFriendshipToggle}
                className={`flex items-center gap-2 px-7 py-3 rounded-full text-xs font-black uppercase tracking-widest transition-all hover:scale-105 active:scale-95 shadow-xl border cursor-pointer ${
                  friendshipStatus === 'friend'
                    ? 'bg-[#1ed760]/20 text-[#1ed760] border-[#1ed760]/40 hover:bg-[#1ed760]/30'
                    : friendshipStatus === 'sent'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                    : 'bg-white text-black hover:bg-white/90 border-transparent shadow-[0_0_20px_rgba(255,255,255,0.3)]'
                }`}
              >
                <span>
                  {friendshipStatus === 'friend'
                    ? 'Seguindo ✓'
                    : friendshipStatus === 'sent'
                    ? 'Pendente'
                    : '+ Seguir'}
                </span>
              </button>
            ) : null}
          </div>
        </div>

        {/* ── 3. Profile Tab Track ── */}
        <div className="flex items-center gap-2 px-6 sm:px-10 border-t border-white/10 bg-black/20 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('tracks')}
            className={`py-4 px-4 font-black text-xs uppercase tracking-wider transition-all relative cursor-pointer border-none bg-transparent ${
              activeTab === 'tracks' ? 'text-white' : 'text-white/40 hover:text-white/70'
            }`}
          >
            <span>Discografia ({artistTracks.length})</span>
            {activeTab === 'tracks' && (
              <div className="absolute bottom-0 inset-x-2 h-1 bg-[#1ed760] rounded-t-full shadow-[0_0_10px_#1ed760]" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('playlists')}
            className={`py-4 px-4 font-black text-xs uppercase tracking-wider transition-all relative cursor-pointer border-none bg-transparent ${
              activeTab === 'playlists' ? 'text-white' : 'text-white/40 hover:text-white/70'
            }`}
          >
            <span>Playlists ({artistPlaylists.length})</span>
            {activeTab === 'playlists' && (
              <div className="absolute bottom-0 inset-x-2 h-1 bg-[#1ed760] rounded-t-full shadow-[0_0_10px_#1ed760]" />
            )}
          </button>

          {isOwnProfile && (
            <button
              onClick={() => setActiveTab('liked')}
              className={`py-4 px-4 font-black text-xs uppercase tracking-wider transition-all relative cursor-pointer border-none bg-transparent ${
                activeTab === 'liked' ? 'text-white' : 'text-white/40 hover:text-white/70'
              }`}
            >
              <span>Curtidas ({likedTracks.length})</span>
              {activeTab === 'liked' && (
                <div className="absolute bottom-0 inset-x-2 h-1 bg-[#1ed760] rounded-t-full shadow-[0_0_10px_#1ed760]" />
              )}
            </button>
          )}

          <button
            onClick={() => setActiveTab('about')}
            className={`py-4 px-4 font-black text-xs uppercase tracking-wider transition-all relative cursor-pointer border-none bg-transparent ${
              activeTab === 'about' ? 'text-white' : 'text-white/40 hover:text-white/70'
            }`}
          >
            <span>Sobre o Artista</span>
            {activeTab === 'about' && (
              <div className="absolute bottom-0 inset-x-2 h-1 bg-[#1ed760] rounded-t-full shadow-[0_0_10px_#1ed760]" />
            )}
          </button>
        </div>
      </div>

      {/* ── 4. Tab Panels Content ── */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-16 rounded-2xl bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : activeTab === 'tracks' ? (
        artistTracks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center rounded-3xl bg-white/[0.02] border border-white/5 p-8">
            <div className="w-16 h-16 rounded-3xl bg-white/5 flex items-center justify-center text-white/30 mb-4">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M9 18V5l12-2v13" />
                <circle cx="6" cy="18" r="3" />
                <circle cx="18" cy="16" r="3" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-white">Nenhuma faixa lançada ainda</h3>
            <p className="text-xs text-white/40 max-w-sm mt-1">
              {isOwnProfile
                ? 'Lance sua primeira música e comece a construir sua presença musical na Alpha!'
                : 'Este criador ainda não publicou faixas musicais.'}
            </p>
            {isOwnProfile && (
              <button
                onClick={onUploadClick}
                className="mt-4 px-6 py-2.5 rounded-full bg-[#1ed760] text-black text-xs font-bold hover:scale-105 active:scale-95 transition-all cursor-pointer shadow-lg"
              >
                + Lançar Música
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-white/5 rounded-3xl bg-white/[0.02] border border-white/10 backdrop-blur-2xl p-2 sm:p-4">
            {artistTracks.map((track, idx) => {
              const isCurrent = currentTrack?.id === track.id;
              const isTrackOwner = isOwnProfile || Boolean(authUser?.id && authUser.id === track.authorId);
              const isLiked = likedTracks.some((t) => t.id === track.id);

              return (
                <div
                  key={track.id}
                  onClick={() => onPlayTrack(track, artistTracks)}
                  className={`flex items-center gap-3 sm:gap-4 p-2.5 sm:p-3 rounded-2xl transition-all cursor-pointer group ${
                    isCurrent ? 'bg-[#1ed760]/15 border border-[#1ed760]/30' : 'hover:bg-white/[0.05]'
                  }`}
                >
                  {/* Number / Play Indicator */}
                  <div className="w-8 text-center shrink-0">
                    {isCurrent && isPlaying ? (
                      <div className="flex items-center justify-center gap-0.5 h-4 group-hover:hidden">
                        <span className="w-1 h-3.5 bg-[#1ed760] animate-pulse rounded-full" />
                        <span className="w-1 h-4 bg-[#1ed760] animate-pulse delay-75 rounded-full" />
                        <span className="w-1 h-2 bg-[#1ed760] animate-pulse delay-150 rounded-full" />
                      </div>
                    ) : (
                      <span className="text-xs font-mono font-bold text-white/30 group-hover:hidden">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    )}
                    <span className="text-white hidden group-hover:inline-block">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </span>
                  </div>

                  {/* Album Cover */}
                  <div className="w-11 h-11 rounded-xl overflow-hidden bg-white/10 shrink-0 border border-white/10 shadow-sm relative">
                    {track.coverUrl ? (
                      <img src={resolveUrl(track.coverUrl)} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs font-bold text-white/40 bg-white/5">
                        🎵
                      </div>
                    )}
                  </div>

                  {/* Title & Album */}
                  <div className="flex-1 min-w-0">
                    <h4
                      className={`text-sm font-bold truncate leading-tight ${
                        isCurrent ? 'text-[#1ed760]' : 'text-white group-hover:text-[#1ed760] transition-colors'
                      }`}
                    >
                      {track.title}
                    </h4>
                    <p className="text-xs text-white/40 truncate mt-0.5">
                      {track.album || 'Single'} · {track.genre || 'Alpha Music'}
                    </p>
                  </div>

                  {/* Plays count */}
                  <div className="hidden md:block text-xs font-mono text-white/40 shrink-0">
                    {(track.plays || 0).toLocaleString('pt-BR')} plays
                  </div>

                  {/* Duration */}
                  <div className="text-xs font-mono text-white/50 shrink-0">{fmtDuration(track.duration)}</div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    {accessToken && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          likeTrack(track.id, accessToken);
                        }}
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                          isLiked ? 'text-[#1ed760]' : 'text-white/40 hover:text-white hover:bg-white/10'
                        }`}
                        title={isLiked ? 'Descurtir' : 'Curtir'}
                      >
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill={isLiked ? 'currentColor' : 'none'}
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                        </svg>
                      </button>
                    )}

                    {onAddToPlaylist && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddToPlaylist(track);
                        }}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-colors"
                        title="Adicionar à Playlist"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <line x1="12" y1="5" x2="12" y2="19" />
                          <line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                      </button>
                    )}

                    {isTrackOwner && onEditTrack && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditTrack(track);
                        }}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-colors"
                        title="Editar Faixa"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                        </svg>
                      </button>
                    )}

                    {isTrackOwner && onDeleteTrack && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm('Tem certeza que deseja excluir esta faixa?')) {
                            onDeleteTrack(track.id);
                          }
                        }}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors"
                        title="Excluir Faixa"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : activeTab === 'playlists' ? (
        artistPlaylists.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center rounded-3xl bg-white/[0.02] border border-white/5 p-8">
            <h3 className="text-base font-bold text-white">Nenhuma playlist criada</h3>
            <p className="text-xs text-white/40 max-w-sm mt-1">Este perfil ainda não publicou nenhuma playlist.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {artistPlaylists.map((pl) => (
              <div
                key={pl.id}
                onClick={() => onOpenPlaylist?.(pl)}
                className="flex flex-col p-3 rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 transition-all cursor-pointer group"
              >
                <div className="aspect-square rounded-xl overflow-hidden bg-white/10 mb-2 relative">
                  {pl.coverUrl ? (
                    <img src={resolveUrl(pl.coverUrl)} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-3xl">🎶</div>
                  )}
                </div>
                <h4 className="text-xs font-bold text-white truncate group-hover:text-[#1ed760] transition-colors">
                  {pl.title}
                </h4>
                <p className="text-[10px] text-white/40 truncate">{pl._count?.tracks || 0} faixas</p>
              </div>
            ))}
          </div>
        )
      ) : activeTab === 'liked' ? (
        likedTracks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center rounded-3xl bg-white/[0.02] border border-white/5 p-8">
            <h3 className="text-base font-bold text-white">Nenhuma música curtida ainda</h3>
            <p className="text-xs text-white/40 max-w-sm mt-1">
              Curta músicas pelo Alpha Music para visualizá-las reunidas aqui.
            </p>
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-white/5 rounded-3xl bg-white/[0.02] border border-white/10 backdrop-blur-2xl p-2 sm:p-4">
            {likedTracks.map((track, idx) => (
              <div
                key={track.id}
                onClick={() => onPlayTrack(track, likedTracks)}
                className="flex items-center gap-3 sm:gap-4 p-2.5 sm:p-3 rounded-2xl hover:bg-white/[0.05] transition-all cursor-pointer group"
              >
                <span className="w-8 text-center text-xs font-mono font-bold text-white/30 shrink-0">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="w-11 h-11 rounded-xl overflow-hidden bg-white/10 shrink-0 border border-white/10">
                  {track.coverUrl ? (
                    <img src={resolveUrl(track.coverUrl)} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs font-bold text-white/40">
                      🎵
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-bold text-white truncate group-hover:text-[#1ed760] transition-colors">
                    {track.title}
                  </h4>
                  <p className="text-xs text-white/40 truncate">{track.artist}</p>
                </div>
                <span className="text-xs font-mono text-white/50">{fmtDuration(track.duration)}</span>
              </div>
            ))}
          </div>
        )
      ) : (
        /* Sobre o Artista */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 rounded-3xl p-6 sm:p-8 bg-white/[0.03] border border-white/10 backdrop-blur-2xl flex flex-col gap-4">
            <h3 className="text-lg font-black text-white tracking-tight">Biografia do Artista</h3>
            <p className="text-sm text-white/70 leading-relaxed font-medium whitespace-pre-line">
              {artistProfile?.bio || artist.bio || 'Este criador ainda não definiu uma biografia oficial.'}
            </p>
          </div>

          <div className="rounded-3xl p-6 sm:p-8 bg-white/[0.03] border border-white/10 backdrop-blur-2xl flex flex-col gap-4">
            <h3 className="text-sm font-black text-white tracking-tight uppercase tracking-wider">Estatísticas</h3>
            <div className="flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-white/5">
                <span className="text-white/40 font-semibold">Total de Músicas</span>
                <span className="text-white font-bold">{artistTracks.length}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/5">
                <span className="text-white/40 font-semibold">Reproduções Totais</span>
                <span className="text-white font-bold">{totalPlays.toLocaleString('pt-BR')}</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-white/40 font-semibold">Playlists Públicas</span>
                <span className="text-white font-bold">{artistPlaylists.length}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
