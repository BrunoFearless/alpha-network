'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import { useMusicStore } from '@/store/music.store';
import { useAuthStore } from '@/store/auth.store';
import { resolveUrl } from '@/lib/api';

function fmtTime(s: number) {
  if (!s || isNaN(s)) return '0:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

export function AlphaMusicPlayer() {
  const {
    currentTrack, isPlaying, volume, progress, duration, repeat, shuffle,
    queue, queueIndex, playlists, tracks, seekTrigger,
    togglePlay, next, prev, seek, setVolume, setProgress, setDuration,
    toggleShuffle, cycleRepeat, showPlayerModal, setShowPlayerModal,
    addToQueue, removeFromQueue, reorderQueue, clearQueue,
  } = useMusicStore();
  const { accessToken } = useAuthStore();

  const audioRef = useRef<HTMLAudioElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localProgress, setLocalProgress] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [showLyrics, setShowLyrics] = useState(false);
  const [dominantColor, setDominantColor] = useState('#6366f1');
  const [dominantRgb, setDominantRgb] = useState<[number, number, number]>([99, 102, 241]);
  const [active, setActive] = useState(false);

  // Queue management state
  const [queueSearch, setQueueSearch] = useState('');
  const [showAddSearch, setShowAddSearch] = useState(false);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const dragItemIndex = useRef<number | null>(null);

  // Swipe-to-close (mobile)
  const touchStartY = useRef(0);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);

  const lastSeekTrigger = useRef(seekTrigger);
  useEffect(() => {
    if (seekTrigger !== lastSeekTrigger.current) {
      lastSeekTrigger.current = seekTrigger;
      if (audioRef.current && isFinite(progress)) {
        audioRef.current.currentTime = progress;
        setLocalProgress(progress);
      }
    }
  }, [seekTrigger, progress]);

  useEffect(() => {
    if (showPlayerModal) {
      const t = setTimeout(() => setActive(true), 20);
      return () => clearTimeout(t);
    } else {
      setActive(false);
      setShowAddSearch(false);
      setQueueSearch('');
    }
  }, [showPlayerModal]);

  const handleClose = () => {
    setActive(false);
    setTimeout(() => setShowPlayerModal(false), 400);
  };

  // Dynamic color extraction from album art
  useEffect(() => {
    if (!currentTrack?.coverUrl) {
      setDominantColor('#6366f1');
      setDominantRgb([99, 102, 241]);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.src = resolveUrl(currentTrack.coverUrl);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      canvas.width = 1; canvas.height = 1;
      ctx.drawImage(img, 0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      setDominantColor(`rgb(${r}, ${g}, ${b})`);
      setDominantRgb([r, g, b]);
    };
  }, [currentTrack?.coverUrl]);

  useEffect(() => {
    if (!audioRef.current) return;
    if (isPlaying) audioRef.current.play().catch(() => {});
    else audioRef.current.pause();
  }, [isPlaying, currentTrack]);

  useEffect(() => { if (audioRef.current) audioRef.current.volume = volume; }, [volume]);

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      const d = audioRef.current.duration;
      if (d && !isNaN(d) && isFinite(d)) {
        setAudioDuration(d);
        setDuration(d);
      }
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current && !dragging) {
      const p = audioRef.current.currentTime;
      setLocalProgress(p);
      setProgress(p);
      if ((!duration || duration === 0) && audioRef.current.duration) {
        setDuration(audioRef.current.duration);
        setAudioDuration(audioRef.current.duration);
      }
    }
  };

  const handleEnded = () => {
    if (repeat === 'one') {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
      }
      setLocalProgress(0);
      setProgress(0);
    } else {
      next();
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setLocalProgress(val);
    if (audioRef.current) audioRef.current.currentTime = val;
    seek(val);
  };

  // Touch swipe-down to close
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
    setIsSwiping(true);
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    const delta = e.touches[0].clientY - touchStartY.current;
    if (delta > 0) setSwipeOffset(delta);
  };
  const handleTouchEnd = () => {
    setIsSwiping(false);
    if (swipeOffset > 120) handleClose();
    else setSwipeOffset(0);
  };

  // Drag-and-drop handlers for queue reorder
  const handleDragStart = useCallback((e: React.DragEvent, absoluteIndex: number) => {
    dragItemIndex.current = absoluteIndex;
    e.dataTransfer.effectAllowed = 'move';
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, absoluteIndex: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverIndex(absoluteIndex);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, toAbsoluteIndex: number) => {
    e.preventDefault();
    if (dragItemIndex.current !== null && dragItemIndex.current !== toAbsoluteIndex) {
      reorderQueue(dragItemIndex.current, toAbsoluteIndex);
    }
    dragItemIndex.current = null;
    setDragOverIndex(null);
  }, [reorderQueue]);

  const handleDragEnd = useCallback(() => {
    dragItemIndex.current = null;
    setDragOverIndex(null);
  }, []);

  if (!currentTrack) return null;

  const totalDur = audioDuration || duration || currentTrack.duration || 1;
  const progressPct = totalDur > 0 ? Math.min(100, (localProgress / totalDur) * 100) : 0;
  const likeTrack = useMusicStore.getState().likeTrack;

  const currentLyricIndex = currentTrack.lyrics
    ? currentTrack.lyrics.findIndex((l, i) => {
        const nextL = currentTrack.lyrics![i + 1];
        return localProgress >= l.time && (!nextL || localProgress < nextL.time);
      })
    : -1;

  // Queue: items after current track
  const upNext = queue.slice(queueIndex + 1);

  // Search suggestions (tracks not already in queue)
  const queueIds = new Set(queue.map(t => t.id));
  const searchSuggestions = queueSearch.trim().length > 0
    ? tracks.filter(t => !queueIds.has(t.id) &&
        (t.title.toLowerCase().includes(queueSearch.toLowerCase()) ||
         (t.artist || '').toLowerCase().includes(queueSearch.toLowerCase())))
      .slice(0, 6)
    : [];

  return (
    <>
      {/* Audio element — always mounted */}
      <audio
        ref={audioRef}
        src={currentTrack ? resolveUrl(currentTrack.audioUrl) : ''}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onDurationChange={handleLoadedMetadata}
        onEnded={handleEnded}
        preload="auto"
      />

      {showPlayerModal && (
        <div
          className="fixed inset-0 z-[1000] overflow-hidden"
          style={{
            backdropFilter: active ? 'blur(8px)' : 'blur(0px)',
            WebkitBackdropFilter: active ? 'blur(8px)' : 'blur(0px)',
            backgroundColor: active ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0)',
            transition: 'backdrop-filter 400ms ease, background-color 400ms ease',
          }}
        >
          {/* ════════════════════════════════════════
              MOBILE LAYOUT  (< md)
          ════════════════════════════════════════ */}
          <div
            className="md:hidden w-full h-full flex flex-col"
            style={{
              transform: active ? `translateY(${swipeOffset}px)` : 'translateY(100%)',
              transition: isSwiping ? 'none' : 'transform 400ms cubic-bezier(0.32, 0.94, 0.6, 1), opacity 400ms ease',
              opacity: active ? Math.max(0, 1 - swipeOffset / 400) : 0,
            }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <div className="absolute inset-0 z-0 overflow-hidden">
              {currentTrack.coverUrl && (
                <img src={resolveUrl(currentTrack.coverUrl)} className="absolute inset-0 w-full h-full object-cover scale-[1.6] blur-[80px] saturate-[1.8] brightness-[1.15] opacity-75 pointer-events-none" alt="" />
              )}
              <div className="absolute inset-0 opacity-40 blur-[120px] pointer-events-none" style={{ backgroundColor: dominantColor }} />
              <div className="absolute inset-0 bg-black/40" />
            </div>
            <div className="relative z-10 flex flex-col h-full px-6">
              <div className="flex justify-center pt-3 pb-1">
                <div className="w-10 h-1 rounded-full bg-white/25" />
              </div>
              <div className="flex items-center justify-between pt-2 pb-1 shrink-0">
                <button onClick={handleClose} className="w-10 h-10 flex items-center justify-center text-white/60 active:scale-90 hover:text-white transition-all">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
                </button>
                <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.25em]">A Reproduzir</span>
                <div className="w-10 h-10" />
              </div>
              <div className="flex-1 flex items-center justify-center py-4 min-h-0">
                <div className="relative w-full aspect-square max-w-[280px]">
                  <div className="absolute inset-2 rounded-[2.5rem] blur-2xl opacity-50" style={{ backgroundColor: dominantColor }} />
                  <div className="relative w-full h-full rounded-[2.5rem] overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
                    {currentTrack.coverUrl ? (
                      <img src={resolveUrl(currentTrack.coverUrl)} className="w-full h-full object-cover" alt="" />
                    ) : (
                      <div className="w-full h-full bg-white/5 flex items-center justify-center">
                        <svg className="w-20 h-20 text-white/30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12 0c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z" /></svg>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 shrink-0 mb-5 px-1">
                <div className="flex-1 min-w-0">
                  <h1 className="text-2xl font-black text-white truncate leading-tight tracking-tight">{currentTrack.title}</h1>
                  <p className="text-sm font-semibold text-white/60 truncate mt-0.5">{currentTrack.artist}</p>
                </div>
                <button onClick={() => accessToken && likeTrack(currentTrack.id, accessToken)} className={`transition-all hover:scale-110 active:scale-95 ${currentTrack.liked ? 'text-[#ef4444]' : 'text-white/40 hover:text-white'}`}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill={currentTrack.liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>
                </button>
              </div>
              <div className="shrink-0 mb-5">
                <div className="relative h-[5px] bg-white/15 rounded-full mb-2">
                  <div className="absolute left-0 h-full rounded-full" style={{ width: `${progressPct}%`, backgroundColor: dominantColor, boxShadow: `0 0 10px ${dominantColor}aa` }} />
                  <input type="range" min={0} max={audioDuration || 1} step={0.1} value={localProgress} onMouseDown={() => setDragging(true)} onMouseUp={() => setDragging(false)} onTouchStart={() => setDragging(true)} onTouchEnd={() => setDragging(false)} onChange={handleSeek} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                </div>
                <div className="flex justify-between text-[11px] font-semibold text-white/40 tracking-wider"><span>{fmtTime(localProgress)}</span><span>{fmtTime(audioDuration)}</span></div>
              </div>
              <div className="flex items-center justify-between shrink-0 mb-5 px-2">
                <button onClick={toggleShuffle} className={`transition-all active:scale-90 ${shuffle ? 'text-white' : 'text-white/30 hover:text-white/60'}`}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" /></svg></button>
                <button onClick={prev} className="text-white/70 hover:text-white active:scale-90 transition-all"><svg width="38" height="38" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" /></svg></button>
                <button onClick={togglePlay} className="w-14 h-14 rounded-full flex items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-2xl border border-white/20" style={{ background: `radial-gradient(circle at 35% 35%, rgba(255,255,255,0.3), ${dominantColor} 60%)`, boxShadow: `0 0 40px ${dominantColor}80` }}>
                  {isPlaying ? <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" className="text-white"><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></svg> : <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" className="text-white ml-1"><path d="M8 5v14l11-7z" /></svg>}
                </button>
                <button onClick={next} className="text-white/70 hover:text-white active:scale-90 transition-all"><svg width="38" height="38" viewBox="0 0 24 24" fill="currentColor"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" /></svg></button>
                <button onClick={cycleRepeat} className={`relative transition-all active:scale-90 ${repeat !== 'none' ? 'text-white' : 'text-white/30 hover:text-white/60'}`}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="m17 2 4 4-4 4" /><path d="M3 11v-1a4 4 0 0 1 4-4h14" /><path d="m7 22-4-4 4-4" /><path d="M21 13v1a4 4 0 0 1-4 4H3" /></svg>
                  {repeat === 'one' && <span className="absolute -top-1 -right-1 text-[8px] font-black bg-white text-black rounded-full w-3.5 h-3.5 flex items-center justify-center">1</span>}
                </button>
              </div>
              <div className="flex items-center gap-3 shrink-0 px-2 mb-8 text-white/30">
                <button onClick={() => setVolume(0)} className="hover:text-white transition-colors"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /></svg></button>
                <div className="relative flex-1 h-[4px] bg-white/15 rounded-full">
                  <div className="absolute left-0 h-full rounded-full bg-white" style={{ width: `${volume * 100}%` }} />
                  <input type="range" min={0} max={1} step={0.01} value={volume} onChange={(e) => setVolume(parseFloat(e.target.value))} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                </div>
                <button onClick={() => setVolume(1)} className="hover:text-white transition-colors"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" /></svg></button>
              </div>
            </div>
          </div>

          {/* ════════════════════════════════════════
              DESKTOP LAYOUT  (≥ md)
          ════════════════════════════════════════ */}
          <div
            className="hidden md:flex w-full h-full items-center justify-center p-6 lg:p-8"
            style={{
              opacity: active ? 1 : 0,
              transform: active ? 'scale(1) translateY(0)' : 'scale(0.97) translateY(16px)',
              transition: 'opacity 400ms ease, transform 400ms cubic-bezier(0.34, 1.2, 0.64, 1)',
            }}
          >
            {/* ── THE LIQUID GLASS SHELL ── */}
            <div
              className="relative w-full h-full max-w-7xl rounded-[2.5rem] overflow-hidden shadow-[0_60px_200px_rgba(0,0,0,0.7)] border border-white/[0.12]"
              style={{
                backdropFilter: 'blur(60px) saturate(160%)',
                WebkitBackdropFilter: 'blur(60px) saturate(160%)',
                background: 'rgba(255,255,255,0.045)',
              }}
            >
              {/* Immersive ambient background */}
              <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden rounded-[2.5rem]">
                {currentTrack.coverUrl && (
                  <img src={resolveUrl(currentTrack.coverUrl)} className="absolute inset-0 w-full h-full object-cover scale-[1.6] blur-[90px] saturate-[2] brightness-[1.1] opacity-30" alt="" />
                )}
                <div className="absolute -top-24 -left-24 w-[500px] h-[500px] rounded-full blur-[150px] opacity-30" style={{ backgroundColor: dominantColor }} />
                <div className="absolute -bottom-24 -right-24 w-[400px] h-[400px] rounded-full blur-[130px] opacity-20" style={{ backgroundColor: dominantColor }} />
                <div className="absolute top-0 left-[15%] right-[15%] h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
              </div>

              {/* Close */}
              <button
                onClick={handleClose}
                className="absolute top-5 right-6 z-50 flex items-center gap-2 px-4 py-2 rounded-full border border-white/20 text-white/70 hover:text-white transition-all cursor-pointer hover:scale-105 active:scale-95"
                style={{ backdropFilter: 'blur(20px)', background: 'rgba(255,255,255,0.08)' }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="4 14 10 14 10 20" /><polyline points="20 10 14 10 14 4" /><line x1="14" y1="10" x2="21" y2="3" /><line x1="3" y1="21" x2="10" y2="14" /></svg>
                <span className="text-xs font-bold">Minimizar</span>
              </button>

              {/* ── MAIN BODY: 2 Columns ── */}
              <div className="relative z-10 flex h-full">

                {/* ═══ LEFT COLUMN: Album Art + Controls ═══ */}
                <div className="w-[42%] lg:w-[40%] flex flex-col items-center justify-center gap-4 lg:gap-5 px-8 lg:px-12 py-10 shrink-0">

                  {/* Album Cover */}
                  <div className="relative w-full max-w-[240px] lg:max-w-[290px] xl:max-w-[320px] aspect-square">
                    <div className="absolute inset-[-8%] rounded-[2.5rem] blur-[50px] opacity-[0.45] pointer-events-none" style={{ backgroundColor: dominantColor }} />
                    <div
                      className="relative w-full h-full rounded-[2rem] overflow-hidden border border-white/10 shadow-[0_30px_80px_rgba(0,0,0,0.6)]"
                      style={{ transform: isPlaying ? 'scale(1)' : 'scale(0.97)', transition: 'transform 600ms cubic-bezier(0.34, 1.2, 0.64, 1)' }}
                    >
                      {currentTrack.coverUrl ? (
                        <img src={resolveUrl(currentTrack.coverUrl)} className="w-full h-full object-cover" alt="" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-white/[0.04]">
                          <svg className="w-20 h-20 text-white/20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2"><path strokeLinecap="round" strokeLinejoin="round" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12 0c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z" /></svg>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Track Info */}
                  <div className="w-full flex items-center justify-between gap-3 max-w-[240px] lg:max-w-[290px] xl:max-w-[320px]">
                    <div className="flex-1 min-w-0">
                      <h2 className="text-lg lg:text-xl font-black text-white truncate leading-tight tracking-tight">{currentTrack.title}</h2>
                      <p className="text-sm font-semibold text-white/50 truncate mt-0.5">{currentTrack.artist}</p>
                    </div>
                    <button onClick={() => accessToken && likeTrack(currentTrack.id, accessToken)} className={`shrink-0 transition-all hover:scale-110 active:scale-95 ${currentTrack.liked ? 'text-[#ef4444]' : 'text-white/30 hover:text-white/70'}`}>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill={currentTrack.liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>
                    </button>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full max-w-[240px] lg:max-w-[290px] xl:max-w-[320px]">
                    <div className="relative h-[4px] rounded-full overflow-hidden cursor-pointer group" style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}>
                      <div className="absolute left-0 top-0 h-full rounded-full" style={{ width: `${progressPct}%`, backgroundColor: dominantColor, boxShadow: `0 0 12px ${dominantColor}cc` }} />
                      <div className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white shadow-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" style={{ left: `calc(${progressPct}% - 6px)` }} />
                      <input type="range" min={0} max={audioDuration || 1} step={0.1} value={localProgress} onMouseDown={() => setDragging(true)} onMouseUp={() => setDragging(false)} onChange={handleSeek} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                    </div>
                    <div className="flex justify-between mt-1.5 text-[10px] font-mono font-semibold text-white/35 tracking-wider">
                      <span>{fmtTime(localProgress)}</span>
                      <span>{fmtTime(audioDuration || totalDur)}</span>
                    </div>
                  </div>

                  {/* Playback Controls — compact */}
                  <div className="flex items-center gap-4 lg:gap-5">
                    <button onClick={toggleShuffle} className={`relative transition-all hover:scale-110 active:scale-90 ${shuffle ? 'text-white' : 'text-white/25 hover:text-white/60'}`} title={shuffle ? 'Aleatório: Ativado' : 'Aleatório: Desativado'}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" /></svg>
                      {shuffle && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full" style={{ backgroundColor: dominantColor }} />}
                    </button>
                    <button onClick={prev} className="text-white/60 hover:text-white active:scale-90 transition-all" title="Anterior">
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" /></svg>
                    </button>
                    {/* Play / Pause — luminous glass */}
                    <button onClick={togglePlay}
                      className="w-12 h-12 lg:w-13 lg:h-13 rounded-full flex items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-2xl border border-white/20"
                      style={{ background: `radial-gradient(circle at 35% 35%, rgba(255,255,255,0.3), ${dominantColor} 60%)`, boxShadow: `0 0 40px ${dominantColor}66, 0 6px 24px rgba(0,0,0,0.4)` }}
                      title={isPlaying ? 'Pausar' : 'Reproduzir'}
                    >
                      {isPlaying ? (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="text-white"><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></svg>
                      ) : (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="text-white ml-0.5"><path d="M8 5v14l11-7z" /></svg>
                      )}
                    </button>
                    <button onClick={next} className="text-white/60 hover:text-white active:scale-90 transition-all" title="Próxima">
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" /></svg>
                    </button>
                    <button onClick={cycleRepeat} className={`relative transition-all hover:scale-110 active:scale-90 ${repeat !== 'none' ? 'text-white' : 'text-white/25 hover:text-white/60'}`} title={repeat === 'one' ? 'Repetir Faixa' : repeat === 'all' ? 'Repetir Fila' : 'Sequencial'}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="m17 2 4 4-4 4" /><path d="M3 11v-1a4 4 0 0 1 4-4h14" /><path d="m7 22-4-4 4-4" /><path d="M21 13v1a4 4 0 0 1-4 4H3" /></svg>
                      {repeat === 'one' && <span className="absolute -top-1.5 -right-1.5 text-[8px] font-black bg-white text-black rounded-full w-3.5 h-3.5 flex items-center justify-center">1</span>}
                      {repeat !== 'none' && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full" style={{ backgroundColor: dominantColor }} />}
                    </button>
                  </div>

                  {/* Volume */}
                  <div className="flex items-center gap-3 w-full max-w-[240px] lg:max-w-[290px] xl:max-w-[320px] text-white/30">
                    <button onClick={() => setVolume(volume > 0 ? 0 : 0.8)} className="hover:text-white transition-colors shrink-0">
                      {volume === 0
                        ? <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" /></svg>
                        : <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /></svg>
                      }
                    </button>
                    <div className="relative flex-1 h-[3px] rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}>
                      <div className="absolute left-0 h-full rounded-full bg-white/70" style={{ width: `${volume * 100}%` }} />
                      <input type="range" min={0} max={1} step={0.01} value={volume} onChange={(e) => setVolume(parseFloat(e.target.value))} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                    </div>
                    <button onClick={() => setVolume(1)} className="hover:text-white transition-colors shrink-0">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" /></svg>
                    </button>
                  </div>
                </div>

                {/* ═══ RIGHT COLUMN: Lyrics / Queue ═══ */}
                <div className="flex-1 flex flex-col py-10 pr-10 lg:pr-12 pl-5 lg:pl-7 overflow-hidden">

                  {/* Tabs */}
                  <div className="flex items-center justify-between mb-5 shrink-0">
                    <div className="flex items-center gap-1 p-1 rounded-full" style={{ background: 'rgba(255,255,255,0.06)', backdropFilter: 'blur(12px)' }}>
                      <button onClick={() => setShowLyrics(false)} className={`px-4 py-1.5 rounded-full text-xs font-black transition-all ${!showLyrics ? 'bg-white/15 text-white shadow-sm' : 'text-white/40 hover:text-white/70'}`}>A Seguir</button>
                      <button onClick={() => setShowLyrics(true)} className={`px-4 py-1.5 rounded-full text-xs font-black transition-all ${showLyrics ? 'bg-white/15 text-white shadow-sm' : 'text-white/40 hover:text-white/70'}`}>Letra</button>
                    </div>
                    {/* Queue actions */}
                    {!showLyrics && (
                      <div className="flex items-center gap-2">
                        {upNext.length > 0 && (
                          <button onClick={() => clearQueue()} className="text-[10px] font-bold text-white/25 hover:text-white/60 uppercase tracking-widest transition-colors px-2 py-1 rounded-lg hover:bg-white/5" title="Limpar fila">
                            Limpar
                          </button>
                        )}
                        <button
                          onClick={() => setShowAddSearch(!showAddSearch)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black transition-all border ${showAddSearch ? 'bg-white/15 text-white border-white/20' : 'text-white/50 hover:text-white border-white/10 hover:border-white/20 hover:bg-white/[0.06]'}`}
                          title="Adicionar músicas à fila"
                        >
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                          Adicionar
                        </button>
                      </div>
                    )}
                  </div>

                  {/* ── Add to Queue Search ── */}
                  {!showLyrics && showAddSearch && (
                    <div className="shrink-0 mb-4">
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/35">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
                        </span>
                        <input
                          autoFocus
                          type="text"
                          placeholder="Buscar músicas para adicionar..."
                          value={queueSearch}
                          onChange={e => setQueueSearch(e.target.value)}
                          className="w-full pl-9 pr-4 py-2.5 rounded-2xl text-xs font-semibold text-white placeholder-white/30 outline-none border border-white/10 focus:border-white/25 transition-colors"
                          style={{ background: 'rgba(255,255,255,0.07)', backdropFilter: 'blur(12px)' }}
                        />
                        {queueSearch && (
                          <button onClick={() => setQueueSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/35 hover:text-white">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                          </button>
                        )}
                      </div>
                      {/* Results */}
                      {searchSuggestions.length > 0 && (
                        <div className="mt-2 rounded-2xl overflow-hidden border border-white/[0.08]" style={{ background: 'rgba(0,0,0,0.25)', backdropFilter: 'blur(20px)' }}>
                          {searchSuggestions.map(t => (
                            <button
                              key={t.id}
                              onClick={() => { addToQueue(t); setQueueSearch(''); }}
                              className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-white/[0.06] transition-colors text-left border-b border-white/[0.05] last:border-0"
                            >
                              <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 bg-white/5">
                                {t.coverUrl ? <img src={resolveUrl(t.coverUrl)} className="w-full h-full object-cover" alt="" /> : <div className="w-full h-full flex items-center justify-center"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-white/25"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg></div>}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-bold text-white/85 truncate">{t.title}</p>
                                <p className="text-[10px] text-white/35 truncate">{t.artist}</p>
                              </div>
                              <span className="text-white/30 shrink-0">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {queueSearch.trim().length > 1 && searchSuggestions.length === 0 && (
                        <p className="text-[11px] text-white/25 text-center mt-3 font-medium">Nenhum resultado encontrado</p>
                      )}
                    </div>
                  )}

                  {/* ── LYRICS ── */}
                  {showLyrics && (
                    <div className="flex-1 overflow-hidden relative">
                      {currentTrack.lyrics && currentTrack.lyrics.length > 0 ? (
                        <>
                          <div className="absolute top-0 left-0 right-0 h-16 bg-gradient-to-b from-black/20 to-transparent z-10 pointer-events-none" />
                          <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-black/20 to-transparent z-10 pointer-events-none" />
                          <div className="flex flex-col gap-5 w-full transition-all duration-700 absolute" style={{ top: `calc(35% - ${Math.max(0, currentLyricIndex) * 56}px)` }}>
                            {currentTrack.lyrics.map((lyric, i) => (
                              <p key={i}
                                className={`text-xl lg:text-2xl font-black tracking-tight leading-snug transition-all duration-500 cursor-pointer ${i === currentLyricIndex ? 'text-white scale-100' : i < currentLyricIndex ? 'text-white/20 scale-[0.95]' : 'text-white/[0.07] scale-[0.93]'}`}
                                onClick={() => { seek(lyric.time); if (audioRef.current) audioRef.current.currentTime = lyric.time; }}
                              >{lyric.text}</p>
                            ))}
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col items-center justify-center h-full gap-3">
                          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-white/10"><path strokeLinecap="round" strokeLinejoin="round" d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
                          <p className="text-white/15 text-sm font-bold italic">Sem letra para esta faixa</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ── UP NEXT / QUEUE with Drag & Drop ── */}
                  {!showLyrics && (
                    <div className="flex-1 flex flex-col gap-1 overflow-y-auto custom-scrollbar pr-1 min-h-0">

                      {/* Currently playing */}
                      <div className="flex items-center gap-3 p-3 rounded-2xl mb-2 shrink-0" style={{ background: 'rgba(255,255,255,0.05)', backdropFilter: 'blur(12px)' }}>
                        <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 border border-white/10">
                          {currentTrack.coverUrl ? <img src={resolveUrl(currentTrack.coverUrl)} className="w-full h-full object-cover" alt="" /> : <div className="w-full h-full flex items-center justify-center bg-white/5"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-white/30"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg></div>}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-black text-white truncate">{currentTrack.title}</p>
                          <p className="text-[10px] text-white/40 truncate mt-0.5">{currentTrack.artist}</p>
                        </div>
                        {/* Animated waveform bars */}
                        {isPlaying ? (
                          <div className="flex items-end gap-[2px] h-4 shrink-0">
                            {[1, 2, 3, 4].map(b => (
                              <div key={b} className="w-[3px] rounded-full" style={{ backgroundColor: dominantColor, animation: `waveBar ${0.4 + b * 0.1}s ease-in-out infinite alternate`, height: `${[60, 100, 80, 50][b - 1]}%` }} />
                            ))}
                          </div>
                        ) : (
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" className="text-white/25 shrink-0"><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></svg>
                        )}
                      </div>

                      {/* Queue header */}
                      {upNext.length > 0 && (
                        <p className="text-[10px] font-black uppercase tracking-widest text-white/25 px-1 mb-1 shrink-0">
                          A Seguir · {upNext.length} {upNext.length === 1 ? 'faixa' : 'faixas'}
                          <span className="text-white/15 font-semibold normal-case tracking-normal ml-2">arrastar para reordenar</span>
                        </p>
                      )}

                      {/* Draggable queue items */}
                      {upNext.length === 0 && !showAddSearch ? (
                        <div className="flex flex-col items-center justify-center flex-1 gap-3 py-10">
                          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-white/10"><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></svg>
                          <p className="text-white/15 text-xs font-bold italic">Fila vazia</p>
                          <button onClick={() => setShowAddSearch(true)} className="flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold text-white/50 hover:text-white border border-white/10 hover:border-white/20 hover:bg-white/[0.05] transition-all">
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                            Adicionar músicas
                          </button>
                        </div>
                      ) : (
                        upNext.map((t, i) => {
                          const absoluteIndex = queueIndex + 1 + i;
                          const isDragOver = dragOverIndex === absoluteIndex;
                          return (
                            <div
                              key={`${t.id}-${absoluteIndex}`}
                              draggable
                              onDragStart={(e) => handleDragStart(e, absoluteIndex)}
                              onDragOver={(e) => handleDragOver(e, absoluteIndex)}
                              onDrop={(e) => handleDrop(e, absoluteIndex)}
                              onDragEnd={handleDragEnd}
                              className={`flex items-center gap-3 px-2 py-2 rounded-xl transition-all cursor-grab active:cursor-grabbing group select-none ${isDragOver ? 'bg-white/[0.1] scale-[0.99]' : 'hover:bg-white/[0.05]'}`}
                              style={{ borderTop: isDragOver ? `2px solid ${dominantColor}` : '2px solid transparent' }}
                            >
                              {/* Drag handle */}
                              <div className="text-white/15 group-hover:text-white/40 transition-colors shrink-0 cursor-grab">
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.5" /><circle cx="15" cy="6" r="1.5" /><circle cx="9" cy="12" r="1.5" /><circle cx="15" cy="12" r="1.5" /><circle cx="9" cy="18" r="1.5" /><circle cx="15" cy="18" r="1.5" /></svg>
                              </div>
                              <span className="text-[9px] font-mono text-white/15 w-3 shrink-0 text-right">{i + 1}</span>
                              {/* Cover */}
                              <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 border border-white/[0.07]">
                                {t.coverUrl ? <img src={resolveUrl(t.coverUrl)} className="w-full h-full object-cover" alt="" /> : <div className="w-full h-full flex items-center justify-center bg-white/5"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-white/25"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg></div>}
                              </div>
                              {/* Info */}
                              <div className="flex-1 min-w-0" onClick={() => useMusicStore.getState().playTrack(t)}>
                                <p className="text-xs font-bold text-white/80 group-hover:text-white truncate transition-colors cursor-pointer">{t.title}</p>
                                <p className="text-[10px] text-white/35 truncate">{t.artist}</p>
                              </div>
                              {/* Duration */}
                              {t.duration && <span className="text-[10px] font-mono text-white/20 shrink-0">{fmtTime(t.duration)}</span>}
                              {/* Remove */}
                              <button
                                onClick={() => removeFromQueue(absoluteIndex)}
                                className="w-6 h-6 rounded-full flex items-center justify-center text-white/0 group-hover:text-white/40 hover:!text-white/80 hover:bg-white/10 transition-all shrink-0"
                                title="Remover da fila"
                              >
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <style>{`
            @keyframes waveBar {
              from { transform: scaleY(0.3); }
              to   { transform: scaleY(1); }
            }
          `}</style>
        </div>
      )}
    </>
  );
}
