'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useMusicStore, Track, Playlist, RegisteredArtist } from '@/store/music.store';
import { useAuthStore } from '@/store/auth.store';
import { resolveUrl } from '@/lib/api';
import { extractAudioMetadata, matchKnownGenre } from '@/lib/audioMetadata';
import { MusicArtistProfile } from './MusicArtistProfile';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

// Helper formatting function for time mm:ss
function fmtTime(s: number) {
  if (!s || isNaN(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

const GENRES = ['Todos', 'Hip-Hop', 'Pop', 'R&B', 'Electronic', 'Rock', 'Afrobeats', 'Kizomba', 'Lo-Fi', 'Jazz', 'Clássica'];

interface LazerMusicViewProps {
  onClose?: () => void;
  onSelectView?: (view: any) => void;
  themeColor?: string;
  themeMode?: 'light' | 'dark';
  userAvatar?: string;
  userName?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// 0. MODAL: REGISTAR ARTISTA NA REDE
// ─────────────────────────────────────────────────────────────────────────────
function RegisterArtistModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: (artistName?: string) => void;
}) {
  const { accessToken } = useAuthStore();
  const { registerArtist } = useMusicStore();
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [state, setState] = useState({
    name: '',
    genre: 'Afrobeats',
    bio: '',
    avatarFile: null as File | null,
    avatarPreview: '',
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setState((s) => ({
        ...s,
        avatarFile: f,
        avatarPreview: URL.createObjectURL(f),
      }));
    }
  };

  const handleSubmit = async () => {
    if (!state.name.trim()) {
      setErrorMsg('O nome do artista é obrigatório.');
      return;
    }
    if (!accessToken) {
      setErrorMsg('Inicie sessão para registrar artistas.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const fd = new FormData();
      fd.append('name', state.name.trim());
      if (state.genre) fd.append('genre', state.genre);
      if (state.bio.trim()) fd.append('bio', state.bio.trim());
      if (state.avatarFile) fd.append('avatar', state.avatarFile);

      const res = await registerArtist(fd, accessToken);
      if (res) {
        onSuccess(res.name);
        onClose();
      } else {
        setErrorMsg('Erro ao registrar artista. Tente novamente.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Falha na conexão ao registrar.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[700] flex items-center justify-center p-4 sm:p-6" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-md animate-in fade-in duration-200" />
      <div
        className="relative w-full max-w-md bg-[#121620]/95 backdrop-blur-3xl border border-white/20 rounded-[2.5rem] p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="absolute top-0 left-1/4 right-1/4 h-[1.5px] rounded-full pointer-events-none bg-gradient-to-r from-transparent via-[#1ed760]/80 to-transparent blur-[0.2px]" />

        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#1ed760] to-[#10b981] flex items-center justify-center text-black font-black shadow-[0_0_15px_rgba(30,215,96,0.4)]">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="23" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-black text-white">Registar Artista</h3>
              <p className="text-xs text-white/50">Crie o perfil do intérprete com foto oficial</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/60 hover:text-white transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-col gap-4">
          {/* Avatar Upload Preview */}
          <div className="flex flex-col items-center gap-2">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="relative w-24 h-24 rounded-full overflow-hidden bg-white/5 border-2 border-dashed border-white/20 hover:border-[#1ed760] cursor-pointer transition-all flex items-center justify-center group"
            >
              {state.avatarPreview ? (
                <img src={state.avatarPreview} className="w-full h-full object-cover" alt="" />
              ) : (
                <div className="flex flex-col items-center text-white/40 group-hover:text-[#1ed760]">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                    <circle cx="12" cy="13" r="4" />
                  </svg>
                  <span className="text-[9px] font-bold mt-1">Carregar Foto</span>
                </div>
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[10px] font-bold transition-opacity">
                Alterar
              </div>
            </div>
            <p className="text-[11px] text-white/40">Foto de perfil oficial do artista</p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarChange}
            />
          </div>

          <input
            type="text"
            placeholder="Nome do Artista ou Banda *"
            value={state.name}
            onChange={(e) => setState((s) => ({ ...s, name: e.target.value }))}
            className="w-full px-4 py-3 bg-white/[0.06] border border-white/15 rounded-xl text-white text-xs placeholder-white/40 focus:outline-none focus:border-[#1ed760]"
          />

          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-bold text-white/50">Gênero Musical Principal</label>
            <select
              value={state.genre}
              onChange={(e) => setState((s) => ({ ...s, genre: e.target.value }))}
              className="w-full px-4 py-3 bg-white/[0.06] border border-white/15 rounded-xl text-white text-xs focus:outline-none focus:border-[#1ed760]"
            >
              {GENRES.filter((g) => g !== 'Todos').map((g) => (
                <option key={g} value={g} className="bg-[#121620] text-white">
                  {g}
                </option>
              ))}
            </select>
          </div>

          <textarea
            placeholder="Bio ou breve descrição (opcional)..."
            value={state.bio}
            onChange={(e) => setState((s) => ({ ...s, bio: e.target.value }))}
            rows={3}
            className="w-full px-4 py-3 bg-white/[0.06] border border-white/15 rounded-xl text-white text-xs placeholder-white/40 focus:outline-none focus:border-[#1ed760] resize-none"
          />

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-white/60 hover:text-white transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              onClick={handleSubmit}
              disabled={submitting || !state.name.trim()}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#1ed760] to-[#10b981] hover:opacity-95 text-black font-black text-xs uppercase tracking-wider shadow-[0_0_20px_rgba(30,215,96,0.4)] disabled:opacity-50 transition-all cursor-pointer"
            >
              {submitting ? 'A registar...' : 'Salvar Artista'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. MODAL: PUBLICAR MÚSICA NA REDE
// ─────────────────────────────────────────────────────────────────────────────
function UploadTrackModal({
  onClose,
  onSuccess,
  onOpenRegisterArtist,
}: {
  onClose: () => void;
  onSuccess: () => void;
  onOpenRegisterArtist?: () => void;
}) {
  const { accessToken } = useAuthStore();
  const { artists } = useMusicStore();
  const [uploading, setUploading] = useState(false);
  const [parsingMeta, setParsingMeta] = useState(false);
  const [metaNotice, setMetaNotice] = useState('');
  const [detectedDuration, setDetectedDuration] = useState<number | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [state, setState] = useState({
    title: '',
    artist: '',
    album: '',
    genre: 'Afrobeats',
    lyricsRaw: '',
    audioFile: null as File | null,
    coverFile: null as File | null,
  });
  const audioInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
    };
  }, [coverPreviewUrl]);

  const setCoverWithPreview = (file: File | null) => {
    setCoverPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return file ? URL.createObjectURL(file) : null;
    });
    setState((s) => ({ ...s, coverFile: file }));
  };

  const handleAudioFileSelected = async (file: File | null) => {
    if (!file) {
      setState((s) => ({ ...s, audioFile: null }));
      setDetectedDuration(null);
      setMetaNotice('');
      return;
    }

    setState((s) => ({ ...s, audioFile: file }));
    setParsingMeta(true);
    setMetaNotice('');

    try {
      const meta = await extractAudioMetadata(file);
      const validGenres = GENRES.filter((g) => g !== 'Todos');
      const matchedGenre = matchKnownGenre(meta.genre, validGenres);

      const filledFields: string[] = [];
      if (meta.title) filledFields.push('título');
      if (meta.artist) filledFields.push('artista');
      if (meta.album) filledFields.push('álbum');
      if (matchedGenre) filledFields.push('género');
      if (meta.lyrics) filledFields.push('letra');
      if (meta.coverFile) filledFields.push('capa');

      setDetectedDuration(meta.duration ?? null);

      setState((s) => ({
        ...s,
        title: meta.title || s.title,
        artist: meta.artist || s.artist,
        album: meta.album || s.album,
        genre: matchedGenre || s.genre,
        lyricsRaw: meta.lyrics || s.lyricsRaw,
      }));

      if (meta.coverFile) {
        setCoverWithPreview(meta.coverFile);
      }

      if (filledFields.length > 0) {
        const prefix =
          meta.source === 'tags'
            ? 'Preenchido automaticamente:'
            : 'Extraído do nome do ficheiro:';
        setMetaNotice(`${prefix} ${filledFields.join(', ')}.`);
      }
    } catch {
      // Ignore parse failures silently
    } finally {
      setParsingMeta(false);
    }
  };

  const handleSubmit = async () => {
    if (!state.audioFile || !state.title.trim() || !state.artist.trim() || !accessToken) return;
    setUploading(true);
    setErrorMsg('');
    try {
      const fd = new FormData();
      fd.append('audio', state.audioFile);
      if (state.coverFile) fd.append('cover', state.coverFile);
      fd.append('title', state.title.trim());
      fd.append('artist', state.artist.trim());
      if (state.album.trim()) fd.append('album', state.album.trim());
      if (state.genre.trim()) fd.append('genre', state.genre.trim());
      if (state.lyricsRaw.trim()) {
        const lines = state.lyricsRaw.split('\n').filter(Boolean);
        const lyricsJson = lines.map((line, idx) => ({ time: idx * 5, text: line.trim() }));
        fd.append('lyrics', JSON.stringify(lyricsJson));
      }

      const res = await fetch(`${API}/api/v1/music/tracks`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: fd,
      });
      const data = await res.json();
      if (data.success || data.data) {
        onSuccess();
        onClose();
      } else {
        setErrorMsg(data.message || 'Erro ao publicar música na rede.');
      }
    } catch (e: any) {
      console.error(e);
      setErrorMsg(e?.message || 'Falha na conexão ao publicar.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 sm:p-6" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-md animate-in fade-in duration-200" />
      <div
        className="relative w-full max-w-lg bg-[#121620]/95 backdrop-blur-3xl border border-white/20 rounded-[2.5rem] p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="absolute top-0 left-1/4 right-1/4 h-[1.5px] rounded-full pointer-events-none bg-gradient-to-r from-transparent via-[#1ed760]/80 to-transparent blur-[0.2px]" />

        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#1ed760] to-[#10b981] flex items-center justify-center text-black font-black shadow-[0_0_15px_rgba(30,215,96,0.4)]">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M9 18V5l12-2v13" />
                <circle cx="6" cy="18" r="3" />
                <circle cx="18" cy="16" r="3" />
              </svg>
            </div>
            <div>
              <h3 className="text-xl font-black text-white tracking-tight">Publicar Música</h3>
              <p className="text-xs text-white/50 font-medium">Lançar sua faixa sonora na rede Alpha</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/20 border border-red-500/30 text-red-200 text-xs font-semibold">
            {errorMsg}
          </div>
        )}

        <div className="max-h-[75vh] overflow-y-auto custom-scrollbar flex flex-col gap-4 pr-1">
          {/* Audio File */}
          <div
            onClick={() => audioInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const dropped = e.dataTransfer.files?.[0] || null;
              if (dropped && dropped.type.startsWith('audio/')) {
                handleAudioFileSelected(dropped);
              }
            }}
            className={`w-full h-24 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all ${
              state.audioFile
                ? 'border-[#1ed760] bg-[#1ed760]/10 text-white'
                : 'border-white/20 hover:border-[#1ed760]/50 hover:bg-white/[0.04] text-white/50'
            }`}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
              <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
            </svg>
            <p className="text-xs font-bold text-center px-4 truncate max-w-full">
              {state.audioFile ? state.audioFile.name : 'Selecionar ou arrastar arquivo de áudio (MP3, FLAC, M4A, WAV) *'}
            </p>
            {parsingMeta && (
              <span className="text-[10px] font-bold text-[#1ed760] animate-pulse">
                A ler metadados da música...
              </span>
            )}
            {!parsingMeta && detectedDuration !== null && state.audioFile && (
              <span className="text-[10px] font-bold text-white/50">
                Duração detetada: {fmtTime(detectedDuration)}
              </span>
            )}
          </div>
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*,.mp3,.flac,.m4a,.wav,.ogg,.aac"
            className="hidden"
            onChange={(e) => handleAudioFileSelected(e.target.files?.[0] || null)}
          />

          {metaNotice && (
            <div className="px-3.5 py-2 rounded-xl bg-[#1ed760]/10 border border-[#1ed760]/30 text-[#7ff0a7] text-[11px] font-bold flex items-center gap-2">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span className="leading-snug">{metaNotice}</span>
            </div>
          )}

          {/* Cover Art */}
          <div
            onClick={() => coverInputRef.current?.click()}
            className={`w-full rounded-2xl border flex items-center gap-3 cursor-pointer transition-all p-2.5 ${
              state.coverFile ? 'border-green-400/50 bg-green-400/10 text-white' : 'border-white/10 hover:border-white/20 hover:bg-white/[0.03] text-white/50'
            }`}
          >
            {coverPreviewUrl ? (
              <div className="w-12 h-12 rounded-xl overflow-hidden border border-white/20 shrink-0 bg-black/40">
                <img src={coverPreviewUrl} alt="" className="w-full h-full object-cover" />
              </div>
            ) : (
              <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold truncate">
                {state.coverFile ? state.coverFile.name : 'Capa da Música / Álbum (opcional)'}
              </p>
              <p className="text-[10px] text-white/40 truncate">
                {coverPreviewUrl ? 'Capa extraída ou selecionada — clique para trocar' : 'Será extraída automaticamente se existir no ficheiro'}
              </p>
            </div>
          </div>
          <input
            ref={coverInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => setCoverWithPreview(e.target.files?.[0] || null)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Título da Faixa *"
              value={state.title}
              onChange={(e) => setState((s) => ({ ...s, title: e.target.value }))}
              className="w-full px-4 py-3 bg-white/[0.06] border border-white/15 rounded-xl text-white text-xs placeholder-white/40 focus:outline-none focus:border-[#1ed760]"
            />
            <div className="flex flex-col gap-1">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Nome do Artista *"
                  value={state.artist}
                  onChange={(e) => setState((s) => ({ ...s, artist: e.target.value }))}
                  className="w-full px-4 py-3 bg-white/[0.06] border border-white/15 rounded-xl text-white text-xs placeholder-white/40 focus:outline-none focus:border-[#1ed760]"
                />
                {onOpenRegisterArtist && (
                  <button
                    type="button"
                    onClick={onOpenRegisterArtist}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#1ed760] hover:text-[#10b981] bg-black/40 px-2 py-0.5 rounded-lg border border-[#1ed760]/30 transition-colors cursor-pointer"
                    title="Registar Artista com Foto"
                  >
                    + Registar
                  </button>
                )}
              </div>
              {artists.length > 0 && !state.artist && (
                <div className="flex items-center gap-1 flex-wrap pt-0.5">
                  <span className="text-[9px] text-white/30">Sugestões:</span>
                  {artists.slice(0, 3).map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setState((s) => ({ ...s, artist: a.name, genre: a.genre || s.genre }))}
                      className="px-2 py-0.5 rounded-full bg-white/5 hover:bg-white/10 text-white/70 hover:text-white text-[9.5px] border border-white/10 transition-colors"
                    >
                      {a.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Nome do Álbum / Single"
              value={state.album}
              onChange={(e) => setState((s) => ({ ...s, album: e.target.value }))}
              className="w-full px-4 py-3 bg-white/[0.06] border border-white/15 rounded-xl text-white text-xs placeholder-white/40 focus:outline-none focus:border-[#1ed760]"
            />
            <select
              value={state.genre}
              onChange={(e) => setState((s) => ({ ...s, genre: e.target.value }))}
              className="w-full px-4 py-3 bg-[#181c28] border border-white/15 rounded-xl text-white text-xs focus:outline-none focus:border-[#1ed760]"
            >
              {GENRES.filter((g) => g !== 'Todos').map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <textarea
            placeholder="Letra da música (opcional, uma linha por estrofe)..."
            value={state.lyricsRaw}
            onChange={(e) => setState((s) => ({ ...s, lyricsRaw: e.target.value }))}
            rows={3}
            className="w-full px-4 py-3 bg-white/[0.06] border border-white/15 rounded-xl text-white text-xs placeholder-white/40 focus:outline-none focus:border-[#1ed760] resize-none"
          />

          <button
            onClick={handleSubmit}
            disabled={!state.audioFile || !state.title.trim() || !state.artist.trim() || uploading}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#1ed760] to-[#10b981] text-black font-black text-xs uppercase tracking-wider hover:opacity-95 active:scale-95 transition-all shadow-[0_0_20px_rgba(30,215,96,0.3)] disabled:opacity-40 disabled:cursor-not-allowed mt-2"
          >
            {uploading ? 'A Enviar Faixa para a Rede...' : 'Publicar Faixa'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. MODAL: EDITAR MÚSICA PUBLICADA
// ─────────────────────────────────────────────────────────────────────────────
function EditTrackModal({
  track,
  onClose,
  onSuccess,
  onOpenRegisterArtist,
}: {
  track: Track;
  onClose: () => void;
  onSuccess: () => void;
  onOpenRegisterArtist?: () => void;
}) {
  const { accessToken } = useAuthStore();
  const { updateTrack, deleteTrack, artists } = useMusicStore();
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [state, setState] = useState({
    title: track.title || '',
    artist: track.artist || '',
    album: track.album || '',
    genre: track.genre || 'Afrobeats',
    lyricsRaw: track.lyrics ? track.lyrics.map((l) => l.text).join('\n') : '',
    coverFile: null as File | null,
  });
  const coverInputRef = useRef<HTMLInputElement>(null);

  const handleSave = async () => {
    if (!state.title.trim() || !state.artist.trim() || !accessToken) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const fd = new FormData();
      fd.append('title', state.title.trim());
      fd.append('artist', state.artist.trim());
      if (state.album.trim()) fd.append('album', state.album.trim());
      if (state.genre.trim()) fd.append('genre', state.genre.trim());
      if (state.coverFile) fd.append('cover', state.coverFile);
      if (state.lyricsRaw.trim()) {
        const lines = state.lyricsRaw.split('\n').filter(Boolean);
        const lyricsJson = lines.map((line, idx) => ({ time: idx * 5, text: line.trim() }));
        fd.append('lyrics', JSON.stringify(lyricsJson));
      }

      const ok = await updateTrack(track.id, fd, accessToken);
      if (ok) {
        onSuccess();
        onClose();
      } else {
        setErrorMsg('Não foi possível salvar as alterações da música.');
      }
    } catch (e: any) {
      console.error(e);
      setErrorMsg(e?.message || 'Erro ao salvar.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!accessToken) return;
    if (!confirm(`Tem certeza de que deseja excluir permanentemente a faixa "${track.title}"?`)) return;
    setDeleting(true);
    try {
      const ok = await deleteTrack(track.id, accessToken);
      if (ok) {
        onSuccess();
        onClose();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 sm:p-6" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-md animate-in fade-in duration-200" />
      <div
        className="relative w-full max-w-lg bg-[#121620]/95 backdrop-blur-3xl border border-white/20 rounded-[2.5rem] p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center text-white">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>
            </div>
            <div>
              <h3 className="text-xl font-black text-white tracking-tight">Editar Faixa</h3>
              <p className="text-xs text-white/50 font-medium">Modifique os metadados da sua obra musical</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/20 border border-red-500/30 text-red-200 text-xs font-semibold">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-col gap-3.5 max-h-[70vh] overflow-y-auto custom-scrollbar pr-1">
          {/* Cover Changer */}
          <div
            onClick={() => coverInputRef.current?.click()}
            className="w-full h-16 rounded-2xl border border-white/15 bg-white/[0.03] hover:bg-white/[0.07] flex items-center gap-3 px-4 cursor-pointer transition-all"
          >
            <div className="w-10 h-10 rounded-xl overflow-hidden bg-white/10 shrink-0 flex items-center justify-center">
              {state.coverFile ? (
                <img src={URL.createObjectURL(state.coverFile)} className="w-full h-full object-cover" alt="" />
              ) : track.coverUrl ? (
                <img src={resolveUrl(track.coverUrl)} className="w-full h-full object-cover" alt="" />
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white truncate">
                {state.coverFile ? state.coverFile.name : 'Alterar Capa da Faixa (Clique para trocar)'}
              </p>
              <p className="text-[10px] text-white/40">PNG, JPG ou WebP</p>
            </div>
          </div>
          <input
            ref={coverInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => setState((s) => ({ ...s, coverFile: e.target.files?.[0] || null }))}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Título *"
              value={state.title}
              onChange={(e) => setState((s) => ({ ...s, title: e.target.value }))}
              className="w-full px-4 py-3 bg-white/[0.06] border border-white/15 rounded-xl text-white text-xs placeholder-white/40 focus:outline-none focus:border-[#1ed760]"
            />
            <div className="flex flex-col gap-1">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Artista *"
                  value={state.artist}
                  onChange={(e) => setState((s) => ({ ...s, artist: e.target.value }))}
                  className="w-full px-4 py-3 bg-white/[0.06] border border-white/15 rounded-xl text-white text-xs placeholder-white/40 focus:outline-none focus:border-[#1ed760]"
                />
                {onOpenRegisterArtist && (
                  <button
                    type="button"
                    onClick={onOpenRegisterArtist}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#1ed760] hover:text-[#10b981] bg-black/40 px-2 py-0.5 rounded-lg border border-[#1ed760]/30 transition-colors cursor-pointer"
                    title="Registar Artista com Foto"
                  >
                    + Registar
                  </button>
                )}
              </div>
              {artists.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap pt-0.5">
                  <span className="text-[9px] text-white/30">Sugestões:</span>
                  {artists.slice(0, 3).map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setState((s) => ({ ...s, artist: a.name, genre: a.genre || s.genre }))}
                      className="px-2 py-0.5 rounded-full bg-white/5 hover:bg-white/10 text-white/70 hover:text-white text-[9.5px] border border-white/10 transition-colors"
                    >
                      {a.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Álbum / Projeto"
              value={state.album}
              onChange={(e) => setState((s) => ({ ...s, album: e.target.value }))}
              className="w-full px-4 py-3 bg-white/[0.06] border border-white/15 rounded-xl text-white text-xs placeholder-white/40 focus:outline-none focus:border-[#1ed760]"
            />
            <select
              value={state.genre}
              onChange={(e) => setState((s) => ({ ...s, genre: e.target.value }))}
              className="w-full px-4 py-3 bg-[#181c28] border border-white/15 rounded-xl text-white text-xs focus:outline-none focus:border-[#1ed760]"
            >
              {GENRES.filter((g) => g !== 'Todos').map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <textarea
            placeholder="Letra da música (opcional)..."
            value={state.lyricsRaw}
            onChange={(e) => setState((s) => ({ ...s, lyricsRaw: e.target.value }))}
            rows={3}
            className="w-full px-4 py-3 bg-white/[0.06] border border-white/15 rounded-xl text-white text-xs placeholder-white/40 focus:outline-none focus:border-[#1ed760] resize-none"
          />

          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={handleSave}
              disabled={!state.title.trim() || !state.artist.trim() || saving}
              className="flex-1 py-3.5 rounded-xl bg-gradient-to-r from-[#1ed760] to-[#10b981] text-black font-black text-xs uppercase tracking-wider hover:opacity-95 active:scale-95 transition-all shadow-md disabled:opacity-40"
            >
              {saving ? 'A Guardar...' : 'Guardar Alterações'}
            </button>
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="px-4 py-3.5 rounded-xl bg-red-500/15 hover:bg-red-500/30 text-red-400 border border-red-500/30 font-bold text-xs transition-all active:scale-95"
              title="Excluir Faixa"
            >
              {deleting ? '...' : 'Excluir'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. MODAL: CRIAR OU EDITAR PLAYLIST
// ─────────────────────────────────────────────────────────────────────────────
function PlaylistEditModal({
  playlist,
  onClose,
  onSuccess,
}: {
  playlist?: Playlist | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { accessToken } = useAuthStore();
  const { createPlaylist, updatePlaylist, deletePlaylist } = useMusicStore();
  const isEditing = !!playlist;
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [title, setTitle] = useState(playlist?.title || '');
  const [description, setDescription] = useState(playlist?.description || '');
  const [isPublic, setIsPublic] = useState(playlist?.isPublic ?? true);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async () => {
    if (!title.trim() || !accessToken) return;
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', title.trim());
      if (description.trim()) fd.append('description', description.trim());
      fd.append('isPublic', String(isPublic));
      if (coverFile) fd.append('cover', coverFile);

      let ok = false;
      if (isEditing && playlist) {
        ok = await updatePlaylist(playlist.id, fd, accessToken);
      } else {
        ok = await createPlaylist(fd, accessToken);
      }

      if (ok) {
        onSuccess();
        onClose();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!playlist || !accessToken) return;
    if (!confirm(`Tem certeza de que deseja excluir a playlist "${playlist.title}"?`)) return;
    setDeleting(true);
    try {
      const ok = await deletePlaylist(playlist.id, accessToken);
      if (ok) {
        onSuccess();
        onClose();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 sm:p-6" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-md animate-in fade-in duration-200" />
      <div
        className="relative w-full max-w-md bg-[#121620]/95 backdrop-blur-3xl border border-white/20 rounded-[2.5rem] p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-xl font-black text-white">
            {isEditing ? 'Editar Playlist' : 'Criar Nova Playlist'}
          </h3>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        <div className="flex flex-col gap-4">
          {/* Cover Art */}
          <div
            onClick={() => coverInputRef.current?.click()}
            className="w-full h-20 rounded-2xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] flex items-center gap-4 px-4 cursor-pointer transition-all"
          >
            <div className="w-12 h-12 rounded-xl overflow-hidden bg-white/10 shrink-0 flex items-center justify-center text-white/40">
              {coverFile ? (
                <img src={URL.createObjectURL(coverFile)} className="w-full h-full object-cover" alt="" />
              ) : playlist?.coverUrl ? (
                <img src={resolveUrl(playlist.coverUrl)} className="w-full h-full object-cover" alt="" />
              ) : (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white truncate">
                {coverFile ? coverFile.name : 'Imagem de Capa (Opcional)'}
              </p>
              <p className="text-[10px] text-white/40">Clique para selecionar imagem</p>
            </div>
          </div>
          <input
            ref={coverInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
          />

          <input
            type="text"
            placeholder="Nome da Playlist *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-3 bg-white/[0.06] border border-white/15 rounded-xl text-white text-xs placeholder-white/40 focus:outline-none focus:border-[#1ed760]"
          />

          <textarea
            placeholder="Descrição da playlist (opcional)..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="w-full px-4 py-3 bg-white/[0.06] border border-white/15 rounded-xl text-white text-xs placeholder-white/40 focus:outline-none focus:border-[#1ed760] resize-none"
          />

          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold text-white/80">Visibilidade Pública</span>
            <button
              type="button"
              onClick={() => setIsPublic(!isPublic)}
              className={`w-12 h-6 rounded-full transition-colors relative ${isPublic ? 'bg-[#1ed760]' : 'bg-white/20'}`}
            >
              <div className={`w-5 h-5 rounded-full bg-white transition-transform absolute top-0.5 ${isPublic ? 'left-6' : 'left-1'}`} />
            </button>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={handleSubmit}
              disabled={!title.trim() || submitting}
              className="flex-1 py-3.5 rounded-xl bg-gradient-to-r from-[#1ed760] to-[#10b981] text-black font-black text-xs uppercase tracking-wider hover:opacity-95 active:scale-95 transition-all shadow-md disabled:opacity-40"
            >
              {submitting ? 'A Gravar...' : isEditing ? 'Guardar Playlist' : 'Criar Playlist'}
            </button>

            {isEditing && (
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="px-4 py-3.5 rounded-xl bg-red-500/15 hover:bg-red-500/30 text-red-400 border border-red-500/30 font-bold text-xs transition-all active:scale-95"
                title="Excluir Playlist"
              >
                {deleting ? '...' : 'Excluir'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. MODAL: ADICIONAR MÚSICA À PLAYLIST
// ─────────────────────────────────────────────────────────────────────────────
function AddToPlaylistModal({
  track,
  onClose,
  onOpenCreatePlaylist,
}: {
  track: Track;
  onClose: () => void;
  onOpenCreatePlaylist: () => void;
}) {
  const { user: authUser, accessToken } = useAuthStore();
  const { fetchUserPlaylists, addTrackToPlaylist } = useMusicStore();
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [addedMap, setAddedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (authUser?.id) {
      fetchUserPlaylists(authUser.id).then((list) => {
        setPlaylists(list || []);
        setLoading(false);
      });
    }
  }, [authUser?.id, fetchUserPlaylists]);

  const handleAdd = async (plId: string) => {
    if (!accessToken) return;
    const ok = await addTrackToPlaylist(plId, track.id, accessToken);
    if (ok) {
      setAddedMap((prev) => ({ ...prev, [plId]: true }));
      setTimeout(() => {
        onClose();
      }, 700);
    }
  };

  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 sm:p-6" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-md animate-in fade-in duration-200" />
      <div
        className="relative w-full max-w-sm bg-[#121620]/95 backdrop-blur-3xl border border-white/20 rounded-[2.5rem] p-6 shadow-2xl animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="min-w-0 pr-2">
            <h3 className="text-base font-black text-white truncate">Adicionar à Playlist</h3>
            <p className="text-[11px] text-white/50 truncate">"{track.title}" - {track.artist}</p>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-xs">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-white/40">Carregando playlists...</div>
        ) : playlists.length === 0 ? (
          <div className="py-6 flex flex-col items-center gap-3 text-center">
            <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center text-white/40">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
            </div>
            <p className="text-xs text-white/50">Você ainda não criou nenhuma playlist.</p>
            <button
              onClick={() => {
                onClose();
                onOpenCreatePlaylist();
              }}
              className="px-4 py-2 rounded-xl bg-[#1ed760] text-black font-extrabold text-xs uppercase"
            >
              + Criar Playlist Agora
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2 max-h-60 overflow-y-auto custom-scrollbar my-2">
            {playlists.map((pl) => {
              const isAdded = !!addedMap[pl.id];
              return (
                <div
                  key={pl.id}
                  onClick={() => !isAdded && handleAdd(pl.id)}
                  className={`flex items-center justify-between p-2.5 rounded-xl border border-white/10 transition-all cursor-pointer ${
                    isAdded ? 'bg-[#1ed760]/20 border-[#1ed760]/40' : 'bg-white/[0.04] hover:bg-white/[0.09]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg overflow-hidden bg-white/10 shrink-0 flex items-center justify-center text-white/40">
                      {pl.coverUrl ? (
                        <img src={resolveUrl(pl.coverUrl)} className="w-full h-full object-cover" alt="" />
                      ) : (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
                      )}
                    </div>
                    <span className="text-xs font-bold text-white truncate">{pl.title}</span>
                  </div>
                  <span className={`text-xs font-black flex items-center justify-center w-5 h-5 rounded-full ${isAdded ? 'bg-[#1ed760]/20 text-[#1ed760]' : 'text-white/40'}`}>
                    {isAdded ? (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                    ) : (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        <div className="pt-3 border-t border-white/10 flex justify-center">
          <button
            onClick={() => {
              onClose();
              onOpenCreatePlaylist();
            }}
            className="text-xs font-bold text-[#1ed760] hover:underline"
          >
            + Criar Nova Playlist
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. MODAL: FILA DE REPRODUÇÃO (QUEUE MANAGER)
// ─────────────────────────────────────────────────────────────────────────────
function QueueDrawerModal({ onClose }: { onClose: () => void }) {
  const { queue, queueIndex, currentTrack, isPlaying, playTrack, removeFromQueue, reorderQueue, clearQueue } = useMusicStore();

  const upNext = useMemo(() => {
    return queue.map((track, i) => ({ track, originalIndex: i })).slice(queueIndex + 1);
  }, [queue, queueIndex]);

  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 sm:p-6" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-md animate-in fade-in duration-200" />
      <div
        className="relative w-full max-w-lg bg-[#121620]/95 backdrop-blur-3xl border border-white/20 rounded-[2.5rem] p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[85vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-white/10 shrink-0">
          <div>
            <h3 className="text-xl font-black text-white">Fila de Reprodução</h3>
            <p className="text-xs text-white/50">{queue.length} faixas programadas</p>
          </div>
          <div className="flex items-center gap-2">
            {upNext.length > 0 && (
              <button
                onClick={clearQueue}
                className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white text-xs font-bold transition-all"
              >
                Limpar Fila
              </button>
            )}
            <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar py-4 flex flex-col gap-5">
          {/* Currently Playing */}
          {currentTrack && (
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-[#1ed760] mb-2 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#1ed760] animate-pulse" /> A Tocar Agora
              </p>
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#1ed760]/10 border border-[#1ed760]/30 shadow-md">
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-white/10 shrink-0 flex items-center justify-center">
                  {currentTrack.coverUrl ? (
                    <img src={resolveUrl(currentTrack.coverUrl)} className="w-full h-full object-cover" alt="" />
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-black text-white truncate">{currentTrack.title}</p>
                  <p className="text-[11px] font-semibold text-white/50 truncate mt-0.5">{currentTrack.artist}</p>
                </div>
                <div className="flex items-center gap-1.5 text-[#1ed760] font-mono text-xs">
                  {isPlaying ? (
                    <>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                      <span>Tocando</span>
                    </>
                  ) : (
                    <>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
                      <span className="text-white/50">Pausado</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Up Next List */}
          <div>
            <p className="text-[11px] font-black uppercase tracking-wider text-white/40 mb-2">
              A Seguir na Fila ({upNext.length})
            </p>
            {upNext.length === 0 ? (
              <div className="py-8 text-center text-xs text-white/30 italic">
                Nenhuma faixa programada a seguir. Navegue e adicione músicas à fila!
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {upNext.map(({ track, originalIndex }, idx) => (
                  <div
                    key={`${track.id}-${originalIndex}`}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/10 transition-all group"
                  >
                    <div
                      className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                      onClick={() => playTrack(track, queue)}
                    >
                      <span className="text-[11px] font-mono text-white/30 w-4 text-center">{idx + 1}</span>
                      <div className="w-9 h-9 rounded-lg overflow-hidden bg-white/10 shrink-0 flex items-center justify-center text-white/30">
                        {track.coverUrl ? (
                          <img src={resolveUrl(track.coverUrl)} className="w-full h-full object-cover" alt="" />
                        ) : (
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate group-hover:text-[#1ed760] transition-colors">
                          {track.title}
                        </p>
                        <p className="text-[10px] text-white/40 truncate">{track.artist}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 ml-2">
                      {idx > 0 && (
                        <button
                          onClick={() => reorderQueue(originalIndex, originalIndex - 1)}
                          className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 text-white/60 hover:text-white flex items-center justify-center text-xs transition-colors"
                          title="Mover para cima"
                        >
                          ↑
                        </button>
                      )}
                      {idx < upNext.length - 1 && (
                        <button
                          onClick={() => reorderQueue(originalIndex, originalIndex + 1)}
                          className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 text-white/60 hover:text-white flex items-center justify-center text-xs transition-colors"
                          title="Mover para baixo"
                        >
                          ↓
                        </button>
                      )}
                      <button
                        onClick={() => removeFromQueue(originalIndex)}
                        className="w-7 h-7 rounded-lg bg-white/5 hover:bg-red-500/20 text-white/40 hover:text-red-400 flex items-center justify-center text-xs transition-colors"
                        title="Remover da fila"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. MAIN COMPONENT: LAZER MUSIC VIEW
// ─────────────────────────────────────────────────────────────────────────────
export function LazerMusicView({
  onClose,
  onSelectView,
  themeColor = '#1ed760',
  themeMode = 'dark',
  userAvatar,
  userName = 'Alpha Music',
}: LazerMusicViewProps) {
  const {
    currentTrack,
    isPlaying,
    volume,
    shuffle,
    repeat,
    progress,
    duration,
    tracks,
    likedTracks,
    searchQuery,
    activeGenre,
    queue,
    playTrack,
    togglePlay,
    next,
    prev,
    seek,
    setVolume,
    toggleShuffle,
    cycleRepeat,
    fetchTracks,
    fetchLikedTracks,
    fetchUserPlaylists,
    getPlaylist,
    likeTrack,
    setSearchQuery,
    setActiveGenre,
    setShowPlayerModal,
    artists,
    fetchArtists,
    deleteTrack,
  } = useMusicStore();

  const { user: authUser, accessToken } = useAuthStore();

  // Navigation state within Alpha Music
  const [activeMenu, setActiveMenu] = useState<'Home' | 'Playlists' | 'Liked' | 'Radio'>('Home');
  const [viewMode, setViewMode] = useState<'home' | 'album' | 'playlist' | 'liked' | 'artist' | 'artists'>('home');
  const [userPlaylists, setUserPlaylists] = useState<Playlist[]>([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(null);
  const [selectedArtistForProfile, setSelectedArtistForProfile] = useState<{
    id?: string;
    name: string;
    username?: string;
    avatarUrl?: string;
    bio?: string;
    genre?: string;
  } | null>(null);

  // Album sub-view state
  const [selectedAlbum, setSelectedAlbum] = useState<{
    name?: string;
    title?: string;
    artist?: string;
    badge?: string;
    coverUrl?: string;
    tracks: Track[];
  } | null>(null);

  // Modals
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showRegisterArtistModal, setShowRegisterArtistModal] = useState(false);
  const [showCreatePlaylistModal, setShowCreatePlaylistModal] = useState(false);
  const [editingPlaylist, setEditingPlaylist] = useState<Playlist | null>(null);
  const [editingTrack, setEditingTrack] = useState<Track | null>(null);
  const [trackToAddToPlaylist, setTrackToAddToPlaylist] = useState<Track | null>(null);
  const [showQueueModal, setShowQueueModal] = useState(false);
  const [artistDirectoryFilter, setArtistDirectoryFilter] = useState('');

  const searchInputRef = useRef<HTMLInputElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  // Fetch real data on mount & query change
  useEffect(() => {
    fetchTracks(searchQuery || undefined, activeGenre || undefined);
    fetchArtists();
  }, [searchQuery, activeGenre, fetchTracks, fetchArtists]);

  const loadPlaylists = useCallback(() => {
    if (authUser?.id) {
      fetchUserPlaylists(authUser.id).then((pls) => {
        setUserPlaylists(pls || []);
      });
    }
  }, [authUser?.id, fetchUserPlaylists]);

  useEffect(() => {
    if (accessToken) fetchLikedTracks(accessToken);
    loadPlaylists();
  }, [accessToken, authUser?.id, loadPlaylists, fetchLikedTracks]);

  // Real derived tracks
  const effectivePlaylistTracks = useMemo(() => {
    return tracks || [];
  }, [tracks]);

  // Featured Hero Track (most played or first real track)
  const featuredTrack = useMemo(() => {
    if (!tracks || tracks.length === 0) return null;
    return [...tracks].sort((a, b) => (b.plays || 0) - (a.plays || 0))[0];
  }, [tracks]);

  const effectiveCurrentTrack = currentTrack || (tracks.length > 0 ? tracks[0] : null);

  // Albums grouped from real tracks
  const realAlbums = useMemo(() => {
    const map = new Map<string, { title: string; artist: string; coverUrl?: string; tracks: Track[] }>();
    tracks.forEach((t) => {
      const albumName = t.album || 'Single';
      if (!map.has(albumName)) {
        map.set(albumName, {
          title: albumName,
          artist: t.artist,
          coverUrl: t.coverUrl,
          tracks: [t],
        });
      } else {
        map.get(albumName)!.tracks.push(t);
      }
    });
    return Array.from(map.values());
  }, [tracks]);

  // Top songs from real tracks (ordered by plays)
  const topSongs = useMemo(() => {
    return [...tracks].sort((a, b) => (b.plays || 0) - (a.plays || 0)).slice(0, 5);
  }, [tracks]);

  // Real Artists extracted from tracks AND registered artists
  const networkArtists = useMemo(() => {
    const map = new Map<string, {
      name: string;
      avatarUrl?: string;
      genre?: string;
      bio?: string;
      tracksCount: number;
      plays: number;
      tracks: Track[];
      isRegistered: boolean;
    }>();

    // 1. Add all registered artists first
    artists.forEach((ra) => {
      const key = ra.name.trim().toLowerCase();
      map.set(key, {
        name: ra.name.trim(),
        avatarUrl: ra.avatarUrl,
        genre: ra.genre,
        bio: ra.bio,
        tracksCount: 0,
        plays: 0,
        tracks: [],
        isRegistered: true,
      });
    });

    // 2. Group real tracks
    tracks.forEach((t) => {
      const artistName = t.artist?.trim() || 'Artista Alpha';
      const key = artistName.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          name: artistName,
          // CRITICAL: NEVER use publisher's user avatar!
          avatarUrl: t.coverUrl,
          tracksCount: 1,
          plays: t.plays || 0,
          tracks: [t],
          isRegistered: false,
        });
      } else {
        const a = map.get(key)!;
        a.tracksCount += 1;
        a.plays += t.plays || 0;
        a.tracks.push(t);
        if (!a.avatarUrl && t.coverUrl) {
          a.avatarUrl = t.coverUrl;
        }
      }
    });

    return Array.from(map.values()).sort((a, b) => b.plays - a.plays || b.tracksCount - a.tracksCount);
  }, [tracks, artists]);

  // Filtered artists for directory view
  const filteredArtists = useMemo(() => {
    if (!artistDirectoryFilter.trim()) return networkArtists;
    const q = artistDirectoryFilter.toLowerCase();
    return networkArtists.filter(
      (a) => a.name.toLowerCase().includes(q) || (a.genre && a.genre.toLowerCase().includes(q))
    );
  }, [networkArtists, artistDirectoryFilter]);

  // Handle Play Song
  const handlePlaySong = (track: Track, customQueue?: Track[]) => {
    const q = customQueue || (
      viewMode === 'playlist' && selectedPlaylist?.tracks
        ? selectedPlaylist.tracks.map((pt) => pt.track)
        : viewMode === 'liked'
        ? likedTracks
        : viewMode === 'album' && selectedAlbum
        ? selectedAlbum.tracks
        : effectivePlaylistTracks
    );
    playTrack(track, q.length > 0 ? q : [track]);
  };

  // Open Playlist Detail View
  const handleOpenPlaylist = async (playlist: Playlist) => {
    setSelectedArtistForProfile(null);
    setSelectedPlaylist(playlist);
    setViewMode('playlist');
    setActiveMenu('Playlists');
    // Fetch full tracks
    const full = await getPlaylist(playlist.id);
    if (full) {
      setSelectedPlaylist(full);
    }
  };

  // Open Artist / Creator Music Profile
  const openArtistProfileFromCard = (artist: {
    name: string;
    avatarUrl?: string;
    bio?: string;
    genre?: string;
    tracks?: Track[];
  }) => {
    const firstTrack = artist.tracks?.[0];
    const authorDisplay = firstTrack?.author?.profile?.displayName?.trim().toLowerCase();
    const authorUsername = firstTrack?.author?.profile?.username?.trim().toLowerCase();
    const matchesCreator =
      firstTrack?.authorId &&
      (authorDisplay === artist.name.trim().toLowerCase() ||
        authorUsername === artist.name.trim().toLowerCase());

    setSelectedArtistForProfile({
      id: matchesCreator ? firstTrack.authorId : undefined,
      name: artist.name,
      username: matchesCreator ? firstTrack.author?.profile?.username : undefined,
      avatarUrl: artist.avatarUrl,
      bio: artist.bio,
      genre: artist.genre,
    });
  };

  const openTrackArtistProfile = (track: Track) => {
    const artistName = track.artist?.trim() || 'Artista Alpha';
    const matched = networkArtists.find((a) => a.name.toLowerCase() === artistName.toLowerCase());
    const authorDisplay = track.author?.profile?.displayName?.trim().toLowerCase();
    const authorUsername = track.author?.profile?.username?.trim().toLowerCase();
    const matchesCreator =
      track.authorId &&
      (authorDisplay === artistName.toLowerCase() || authorUsername === artistName.toLowerCase());

    setSelectedArtistForProfile({
      id: matchesCreator ? track.authorId : undefined,
      name: artistName,
      username: matchesCreator ? track.author?.profile?.username : undefined,
      avatarUrl: matched?.avatarUrl || track.coverUrl,
      bio: matched?.bio,
      genre: matched?.genre || track.genre,
    });
  };

  const openOwnMusicProfile = () => {
    if (authUser?.id) {
      setSelectedArtistForProfile({
        id: authUser.id,
        name: authUser.profile?.displayName || userName || 'Meu Perfil',
        username: authUser.profile?.username,
        avatarUrl: authUser.profile?.avatarUrl || userAvatar,
      });
    } else {
      onSelectView?.('profile');
    }
  };

  // Accurate timeline progress computation
  const activeDuration = duration > 0 ? duration : (effectiveCurrentTrack?.duration || 180);
  const progressRatio = activeDuration > 0 ? Math.min(1, Math.max(0, progress / activeDuration)) : 0;

  const handleSeekClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressBarRef.current) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const pct = Math.max(0, Math.min(1, clickX / rect.width));
    const targetSec = pct * activeDuration;
    seek(targetSec);
  };

  return (
    <div className="w-full h-full flex items-center justify-center gap-3 sm:gap-4 md:gap-5 overflow-hidden font-['Nunito',sans-serif] animate-in fade-in duration-500 relative">
      
      {/* ══════════════════════════════════════════════════════════════════════
          1. FLOATING MUSIC CAPSULE SIDEBAR (Padrão Lazer Pill Lateral)
      ══════════════════════════════════════════════════════════════════════ */}
      <aside
        className="hidden md:flex flex-col items-center justify-between w-14 lg:w-16 h-fit py-6 px-2 rounded-full border border-white/20 liquid-glass-shell shadow-2xl relative z-40 shrink-0 select-none transition-all duration-300"
        style={{
          backdropFilter: 'blur(24px) saturate(140%)',
          WebkitBackdropFilter: 'blur(24px) saturate(140%)',
        }}
      >


        {/* Top: Meu Perfil Musical / Brand Icon */}
        <button
          onClick={() => {
            if (authUser?.id) {
              openOwnMusicProfile();
            } else {
              setSelectedArtistForProfile(null);
              setViewMode('home');
              setActiveMenu('Home');
            }
          }}
          className={`w-10 h-10 rounded-full overflow-hidden border-2 p-0.5 hover:scale-110 active:scale-95 transition-all cursor-pointer group relative bg-white/5 ${
            selectedArtistForProfile?.id === authUser?.id && authUser?.id
              ? 'border-white shadow-[0_0_18px_rgba(255,255,255,0.6)] scale-105'
              : 'border-[#1ed760] shadow-[0_0_16px_rgba(30,215,96,0.45)]'
          }`}
          title={authUser ? 'Meu Perfil no Alpha Music' : 'Início do Alpha Music'}
        >
          {userAvatar ? (
            <img src={resolveUrl(userAvatar)} alt="" className="w-full h-full object-cover rounded-full" />
          ) : (
            <div className="w-full h-full flex items-center justify-center rounded-full bg-[#1ed760]/20 text-[#1ed760] font-black text-xs">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
            </div>
          )}
        </button>

        <div className="w-6 h-px bg-white/10 my-1" />

        {/* Capsule Navigation Icons */}
        <div className="flex flex-col items-center gap-3.5">
          {/* Home */}
          <button
            onClick={() => {
              setSelectedArtistForProfile(null);
              setViewMode('home');
              setActiveMenu('Home');
            }}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer ${
              !selectedArtistForProfile && viewMode === 'home'
                ? 'text-[#1ed760] bg-white/10 shadow-[0_0_12px_rgba(30,215,96,0.35)] scale-110'
                : 'text-white/50 hover:text-white hover:bg-white/5'
            }`}
            title="Início & Descoberta"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </button>

          {/* Músicas Curtidas */}
          <button
            onClick={() => {
              setSelectedArtistForProfile(null);
              setViewMode('liked');
              setActiveMenu('Liked');
            }}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer ${
              !selectedArtistForProfile && viewMode === 'liked'
                ? 'text-[#ef4444] bg-white/10 shadow-[0_0_12px_rgba(239,68,68,0.35)] scale-110'
                : 'text-white/50 hover:text-white hover:bg-white/5'
            }`}
            title="Músicas Curtidas"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </button>

          {/* Fila de Reprodução */}
          <button
            onClick={() => setShowQueueModal(true)}
            className="w-10 h-10 rounded-full flex items-center justify-center text-white/50 hover:text-[#1ed760] hover:bg-white/5 transition-all cursor-pointer"
            title="Fila de Reprodução"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="8" y1="6" x2="21" y2="6" />
              <line x1="8" y1="12" x2="21" y2="12" />
              <line x1="8" y1="18" x2="21" y2="18" />
              <line x1="3" y1="6" x2="3.01" y2="6" />
              <line x1="3" y1="12" x2="3.01" y2="12" />
              <line x1="3" y1="18" x2="3.01" y2="18" />
            </svg>
          </button>

          {/* Publicar Faixa */}
          <button
            onClick={() => {
              if (!accessToken) {
                alert('Inicie sessão para publicar músicas na rede Alpha.');
                return;
              }
              setShowUploadModal(true);
            }}
            className="w-10 h-10 rounded-full flex items-center justify-center text-black bg-gradient-to-tr from-[#1ed760] to-[#10b981] hover:scale-110 active:scale-95 transition-all cursor-pointer shadow-[0_0_15px_rgba(30,215,96,0.4)]"
            title="Publicar Música na Rede"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>

          {/* Borda Maior / Expansão Fullscreen */}
          <button
            onClick={() => setShowPlayerModal(true)}
            className="w-10 h-10 rounded-full flex items-center justify-center text-white/50 hover:text-white hover:bg-white/5 transition-all cursor-pointer"
            title="Modo Foco / Borda Maior (Tela Cheia)"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <polyline points="15 3 21 3 21 9" />
              <polyline points="9 21 3 21 3 15" />
              <line x1="21" y1="3" x2="14" y2="10" />
              <line x1="3" y1="21" x2="10" y2="14" />
            </svg>
          </button>

          {/* Ir para o Alpha Watch */}
          <button
            onClick={() => onSelectView?.('watch')}
            className="w-10 h-10 rounded-full flex items-center justify-center text-white/50 hover:text-[#ef4444] hover:bg-white/5 transition-all cursor-pointer"
            title="Assistir Alpha Watch"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </button>
        </div>

        <div className="w-6 h-px bg-white/10 my-1" />

        {/* Bottom indicator jewel em verde neon */}
        <div className="w-2 h-2 rounded-full bg-[#1ed760] shadow-[0_0_10px_#1ed760] animate-pulse" />
      </aside>

      {/* ══════════════════════════════════════════════════════════════════════
          2. MAIN VISIONOS LIQUID GLASS WINDOW (Painel Principal)
      ══════════════════════════════════════════════════════════════════════ */}
      <div
        className="flex-1 h-full min-h-0 rounded-none md:rounded-[3rem] border-0 md:border md:border-white/15 liquid-glass-shell flex flex-col overflow-hidden relative shadow-2xl transition-all duration-300"
        style={{
          backdropFilter: 'blur(36px) saturate(140%)',
          WebkitBackdropFilter: 'blur(36px) saturate(140%)',
        }}
      >


        {/* Ambient Stage Lighting Blobs */}
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-[#1ed760]/10 blur-[130px] pointer-events-none -z-10" />
        <div className="absolute top-1/2 right-1/4 w-80 h-80 rounded-full bg-purple-500/10 blur-[140px] pointer-events-none -z-10" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-[#1ed760]/10 blur-[130px] pointer-events-none -z-10" />

        {/* ── TOP HEADER BAR ── */}
        <header className="h-16 px-6 sm:px-8 flex items-center justify-between gap-4 shrink-0 z-20 bg-white/[0.02] backdrop-blur-2xl">
          {/* Brand */}
          <div
            onClick={() => {
              setSelectedArtistForProfile(null);
              setViewMode('home');
              setActiveMenu('Home');
            }}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#1ed760] to-[#10b981] flex items-center justify-center text-black font-black text-sm shadow-[0_0_15px_rgba(30,215,96,0.5)] group-hover:scale-105 transition-transform">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
            </div>
            <span className="text-base font-black text-white tracking-tight">
              Alpha <span className="text-[#1ed760]">Music</span>
            </span>
          </div>

          {/* Search Bar */}
          <div className="flex-1 max-w-md mx-auto hidden sm:flex items-center">
            <div className="relative w-full flex items-center">
              <span className="absolute left-3 text-white/40">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
              </span>
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Pesquisar faixas, artistas ou álbuns..."
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  if (val.trim()) setSelectedArtistForProfile(null);
                }}
                className="w-full h-9 pl-9 pr-8 rounded-full bg-white/[0.06] hover:bg-white/[0.09] focus:bg-white/[0.12] border border-white/10 text-white text-xs placeholder-white/35 outline-none transition-all focus:border-[#1ed760]"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 text-white/40 hover:text-white text-xs"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                </button>
              )}
            </div>
          </div>

          {/* Header Actions */}
          <div className="flex items-center gap-3 shrink-0">
            {/* Publicar Música */}
            <button
              onClick={() => {
                if (!accessToken) {
                  alert('Inicie sessão para publicar músicas na rede Alpha.');
                  return;
                }
                setShowUploadModal(true);
              }}
              className="flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-full bg-gradient-to-r from-[#1ed760] to-[#10b981] hover:opacity-95 text-black font-black text-xs uppercase tracking-wider shadow-[0_0_16px_rgba(30,215,96,0.4)] hover:scale-105 active:scale-95 transition-all cursor-pointer"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <span>Publicar Música</span>
            </button>

            {/* Nova Playlist */}
            <button
              onClick={() => {
                if (!accessToken) {
                  alert('Inicie sessão para criar playlists na rede.');
                  return;
                }
                setShowCreatePlaylistModal(true);
              }}
              className="hidden lg:flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white font-bold text-xs border border-white/10 transition-all cursor-pointer"
              title="Criar Playlist"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              <span>Playlist</span>
            </button>

            {/* Profile Avatar -> Meu Perfil Musical */}
            <div
              onClick={openOwnMusicProfile}
              className={`w-9 h-9 rounded-full overflow-hidden bg-white/10 border cursor-pointer transition-all hover:scale-105 shrink-0 ${
                selectedArtistForProfile?.id === authUser?.id && authUser?.id
                  ? 'border-white ring-2 ring-[#1ed760]/60'
                  : 'border-white/20 hover:border-[#1ed760]'
              }`}
              title="Meu Perfil no Alpha Music"
            >
              {userAvatar ? (
                <img src={resolveUrl(userAvatar)} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-bold text-white/70">
                  {(userName || authUser?.profile?.displayName || 'A')[0]}
                </div>
              )}
            </div>

            {/* Close */}
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/[0.07] hover:bg-red-500/20 hover:border-red-500/40 border border-white/10 flex items-center justify-center text-white/60 hover:text-red-400 transition-all cursor-pointer"
              title="Fechar Alpha Music"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          </div>
        </header>

        {/* ── MAIN CONTENT BODY (3-Column Layout: Left Sidebar + Center Feed + Right Artists Sidebar) ── */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          
          {/* 1. Left Secondary Music Sidebar */}
          <aside className="w-56 lg:w-60 hidden md:flex flex-col p-4 gap-6 shrink-0 bg-white/[0.015]">
            {/* Quick Menu */}
            <div className="flex flex-col gap-1">
              <button
                onClick={() => {
                  setSelectedArtistForProfile(null);
                  setViewMode('home');
                  setActiveMenu('Home');
                }}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-black transition-all ${
                  !selectedArtistForProfile && viewMode === 'home'
                    ? 'bg-white/10 text-[#1ed760] shadow-sm'
                    : 'text-white/60 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>
                <span>Início & Descoberta</span>
              </button>

              <button
                onClick={() => {
                  setSelectedArtistForProfile(null);
                  setViewMode('liked');
                  setActiveMenu('Liked');
                }}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-black transition-all ${
                  !selectedArtistForProfile && viewMode === 'liked'
                    ? 'bg-white/10 text-[#ef4444] shadow-sm'
                    : 'text-white/60 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" className="text-[#ef4444]"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>
                  <span>Músicas Curtidas</span>
                </div>
                <span className="text-[10px] text-white/40 font-mono">{likedTracks.length}</span>
              </button>

              <button
                onClick={() => setShowQueueModal(true)}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-black text-white/60 hover:text-white hover:bg-white/[0.04] transition-all"
              >
                <div className="flex items-center gap-3">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></svg>
                  <span>Fila de Reprodução</span>
                </div>
                <span className="text-[10px] text-white/40 font-mono">{queue.length}</span>
              </button>
            </div>

            {/* Playlists Section */}
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-between px-2 mb-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-white/40">
                  Minhas Playlists ({userPlaylists.length})
                </span>
                <button
                  onClick={() => {
                    if (!accessToken) {
                      alert('Inicie sessão para criar playlists.');
                      return;
                    }
                    setShowCreatePlaylistModal(true);
                  }}
                  className="w-5 h-5 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-xs"
                  title="Criar Playlist"
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col gap-1 pr-1">
                {userPlaylists.length === 0 ? (
                  <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 text-center">
                    <p className="text-[11px] text-white/40">Nenhuma playlist criada.</p>
                    <button
                      onClick={() => setShowCreatePlaylistModal(true)}
                      className="text-[11px] font-bold text-[#1ed760] hover:underline mt-1 inline-block"
                    >
                      + Criar Primeira
                    </button>
                  </div>
                ) : (
                  userPlaylists.map((pl) => {
                    const isSelected = viewMode === 'playlist' && selectedPlaylist?.id === pl.id;
                    return (
                      <div
                        key={pl.id}
                        onClick={() => handleOpenPlaylist(pl)}
                        className={`group flex items-center justify-between p-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#1ed760]/15 text-[#1ed760] border border-[#1ed760]/30'
                            : 'text-white/70 hover:text-white hover:bg-white/[0.05]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg overflow-hidden bg-white/10 shrink-0 flex items-center justify-center text-white/30">
                            {pl.coverUrl ? (
                              <img src={resolveUrl(pl.coverUrl)} className="w-full h-full object-cover" alt="" />
                            ) : (
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
                            )}
                          </div>
                          <span className="truncate">{pl.title}</span>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingPlaylist(pl);
                          }}
                          className="opacity-0 group-hover:opacity-100 hover:text-white text-white/40 text-[10px] p-1"
                          title="Editar Playlist"
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Criação Sonora Callout */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#1ed760]/15 via-white/[0.04] to-transparent border border-[#1ed760]/20 flex flex-col gap-2">
              <span className="text-[11px] font-black text-white">Criador Musical</span>
              <p className="text-[10px] text-white/50 leading-relaxed">
                Suas composições tocam para toda a rede Alpha em tempo real.
              </p>
              <button
                onClick={() => setShowUploadModal(true)}
                className="py-1.5 rounded-lg bg-[#1ed760] text-black font-black text-[10px] uppercase tracking-wider hover:opacity-90 transition-opacity"
              >
                + Publicar Faixa
              </button>
            </div>
          </aside>

          {/* 2. Center Main Scroll Feed */}
          <main className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6 lg:p-8 overscroll-contain">
            {selectedArtistForProfile ? (
              <MusicArtistProfile
                artist={selectedArtistForProfile}
                onBack={() => setSelectedArtistForProfile(null)}
                onPlayTrack={handlePlaySong}
                onPlayAll={(list) => {
                  if (list.length > 0) handlePlaySong(list[0], list);
                }}
                onUploadClick={() => setShowUploadModal(true)}
                onEditTrack={(t) => setEditingTrack(t)}
                onDeleteTrack={accessToken ? async (id) => { await deleteTrack(id, accessToken); } : undefined}
                onAddToPlaylist={(t) => setTrackToAddToPlaylist(t)}
                onOpenPlaylist={(pl) => handleOpenPlaylist(pl)}
              />
            ) : (
            <>
            {/* ════ VIEW: HOME / DISCOVERY ════ */}
            {viewMode === 'home' && (
              <div className="flex flex-col gap-8 pb-20">
                {/* Genre Chips */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
                  {GENRES.map((g) => {
                    const isActive = (activeGenre === null && g === 'Todos') || activeGenre === g;
                    return (
                      <button
                        key={g}
                        onClick={() => setActiveGenre(g === 'Todos' ? null : g)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                          isActive
                            ? 'bg-[#1ed760] text-black shadow-md scale-[1.02]'
                            : 'bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white border border-white/5'
                        }`}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>

                {/* Hero Featured Track */}
                {featuredTrack ? (
                  <div
                    onClick={() => handlePlaySong(featuredTrack)}
                    className="w-full h-64 sm:h-72 rounded-[28px] overflow-hidden relative border border-white/20 shadow-2xl cursor-pointer group transition-all duration-500 hover:scale-[1.008] bg-black/40"
                  >
                    {featuredTrack.coverUrl ? (
                      <img
                        src={resolveUrl(featuredTrack.coverUrl)}
                        alt={featuredTrack.title}
                        className="w-full h-full object-cover absolute inset-0 -z-10 group-hover:scale-105 transition-transform duration-700"
                      />
                    ) : (
                      <div className="w-full h-full absolute inset-0 -z-10 bg-gradient-to-tr from-[#1ed760]/30 via-emerald-900/20 to-black/60" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent -z-10" />
                    <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/30 to-transparent -z-10" />

                    <div className="w-full h-full p-6 sm:p-8 flex flex-col justify-end gap-2.5 max-w-xl">
                      <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1ed760] text-black text-[10px] font-black uppercase tracking-wider">
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>
                          <span>Destaque Sonoro</span>
                        </span>
                        <span className="text-white/60 text-xs font-semibold">
                          {featuredTrack.genre || 'Música'} • {featuredTrack.plays || 0} plays
                        </span>
                      </div>
                      <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight truncate group-hover:text-[#1ed760] transition-colors">
                        {featuredTrack.title}
                      </h1>
                      <p className="text-xs sm:text-sm text-white/70 font-bold truncate">
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            openTrackArtistProfile(featuredTrack);
                          }}
                          className="hover:text-[#1ed760] hover:underline cursor-pointer"
                          title={`Ver perfil de ${featuredTrack.artist}`}
                        >
                          {featuredTrack.artist}
                        </span>{' '}
                        {featuredTrack.album ? `• ${featuredTrack.album}` : ''}
                      </p>

                      <div className="flex items-center gap-3 pt-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePlaySong(featuredTrack);
                          }}
                          className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-black font-black text-xs uppercase tracking-wider hover:scale-105 active:scale-95 shadow-xl transition-all cursor-pointer"
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                          <span>Reproduzir Agora</span>
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setTrackToAddToPlaylist(featuredTrack);
                          }}
                          className="px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white font-bold text-xs backdrop-blur-md transition-all cursor-pointer border border-white/20"
                        >
                          + Adicionar à Playlist
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-8 rounded-3xl bg-white/[0.03] border border-white/10 text-center flex flex-col items-center gap-3">
                    <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center text-white/40">
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
                    </div>
                    <h3 className="text-base font-black text-white">Nenhuma faixa na rede</h3>
                    <p className="text-xs text-white/50 max-w-sm">
                      Seja o primeiro artista a publicar uma música ou lançar seu álbum na rede Alpha!
                    </p>
                    <button
                      onClick={() => setShowUploadModal(true)}
                      className="px-5 py-2.5 rounded-full bg-[#1ed760] text-black font-black text-xs uppercase tracking-wider shadow-lg"
                    >
                      + Publicar Primeira Música
                    </button>
                  </div>
                )}

                {/* Top Songs + Real Albums Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Top Songs */}
                  <div className="lg:col-span-2 flex flex-col gap-3">
                    <div className="flex items-center justify-between px-1">
                      <h2 className="text-base font-black text-white">Top Reproduzidas</h2>
                      <span className="text-xs text-white/40">{topSongs.length} músicas em alta</span>
                    </div>

                    <div className="flex flex-col gap-2">
                      {topSongs.map((song, i) => {
                        const isCurrent = currentTrack?.id === song.id;
                        const isAuthor = authUser?.id === song.authorId;
                        return (
                          <div
                            key={song.id}
                            className={`group flex items-center justify-between p-2.5 rounded-2xl transition-all border ${
                              isCurrent
                                ? 'bg-[#1ed760]/10 border-[#1ed760]/30 shadow-md'
                                : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/5'
                            }`}
                          >
                            <div
                              onClick={() => handlePlaySong(song, topSongs)}
                              className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                            >
                              <span className="text-xs font-mono font-bold text-white/30 w-5 flex items-center justify-center">
                                {isCurrent && isPlaying ? (
                                  <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" className="text-[#1ed760]"><path d="M8 5v14l11-7z" /></svg>
                                ) : (
                                  i + 1
                                )}
                              </span>
                              <div className="w-10 h-10 rounded-xl overflow-hidden bg-white/10 shrink-0 flex items-center justify-center text-white/30">
                                {song.coverUrl ? (
                                  <img src={resolveUrl(song.coverUrl)} className="w-full h-full object-cover" alt="" />
                                ) : (
                                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className={`text-xs font-bold truncate ${isCurrent ? 'text-[#1ed760]' : 'text-white'}`}>
                                  {song.title}
                                </p>
                                <p
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openTrackArtistProfile(song);
                                  }}
                                  className="text-[10px] text-white/50 hover:text-[#1ed760] hover:underline truncate w-fit cursor-pointer"
                                  title={`Ver perfil de ${song.artist}`}
                                >
                                  {song.artist}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[10px] font-mono text-white/40 mr-2">{fmtTime(song.duration)}</span>
                              
                              {/* Like Button */}
                              <button
                                onClick={() => accessToken && likeTrack(song.id, accessToken)}
                                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs transition-transform hover:scale-125 ${
                                  song.liked ? 'text-[#ef4444]' : 'text-white/40 hover:text-white'
                                }`}
                                title="Curtir"
                              >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill={song.liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>
                              </button>

                              {/* Add to Playlist Button */}
                              <button
                                onClick={() => setTrackToAddToPlaylist(song)}
                                className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/15 text-white/60 hover:text-white flex items-center justify-center text-xs transition-all"
                                title="Adicionar à Playlist"
                              >
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                              </button>

                              {/* Edit Track Button (if owner) */}
                              {isAuthor && (
                                <button
                                  onClick={() => setEditingTrack(song)}
                                  className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/15 text-white/60 hover:text-white flex items-center justify-center text-xs transition-all"
                                  title="Editar Música"
                                >
                                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Real Albums */}
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between px-1">
                      <h2 className="text-base font-black text-white">Álbuns & Singles</h2>
                      <span className="text-xs text-white/40">{realAlbums.length} projetos</span>
                    </div>

                    <div className="flex flex-col gap-2">
                      {realAlbums.slice(0, 4).map((album) => (
                        <div
                          key={album.title}
                          onClick={() => {
                            setSelectedAlbum(album);
                            setViewMode('album');
                          }}
                          className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/5 transition-all cursor-pointer group"
                        >
                          <div className="w-12 h-12 rounded-xl overflow-hidden bg-white/10 shrink-0 flex items-center justify-center text-white/30">
                            {album.coverUrl ? (
                              <img src={resolveUrl(album.coverUrl)} className="w-full h-full object-cover group-hover:scale-105 transition-transform" alt="" />
                            ) : (
                              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="3" /></svg>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-white truncate group-hover:text-[#1ed760] transition-colors">
                              {album.title}
                            </p>
                            <p className="text-[10px] text-white/50 truncate">{album.artist}</p>
                            <p className="text-[9px] text-[#1ed760] mt-0.5">{album.tracks.length} faixas</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ════ VIEW: PLAYLIST DETAIL ════ */}
            {viewMode === 'playlist' && selectedPlaylist && (
              <div className="flex flex-col gap-6 pb-20 animate-in fade-in duration-300">
                {/* Back Button */}
                <button
                  onClick={() => setViewMode('home')}
                  className="flex items-center gap-2 text-xs font-bold text-white/60 hover:text-white transition-colors w-fit"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" /></svg>
                  <span>Voltar para o Início</span>
                </button>

                {/* Playlist Banner Header */}
                <div className="flex flex-col sm:flex-row items-center sm:items-end gap-6 p-6 rounded-3xl bg-gradient-to-br from-white/[0.08] to-white/[0.02] border border-white/15 backdrop-blur-2xl">
                  <div className="w-40 h-40 rounded-2xl overflow-hidden bg-white/10 shadow-2xl shrink-0 border border-white/20 flex items-center justify-center text-white/30">
                    {selectedPlaylist.coverUrl ? (
                      <img src={resolveUrl(selectedPlaylist.coverUrl)} className="w-full h-full object-cover" alt="" />
                    ) : (
                      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 text-center sm:text-left flex flex-col gap-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-[#1ed760]">
                      {selectedPlaylist.isPublic ? 'Playlist Pública' : 'Playlist Privada'}
                    </span>
                    <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight leading-tight">
                      {selectedPlaylist.title}
                    </h1>
                    {selectedPlaylist.description && (
                      <p className="text-xs text-white/60 line-clamp-2 max-w-lg font-medium">
                        {selectedPlaylist.description}
                      </p>
                    )}
                    <p className="text-[11px] text-white/40 font-semibold mt-1">
                      {selectedPlaylist.tracks?.length || 0} músicas • Criado por {selectedPlaylist.author?.profile?.username || 'Usuário Alpha'}
                    </p>

                    {/* Actions */}
                    <div className="flex items-center gap-3 pt-2 justify-center sm:justify-start">
                      {selectedPlaylist.tracks && selectedPlaylist.tracks.length > 0 && (
                        <>
                          <button
                            onClick={() => handlePlaySong(selectedPlaylist.tracks![0].track, selectedPlaylist.tracks!.map(pt => pt.track))}
                            className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1ed760] text-black font-black text-xs uppercase tracking-wider hover:scale-105 active:scale-95 shadow-lg transition-all"
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                            <span>Tocar Tudo</span>
                          </button>

                          <button
                            onClick={() => {
                              toggleShuffle();
                              handlePlaySong(selectedPlaylist.tracks![0].track, selectedPlaylist.tracks!.map(pt => pt.track));
                            }}
                            className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white font-bold text-xs border border-white/15 transition-all"
                          >
                            Modo Aleatório
                          </button>
                        </>
                      )}

                      {/* Editar Playlist */}
                      {authUser?.id === selectedPlaylist.authorId && (
                        <button
                          onClick={() => setEditingPlaylist(selectedPlaylist)}
                          className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white font-bold text-xs border border-white/15 transition-all"
                          title="Editar Playlist"
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>
                          <span>Editar</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Tracks Table in Playlist */}
                <div className="flex flex-col gap-2">
                  {!selectedPlaylist.tracks || selectedPlaylist.tracks.length === 0 ? (
                    <div className="p-12 text-center flex flex-col items-center gap-3">
                      <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center text-white/40">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
                      </div>
                      <h3 className="text-base font-black text-white">Esta playlist está vazia</h3>
                      <p className="text-xs text-white/50 max-w-sm">
                        Adicione faixas de qualquer parte do Alpha Music clicando no botão "+" em cada música.
                      </p>
                      <button
                        onClick={() => setViewMode('home')}
                        className="px-4 py-2 rounded-xl bg-[#1ed760] text-black font-black text-xs uppercase"
                      >
                        Explorar Músicas
                      </button>
                    </div>
                  ) : (
                    selectedPlaylist.tracks.map(({ track, position }, idx) => {
                      const isCurrent = currentTrack?.id === track.id;
                      const isPlaylistOwner = authUser?.id === selectedPlaylist.authorId;
                      const isTrackOwner = authUser?.id === track.authorId;

                      return (
                        <div
                          key={`${track.id}-${position}`}
                          className={`group flex items-center justify-between p-3 rounded-2xl transition-all border ${
                            isCurrent
                              ? 'bg-[#1ed760]/10 border-[#1ed760]/30 shadow-md'
                              : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/5'
                          }`}
                        >
                          <div
                            onClick={() => handlePlaySong(track, selectedPlaylist.tracks!.map(pt => pt.track))}
                            className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                          >
                            <span className="text-xs font-mono font-bold text-white/30 w-6 flex items-center justify-center">
                              {isCurrent && isPlaying ? (
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" className="text-[#1ed760]"><path d="M8 5v14l11-7z" /></svg>
                              ) : (
                                idx + 1
                              )}
                            </span>
                            <div className="w-10 h-10 rounded-xl overflow-hidden bg-white/10 shrink-0 flex items-center justify-center text-white/30">
                              {track.coverUrl ? (
                                <img src={resolveUrl(track.coverUrl)} className="w-full h-full object-cover" alt="" />
                              ) : (
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className={`text-xs font-bold truncate ${isCurrent ? 'text-[#1ed760]' : 'text-white'}`}>
                                {track.title}
                              </p>
                              <p
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openTrackArtistProfile(track);
                                }}
                                className="text-[10px] text-white/50 hover:text-[#1ed760] hover:underline truncate w-fit cursor-pointer"
                                title={`Ver perfil de ${track.artist}`}
                              >
                                {track.artist}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-mono text-white/40 mr-2">{fmtTime(track.duration)}</span>

                            {/* Like */}
                            <button
                              onClick={() => accessToken && likeTrack(track.id, accessToken)}
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs transition-transform hover:scale-125 ${
                                track.liked ? 'text-[#ef4444]' : 'text-white/40 hover:text-white'
                              }`}
                              title="Curtir"
                            >
                              <svg width="13" height="13" viewBox="0 0 24 24" fill={track.liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>
                            </button>

                            {/* Add to another playlist */}
                            <button
                              onClick={() => setTrackToAddToPlaylist(track)}
                              className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/15 text-white/60 hover:text-white flex items-center justify-center text-xs transition-all"
                              title="Adicionar a outra Playlist"
                            >
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                            </button>

                            {/* Edit Track if author */}
                            {isTrackOwner && (
                              <button
                                onClick={() => setEditingTrack(track)}
                                className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/15 text-white/60 hover:text-white flex items-center justify-center text-xs transition-all"
                                title="Editar Música"
                              >
                                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>
                              </button>
                            )}

                            {/* Remove from this Playlist */}
                            {isPlaylistOwner && (
                              <button
                                onClick={async () => {
                                  if (!accessToken) return;
                                  const { removeTrackFromPlaylist } = useMusicStore.getState();
                                  const ok = await removeTrackFromPlaylist(selectedPlaylist.id, track.id, accessToken);
                                  if (ok) {
                                    handleOpenPlaylist(selectedPlaylist);
                                  }
                                }}
                                className="w-7 h-7 rounded-full bg-white/5 hover:bg-red-500/20 text-white/40 hover:text-red-400 flex items-center justify-center text-xs transition-all"
                                title="Remover da Playlist"
                              >
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* ════ VIEW: MÚSICAS CURTIDAS ════ */}
            {viewMode === 'liked' && (
              <div className="flex flex-col gap-6 pb-20 animate-in fade-in duration-300">
                <button
                  onClick={() => setViewMode('home')}
                  className="flex items-center gap-2 text-xs font-bold text-white/60 hover:text-white transition-colors w-fit"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" /></svg>
                  <span>Voltar para o Início</span>
                </button>

                {/* Liked Songs Header */}
                <div className="flex flex-col sm:flex-row items-center sm:items-end gap-6 p-6 rounded-3xl bg-gradient-to-br from-[#ef4444]/25 via-purple-900/20 to-white/[0.02] border border-white/15 backdrop-blur-2xl">
                  <div className="w-36 h-36 rounded-2xl bg-gradient-to-tr from-[#ef4444] to-[#f43f5e] flex items-center justify-center text-white text-5xl shadow-2xl shrink-0">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>
                  </div>
                  <div className="flex-1 min-w-0 text-center sm:text-left flex flex-col gap-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-[#ef4444]">Coleção Privada</span>
                    <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">Músicas Curtidas</h1>
                    <p className="text-xs text-white/60 font-semibold">
                      {likedTracks.length} faixas que você amou na rede Alpha
                    </p>

                    {likedTracks.length > 0 && (
                      <div className="flex items-center gap-3 pt-2 justify-center sm:justify-start">
                        <button
                          onClick={() => handlePlaySong(likedTracks[0], likedTracks)}
                          className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1ed760] text-black font-black text-xs uppercase tracking-wider hover:scale-105 active:scale-95 shadow-lg transition-all"
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                          <span>Tocar Músicas Curtidas</span>
                        </button>
                        <button
                          onClick={() => {
                            toggleShuffle();
                            handlePlaySong(likedTracks[0], likedTracks);
                          }}
                          className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white font-bold text-xs border border-white/15 transition-all"
                        >
                          Modo Aleatório
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Liked Tracks List */}
                <div className="flex flex-col gap-2">
                  {likedTracks.length === 0 ? (
                    <div className="py-16 text-center text-xs text-white/40 italic">
                      Você ainda não curtiu nenhuma música. Clique no coração nas músicas para colecioná-las aqui!
                    </div>
                  ) : (
                    likedTracks.map((song, idx) => {
                      const isCurrent = currentTrack?.id === song.id;
                      return (
                        <div
                          key={song.id}
                          className={`group flex items-center justify-between p-3 rounded-2xl transition-all border ${
                            isCurrent
                              ? 'bg-[#1ed760]/10 border-[#1ed760]/30 shadow-md'
                              : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/5'
                          }`}
                        >
                          <div
                            onClick={() => handlePlaySong(song, likedTracks)}
                            className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                          >
                            <span className="text-xs font-mono font-bold text-white/30 w-5 flex items-center justify-center">
                              {isCurrent && isPlaying ? (
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" className="text-[#1ed760]"><path d="M8 5v14l11-7z" /></svg>
                              ) : (
                                idx + 1
                              )}
                            </span>
                            <div className="w-10 h-10 rounded-xl overflow-hidden bg-white/10 shrink-0 flex items-center justify-center text-white/30">
                              {song.coverUrl ? (
                                <img src={resolveUrl(song.coverUrl)} className="w-full h-full object-cover" alt="" />
                              ) : (
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className={`text-xs font-bold truncate ${isCurrent ? 'text-[#1ed760]' : 'text-white'}`}>
                                {song.title}
                              </p>
                              <p
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openTrackArtistProfile(song);
                                }}
                                className="text-[10px] text-white/50 hover:text-[#1ed760] hover:underline truncate w-fit cursor-pointer"
                                title={`Ver perfil de ${song.artist}`}
                              >
                                {song.artist}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-mono text-white/40 mr-2">{fmtTime(song.duration)}</span>
                            <button
                              onClick={() => accessToken && likeTrack(song.id, accessToken)}
                              className="w-7 h-7 rounded-full flex items-center justify-center text-xs text-[#ef4444] hover:scale-125 transition-transform"
                              title="Remover das Curtidas"
                            >
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>
                            </button>
                            <button
                              onClick={() => setTrackToAddToPlaylist(song)}
                              className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/15 text-white/60 hover:text-white flex items-center justify-center text-xs transition-all"
                              title="Adicionar à Playlist"
                            >
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* ════ VIEW: ALBUM DETAIL ════ */}
            {viewMode === 'album' && selectedAlbum && (
              <div className="flex flex-col gap-6 pb-20 animate-in fade-in duration-300">
                <button
                  onClick={() => setViewMode('home')}
                  className="flex items-center gap-2 text-xs font-bold text-white/60 hover:text-white transition-colors w-fit"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" /></svg>
                  <span>Voltar para o Início</span>
                </button>

                <div className="flex flex-col sm:flex-row items-center sm:items-end gap-6 p-6 rounded-3xl bg-white/[0.04] border border-white/15 backdrop-blur-2xl">
                  <div className="w-36 h-36 rounded-2xl overflow-hidden bg-white/10 shadow-2xl shrink-0 border border-white/20 flex items-center justify-center text-white/30">
                    {selectedAlbum.coverUrl ? (
                      <img src={resolveUrl(selectedAlbum.coverUrl)} className="w-full h-full object-cover" alt="" />
                    ) : (
                      <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="3" /></svg>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 text-center sm:text-left flex flex-col gap-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-[#1ed760]">Álbum / Projeto</span>
                    <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">{selectedAlbum.title}</h1>
                    <p className="text-xs text-white/60 font-semibold">
                      <span
                        onClick={() => {
                          if (selectedAlbum.tracks[0]) {
                            openTrackArtistProfile(selectedAlbum.tracks[0]);
                          } else if (selectedAlbum.artist) {
                            setSelectedArtistForProfile({
                              name: selectedAlbum.artist,
                              avatarUrl: selectedAlbum.coverUrl,
                            });
                          }
                        }}
                        className="hover:text-[#1ed760] hover:underline cursor-pointer"
                      >
                        {selectedAlbum.artist}
                      </span>{' '}
                      • {selectedAlbum.tracks.length} faixas
                    </p>

                    <div className="flex items-center gap-3 pt-2 justify-center sm:justify-start">
                      <button
                        onClick={() => handlePlaySong(selectedAlbum.tracks[0], selectedAlbum.tracks)}
                        className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1ed760] text-black font-black text-xs uppercase tracking-wider hover:scale-105 active:scale-95 shadow-lg transition-all"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                        <span>Tocar Álbum</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {selectedAlbum.tracks.map((song, idx) => {
                    const isCurrent = currentTrack?.id === song.id;
                    return (
                      <div
                        key={song.id}
                        className={`group flex items-center justify-between p-3 rounded-2xl transition-all border ${
                          isCurrent
                            ? 'bg-[#1ed760]/10 border-[#1ed760]/30 shadow-md'
                            : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/5'
                        }`}
                      >
                        <div
                          onClick={() => handlePlaySong(song, selectedAlbum.tracks)}
                          className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                        >
                          <span className="text-xs font-mono font-bold text-white/30 w-5 flex items-center justify-center">
                            {isCurrent && isPlaying ? (
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" className="text-[#1ed760]"><path d="M8 5v14l11-7z" /></svg>
                            ) : (
                              idx + 1
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className={`text-xs font-bold truncate ${isCurrent ? 'text-[#1ed760]' : 'text-white'}`}>
                              {song.title}
                            </p>
                            <p
                              onClick={(e) => {
                                e.stopPropagation();
                                openTrackArtistProfile(song);
                              }}
                              className="text-[10px] text-white/50 hover:text-[#1ed760] hover:underline truncate w-fit cursor-pointer"
                              title={`Ver perfil de ${song.artist}`}
                            >
                              {song.artist}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-mono text-white/40 mr-2">{fmtTime(song.duration)}</span>
                          <button
                            onClick={() => accessToken && likeTrack(song.id, accessToken)}
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs transition-transform hover:scale-125 ${
                              song.liked ? 'text-[#ef4444]' : 'text-white/40 hover:text-white'
                            }`}
                            title="Curtir"
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill={song.liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>
                          </button>
                          <button
                            onClick={() => setTrackToAddToPlaylist(song)}
                            className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/15 text-white/60 hover:text-white flex items-center justify-center text-xs transition-all"
                            title="Adicionar à Playlist"
                          >
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ════ VIEW: ALL ARTISTS DIRECTORY (BORDA CENTRAL EXPANDIDA) ════ */}
            {viewMode === 'artists' && (
              <div className="flex flex-col gap-6 pb-20 animate-in fade-in duration-300">
                {/* Header with Back, Title and Register button */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-white/5">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setViewMode('home')}
                      className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-white/60 hover:text-white transition-all cursor-pointer"
                      title="Voltar ao Início"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6" /></svg>
                    </button>
                    <div>
                      <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">Artistas & Criadores</h2>
                      <p className="text-xs text-white/50">{networkArtists.length} criadores e intérpretes musicais na rede</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 w-full sm:w-auto">
                    <button
                      onClick={() => setShowRegisterArtistModal(true)}
                      className="flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-[#1ed760] to-[#10b981] hover:opacity-95 text-black font-black text-xs uppercase tracking-wider shadow-[0_0_15px_rgba(30,215,96,0.35)] transition-all cursor-pointer"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                      <span>Registar Artista</span>
                    </button>
                  </div>
                </div>

                {/* Artists Search Bar in Central Board */}
                <div className="relative w-full max-w-md">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                  </span>
                  <input
                    type="text"
                    placeholder="Filtrar artistas por nome..."
                    value={artistDirectoryFilter}
                    onChange={(e) => setArtistDirectoryFilter(e.target.value)}
                    className="w-full h-10 pl-10 pr-4 rounded-2xl bg-white/[0.04] border border-white/10 text-white text-xs placeholder-white/30 outline-none focus:border-[#1ed760] transition-colors"
                  />
                  {artistDirectoryFilter && (
                    <button
                      onClick={() => setArtistDirectoryFilter('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white text-xs"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                    </button>
                  )}
                </div>

                {/* Grid of All Artists */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                  {filteredArtists.length === 0 ? (
                    <div className="col-span-full py-16 text-center">
                      <p className="text-sm font-semibold text-white/40">Nenhum artista encontrado para "{artistDirectoryFilter}".</p>
                      <button
                        onClick={() => setShowRegisterArtistModal(true)}
                        className="mt-4 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs cursor-pointer"
                      >
                        Registar este artista agora
                      </button>
                    </div>
                  ) : (
                    filteredArtists.map((artist) => (
                      <div
                        key={artist.name}
                        onClick={() => openArtistProfileFromCard(artist)}
                        className="flex flex-col items-center p-4 rounded-3xl bg-white/[0.025] hover:bg-white/[0.07] border border-white/5 hover:border-white/15 transition-all cursor-pointer group text-center"
                      >
                        {/* Circular Avatar */}
                        <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden mb-3 shadow-lg group-hover:scale-105 transition-transform duration-300">
                          {artist.avatarUrl ? (
                            <img src={resolveUrl(artist.avatarUrl)} className="w-full h-full object-cover" alt="" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-white/[0.08] to-white/[0.02]">
                              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-white/30">
                                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                                <line x1="12" y1="19" x2="12" y2="23" />
                              </svg>
                            </div>
                          )}

                          {/* Hover Play Button */}
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (artist.tracks.length > 0) handlePlaySong(artist.tracks[0], artist.tracks);
                              }}
                              className="w-10 h-10 rounded-full bg-[#1ed760] text-black flex items-center justify-center shadow-lg transform scale-90 group-hover:scale-100 transition-transform"
                              title={`Tocar discografia de ${artist.name}`}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="ml-0.5"><path d="M8 5v14l11-7z"/></svg>
                            </button>
                          </div>
                        </div>

                        {/* Details */}
                        <p className="text-xs sm:text-sm font-black text-white truncate max-w-full group-hover:text-[#1ed760] transition-colors">
                          {artist.name}
                        </p>
                        {artist.genre && (
                          <span className="text-[9px] font-bold text-[#1ed760] bg-[#1ed760]/10 px-2 py-0.5 rounded-full mt-1">
                            {artist.genre}
                          </span>
                        )}
                        <p className="text-[10px] text-white/40 truncate max-w-full mt-1">
                          {artist.tracksCount} {artist.tracksCount === 1 ? 'faixa' : 'faixas'} • {artist.plays} plays
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
            </>
            )}
          </main>

          {/* 3. Right Sidebar: Artistas & Comunidades (Barra Lateral Dedicada) */}
          <aside className="w-64 lg:w-72 hidden xl:flex flex-col p-4 gap-4 shrink-0 bg-white/[0.015] overflow-y-auto custom-scrollbar">
            {/* Header */}
            <div className="flex items-center justify-between pb-1">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-[#1ed760]/20 flex items-center justify-center text-[#1ed760]">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-xs font-black text-white tracking-tight">Artistas</h3>
                  <p className="text-[10px] text-white/40">{networkArtists.length} criadores</p>
                </div>
              </div>

              {/* Botão de Registar Artista */}
              <button
                onClick={() => setShowRegisterArtistModal(true)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 text-[#1ed760] hover:text-white border border-white/10 text-[10px] font-bold transition-all cursor-pointer"
                title="Registar Novo Artista"
              >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                <span>Registar</span>
              </button>
            </div>

            {/* Artists Grid: 3 COLUMNS & COMPACT CARDS (REDUCED NUMBER) */}
            <div className="grid grid-cols-3 gap-2">
              {networkArtists.length === 0 ? (
                <div className="col-span-3 p-4 rounded-2xl bg-white/[0.02] border border-white/5 text-center">
                  <p className="text-[11px] text-white/40">Nenhum artista na rede ainda.</p>
                </div>
              ) : (
                networkArtists.slice(0, 9).map((artist) => (
                  <div
                    key={artist.name}
                    onClick={() => openArtistProfileFromCard(artist)}
                    className="relative flex flex-col items-center p-2 rounded-2xl bg-white/[0.025] hover:bg-white/[0.07] border border-white/5 hover:border-white/15 transition-all cursor-pointer group text-center"
                  >
                    {/* Cover / Avatar circular compacto */}
                    <div className="w-12 h-12 lg:w-14 lg:h-14 aspect-square rounded-full bg-white/5 overflow-hidden relative mb-1.5 shadow-sm group-hover:scale-105 transition-transform duration-300">
                      {artist.avatarUrl ? (
                        <img
                          src={resolveUrl(artist.avatarUrl)}
                          className="w-full h-full object-cover"
                          alt=""
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-white/[0.08] to-white/[0.02]">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-white/30">
                            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                            <line x1="12" y1="19" x2="12" y2="23" />
                          </svg>
                        </div>
                      )}
                      {/* Play overlay on hover */}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (artist.tracks.length > 0) handlePlaySong(artist.tracks[0], artist.tracks);
                          }}
                          className="w-6 h-6 rounded-full bg-[#1ed760] text-black flex items-center justify-center shadow-md transform scale-90 group-hover:scale-100 transition-transform"
                          title={`Tocar músicas de ${artist.name}`}
                        >
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" className="ml-0.5">
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </button>
                      </div>
                    </div>

                    {/* Info — compacto abaixo da foto */}
                    <p className="text-[10px] font-bold text-white truncate max-w-full leading-tight group-hover:text-[#1ed760] transition-colors">
                      {artist.name}
                    </p>
                    <p className="text-[8.5px] text-white/40 truncate max-w-full mt-0.5 font-medium">
                      {artist.tracksCount} {artist.tracksCount === 1 ? 'faixa' : 'faixas'}
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Botão Ver Todos / Expandir para a borda central */}
            {networkArtists.length > 0 && (
              <button
                onClick={() => {
                  setSelectedArtistForProfile(null);
                  setViewMode('artists');
                  setActiveMenu('Home');
                }}
                className="w-full py-2 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-white/80 hover:text-white font-bold text-[11px] flex items-center justify-center gap-1.5 transition-all cursor-pointer group"
              >
                <span>Ver Todos os Artistas ({networkArtists.length})</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="group-hover:translate-x-0.5 transition-transform"><polyline points="9 18 15 12 9 6"/></svg>
              </button>
            )}

            {/* Comunidade Ativa Card */}
            <div className="mt-auto p-4 rounded-3xl bg-gradient-to-br from-purple-500/10 via-white/[0.03] to-transparent border border-white/10 flex flex-col gap-2.5">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-[#1ed760] animate-pulse" />
                <span className="text-xs font-black text-white">Comunidade Alpha</span>
              </div>
              <p className="text-[11px] text-white/50 leading-relaxed">
                Compartilhe suas faixas, descubra novos gostos e interaja com criadores de todo o ecossistema.
              </p>
              <button
                onClick={() => onSelectView?.('community')}
                className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-[11px] transition-all cursor-pointer"
              >
                Acessar Comunidade
              </button>
            </div>
          </aside>

        </div>

        {/* ── 3. BOTTOM AUDIO PLAYER BAR (100% Liquid Glass) ── */}
        <footer
          className="h-20 px-4 sm:px-8 flex items-center justify-between shrink-0 liquid-glass-shell bg-white/[0.03] backdrop-blur-3xl relative z-30"
          style={{
            backdropFilter: 'blur(36px) saturate(140%)',
            WebkitBackdropFilter: 'blur(36px) saturate(140%)',
          }}
        >
          {/* Sequential Progress Bar on Top Edge */}
          <div
            ref={progressBarRef}
            onClick={handleSeekClick}
            className="absolute top-0 left-0 right-0 h-1 hover:h-1.5 bg-white/10 cursor-pointer group transition-all"
            title="Arrastar / Avançar música"
          >
            <div
              className="h-full bg-gradient-to-r from-[#1ed760]/80 to-[#1ed760] relative shadow-[0_0_12px_rgba(30,215,96,0.5)] transition-all"
              style={{ width: `${Math.min(100, Math.max(0, progressRatio * 100))}%` }}
            >
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white opacity-0 group-hover:opacity-100 shadow-[0_0_8px_white] transition-opacity" />
            </div>
          </div>

          {/* Left: Track Info & Expand trigger */}
          <div className="flex items-center gap-3 min-w-0 w-44 sm:w-64">
            <div
              onClick={() => setShowPlayerModal(true)}
              className="w-11 h-11 rounded-xl overflow-hidden bg-white/10 shrink-0 shadow-md border border-white/15 flex items-center justify-center text-white/30 cursor-pointer hover:scale-105 active:scale-95 transition-transform group relative backdrop-blur-xl"
              title="Expandir para Borda Maior / Foco Total"
            >
              {effectiveCurrentTrack?.coverUrl ? (
                <img src={resolveUrl(effectiveCurrentTrack.coverUrl)} alt="" className="w-full h-full object-cover" />
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 3 21 3 21 9" /><polyline points="9 21 3 21 3 15" /><line x1="21" y1="3" x2="14" y2="10" /><line x1="3" y1="21" x2="10" y2="14" /></svg>
              </div>
            </div>

            <div
              onClick={() => setShowPlayerModal(true)}
              className="flex flex-col min-w-0 cursor-pointer group"
              title="Expandir Player"
            >
              <span className="text-xs font-black text-white truncate leading-tight group-hover:text-[#1ed760] transition-colors">
                {effectiveCurrentTrack?.title || 'Nenhuma faixa'}
              </span>
              <span className="text-[10px] text-white/50 truncate mt-0.5">
                {effectiveCurrentTrack?.artist || 'Selecione para ouvir'}
              </span>
            </div>

            {effectiveCurrentTrack && (
              <button
                onClick={() => accessToken && effectiveCurrentTrack.id && likeTrack(effectiveCurrentTrack.id, accessToken)}
                className={`ml-1 border-none bg-transparent cursor-pointer transition-transform hover:scale-125 ${
                  effectiveCurrentTrack.liked ? 'text-[#ef4444]' : 'text-white/40 hover:text-white'
                }`}
                title="Curtir Música"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill={effectiveCurrentTrack.liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>
              </button>
            )}
          </div>

          {/* Center: Playback Controls (100% Liquid Glass styling) */}
          <div className="flex items-center gap-2 sm:gap-4">
            {/* Modo Aleatório (Shuffle) */}
            <button
              onClick={toggleShuffle}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer border-none bg-transparent relative ${
                shuffle ? 'text-[#1ed760]' : 'text-white/40 hover:text-white'
              }`}
              title={shuffle ? 'Aleatório: Ativado' : 'Aleatório: Desativado'}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
              </svg>
              {shuffle && <span className="absolute bottom-1 w-1 h-1 rounded-full bg-[#1ed760]" />}
            </button>

            {/* Anterior */}
            <button
              onClick={prev}
              className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer border-none bg-transparent"
              title="Anterior"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" />
              </svg>
            </button>

            {/* Play / Pause Principal (Liquid Glass Luminous Button) */}
            <button
              onClick={() => {
                if (!currentTrack && effectiveCurrentTrack) {
                  handlePlaySong(effectiveCurrentTrack);
                } else {
                  togglePlay();
                }
              }}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/15 hover:bg-white/25 active:bg-white/30 border border-white/30 text-white flex items-center justify-center shadow-[0_0_20px_rgba(255,255,255,0.15)] hover:scale-108 active:scale-95 transition-all cursor-pointer backdrop-blur-xl"
              title={isPlaying ? 'Pausar' : 'Reproduzir'}
            >
              {isPlaying ? (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" className="ml-0.5">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>

            {/* Próxima */}
            <button
              onClick={next}
              className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer border-none bg-transparent"
              title="Próxima"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="m6 18 8.5-6L6 6v12zM16 6v12h2V6h-2z" />
              </svg>
            </button>

            {/* Modo de Repetição (Sequencial / Repetir Tudo / Repetir Único) */}
            <button
              onClick={cycleRepeat}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer border-none bg-transparent relative ${
                repeat !== 'none' ? 'text-[#1ed760]' : 'text-white/40 hover:text-white'
              }`}
              title={
                repeat === 'one'
                  ? 'Modo: Repetir Única Faixa'
                  : repeat === 'all'
                  ? 'Modo: Repetir Fila Completa'
                  : 'Modo: Sequencial (Não repete)'
              }
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="m17 2 4 4-4 4" />
                <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
                <path d="m7 22-4-4 4-4" />
                <path d="M21 13v1a4 4 0 0 1-4 4H3" />
              </svg>
              {repeat === 'one' && (
                <span className="absolute text-[8px] font-black top-1/2 -translate-y-1/2 left-1/2 -translate-x-1/2 text-[#1ed760]">
                  1
                </span>
              )}
              {repeat === 'all' && (
                <span className="absolute bottom-1 w-1 h-1 rounded-full bg-[#1ed760]" />
              )}
            </button>
          </div>

          {/* Right: Time, Queue, Volume & Borda Maior */}
          <div className="flex items-center gap-3 sm:gap-4 w-44 sm:w-64 justify-end">
            <span className="text-[11px] font-mono font-bold text-white/50 tracking-wider hidden sm:inline">
              {fmtTime(progress)} / {fmtTime(activeDuration)}
            </span>

            {/* Fila de Reprodução Button */}
            <button
              onClick={() => setShowQueueModal(true)}
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 text-white/70 hover:text-white flex items-center justify-center transition-all cursor-pointer"
              title="Fila de Reprodução"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" />
                <line x1="3" y1="12" x2="3.01" y2="12" />
                <line x1="3" y1="18" x2="3.01" y2="18" />
              </svg>
            </button>

            {/* Volume Control */}
            <div className="hidden lg:flex items-center gap-2 w-24">
              <button
                onClick={() => setVolume(volume > 0 ? 0 : 0.8)}
                className="text-white/50 hover:text-white text-xs cursor-pointer"
                title={volume === 0 ? 'Desmutar' : 'Mutar'}
              >
                {volume === 0 ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" /></svg>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /></svg>
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="w-16 h-1 bg-white/20 rounded-full accent-[#1ed760] cursor-pointer"
              />
            </div>

            {/* Borda Maior / Expansão Fullscreen */}
            <button
              onClick={() => setShowPlayerModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white/90 hover:text-white font-bold text-xs hover:scale-105 active:scale-95 transition-all cursor-pointer shadow-sm backdrop-blur-xl"
              title="Reproduzir em Borda Maior (Tela Cheia)"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="15 3 21 3 21 9" />
                <polyline points="9 21 3 21 3 15" />
                <line x1="21" y1="3" x2="14" y2="10" />
                <line x1="3" y1="21" x2="10" y2="14" />
              </svg>
              <span className="hidden sm:inline">Borda Maior</span>
            </button>
          </div>
        </footer>

      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          4. MODALS (Portals)
      ══════════════════════════════════════════════════════════════════════ */}
      {showRegisterArtistModal && typeof document !== 'undefined' && createPortal(
        <RegisterArtistModal
          onClose={() => setShowRegisterArtistModal(false)}
          onSuccess={(artistName) => {
            fetchArtists();
            fetchTracks(searchQuery || undefined, activeGenre || undefined);
          }}
        />,
        document.body
      )}

      {showUploadModal && typeof document !== 'undefined' && createPortal(
        <UploadTrackModal
          onClose={() => setShowUploadModal(false)}
          onSuccess={() => fetchTracks(searchQuery || undefined, activeGenre || undefined)}
          onOpenRegisterArtist={() => setShowRegisterArtistModal(true)}
        />,
        document.body
      )}

      {showCreatePlaylistModal && typeof document !== 'undefined' && createPortal(
        <PlaylistEditModal
          onClose={() => setShowCreatePlaylistModal(false)}
          onSuccess={loadPlaylists}
        />,
        document.body
      )}

      {editingPlaylist && typeof document !== 'undefined' && createPortal(
        <PlaylistEditModal
          playlist={editingPlaylist}
          onClose={() => setEditingPlaylist(null)}
          onSuccess={() => {
            loadPlaylists();
            if (selectedPlaylist?.id === editingPlaylist.id) {
              getPlaylist(editingPlaylist.id).then((p) => p && setSelectedPlaylist(p));
            }
          }}
        />,
        document.body
      )}

      {editingTrack && typeof document !== 'undefined' && createPortal(
        <EditTrackModal
          track={editingTrack}
          onClose={() => setEditingTrack(null)}
          onSuccess={() => fetchTracks(searchQuery || undefined, activeGenre || undefined)}
          onOpenRegisterArtist={() => setShowRegisterArtistModal(true)}
        />,
        document.body
      )}

      {trackToAddToPlaylist && typeof document !== 'undefined' && createPortal(
        <AddToPlaylistModal
          track={trackToAddToPlaylist}
          onClose={() => setTrackToAddToPlaylist(null)}
          onOpenCreatePlaylist={() => setShowCreatePlaylistModal(true)}
        />,
        document.body
      )}

      {showQueueModal && typeof document !== 'undefined' && createPortal(
        <QueueDrawerModal onClose={() => setShowQueueModal(false)} />,
        document.body
      )}
    </div>
  );
}
