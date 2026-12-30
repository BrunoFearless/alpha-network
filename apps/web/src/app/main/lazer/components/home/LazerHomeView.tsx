'use client';

import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { Avatar } from '@/components/ui';
import { DisplayName } from '@/components/ui/DisplayName';
import { LazerUserProfile } from '../profile/types';
import { ThemeBg } from '../profile/ThemeBg';
import { useLazerStore } from '@/store/lazer.store';
import { useAuthStore } from '@/store/auth.store';
import { useMusicStore, Track } from '@/store/music.store';
import { resolveUrl } from '@/lib/api';
import { formatTimeAgo } from '@/lib/format';
import { EmojiRenderer } from '@/components/ui/EmojiRenderer';
import { EmojiPicker } from '@/components/community/EmojiPicker';
import { TropesModal } from '../modals/TropesModal';
import { AdvancedPostModal } from '../modals/AdvancedPostModal';
import { AestheticCaptureModal } from '../modals/AestheticCaptureModal';
import { YoutubeEmbed, extractYoutubeId } from '@/components/ui/YoutubeEmbed';
import { MangaBurstCanvas, ElementalPicker, ElementalType, ELEMENTAL_REACTIONS } from '@/components/ui/MangaBurstVFX';
import { PostFrameRenderer, parsePostMetadata } from './PostFrameStyles';
import { DiscussionThreadModal } from '../community/DiscussionThreadModal';

// ─── Icons ───────────────────────────────────────────────────────────────────
const IconComment = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>;
const IconRepost = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="17 1 21 5 17 9" /><path d="M3 11V9a4 4 0 0 1 4-4h14" /><polyline points="7 23 3 19 7 15" /><path d="M21 13v2a4 4 0 0 1-4 4H3" /></svg>;
const IconHeart = ({ filled, size = 16 }: { filled?: boolean; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>;
const IconShare = ({ size = 16 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" /></svg>;
const IconDots = ({ size = 18 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" /></svg>;
const IconImage = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>;
const IconSparkle = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z" /></svg>;
const IconTag = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><line x1="7" y1="7" x2="7.01" y2="7" /></svg>;
const IconAddUser = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="4" /><line x1="20" y1="8" x2="20" y2="14" /><line x1="23" y1="11" x2="17" y2="11" /></svg>;
const IconUserCheck = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="4" /><polyline points="17 11 19 13 23 9" /></svg>;
const IconVerified = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="#7c4dff"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>;
const IconEmoji = ({ size = 18 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><line x1="9" y1="9" x2="9.01" y2="9" /><line x1="15" y1="9" x2="15.01" y2="9" /></svg>;
const IconEdit = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>;
const IconPin = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="17" x2="12" y2="22" /><path d="M5 10.5C5 7 8.134 4 12 4s7 3 7 6.5c0 2-1.2 3.8-3 5l-4 2.5-4-2.5c-1.8-1.2-3-3-3-5z" /><circle cx="12" cy="10" r="2" /></svg>;
const IconUnpin = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="2" y1="2" x2="22" y2="22" /><line x1="12" y1="17" x2="12" y2="22" /><path d="M7.3 7.3A7 7 0 0 0 5 10.5c0 2 1.2 3.8 3 5l.5.3" /></svg>;

const resolveLazerMediaUrl = (url?: string) => resolveUrl(url);
const IconTrash = ({ size = 15 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>;
const IconEyeOff = ({ size = 15 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 19c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>;
const IconReply = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 17 4 12 9 7" /><path d="M20 18v-2a4 4 0 0 0-4-4H4" /></svg>;
const IconClose = ({ size = 16 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>;
const IconUserX = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="4" /><line x1="18" y1="8" x2="23" y2="13" /><line x1="23" y1="8" x2="18" y2="13" /></svg>;
const IconClock = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>;
const IconFlame = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" /></svg>;
const IconUsers = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
const IconTv = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="7" width="20" height="15" rx="2" /><polyline points="17 2 12 7 7 2" /></svg>;
const IconMessageSquare = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>;
const IconHash = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="4" y1="9" x2="20" y2="9" /><line x1="4" y1="15" x2="20" y2="15" /><line x1="10" y1="3" x2="8" y2="21" /><line x1="16" y1="3" x2="14" y2="21" /></svg>;
const IconPlay = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>;
const IconPause = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></svg>;
const IconForward10 = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5V3l4 4-4 4V9c-3.3 0-6 2.7-6 6s2.7 6 6 6 6-2.7 6-6" /><path d="M12 13v4" /><path d="M15 13v4" /></svg>;
const IconBackward10 = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5V3l-4 4 4 4V9c3.3 0 6 2.7 6 6s-2.7 6-6 6-6-2.7-6-6" /><path d="M12 13v4" /><path d="M9 13v4" /></svg>;
const IconVolume = ({ level }: { level: number }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 5L6 9H2v6h4l5 4V5z" />
    {level > 0 && <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />}
    {level > 0.5 && <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />}
    {level === 0 && (
      <>
        <line x1="23" y1="9" x2="17" y2="15" />
        <line x1="17" y1="9" x2="23" y2="15" />
      </>
    )}
  </svg>
);
const IconExpand = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h6v6" /><path d="M9 21H3v-6" /><path d="M21 3l-7 7" /><path d="M3 21l7-7" /></svg>;
const IconCamera = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
    <circle cx="12" cy="13" r="4" />
  </svg>
);
const IconFork = ({ size = 16, style, className }: { size?: number; style?: React.CSSProperties; className?: string }) => (
  <svg width={size} height={size} style={style} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M6 15V9a6 6 0 0 0 6 6h3"/><line x1="18" y1="9" x2="18" y2="15"/>
  </svg>
);

// ─── Modern Video Player ──────────────────────────────────────────────────────
function ModernVideoPlayer({ src, className, onClick, autoPlay = true, loop = true, accentColor = '#7c4dff', showControlsEnabled = true, initialMuted = true, objectFit = 'contain' }: any) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(autoPlay);
  const [progress, setProgress] = useState(0);
  const [volume, setVolume] = useState(1);
  const [showControls, setShowControls] = useState(false);
  const [isMuted, setIsMuted] = useState(initialMuted);
  const [isIntersecting, setIsIntersecting] = useState(false);
  const controlsTimeout = useRef<any>(null);

  // Sync isMuted with initialMuted on mount/prop change
  useEffect(() => {
    setIsMuted(initialMuted);
  }, [initialMuted]);

  // Auto-play/pause based on viewport visibility
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsIntersecting(entry.isIntersecting);
      },
      { threshold: 0.2, rootMargin: '100px' }
    );

    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!videoRef.current) return;
    if (isIntersecting) {
      // Re-assign src if it was cleared by optimization
      if (!videoRef.current.src || videoRef.current.src === window.location.href) {
        videoRef.current.src = src;
        videoRef.current.load();
      }
      if (playing) videoRef.current.play().catch(() => { });
    } else {
      videoRef.current.pause();
      // Optimization: Force browser to stop buffering when not visible
      // This is crucial for long feeds with many heavy videos
      videoRef.current.removeAttribute('src');
      videoRef.current.load();
    }
  }, [isIntersecting, playing, src]);

  const handleMouseMove = () => {
    if (!showControlsEnabled) return;
    setShowControls(true);
    if (controlsTimeout.current) clearTimeout(controlsTimeout.current);
    controlsTimeout.current = setTimeout(() => setShowControls(false), 3000);
  };

  const togglePlay = (e: any) => {
    e.stopPropagation();
    if (videoRef.current) {
      if (playing) {
        videoRef.current.pause();
        setPlaying(false);
      } else {
        videoRef.current.play().catch(() => { });
        setPlaying(true);
      }
    }
  };

  const skip = (seconds: number, e: any) => {
    e.stopPropagation();
    if (videoRef.current) videoRef.current.currentTime += seconds;
    setShowControls(true);
  };

  const handleProgress = () => {
    if (videoRef.current) {
      const p = (videoRef.current.currentTime / videoRef.current.duration) * 100;
      setProgress(p);
    }
  };

  const onSeek = (e: any) => {
    e.stopPropagation();
    const pos = e.target.value;
    if (videoRef.current) {
      videoRef.current.currentTime = (pos / 100) * videoRef.current.duration;
      setProgress(pos);
    }
  };

  const IconLargePlay = () => (
    <svg width="64" height="64" viewBox="0 0 24 24" fill="currentColor" className="">
      <path d="M8 5v14l11-7z" />
    </svg>
  );

  const IconLargePause = () => (
    <svg width="64" height="64" viewBox="0 0 24 24" fill="currentColor" className="">
      <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
    </svg>
  );

  return (
    <div ref={containerRef} className={`relative group ${className} overflow-hidden bg-black cursor-pointer`}
      onClick={(e) => {
        if (!showControlsEnabled) onClick?.();
        else togglePlay(e);
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setShowControls(false)}>
      <video
        ref={videoRef}
        src={isIntersecting ? src : undefined}
        loop={loop}
        muted={isMuted}
        playsInline
        preload="metadata"
        onTimeUpdate={handleProgress}
        className={`w-full h-full ${objectFit === 'cover' ? 'object-cover' : 'object-contain'}`}
      />

      {/* Central Controls Overlay */}
      {showControlsEnabled && (
        <div className={`absolute inset-0 flex items-center justify-center transition-all duration-300 ${showControls ? 'opacity-100 scale-100' : 'opacity-0 scale-110 pointer-events-none'}`}>
          <div className="flex items-center gap-16 px-12 py-8 bg-transparent">
            <button onClick={(e) => skip(-10, e)} className="bg-transparent border-none text-white cursor-pointer opacity-70 hover:opacity-100 hover:scale-125 transition-all">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5V3l-4 4 4 4V9c3.3 0 6 2.7 6 6s-2.7 6-6 6-6-2.7-6-6" /><path d="M12 13v4" /><path d="M9 13v4" /></svg>
            </button>
            <div className="text-white flex items-center justify-center pointer-events-none transition-all">
              {playing ? <IconLargePause /> : <IconLargePlay />}
            </div>
            <button onClick={(e) => skip(10, e)} className="bg-transparent border-none text-white cursor-pointer opacity-70 hover:opacity-100 hover:scale-125 transition-all">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5V3l4 4-4 4V9c-3.3 0-6 2.7-6 6s2.7 6 6 6 6-2.7 6-6" /><path d="M12 13v4" /><path d="M15 13v4" /></svg>
            </button>
          </div>
        </div>
      )}

      {/* Bottom Controls Panel */}
      {showControlsEnabled && (
        <div className={`absolute bottom-0 left-0 right-0 p-6 pt-10 transition-all duration-300 bg-gradient-to-t from-black/80 via-black/40 to-transparent ${showControls ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0 pointer-events-none'}`}>
          <div className="relative w-full h-1 group/progress mb-4" onClick={e => e.stopPropagation()}>
            <input type="range" min="0" max="100" value={progress} onChange={onSeek}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
            <div className="absolute inset-0 bg-white/20 rounded-full overflow-hidden">
              <div className="h-full transition-all duration-100" style={{ width: `${progress}%`, background: accentColor }} />
            </div>
          </div>

          <div className="flex items-center justify-between" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-6">
              <button onClick={togglePlay} className="bg-transparent border-none text-white cursor-pointer hover:scale-110 transition-transform">
                {playing ? <IconPause /> : <IconPlay />}
              </button>
              <div className="flex items-center gap-3 group/volume">
                <button onClick={(e) => { e.stopPropagation(); setIsMuted(!isMuted); }} className="bg-transparent border-none text-white cursor-pointer"><IconVolume level={isMuted ? 0 : volume} /></button>
                <input type="range" min="0" max="1" step="0.1" value={isMuted ? 0 : volume} onChange={(e) => setVolume(parseFloat(e.target.value))}
                  className="w-0 group-hover/volume:w-24 transition-all duration-300 h-1 accent-white" />
              </div>
            </div>
            <button onClick={onClick} className="bg-transparent border-none text-white cursor-pointer hover:scale-110 transition-transform"><IconExpand /></button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Community Preview Card ──────────────────────────────────────────────────
function CommunityPreviewCard({ community, onClick, c, isLight, borderCol, cardBg, textPrimary, textSecondary }: any) {
  const icon = community.iconUrl;
  const banner = community.bannerUrl;

  return (
    <div onClick={onClick} className="group cursor-pointer rounded-[24px] overflow-hidden border border-white/10 hover:border-white/25 transition-all hover:scale-[1.02] bg-white/[0.03] hover:bg-white/[0.06] backdrop-blur-xl shadow-lg">
      <div className="h-20 relative bg-cover bg-center overflow-hidden" style={{ backgroundImage: banner ? `url(${banner})` : `linear-gradient(135deg, ${c}dd, ${c}44)` }}>
        {banner?.match(/\.(mp4|webm|mov)(\?|$)/i) && <video src={banner} autoPlay muted loop playsInline className="absolute inset-0 w-full h-full object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent group-hover:opacity-75 transition-opacity" />
      </div>
      <div className="px-4 pb-4 pt-10 relative">
        <div className="absolute -top-7 left-4">
          <div className="w-14 h-14 rounded-2xl border-2 border-white/30 overflow-hidden bg-cover bg-center shadow-md bg-white/10 backdrop-blur-md"
            style={{ backgroundColor: icon ? 'transparent' : c, backgroundImage: icon ? `url(${icon})` : 'none' }}>
            {!icon && <span className="flex items-center justify-center h-full text-2xl">🌐</span>}
            {icon?.match(/\.(mp4|webm|mov)(\?|$)/i) && <video src={icon} autoPlay muted loop playsInline className="w-full h-full object-cover" />}
          </div>
        </div>
        <div className="flex flex-col">
          <h4 className="font-black text-sm uppercase tracking-tight truncate text-white group-hover:text-emerald-300 transition-colors">{community.name}</h4>
          <div className="flex items-center gap-3 mt-1.5 ">
            <div className="flex items-center gap-1 font-bold text-[10px] uppercase tracking-wider" style={{ color: c }}>
              <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: c }} />
              {community.onlineCount ?? 0} online
            </div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-white/50">
              {community.membersCount?.toLocaleString() ?? 0} membros
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const PREMIUM_FONTS = [
  { id: 'default', label: 'Default', family: "'Nunito', sans-serif" },
  { id: 'serif', label: 'Serif', family: "'Playfair Display', serif" },
  { id: 'mono', label: 'Mono', family: "'Fira Code', monospace" },
  { id: 'display', label: 'Display', family: "'Outfit', sans-serif" },
  { id: 'elegant', label: 'Elegant', family: "'Libre Baskerville', serif" },
];

const PREMIUM_COLORS = [
  { id: 'L-green', value: '#A5E600', label: 'Green' },
  { id: 'pink', value: '#ff9ef0', label: 'Neon' },
  { id: 'gold', value: '#ffeb3b', label: 'Gold' },
  { id: 'blue', value: '#22d3ee', label: 'Alpha' },
  { id: 'green', value: '#86efac', label: 'Green' },
  { id: 'orange', value: '#ffb07c', label: 'Flame' },
  { id: 'red', value: "#ef4444", label: 'Red' },
];

// parsePostMetadata is imported from PostFrameStyles.tsx

function PostBgmBadge({ bgm, accentColor, isLight }: { bgm: { id: string; title: string; artist: string }; accentColor: string; isLight: boolean }) {
  const { currentTrack, isPlaying, playTrack, togglePlay, tracks } = useMusicStore();
  const isThisPlaying = isPlaying && currentTrack?.id === bgm.id;

  const handlePlayToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (currentTrack?.id === bgm.id) {
      togglePlay();
    } else {
      const existing = tracks.find(t => t.id === bgm.id);
      if (existing) {
        playTrack(existing);
      } else {
        playTrack({
          id: bgm.id,
          title: bgm.title,
          artist: bgm.artist,
          duration: 180,
          audioUrl: '',
          plays: 0,
          liked: false,
          likesCount: 0,
          authorId: '',
        });
      }
    }
  };

  return (
    <div
      onClick={handlePlayToggle}
      className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full border cursor-pointer select-none transition-all duration-300 hover:scale-[1.03] active:scale-95 group mb-3 backdrop-blur-md"
      style={{
        background: isThisPlaying ? `${accentColor}20` : (isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)'),
        borderColor: isThisPlaying ? `${accentColor}70` : (isLight ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.1)'),
        boxShadow: isThisPlaying ? `0 4px 20px ${accentColor}30` : 'none',
      }}
    >
      {/* Vinyl record spinning */}
      <div
        className={`w-6 h-6 rounded-full bg-neutral-900 border border-white/20 flex items-center justify-center shrink-0 shadow-inner ${isThisPlaying ? 'animate-spin' : ''}`}
        style={{ animationDuration: '3s' }}
      >
        <div className="w-2 h-2 rounded-full" style={{ background: accentColor }} />
      </div>

      {/* Track details */}
      <div className="flex flex-col min-w-0 pr-1">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-black truncate max-w-[140px] md:max-w-[200px]" style={{ color: isThisPlaying ? accentColor : undefined }}>
            {bgm.title}
          </span>
          <span className="text-[9px] font-bold opacity-50 uppercase tracking-widest truncate max-w-[90px]">
            {bgm.artist}
          </span>
        </div>
      </div>

      {/* Soundwave equalizer */}
      <div className="flex items-end gap-[2px] h-3 px-1">
        <span
          className="w-[2px] rounded-full transition-all"
          style={{
            height: isThisPlaying ? '100%' : '30%',
            background: accentColor,
            animation: isThisPlaying ? 'bgm-bar-1 0.6s infinite ease-in-out alternate' : 'none',
          }}
        />
        <span
          className="w-[2px] rounded-full transition-all"
          style={{
            height: isThisPlaying ? '60%' : '40%',
            background: accentColor,
            animation: isThisPlaying ? 'bgm-bar-2 0.7s infinite ease-in-out alternate' : 'none',
          }}
        />
        <span
          className="w-[2px] rounded-full transition-all"
          style={{
            height: isThisPlaying ? '90%' : '25%',
            background: accentColor,
            animation: isThisPlaying ? 'bgm-bar-3 0.5s infinite ease-in-out alternate' : 'none',
          }}
        />
      </div>

      {/* Play/Pause icon button */}
      <div
        className="w-5 h-5 rounded-full flex items-center justify-center text-white shrink-0 transition-transform group-hover:scale-110 shadow-sm"
        style={{ background: accentColor }}
      >
        {isThisPlaying ? (
          <svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></svg>
        ) : (
          <svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor" className="translate-x-[0.5px]"><polygon points="5 3 19 12 5 21 5 3" /></svg>
        )}
      </div>
    </div>
  );
}

// formatContent replaced by PostFrameRenderer (imported from PostFrameStyles.tsx)

// ─── Helper: get author info from post ───────────────────────────────────────
function getAuthorInfo(post: any, authUser: any, myProfile: any) {
  const isOwn = post.authorId === authUser?.id;
  // Always prefer the embedded author.profile from the API
  const apiProfile = post.author?.profile;
  if (apiProfile) {
    return {
      name: apiProfile.displayName || apiProfile.username || 'Utilizador',
      handle: `@${apiProfile.username || 'user'}`,
      avatar: apiProfile.avatarUrl || null,
      profile: apiProfile,
    };
  }
  // Fallback: if it's own post, use local auth state
  if (isOwn && myProfile) {
    return {
      name: myProfile.displayName || myProfile.username || 'Eu',
      handle: `@${myProfile.username || 'user'}`,
      avatar: myProfile.avatarUrl || null,
      profile: myProfile,
    };
  }
  return {
    name: 'Utilizador',
    handle: '@user',
    avatar: null,
    profile: null,
  };
}

// ─── Comment Item ─────────────────────────────────────────────────────────────
function CommentItem({
  cm, allComments, postId, postAuthorId, authUser, myProfile, isLight, c,
  textPrimary, textSecondary, borderCol, cardBg,
  hiddenComments, setHiddenComments, onReply, nested = false
}: {
  cm: any; allComments: any[]; postId: string; postAuthorId: string;
  authUser: any; myProfile: any; isLight: boolean; c: string;
  textPrimary: string; textSecondary: string; borderCol: string; cardBg: string;
  hiddenComments: Set<string>; setHiddenComments: (v: Set<string>) => void;
  onReply: (cm: any) => void; nested?: boolean;
}) {
  const { deleteComment, toggleCommentReaction } = useLazerStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [hovered, setHovered] = useState(false);

  if (hiddenComments.has(cm.id)) return null;

  const replies = allComments.filter(r => r.parentId === cm.id);
  const isAuthor = cm.authorId === authUser?.id;
  const isPostOwner = postAuthorId === authUser?.id;
  const canDelete = isAuthor || isPostOwner;

  // Get comment author info
  const commentProfile = cm.author?.profile;
  const authorName = commentProfile?.displayName || commentProfile?.username || 'Utilizador';
  const authorAvatar = commentProfile?.avatarUrl || null;

  const bubbleBg = isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.06)';
  const menuBg = isLight ? 'rgba(255,255,255,0.95)' : 'rgba(14,14,20,0.97)';

  return (
    <div className={`flex flex-col ${nested ? 'ml-9 mt-1' : 'mt-3'} relative`}>
      {nested && <div className="absolute -left-5 top-0 bottom-4 w-px opacity-20" style={{ background: isLight ? '#000' : '#fff' }} />}
      {nested && <div className="absolute -left-5 top-3 h-px w-5 opacity-20" style={{ background: isLight ? '#000' : '#fff' }} />}

      <div className="flex gap-2.5 items-start relative group/comment"
        onMouseEnter={() => setHovered(true)} onMouseLeave={() => { setHovered(false); setMenuOpen(false); }}>
        <Avatar src={authorAvatar} name={authorName} size={nested ? 'xs' : 'sm'} style={{ flexShrink: 0, marginTop: 2 }} />

        <div className="flex-1 min-w-0">
          <div className="inline-flex flex-col rounded-2xl px-3.5 py-2.5 relative" style={{ background: bubbleBg, border: `1px solid ${borderCol}20`, maxWidth: '100%' }}>
            <DisplayName
              profile={commentProfile}
              fallbackName={authorName}
              style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '-0.03em', marginBottom: 2, cursor: 'pointer' }}
            />
            <div className={`text-[13px] leading-snug ${isLight ? 'text-neutral-800' : 'text-neutral-200'} font-medium`}>
              <EmojiRenderer content={cm.content} emojiSize={16} />
            </div>
            {(cm._count?.reactions > 0 || cm.isLiked) && (
              <div className="absolute -right-2.5 -bottom-2 px-1.5 py-0.5 rounded-full border flex items-center gap-1 "
                style={{ background: isLight ? '#fff' : '#1e1e2e', borderColor: borderCol }}>
                <span style={{ color: c, fontSize: 10 }}><IconHeart filled size={10} /></span>
                <span className={`text-[10px] font-black ${textPrimary}`}>{Math.max(1, cm._count?.reactions || 0)}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-4 mt-1.5 ml-1 text-[10px] font-black uppercase tracking-widest">
            <button onClick={() => toggleCommentReaction(postId, cm.id)}
              className="bg-transparent border-none cursor-pointer flex items-center gap-1 transition-all hover:scale-105"
              style={{ color: cm.isLiked ? c : (isLight ? '#777' : 'rgba(255,255,255,0.75)') }}>
              <IconHeart filled={cm.isLiked} size={12} /> Gosto
            </button>
            <button onClick={() => onReply(cm)}
              className="bg-transparent border-none cursor-pointer flex items-center gap-1 transition-colors hover:opacity-80"
              style={{ color: isLight ? '#777' : 'rgba(255,255,255,0.75)' }}>
              <IconReply /> Responder
            </button>
            <button onClick={() => { const s = new Set(hiddenComments); s.add(cm.id); setHiddenComments(s); }}
              className="bg-transparent border-none cursor-pointer transition-colors hover:opacity-80"
              style={{ color: isLight ? '#999' : 'rgba(255,255,255,0.50)' }}>
              Ocultar
            </button>
            <span style={{ color: isLight ? '#aaa' : 'rgba(255,255,255,0.40)', fontSize: 9 }}>
              {new Date(cm.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
            {/* Menu with delete */}
            <div className="relative ml-auto">
              {(hovered || canDelete) && (
                <button onClick={() => setMenuOpen(o => !o)}
                  className="w-6 h-6 rounded-full flex items-center justify-center bg-transparent border-none cursor-pointer transition-colors"
                  style={{ color: isLight ? '#777' : 'rgba(255,255,255,0.75)', opacity: hovered ? 1 : 0 }}>
                  <IconDots size={14} />
                </button>
              )}
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-full mt-1 z-50 min-w-[150px] rounded-xl border py-1 "
                    style={{ background: menuBg, borderColor: isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.1)' }}>
                    {canDelete && (
                      <button onClick={() => { deleteComment(postId, cm.id); setMenuOpen(false); }}
                        className="w-full text-left px-4 py-2.5 text-[12px] text-red-500 hover:bg-red-500/10 border-none bg-transparent cursor-pointer flex items-center gap-2 font-bold">
                        <IconTrash /> {isAuthor ? 'Eliminar' : 'Remover'}
                      </button>
                    )}
                    <button onClick={() => { const s = new Set(hiddenComments); s.add(cm.id); setHiddenComments(s); setMenuOpen(false); }}
                      className="w-full text-left px-4 py-2.5 text-[12px] border-none bg-transparent cursor-pointer flex items-center gap-2 hover:bg-black/5"
                      style={{ color: isLight ? '#666' : '#aaa' }}>
                      <IconEyeOff /> Ocultar
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {replies.length > 0 && (
        <div className="flex flex-col">
          {replies.map(reply => (
            <CommentItem key={reply.id} cm={reply} allComments={allComments} postId={postId} postAuthorId={postAuthorId}
              authUser={authUser} myProfile={myProfile} isLight={isLight} c={c} textPrimary={textPrimary}
              textSecondary={textSecondary} borderCol={borderCol} cardBg={cardBg}
              hiddenComments={hiddenComments} setHiddenComments={setHiddenComments}
              onReply={onReply} nested />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Post Card ────────────────────────────────────────────────────────────────
function PostCard({ post, isOwner, openModal, onProfileClick, authUser, myProfile, isLight, c, textPrimary, textSecondary, cardBg, borderCol, setSelectedPostId, setInitialMediaIndex, onEditPost, onCapturePost, onForkPost }: {
  post: any; isOwner: boolean; openModal: (focus?: boolean) => void; onProfileClick?: (userId: string) => void;
  authUser: any; myProfile: any; isLight: boolean; c: string; textPrimary: string; textSecondary: string; cardBg: string; borderCol: string;
  setSelectedPostId: (id: string | null) => void; setInitialMediaIndex: (idx: number) => void;
  onEditPost?: (post: any) => void;
  onCapturePost?: (post: any) => void;
  onForkPost?: (post: any) => void;
}) {
  const { deletePost, pinPost, fetchComments, addComment, comments, feedPosts, toggleReaction } = useLazerStore();
  const { isFriend, hasSentRequest, sendFriendRequest, cancelFriendRequest, removeFriend } = useLazerStore();

  const rawPost = feedPosts.find(p => p.id === post.id);
  const isPinned = rawPost?.isPinned ?? false;
  const isLiked = rawPost?.isLiked ?? false;

  const { cleanContent, frameStyle, watermark, watermarkAnim, bgm } = useMemo(() => parsePostMetadata(post.content), [post.content]);

  const [menuOpen, setMenuOpen] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [hiddenComments, setHiddenComments] = useState<Set<string>>(new Set());
  const [replyingTo, setReplyingTo] = useState<any>(null);
  const commentRef = useRef<HTMLInputElement>(null);
  const postComments = comments[post.id] || [];

  const [burstEvent, setBurstEvent] = useState<{ x: number; y: number; type: ElementalType; timestamp: number } | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [lastTouchTime, setLastTouchTime] = useState(0);

  const triggerBurst = useCallback((x: number, y: number, type?: ElementalType) => {
    const types: ElementalType[] = ['fire', 'lightning', 'sakura', 'slash', 'cosmic', 'heart'];
    const chosenType = type || types[Math.floor(Math.random() * types.length)];
    setBurstEvent({
      x,
      y,
      type: chosenType,
      timestamp: Date.now(),
    });
    if (!isLiked) toggleReaction(post.id);
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate?.([15, 30, 20]);
    }
  }, [isLiked, post.id, toggleReaction]);

  const handleMediaDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerBurst(e.clientX, e.clientY);
  };

  const handleMediaTouchEnd = (e: React.TouchEvent) => {
    const now = Date.now();
    if (now - lastTouchTime < 320) {
      const touch = e.changedTouches[0];
      if (touch) {
        triggerBurst(touch.clientX, touch.clientY);
      }
    }
    setLastTouchTime(now);
  };

  // Get author info from the post's embedded data
  const authorInfo = getAuthorInfo(rawPost || post, authUser, myProfile);
  const friendStatus = isFriend(post.authorId) ? 'friend' : hasSentRequest(post.authorId) ? 'sent' : 'none';

  const handleToggleComments = async () => {
    if (!showComments && !comments[post.id]) await fetchComments(post.id);
    setShowComments(v => !v);
  };

  const handleSubmitComment = async () => {
    if (!commentText.trim()) return;
    setSubmitting(true);
    await addComment(post.id, commentText.trim(), replyingTo?.id);
    setCommentText(''); setReplyingTo(null);
    setSubmitting(false);
  };

  const handleFriendBtn = () => {
    if (friendStatus === 'friend') removeFriend(post.authorId);
    else if (friendStatus === 'sent') cancelFriendRequest(post.authorId);
    else sendFriendRequest(post.authorId);
  };

  const menuBg = isLight ? 'rgba(255,255,255,0.95)' : 'rgba(10,10,18,0.97)';
  const postCardColors = [...PREMIUM_COLORS, { id: 'dynamic', value: isLight ? '#000' : '#fff', label: isLight ? 'Black' : 'Pure' }];

  // Ensure rawPost is typed correctly if possible, or default to any.
  const tropesList = rawPost?.tropes || post.tropes || [];

  return (
    <div className="rounded-[2.4rem] bg-white/[0.03] hover:bg-white/[0.06] border border-white/15 hover:border-white/25 backdrop-blur-2xl transition-all duration-300 overflow-hidden relative shadow-xl hover:shadow-2xl" style={isPinned ? { borderColor: `${c}80` } : undefined}>
      <div className="glass-shine-effect pointer-events-none" />
      <MangaBurstCanvas burstEvent={burstEvent} />
      {isPinned && (
        <div className="flex items-center gap-2 px-6 pt-4 pb-0 text-xs font-black tracking-wide" style={{ color: c }}>
          <IconPin /> Publicação fixada no topo
        </div>
      )}
      <div className="p-5 sm:p-6">
        {/* Header */}
        <div className="flex items-center gap-3.5 mb-3.5">
          <div className="cursor-pointer hover:scale-105 transition-transform" onClick={() => onProfileClick?.(post.authorId)}>
            <Avatar src={authorInfo.avatar} name={authorInfo.name} className="w-12 h-12 rounded-2xl border border-white/20 object-cover shrink-0 shadow-md" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 cursor-pointer flex-wrap" onClick={() => onProfileClick?.(post.authorId)}>
              <DisplayName profile={authorInfo.profile} fallbackName={authorInfo.name} className="font-bold text-sm animate-glow-pulse" />
              {post.verified && <IconVerified />}
            </div>
            <div className={`text-xs ${textSecondary}`} title={new Date(post.createdAt).toLocaleString('pt-PT')}>
              {authorInfo.handle} · {formatTimeAgo(post.createdAt)} · {new Date(post.createdAt).toLocaleDateString('pt-PT')}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!isOwner && (
              <button onClick={handleFriendBtn}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border-[1.5px] transition-all hover:scale-105"
                style={{
                  background: friendStatus === 'friend' ? `${c}20` : friendStatus === 'sent' ? 'rgba(255,165,0,0.12)' : 'transparent',
                  borderColor: friendStatus === 'friend' ? c : friendStatus === 'sent' ? '#f97316' : borderCol,
                  color: friendStatus === 'friend' ? c : friendStatus === 'sent' ? '#f97316' : (isLight ? '#999' : '#666'),
                }}>
                {friendStatus === 'friend' ? <><IconUserCheck /> Amigos</> : friendStatus === 'sent' ? <><IconClock /> Enviado</> : <><IconAddUser /> Seguir</>}
              </button>
            )}
            <div className="relative">
              <button onClick={() => setMenuOpen(v => !v)}
                className={`bg-transparent border-none cursor-pointer w-8 h-8 rounded-full flex items-center justify-center transition-all ${menuOpen ? 'opacity-100' : 'opacity-60 hover:opacity-100'}`}
                style={{ background: menuOpen ? `${c}18` : 'transparent', color: menuOpen ? c : undefined }}>
                <IconDots />
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-10 z-40 w-[200px] rounded-2xl overflow-hidden border-[1.5px] py-1"
                    style={{ background: menuBg, borderColor: borderCol, boxShadow: `0 20px 60px rgba(0,0,0,0.35)` }}>
                    <button onClick={() => { onCapturePost?.(rawPost || post); setMenuOpen(false); }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-[13px] font-semibold bg-transparent border-none cursor-pointer hover:bg-black/5"
                      style={{ color: isLight ? '#333' : '#ddd' }}>
                      <IconCamera size={15} /> Capturar para Status
                    </button>
                    {isOwner && <>
                      <button onClick={() => { onEditPost?.(rawPost || post); setMenuOpen(false); }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-[13px] font-semibold bg-transparent border-none cursor-pointer hover:bg-black/5"
                        style={{ color: isLight ? '#333' : '#ddd' }}><IconEdit /> Editar</button>
                      <button onClick={async () => { await pinPost(post.id); setMenuOpen(false); }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-[13px] font-semibold bg-transparent border-none cursor-pointer hover:bg-black/5"
                        style={{ color: isLight ? '#333' : '#ddd' }}>{isPinned ? <><IconUnpin /> Desafixar</> : <><IconPin /> Fixar</>}</button>
                      <button onClick={async () => { await deletePost(post.id); setMenuOpen(false); }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-[13px] font-semibold text-red-500 bg-transparent border-none cursor-pointer hover:bg-red-500/10"><IconTrash /> Apagar</button>
                    </>}
                    {!isOwner && (
                      <button onClick={() => { handleFriendBtn(); setMenuOpen(false); }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-[13px] font-semibold bg-transparent border-none cursor-pointer hover:bg-black/5"
                        style={{ color: friendStatus === 'friend' ? '#ef4444' : (isLight ? '#333' : '#ddd') }}>
                        {friendStatus === 'friend' ? <><IconUserX /> Remover amigo</> : <><IconAddUser /> {friendStatus === 'sent' ? 'Cancelar pedido' : 'Adicionar amigo'}</>}
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Fork Credit Banner */}
        {(rawPost as any)?.forkedFrom && (() => {
          const src = (rawPost as any).forkedFrom;
          const srcAuthor = src.author?.profile;
          const srcName = srcAuthor?.displayName || srcAuthor?.username || 'utilizador';
          const srcAvatar = srcAuthor?.avatarUrl ? resolveUrl(srcAuthor.avatarUrl) : undefined;
          const srcId = src.authorId;
          return (
            <div
              className="flex items-center gap-2 mb-3 -mt-1 pl-1"
              title={`Fork da publicação de ${srcName}`}
            >
              {/* Vertical branch line */}
              <div className="flex flex-col items-center self-stretch ml-[18px] mr-0.5" style={{ minWidth: 12 }}>
                <div className="w-[1.5px] flex-1 rounded-full opacity-30" style={{ background: c }} />
                <svg width="10" height="10" viewBox="0 0 10 10" className="shrink-0 opacity-40" style={{ color: c }}>
                  <path d="M1 1 L1 7 L9 7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              {/* Badge */}
              <button
                onClick={(e) => { e.stopPropagation(); onProfileClick?.(srcId); }}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border cursor-pointer transition-all hover:scale-[1.03] hover:opacity-100 opacity-70"
                style={{
                  background: `${c}0e`,
                  borderColor: `${c}30`,
                  maxWidth: '100%',
                }}
              >
                <IconFork size={11} style={{ color: c, flexShrink: 0 }} />
                <span className="text-[10px] font-bold uppercase tracking-widest opacity-60 shrink-0" style={{ color: c }}>Fork de</span>
                {srcAvatar ? (
                  <img src={srcAvatar} alt={srcName} className="w-4 h-4 rounded-full object-cover shrink-0 border" style={{ borderColor: `${c}40` }} />
                ) : (
                  <div className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center text-[8px] font-black" style={{ background: `${c}30`, color: c }}>
                    {srcName[0]?.toUpperCase()}
                  </div>
                )}
                <span className="text-[11px] font-black truncate" style={{ color: c }}>@{srcAuthor?.username || srcName}</span>
              </button>
            </div>
          );
        })()}

        {/* Content */}
        <div onClick={() => openModal(false)} className="cursor-pointer select-none w-full min-w-0 break-words">
          {bgm && <PostBgmBadge bgm={bgm} accentColor={c} isLight={isLight} />}
          <div className="mb-3 w-full min-w-0 break-words">
            <PostFrameRenderer
              content={cleanContent}
              frameStyle={frameStyle}
              watermark={watermark}
              watermarkAnim={watermarkAnim}
              postTitleFont={rawPost?.titleFont}
              postTitleColor={rawPost?.titleColor}
              isLight={isLight}
              themeColor={c}
              fontsList={PREMIUM_FONTS}
              collapsible={true}
            />
          </div>
          {tropesList.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {tropesList.map((trope: any) => (
                <span key={trope.id} className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md"
                  style={{ background: `${c}15`, color: c, border: `1px solid ${c}40` }}>
                  {trope.iconEmoji} #{trope.name}
                </span>
              ))}
            </div>
          )}
          {/* YouTube Embed Detection */}
          {(() => {
            const ytId = extractYoutubeId(cleanContent || post.content || '');
            if (!ytId) return null;
            return <div className="mb-3" onClick={e => e.stopPropagation()}><YoutubeEmbed videoId={ytId} accentColor={c} /></div>;
          })()}
          {/* Media Rendering with Dynamic Ambilight */}
          {(() => {
            const imageUrl = rawPost?.imageUrl || post.imageUrl;
            if (!imageUrl) return null;
            let media: string[] = [];
            try {
              media = (typeof imageUrl === 'string' && imageUrl.startsWith('['))
                ? JSON.parse(imageUrl)
                : (Array.isArray(imageUrl) ? imageUrl : [imageUrl]);
            } catch (e) {
              media = [imageUrl];
            }

            if (media.length === 0) return null;

            const isVid = (url?: string) => url ? (url.match(/\.(mp4|webm|mov|ogg)(\?|$)/i) || url.startsWith('data:video')) : false;

            if (media.length === 1) {
              const mediaUrl = resolveLazerMediaUrl(media[0]);
              return (
                <div
                  className="relative group/ambilight flex justify-center mb-4 cursor-pointer"
                  onDoubleClick={handleMediaDoubleClick}
                  onTouchEnd={handleMediaTouchEnd}
                >
                  {/* Dynamic Ambilight Back-Glow */}
                  {isVid(media[0]) ? (
                    <div
                      className="absolute -inset-2.5 rounded-[28px] opacity-40 group-hover/ambilight:opacity-75 transition-all duration-700 pointer-events-none -z-10 blur-2xl"
                      style={{
                        background: `radial-gradient(ellipse at center, ${c}80 0%, ${c}30 50%, transparent 80%)`,
                        filter: 'blur(32px) saturate(200%)',
                      }}
                    />
                  ) : (
                    <div
                      className="absolute -inset-3 rounded-[28px] opacity-45 group-hover/ambilight:opacity-85 transition-all duration-700 pointer-events-none -z-10 scale-[0.97] group-hover/ambilight:scale-100"
                      style={{
                        backgroundImage: `url('${mediaUrl}')`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        filter: 'blur(36px) saturate(220%)',
                      }}
                    />
                  )}

                  {isVid(media[0]) ? (
                    <ModernVideoPlayer
                      src={mediaUrl}
                      accentColor={c}
                      onClick={() => { setSelectedPostId(post.id); setInitialMediaIndex(0); }}
                      className="w-full h-[350px] rounded-[20px] border border-white/10 relative z-10 overflow-hidden"
                      objectFit="cover"
                      showControlsEnabled={false}
                      initialMuted={true}
                    />
                  ) : (
                    <img
                      onClick={() => { setSelectedPostId(post.id); setInitialMediaIndex(0); }}
                      src={mediaUrl}
                      alt="post"
                      className="w-full h-[350px] object-cover block rounded-[20px] border border-white/10 relative z-10 cursor-pointer transition-transform duration-300 group-hover/ambilight:scale-[1.01]"
                    />
                  )}
                </div>
              );
            }

            return (
              <div className="relative group/carousel mb-2">
                {/* Carousel Ambilight Glow */}
                <div
                  className="absolute -inset-2 rounded-2xl opacity-30 group-hover/carousel:opacity-60 transition-opacity duration-500 pointer-events-none -z-10 blur-xl"
                  style={{
                    backgroundImage: `url('${resolveLazerMediaUrl(media[0])}')`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    filter: 'blur(28px) saturate(180%)',
                  }}
                />
                <div className="flex gap-2.5 overflow-x-auto pb-4 custom-scrollbar snap-x snap-mandatory relative z-10">
                  {media.map((m, idx) => {
                    const mUrl = resolveLazerMediaUrl(m);
                    return (
                      <div
                        key={idx}
                        onClick={() => { setSelectedPostId(post.id); setInitialMediaIndex(idx); }}
                        onDoubleClick={handleMediaDoubleClick}
                        onTouchEnd={handleMediaTouchEnd}
                        className="h-[180px] shrink-0 snap-start rounded-2xl overflow-hidden border border-white/10 bg-black/30 transition-transform hover:scale-[1.03] cursor-pointer"
                      >
                        {isVid(m) ? (
                          <ModernVideoPlayer src={mUrl} accentColor={c} className="h-full w-auto" onClick={() => { setSelectedPostId(post.id); setInitialMediaIndex(idx); }} showControlsEnabled={false} initialMuted={true} />
                        ) : (
                          <img src={mUrl} alt={`media-${idx}`} className="h-full w-auto object-contain block" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between xl:justify-start xl:gap-8 pt-2.5 border-t-[1.5px]" style={{ borderColor: borderCol }}>
          <div className="relative flex items-center">
            <button
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setBurstEvent({
                  x: rect.left + rect.width / 2,
                  y: rect.top + rect.height / 2,
                  type: 'heart',
                  timestamp: Date.now(),
                });
                toggleReaction(post.id);
                if (typeof navigator !== 'undefined' && navigator.vibrate) {
                  navigator.vibrate?.([15, 30, 15]);
                }
              }}
              className={`flex items-center gap-1.5 bg-transparent border-none cursor-pointer text-[13px] transition-all hover:scale-110 ${isLiked ? 'animate-heart-burst' : ''}`}
              style={{ color: isLiked ? c : (isLight ? '#9e9e9e' : '#888'), fontWeight: isLiked ? 700 : 400 }}
            >
              <span className="transition-transform active:scale-125"><IconHeart filled={isLiked} /></span>
              {rawPost?._count?.reactions || 0}
            </button>

            {/* Elemental Burst VFX Trigger */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                setPickerOpen(!pickerOpen);
              }}
              className="ml-1.5 w-6 h-6 rounded-full flex items-center justify-center bg-transparent border-none cursor-pointer opacity-40 hover:opacity-100 transition-all hover:scale-125 active:scale-95"
              title="Reação Elemental (Katon, Chidori, Sakura, Slash...)"
            >
              <span className="text-[12px]">✨</span>
            </button>

            {/* Floating Elemental Picker */}
            <ElementalPicker
              isOpen={pickerOpen}
              onClose={() => setPickerOpen(false)}
              themeColor={c}
              onSelect={(type) => {
                triggerBurst(window.innerWidth / 2, window.innerHeight / 2, type);
              }}
            />
          </div>
          <button onClick={handleToggleComments}
            className="flex items-center gap-1.5 bg-transparent border-none cursor-pointer text-[13px] transition-all hover:opacity-80"
            style={{ color: showComments ? c : (isLight ? '#9e9e9e' : '#888'), fontWeight: showComments ? 600 : 400 }}>
            <IconComment /> {rawPost?._count?.comments || 0}
          </button>
          <button className={`bg-transparent border-none cursor-pointer text-[13px] hover:opacity-80 ${textSecondary}`}><IconRepost /></button>
          {rawPost?.authorId !== authUser?.id && (
            <button
              onClick={(e) => { e.stopPropagation(); onForkPost?.(rawPost); }}
              className={`flex items-center gap-1 bg-transparent border-none cursor-pointer text-[13px] transition-all hover:scale-110 hover:opacity-100 opacity-60`}
              style={{ color: c }}
              title="Fazer Fork desta Pub"
            >
              <IconFork size={15} />
              <span className="text-[11px] font-bold hidden xl:inline">Fork</span>
              {(rawPost as any)?._count?.forks > 0 && <span className="text-[11px]">{(rawPost as any)?._count?.forks}</span>}
            </button>
          )}
          <button className={`bg-transparent border-none cursor-pointer xl:ml-auto hover:opacity-80 ${textSecondary}`}><IconShare /></button>
        </div>

        {/* Comments */}
        {showComments && (
          <div className="mt-4 border-t-[1.5px] pt-4" style={{ borderColor: borderCol }}>
            {/* Comment input */}
            <div className="flex gap-2 mb-4">
              <Avatar src={myProfile?.avatarUrl} name={myProfile?.displayName || myProfile?.username || 'Me'} size="sm" style={{ flexShrink: 0 }} />
              <div className="flex-1 relative">
                {replyingTo && (
                  <div className="flex items-center justify-between px-3 py-1.5 rounded-xl mb-2 border border-dashed"
                    style={{ background: `${c}10`, borderColor: `${c}30` }}>
                    <div className="flex items-center gap-2 truncate">
                      <span className={`text-[10px] font-black uppercase tracking-widest opacity-50 ${textSecondary}`}>A responder a</span>
                      <span className="text-[11px] font-bold truncate" style={{ color: c }}>
                        {replyingTo.author?.profile?.displayName || replyingTo.author?.profile?.username || 'Utilizador'}
                      </span>
                    </div>
                    <button onClick={() => setReplyingTo(null)} className="bg-transparent border-none cursor-pointer opacity-50 hover:opacity-100"><IconClose size={14} /></button>
                  </div>
                )}
                <div className="flex gap-2 items-center">
                  <input ref={commentRef} type="text" placeholder="Escreve um eco..." value={commentText}
                    onChange={e => setCommentText(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmitComment(); } }}
                    className={`flex-1 text-xs px-3 py-1.5 rounded-full border bg-transparent outline-none ${textPrimary}`} style={{ borderColor: borderCol }} />
                  <div className="relative">
                    <button onClick={() => setShowEmojiPicker(v => !v)} className="w-7 h-7 flex items-center justify-center bg-transparent border-none cursor-pointer" style={{ color: isLight ? '#999' : '#666' }}><IconEmoji size={16} /></button>
                    {showEmojiPicker && <div className="absolute bottom-full right-0 mb-2 z-50"><EmojiPicker onSelect={e => { setCommentText(p => p + e); setShowEmojiPicker(false); }} onClose={() => setShowEmojiPicker(false)} /></div>}
                  </div>
                  <button onClick={handleSubmitComment} disabled={!commentText.trim() || submitting}
                    className="w-7 h-7 rounded-full text-black text-[10px] font-bold border-none cursor-pointer disabled:opacity-40 flex items-center justify-center"
                    style={{ background: c }}>{submitting ? '…' : '➤'}</button>
                </div>
              </div>
            </div>

            {/* Comment list */}
            <div className="flex flex-col">
              {postComments.length === 0
                ? <p className={`text-xs text-center py-4 italic ${textSecondary} opacity-50`}>Sê o primeiro a comentar!</p>
                : postComments.filter(cm => !cm.parentId).map((cm: any) => (
                  <CommentItem key={cm.id} cm={cm} allComments={postComments} postId={post.id}
                    postAuthorId={post.authorId} authUser={authUser} myProfile={myProfile}
                    isLight={isLight} c={c} textPrimary={textPrimary} textSecondary={textSecondary}
                    borderCol={borderCol} cardBg={cardBg} hiddenComments={hiddenComments}
                    setHiddenComments={setHiddenComments}
                    onReply={(cm) => { setReplyingTo(cm); commentRef.current?.focus(); }} />
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Font Selector ────────────────────────────────────────────────────────────
function CustomFontSelector({ selected, onSelect, fonts, borderColor, textColor, isLightMode }: {
  selected: string; onSelect: (id: string) => void; fonts: typeof PREMIUM_FONTS;
  borderColor: string; textColor: string; isLightMode: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const label = fonts.find(f => f.id === selected)?.label || 'Font';
  return (
    <div className="relative">
      <button onClick={() => setIsOpen(!isOpen)}
        className={`text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-xl border-[1.5px] bg-transparent outline-none cursor-pointer flex items-center gap-1.5 ${textColor}`}
        style={{ borderColor }}>
        {label} <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {isOpen && (
        <>
          <div className="fixed inset-0 z-[60]" onClick={() => setIsOpen(false)} />
          <div className="absolute left-0 bottom-full mb-2 w-[160px] rounded-2xl overflow-hidden border-[1.5px] z-[70] "
            style={{ borderColor, background: isLightMode ? 'rgba(255,255,255,0.95)' : 'rgba(14,14,20,0.98)', backdropFilter: 'blur(32px)' }}>
            {fonts.map(f => (
              <button key={f.id} onClick={() => { onSelect(f.id); setIsOpen(false); }}
                className="w-full px-4 py-2 text-[11px] font-extrabold text-left border-none cursor-pointer rounded-xl transition-all hover:bg-black/10"
                style={{ fontFamily: f.family, color: selected === f.id ? undefined : (isLightMode ? '#555' : '#aaa'), opacity: selected === f.id ? 1 : 0.7 }}>
                {f.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Sidebar Widgets ──────────────────────────────────────────────────────────
const TRENDING_TROPES = [
  { rank: 1, tag: '#EnemiesToLovers', count: '15.2k', color: '#f472b6' },
  { rank: 2, tag: '#SchoolFestival', count: '8.4k', color: '#fb923c' },
  { rank: 3, tag: '#ChildhoodFriend', count: '5.1k', color: '#a78bfa' },
  { rank: 4, tag: '#RainyConfession', count: '3.2k', color: '#60a5fa' },
  { rank: 5, tag: '#SliceOfLife', count: '2.9k', color: '#4ade80' },
];

const WATCHING_NOW = [
  { title: 'Solo Leveling', ep: 'EP 8', genre: 'Ação', emoji: '⚔️' },
  { title: 'Frieren', ep: 'EP 22', genre: 'Aventura', emoji: '🌿' },
  { title: 'Dandadan', ep: 'EP 4', genre: 'Comédia', emoji: '👻' },
  { title: 'Blue Lock', ep: 'EP 16', genre: 'Desporto', emoji: '⚽' },
];

function TrendingWidget({ c, isLight, textPrimary, textSecondary, borderCol, cardBg, onTagClick, onVerTodas }: {
  c: string; isLight: boolean; textPrimary: string; textSecondary: string; borderCol: string; cardBg: string;
  onTagClick: (tag: string) => void;
  onVerTodas: () => void;
}) {
  const { trendingTropes } = useLazerStore();

  return (
    <div className="rounded-[2.2rem] p-5 bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-white/20 backdrop-blur-2xl transition-all shadow-xl">
      <div className="flex items-center gap-2 mb-3.5">
        <div className="w-7 h-7 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center border border-amber-500/20">
          <IconFlame />
        </div>
        <h3 className="text-xs font-black uppercase tracking-wider text-white">Trending Tropes</h3>
        <button onClick={onVerTodas} className="ml-auto text-[10px] font-black uppercase tracking-widest bg-transparent border-none cursor-pointer hover:underline" style={{ color: c }}>Ver todas</button>
      </div>
      <div className="flex flex-col gap-2">
        {trendingTropes.length === 0 ? (
          <p className="text-[11px] text-center py-4 italic text-white/40">Ainda não há tropos em alta.</p>
        ) : (
          trendingTropes.slice(0, 5).map((t, idx) => (
            <button key={t.id} onClick={() => onTagClick(t.name)}
              className="flex items-center gap-2.5 w-full bg-white/[0.02] hover:bg-white/[0.08] border border-white/5 hover:border-white/15 rounded-xl px-2.5 py-2 transition-all cursor-pointer group text-left"
            >
              <span className="font-black text-xs w-5 text-center" style={{ color: idx === 0 ? '#fbbf24' : idx === 1 ? '#e2e8f0' : idx === 2 ? '#b45309' : 'rgba(255,255,255,0.4)' }}>
                {idx + 1}
              </span>
              <span className="flex-1 flex gap-1.5 items-center font-bold text-xs" style={{ color: c }}>
                <span>{t.iconEmoji}</span>
                <span className="truncate group-hover:underline">#{t.name}</span>
              </span>
              <span className="text-[10px] font-bold text-white/50">{t.metrics?.sparkles + t.metrics?.talking || 0} ✨</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

function WatchingWidget({ c, isLight, textPrimary, textSecondary, borderCol, cardBg, watchingNow, onSubmitCheckIn }: any) {
  const [selected, setSelected] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isCustomOpen, setIsCustomOpen] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customEp, setCustomEp] = useState('');
  const [customEmoji, setCustomEmoji] = useState('🎬');

  const handleCustomSubmit = async () => {
    if (!customTitle.trim() || !customEp.trim()) return;
    setIsSubmitting(true);
    await onSubmitCheckIn(customTitle, customEp, customEmoji, 'Comunidade');
    setIsSubmitting(false);
    setIsCustomOpen(false);
    setCustomTitle('');
    setCustomEp('');
  };

  const handleCheckIn = async (item: any, idx: number) => {
    setIsSubmitting(true);
    await onSubmitCheckIn(item.title, item.ep, item.emoji, item.genre);
    setIsSubmitting(false);
    setSelected(null);
  };

  return (
    <div className="rounded-[2.2rem] p-5 bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-white/20 backdrop-blur-2xl transition-all shadow-xl">
      <div className="flex items-center gap-2 mb-3.5">
        <div className="w-7 h-7 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center border border-purple-500/20">
          <IconTv />
        </div>
        <div className="flex-1">
          <h3 className="text-xs font-black uppercase tracking-wider text-white leading-none">A ver agora</h3>
          <p className="text-[9px] text-white/50 mt-0.5">Simulcast Sync</p>
        </div>
        <div className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_#ef4444] animate-pulse" />
      </div>
      <div className="flex flex-col gap-2">
        {watchingNow?.length === 0 ? (
          <p className="text-[11px] text-center py-4 italic text-white/40">A carregar grelha...</p>
        ) : (
          watchingNow?.map((w: any, i: number) => (
            <div key={w.id} className="w-full flex flex-col gap-1.5">
              <button onClick={() => setSelected(selected === i ? null : i)}
                className="flex items-center gap-3 w-full rounded-2xl px-3 py-2.5 transition-all border border-white/5 hover:border-white/20 bg-white/[0.02] hover:bg-white/[0.06] cursor-pointer text-left"
                style={{
                  background: selected === i ? `${c}15` : undefined,
                  borderColor: selected === i ? `${c}50` : undefined,
                }}>
                <span className="text-2xl">{w.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-black truncate text-white">{w.title}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] text-white/50">{w.ep}</span>
                    <div className="flex -space-x-1.5">
                      {w.recentAvatars?.map((av: string, i: number) => (
                        <div key={i} className="w-4 h-4 rounded-full overflow-hidden border border-white/20 bg-black/40">
                          <img src={av} alt="" className="w-full h-full object-cover" />
                        </div>
                      ))}
                    </div>
                    {w.totalCheckIns > 3 && (
                      <span className="text-[9px] font-bold text-white/50 ml-1">+{w.totalCheckIns - 3}</span>
                    )}
                  </div>
                </div>
                {selected !== i && w.totalCheckIns > 0 && <span className="text-[10px] font-black" style={{ color: c }}>{w.totalCheckIns} 👀</span>}
                {selected === i && <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: c }} />}
              </button>

              {/* Expand Check-in Panel */}
              {selected === i && (
                <div className="mx-2 mb-1 p-3 rounded-2xl border flex flex-col items-center gap-2 animate-in slide-in-from-top-2" style={{ borderColor: `${c}30`, background: `${c}10` }}>
                  <p className="text-[11px] font-bold text-center text-white">Fazer check-in neste episódio?</p>
                  <button onClick={() => handleCheckIn(w, i)} disabled={isSubmitting} className="w-full py-2 rounded-xl text-[10px] font-black uppercase tracking-widest text-black border-none cursor-pointer hover:scale-105 transition-transform" style={{ background: '#fff' }}>
                    {isSubmitting ? '...' : 'Sim, Estou a ver ✓'}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Custom Add Button / Form */}
      <div className="mt-2.5">
        {!isCustomOpen ? (
          <button onClick={() => setIsCustomOpen(true)} className="w-full py-2.5 rounded-2xl border border-dashed border-white/20 text-[10px] font-bold cursor-pointer transition-all text-white/60 hover:text-white hover:border-white/40 bg-transparent">
            + Adicionar outro...
          </button>
        ) : (
          <div className="p-3 rounded-2xl border border-white/20 flex flex-col gap-2.5 bg-white/[0.04] backdrop-blur-xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex gap-2">
              <input value={customEmoji} onChange={e => setCustomEmoji(e.target.value)} maxLength={2} className="w-9 text-center bg-transparent border-b border-white/20 outline-none text-xl text-white" placeholder="⚽" />
              <input value={customTitle} onChange={e => setCustomTitle(e.target.value)} autoFocus className="flex-1 bg-transparent border-b border-white/20 outline-none text-xs font-bold text-white placeholder-white/40" placeholder="Nome da obra (Ex: One Piece)" />
            </div>
            <input value={customEp} onChange={e => setCustomEp(e.target.value)} className="w-full bg-transparent border-b border-white/20 outline-none text-[11px] text-white placeholder-white/40" placeholder="Nº do Episódio (Ex: EP 1000)" />

            <div className="flex gap-2 mt-1">
              <button onClick={() => setIsCustomOpen(false)} className="flex-1 py-1.5 rounded-xl text-[10px] font-bold border-none cursor-pointer text-white/70 bg-white/10 hover:bg-white/15">Cancelar</button>
              <button onClick={handleCustomSubmit} disabled={isSubmitting || !customTitle.trim() || !customEp.trim()} className="flex-1 py-1.5 rounded-xl text-[10px] font-bold border-none cursor-pointer text-black disabled:opacity-50" style={{ background: '#fff' }}>
                {isSubmitting ? '...' : 'Adicionar ✓'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function HotDiscussionsWidget({ c, discussions, onOpenThread, onVerTodos }: any) {
  return (
    <div className="rounded-[2.2rem] p-5 liquid-glass-shell relative overflow-hidden transition-all">
      <div className="hidden md:block absolute top-0 left-[12%] right-[12%] h-[1px] rounded-full pointer-events-none bg-gradient-to-r from-transparent via-white/45 to-transparent" />
      <div className="flex items-center gap-2 mb-3.5">
        <div className="w-7 h-7 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center border border-amber-500/20">
          <IconMessageSquare />
        </div>
        <h3 className="text-xs font-black uppercase tracking-wider text-white">Debates Quentes</h3>
        {onVerTodos && (
          <button
            onClick={onVerTodos}
            className="ml-auto text-[10px] font-black uppercase tracking-widest bg-transparent border-none cursor-pointer hover:underline"
            style={{ color: c }}
          >
            Ver todos
          </button>
        )}
      </div>
      {!discussions || discussions.length === 0 ? (
        <p className="text-[11px] text-center py-4 italic text-white/40">Ainda sem debates em destaque.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {discussions.slice(0, 4).map((d: any) => {
            const title = (d.content || '').split('\n')[0];
            const score = typeof d.score === 'number' ? d.score : (d._count?.reactions ?? 0);
            const replies = d._count?.comments ?? 0;
            return (
              <button
                key={d.id}
                onClick={() => onOpenThread(d.id)}
                className="flex flex-col w-full bg-white/[0.02] hover:bg-white/[0.08] border border-white/5 hover:border-white/15 rounded-2xl p-2.5 transition-all text-left cursor-pointer group"
              >
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-white/10 text-white/75 truncate max-w-[140px]">
                    {d.community ? `${d.community.iconEmoji || '🌐'} c/${d.community.name}${!d.community.isPublic ? ' 🔒' : ''}` : '🪐 Rede Pública'}
                  </span>
                </div>
                <p className="text-xs font-black text-white group-hover:text-amber-300 transition-colors mb-1.5 line-clamp-2">
                  {title}
                </p>
                <div className="flex items-center justify-between text-[10px] text-white/50 font-bold">
                  <span>💬 {replies} {replies === 1 ? 'resposta' : 'respostas'}</span>
                  <span className="text-emerald-400">▲ {score}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ActiveNowWidget({ c, isLight, textPrimary, textSecondary, borderCol, cardBg, feedPosts, authUserId, onProfileClick }: any) {
  const recentlyActive = feedPosts
    .filter((p: any) => p.authorId !== authUserId)
    .reduce((acc: any[], p: any) => {
      const exists = acc.find(a => a.authorId === p.authorId);
      if (!exists) acc.push(p);
      return acc;
    }, [])
    .slice(0, 5);

  return (
    <div className="rounded-[2.2rem] p-5 bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-white/20 backdrop-blur-2xl transition-all shadow-xl">
      <div className="flex items-center gap-2 mb-3.5">
        <div className="w-7 h-7 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20">
          <IconUsers />
        </div>
        <h3 className="text-xs font-black uppercase tracking-wider text-white">Ativos agora</h3>
        <div className="w-2 h-2 rounded-full ml-auto animate-pulse bg-emerald-400 shadow-[0_0_8px_#34d399]" />
      </div>
      {recentlyActive.length === 0 ? (
        <p className="text-[11px] italic text-white/40 text-center py-2">Nenhum utilizador ativo ainda</p>
      ) : (
        <div className="flex flex-col gap-2">
          {recentlyActive.map((p: any) => {
            const profile = p.author?.profile;
            const name = profile?.displayName || profile?.username || 'Utilizador';
            return (
              <button key={p.authorId} onClick={() => onProfileClick?.(p.authorId)}
                className="flex items-center gap-3 w-full bg-white/[0.02] hover:bg-white/[0.08] border border-white/5 hover:border-white/15 rounded-2xl p-2 transition-all cursor-pointer text-left group">
                <div className="relative shrink-0">
                  <Avatar src={profile?.avatarUrl} name={name} size="xs" />
                  <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-black bg-emerald-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <DisplayName profile={profile} fallbackName={name} className="text-xs font-black truncate text-white group-hover:text-emerald-300 transition-colors" />
                  <p className="text-[10px] truncate text-white/50">publicou há pouco</p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function MyCommunities({ c, isLight, textPrimary, textSecondary, borderCol, cardBg, onCommunityClick }: any) {
  const { myCommunities } = useLazerStore();

  return (
    <div className="rounded-[2.2rem] p-5 bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-white/20 backdrop-blur-2xl transition-all shadow-xl">
      <button className="flex items-center gap-2 mb-3.5 w-full bg-transparent border-none cursor-pointer hover:opacity-80 transition-opacity p-0" onClick={() => onCommunityClick?.()}>
        <div className="w-7 h-7 rounded-xl bg-sky-500/10 text-sky-400 flex items-center justify-center border border-sky-500/20">
          <IconHash />
        </div>
        <h3 className="text-xs font-black uppercase tracking-wider text-white flex-1 text-left">Minhas Comunidades</h3>
        <span className="text-xs text-white/40 group-hover:text-white transition-colors">↗</span>
      </button>
      <div className="flex flex-col gap-2">
        {myCommunities.length === 0 ? (
          <p className="text-[11px] italic py-3 text-center text-white/40">Ainda não entraste em nenhuma comunidade.</p>
        ) : (
          myCommunities.slice(0, 5).map((com) => {
            const icon = com.iconUrl;
            return (
              <button key={com.id}
                onClick={() => onCommunityClick?.(com.id)}
                className="flex items-center gap-3 w-full bg-white/[0.02] hover:bg-white/[0.08] border border-white/5 hover:border-white/15 rounded-2xl p-2 transition-all text-left cursor-pointer group"
              >
                <div className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 overflow-hidden border border-white/20 bg-white/10 shadow-sm">
                  {icon ? (
                    icon.match(/\.(mp4|webm|mov)(\?|$)/i)
                      ? <video src={icon} autoPlay muted loop playsInline className="w-full h-full object-cover" />
                      : <img src={icon} className="w-full h-full object-cover" />
                  ) : <span className="text-sm">🌐</span>}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-black truncate text-white group-hover:text-emerald-300 transition-colors">{com.name}</p>
                  <p className="text-[10px] text-white/50">{com.membersCount ?? 0} membros</p>
                </div>
                <div className="w-1.5 h-1.5 rounded-full opacity-40 group-hover:opacity-100 transition-opacity" style={{ background: c }} />
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
export function PostDetailModal({ selectedPostId, setSelectedPostId, onProfileClick, isLight, c, cardBg, borderCol, textPrimary, textSecondary, authUser, myProfile, initialIndex = 0, onEditPost, onCapturePost, onForkPost, customPosts }: any) {
  const { feedPosts, userPosts: storeUserPosts, comments, fetchComments, addComment, toggleReaction } = useLazerStore();
  const [fetchedPost, setFetchedPost] = useState<any | null>(null);
  const [currentMediaIndex, setCurrentMediaIndex] = useState(initialIndex);
  const [fullscreenMedia, setFullscreenMedia] = useState(false);
  const [modalCommentText, setModalCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [replyingTo, setReplyingTo] = useState<any>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [hiddenComments, setHiddenComments] = useState<Set<string>>(new Set());
  const modalInputRef = useRef<HTMLInputElement>(null);

  // ── Animation state for smooth open/close spring physics ──
  const [activePostId, setActivePostId] = useState<string | null>(selectedPostId);
  const [isClosing, setIsClosing] = useState(false);
  const [isAnimateIn, setIsAnimateIn] = useState(false);

  const currentId = selectedPostId || activePostId;

  const handleClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    setIsAnimateIn(false);
    setTimeout(() => {
      setSelectedPostId(null);
      setIsClosing(false);
      setActivePostId(null);
    }, 300);
  }, [isClosing, setSelectedPostId]);

  useEffect(() => {
    if (selectedPostId) {
      setActivePostId(selectedPostId);
      setIsClosing(false);
      let raf2: number;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setIsAnimateIn(true));
      });
      return () => { cancelAnimationFrame(raf1); if (raf2) cancelAnimationFrame(raf2); };
    } else if (!isClosing) {
      setIsAnimateIn(false);
      setActivePostId(null);
    }
  }, [selectedPostId, isClosing]);

  const availablePosts = customPosts || storeUserPosts || [];
  const raw = feedPosts.find(p => p.id === currentId) || availablePosts.find((p: any) => p.id === currentId) || fetchedPost;

  useEffect(() => {
    if (currentId && !raw) {
      const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      fetch(`${api}/api/v1/lazer/posts/${currentId}`)
        .then(r => r.json())
        .then(res => {
          if (res?.success && res.data) setFetchedPost(res.data);
          else if (res?.id) setFetchedPost(res);
        })
        .catch(() => {});
    }
  }, [currentId, raw]);
  const isVideo = (url?: string) => url ? (url.match(/\.(mp4|webm|mov|ogg)(\?|$)/i) || url.startsWith('data:video')) : false;

  useEffect(() => {
    if (currentId && !comments[currentId]) fetchComments(currentId);
  }, [currentId, comments, fetchComments]);

  const allMedia = useMemo(() => {
    if (!raw?.imageUrl) return [];
    if (Array.isArray(raw.imageUrl)) return raw.imageUrl;
    try {
      const parsed = JSON.parse(raw.imageUrl);
      return Array.isArray(parsed) ? parsed : [raw.imageUrl];
    } catch (e) {
      return [raw.imageUrl];
    }
  }, [raw?.imageUrl]);

  // ── Slide animation for multi-media navigation ──
  const [slideDir, setSlideDir] = useState<'left' | 'right' | null>(null);
  const [isSliding, setIsSliding] = useState(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const currentMediaIndexRef = useRef(currentMediaIndex);
  currentMediaIndexRef.current = currentMediaIndex;

  const allMediaRef = useRef(allMedia);
  allMediaRef.current = allMedia;

  const isSlidingRef = useRef(false);

  const goToMedia = useCallback((newIndex: number, dir: 'left' | 'right') => {
    const cur = currentMediaIndexRef.current;
    if (isSlidingRef.current || newIndex === cur) return;
    isSlidingRef.current = true;
    setSlideDir(dir);
    setIsSliding(true);
    setTimeout(() => {
      setCurrentMediaIndex(newIndex);
      setSlideDir(null);
      setIsSliding(false);
      isSlidingRef.current = false;
    }, 200);
  }, []);

  const nextMedia = useCallback(() => {
    const cur = currentMediaIndexRef.current;
    const len = allMediaRef.current.length;
    if (cur < len - 1) {
      goToMedia(cur + 1, 'left');
    }
  }, [goToMedia]);

  const prevMedia = useCallback(() => {
    const cur = currentMediaIndexRef.current;
    if (cur > 0) {
      goToMedia(cur - 1, 'right');
    }
  }, [goToMedia]);

  useEffect(() => {
    if (!currentId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      // Do not intercept arrows if user is typing in a comment or text field
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.key === 'Escape') {
        if (fullscreenMedia) setFullscreenMedia(false);
        else handleClose();
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        nextMedia();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevMedia();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentId, fullscreenMedia, handleClose, nextMedia, prevMedia]);

  useEffect(() => {
    if (currentId) {
      document.body.style.overflow = 'hidden';
      setCurrentMediaIndex(initialIndex);
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [currentId, initialIndex]);

  if (!currentId || !raw) return null;

  const authorInfo = {
    avatar: raw?.author?.profile?.avatarUrl,
    name: raw?.author?.profile?.displayName || raw?.author?.profile?.username || 'User',
    profile: raw?.author?.profile
  };

  const miniDesc = authorInfo.profile?.bio;

  const postComments = comments[currentId || ''] || [];

  // The post's own accent color (from AdvancedPostModal titleColor), falling back to user theme
  const postColor = raw?.titleColor || c;

  const handleModalComment = async () => {
    if (!modalCommentText.trim() || submitting) return;
    setSubmitting(true);
    await addComment(selectedPostId, modalCommentText, replyingTo?.id);
    setModalCommentText('');
    setReplyingTo(null);
    setSubmitting(false);
  };

  const hasMedia = allMedia.length > 0;

  const renderAuthorHeader = (showClose: boolean = true) => (
    <div
      className="px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between shrink-0 z-30"
      style={{
        background: 'transparent',
      }}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1 pr-2">
        <button
          onClick={() => onProfileClick?.(raw.authorId)}
          className="cursor-pointer bg-transparent border-none p-0 transition-transform hover:rotate-6 hover:scale-105 shrink-0"
        >
          <Avatar
            src={authorInfo.avatar}
            name={authorInfo.name}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl border-2 object-cover"
            style={{ borderColor: postColor }}
          />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 cursor-pointer" onClick={() => onProfileClick?.(raw.authorId)}>
            <DisplayName profile={authorInfo.profile} fallbackName={authorInfo.name} className="font-black text-sm tracking-tight truncate" />
            <IconVerified />
          </div>
          <div className={`text-[10px] font-bold opacity-50 uppercase tracking-[0.14em] truncate ${textSecondary}`} title={new Date(raw.createdAt).toLocaleString('pt-PT')}>
            @{authorInfo.profile?.username || 'user'} · {formatTimeAgo(raw.createdAt)}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          onClick={() => onCapturePost?.(raw)}
          className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition-all hover:scale-110 active:scale-95"
          style={{
            background: isLight ? 'rgba(255,255,255,0.60)' : 'rgba(255,255,255,0.08)',
            border: isLight ? '1px solid rgba(255,255,255,0.80)' : '1px solid rgba(255,255,255,0.15)',
            color: isLight ? '#222' : 'rgba(255,255,255,0.85)',
          }}
          title="Capturar para Status"
        >
          <IconCamera size={14} />
        </button>
        {raw.authorId !== authUser?.id && (
          <button
            onClick={() => { onForkPost?.(raw); handleClose(); }}
            className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition-all hover:scale-110 active:scale-95"
            style={{
              background: `${postColor}18`,
              border: `1px solid ${postColor}40`,
              color: postColor,
            }}
            title="Fazer Fork desta Pub"
          >
            <IconFork size={14} />
          </button>
        )}
        {raw.authorId === authUser?.id && (
          <button
            onClick={() => { onEditPost?.(raw); handleClose(); }}
            className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition-all hover:scale-110 active:scale-95"
            style={{
              background: `${postColor}18`,
              border: `1px solid ${postColor}40`,
              color: postColor,
            }}
            title="Editar"
          >
            <IconEdit />
          </button>
        )}
        {showClose && (
          <button
            onClick={handleClose}
            className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition-all hover:scale-110 active:scale-95"
            style={{
              background: isLight ? 'rgba(255,255,255,0.60)' : 'rgba(255,255,255,0.08)',
              border: isLight ? '1px solid rgba(255,255,255,0.80)' : '1px solid rgba(255,255,255,0.15)',
              color: isLight ? '#222' : 'rgba(255,255,255,0.85)',
            }}
            title="Fechar"
          >
            <IconClose size={14} />
          </button>
        )}
      </div>
    </div>
  );

  const renderForkBanner = () => {
    if (!(raw as any)?.forkedFrom) return null;
    const src = (raw as any).forkedFrom;
    const srcAuthor = src.author?.profile;
    const srcName = srcAuthor?.displayName || srcAuthor?.username || 'utilizador';
    const srcAvatar = srcAuthor?.avatarUrl ? resolveUrl(srcAuthor.avatarUrl) : undefined;
    const srcId = src.authorId;
    return (
      <div className="px-5 sm:px-6 py-2.5 border-b flex items-center gap-2.5 shrink-0"
        style={{ borderColor: isLight ? 'rgba(255,255,255,0.50)' : 'rgba(255,255,255,0.08)', background: `${postColor}08` }}>
        <IconFork size={12} style={{ color: postColor, flexShrink: 0, opacity: 0.7 }} />
        <span className="text-[10px] font-bold uppercase tracking-widest opacity-50" style={{ color: postColor }}>Fork de</span>
        <button
          onClick={() => onProfileClick?.(srcId)}
          className="flex items-center gap-1.5 cursor-pointer bg-transparent border-none p-0 transition-all hover:opacity-80 hover:scale-[1.02]"
        >
          {srcAvatar ? (
            <img src={srcAvatar} alt={srcName} className="w-5 h-5 rounded-full object-cover border" style={{ borderColor: `${postColor}50` }} />
          ) : (
            <div className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black" style={{ background: `${postColor}30`, color: postColor }}>
              {srcName[0]?.toUpperCase()}
            </div>
          )}
          <span className="text-[12px] font-black" style={{ color: postColor }}>@{srcAuthor?.username || srcName}</span>
        </button>
      </div>
    );
  };

  const renderMediaCaption = () => {
    const { cleanContent, frameStyle, watermark, watermarkAnim, bgm } = parsePostMetadata(raw.content || '');
    if (!cleanContent && !bgm) return null;
    return (
      <div className="px-5 sm:px-6 py-3.5 shrink-0">
        {bgm && (
          <div className="mb-2.5">
            <PostBgmBadge bgm={bgm} accentColor={postColor} isLight={isLight} />
          </div>
        )}
        {cleanContent && (
          <div className={`text-xs sm:text-sm leading-relaxed font-medium tracking-tight w-full break-words [overflow-wrap:anywhere] [word-break:break-word] ${textPrimary}`}>
            <PostFrameRenderer
              content={cleanContent}
              frameStyle={frameStyle}
              watermark={watermark}
              watermarkAnim={watermarkAnim}
              postTitleFont={raw.titleFont}
              postTitleColor={raw.titleColor}
              isLight={isLight}
              themeColor={postColor}
              fontsList={PREMIUM_FONTS}
              collapsible={false}
            />
          </div>
        )}
      </div>
    );
  };

  const renderReactionBar = () => (
    <div className="flex items-center gap-3 px-5 sm:px-6 py-2.5 shrink-0">
      <button
        onClick={() => toggleReaction(raw.id)}
        className={`flex items-center gap-2 px-3.5 py-1.5 rounded-2xl border cursor-pointer text-xs font-black transition-all hover:scale-105 active:scale-95 ${raw.isLiked ? 'animate-heart-burst' : ''}`}
        style={{
          background: raw.isLiked ? `${postColor}18` : (isLight ? 'rgba(255,255,255,0.50)' : 'rgba(255,255,255,0.06)'),
          borderColor: raw.isLiked ? `${postColor}50` : (isLight ? 'rgba(255,255,255,0.70)' : 'rgba(255,255,255,0.12)'),
          color: raw.isLiked ? postColor : (isLight ? '#222' : 'rgba(255,255,255,0.80)'),
        }}>
        <IconHeart filled={raw.isLiked} size={16} />
        <span className="text-xs font-black">{raw._count?.reactions || 0}</span>
      </button>
      <div className="flex items-center gap-2 text-[10px] font-black tracking-[0.2em] uppercase"
        style={{ color: isLight ? 'rgba(0,0,0,0.30)' : 'rgba(255,255,255,0.40)' }}>
        <IconComment />
        {postComments.length} ECOS
      </div>
    </div>
  );

  return (
    <div
      className={`fixed inset-0 z-[1000] flex items-center justify-center p-2 sm:p-5 md:p-8 ${
        isAnimateIn && !isClosing ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      style={{
        background: isLight ? 'rgba(0, 0, 0, 0.42)' : 'rgba(0, 0, 0, 0.62)',
        backdropFilter: isAnimateIn && !isClosing ? 'blur(16px)' : 'blur(0px)',
        WebkitBackdropFilter: isAnimateIn && !isClosing ? 'blur(16px)' : 'blur(0px)',
        transition: 'opacity 300ms cubic-bezier(0.16, 1, 0.3, 1), backdrop-filter 300ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      onClick={handleClose}
    >
      {/* Ambient glow that bleeds behind the modal from the media */}
      {allMedia.length > 0 && (
        <div
          className={`absolute inset-0 pointer-events-none -z-10 overflow-hidden transition-all duration-500 ease-out ${
            isAnimateIn && !isClosing ? 'opacity-50 scale-100' : 'opacity-0 scale-95'
          }`}
        >
          <div
            className="absolute inset-[-10%] blur-[90px] saturate-[1.3] brightness-105"
            style={{
              opacity: isSliding ? 0 : 1,
              transition: 'opacity 200ms ease',
            }}
          >
            {isVideo(allMedia[currentMediaIndex]) ? (
              <video src={resolveLazerMediaUrl(allMedia[currentMediaIndex])} muted loop autoPlay className="w-full h-full object-cover" />
            ) : (
              <img src={resolveLazerMediaUrl(allMedia[currentMediaIndex])} className="w-full h-full object-cover" />
            )}
          </div>
        </div>
      )}

      {/* ── Liquid Glass Modal Shell ── */}
      <div
        className={`w-full max-w-6xl h-[94vh] sm:h-[92vh] max-h-[920px] rounded-[1.75rem] sm:rounded-[2.5rem] flex flex-col lg:flex-row overflow-hidden relative shadow-2xl will-change-transform transition-all duration-300 ${
          isAnimateIn && !isClosing
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-[0.92] translate-y-8'
        }`}
        style={{
          transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
          background: isLight
            ? 'rgba(255, 255, 255, 0.38)'
            : 'rgba(255, 255, 255, 0.07)',
          backdropFilter: 'blur(36px) saturate(130%) contrast(102%)',
          WebkitBackdropFilter: 'blur(36px) saturate(130%) contrast(102%)',
          border: isLight ? '1.5px solid rgba(255, 255, 255, 0.85)' : '1px solid rgba(255, 255, 255, 0.25)',
          borderTop: isLight ? '2px solid rgba(255, 255, 255, 0.95)' : '1.5px solid rgba(255, 255, 255, 0.45)',
          boxShadow: isLight
            ? 'inset 0 1.5px 1px 0 rgba(255,255,255,0.85), 0 25px 60px -15px rgba(0,0,0,0.25)'
            : 'inset 0 1.5px 1px 0 rgba(255,255,255,0.35), 0 25px 60px -15px rgba(0,0,0,0.65)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Specular ridge highlight along the top edge */}
        <div className="absolute top-0 left-12 right-12 h-[1.5px] bg-gradient-to-r from-transparent via-white/70 to-transparent pointer-events-none z-30 rounded-full" />

        {/* Liquid glassy surface gloss overlay */}
        <div
          className="absolute inset-0 pointer-events-none z-0"
          style={{
            background: isLight
              ? 'radial-gradient(ellipse 90% 50% at 50% -10%, rgba(255,255,255,0.6), transparent 70%)'
              : 'radial-gradient(ellipse 90% 50% at 50% -10%, rgba(255,255,255,0.08), transparent 70%)',
          }}
        />

        {/* ── Left Panel: Media Stage OR Big Text Display ─────────────────────────── */}
        {hasMedia ? (
          /* Pure Media Stage (Left Panel) */
          <div
            className="w-full lg:flex-1 relative flex flex-col items-center justify-center shrink-0 border-b lg:border-b-0 lg:border-r min-h-0 h-[44vh] sm:h-[48vh] lg:h-full overflow-hidden z-10 select-none bg-transparent"
            style={{ borderColor: isLight ? 'rgba(255,255,255,0.60)' : 'rgba(255,255,255,0.12)' }}
          >
            {/* Mobile Quick-Close button on top of media */}
            <button
              onClick={handleClose}
              className="lg:hidden absolute top-3 right-3 z-30 w-8 h-8 rounded-full flex items-center justify-center text-white cursor-pointer transition-all active:scale-95 shadow-lg"
              style={{
                background: 'rgba(0,0,0,0.55)',
                border: '1px solid rgba(255,255,255,0.25)',
                backdropFilter: 'blur(8px)',
              }}
              title="Fechar"
            >
              <IconClose size={14} />
            </button>

            <div
              className="w-full h-full flex items-center justify-center p-3 sm:p-6 relative overflow-hidden"
              onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
              onTouchEnd={(e) => {
                if (touchStartX === null) return;
                const dx = e.changedTouches[0].clientX - touchStartX;
                if (Math.abs(dx) > 40) { if (dx < 0) nextMedia(); else prevMedia(); }
                setTouchStartX(null);
              }}
            >
              {/* Animated slide wrapper */}
              <div
                className="w-full h-full flex items-center justify-center"
                style={{
                  transform: isSliding && slideDir === 'left'
                    ? 'translateX(-5%) scale(0.97)'
                    : isSliding && slideDir === 'right'
                    ? 'translateX(5%) scale(0.97)'
                    : 'translateX(0) scale(1)',
                  opacity: isSliding ? 0 : 1,
                  transition: 'transform 200ms cubic-bezier(0.4, 0, 0.2, 1), opacity 160ms ease',
                  willChange: 'transform, opacity',
                }}
              >
              {isVideo(allMedia[currentMediaIndex]) ? (
                <div
                  className="relative group/media cursor-pointer w-full h-full flex items-center justify-center"
                  onClick={() => setFullscreenMedia(true)}
                >
                  <ModernVideoPlayer
                    key={allMedia[currentMediaIndex]}
                    src={resolveLazerMediaUrl(allMedia[currentMediaIndex])}
                    accentColor={postColor}
                    className="w-full max-h-full rounded-2xl overflow-hidden border border-white/10"
                    showControlsEnabled={true}
                    initialMuted={false}
                  />
                </div>
              ) : (
                <div
                  className="relative group/media cursor-zoom-in max-w-full max-h-full flex items-center justify-center"
                  onClick={() => setFullscreenMedia(true)}
                  title="Clique para ver em ecrã inteiro"
                >
                  <img
                    key={allMedia[currentMediaIndex]}
                    src={resolveLazerMediaUrl(allMedia[currentMediaIndex])}
                    alt="post media"
                    className="max-w-full max-h-full object-contain rounded-2xl animate-in fade-in duration-300 transition-transform duration-300 group-hover/media:scale-[1.01] border border-white/10"
                  />
                  <div className="absolute top-2.5 right-2.5 opacity-0 group-hover/media:opacity-100 transition-all duration-200 bg-white/25 hover:bg-white/40 text-white p-2 rounded-xl backdrop-blur-md pointer-events-none scale-90 group-hover/media:scale-100 border border-white/20">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="15 3 21 3 21 9"></polyline>
                      <polyline points="9 21 3 21 3 15"></polyline>
                      <line x1="21" y1="3" x2="14" y2="10"></line>
                      <line x1="3" y1="21" x2="10" y2="14"></line>
                    </svg>
                  </div>
                </div>
              )}
              </div>{/* end slide wrapper */}

              {/* Media dot-indicators */}
              {allMedia.length > 1 && (
                <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex gap-1.5 z-20 px-3 py-1.5 rounded-full bg-white/20 dark:bg-white/10 backdrop-blur-md border border-white/25">
                  {allMedia.map((_: any, i: number) => (
                    <div key={i}
                      className="rounded-full transition-all duration-300 cursor-pointer"
                      style={{
                        width: i === currentMediaIndex ? 20 : 6,
                        height: 6,
                        background: i === currentMediaIndex ? postColor : 'rgba(255,255,255,0.4)',
                      }}
                      onClick={() => goToMedia(i, i > currentMediaIndex ? 'left' : 'right')}
                    />
                  ))}
                </div>
              )}

              {/* Nav arrows */}
              {allMedia.length > 1 && (
                <>
                  {currentMediaIndex > 0 && (
                    <button onClick={(e) => { e.stopPropagation(); prevMedia(); }}
                      className="absolute left-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer transition-all hover:scale-110 active:scale-95 shadow-lg"
                      style={{ background: isLight ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.20)', color: isLight ? '#111' : '#fff', border: '1px solid rgba(255,255,255,0.40)', backdropFilter: 'blur(12px)' }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>
                    </button>
                  )}
                  {currentMediaIndex < allMedia.length - 1 && (
                    <button onClick={(e) => { e.stopPropagation(); nextMedia(); }}
                      className="absolute right-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer transition-all hover:scale-110 active:scale-95 shadow-lg"
                      style={{ background: isLight ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.20)', color: isLight ? '#111' : '#fff', border: '1px solid rgba(255,255,255,0.40)', backdropFilter: 'blur(12px)' }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M9 6l6 6-6 6" /></svg>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        ) : (
          /* Text-only post displayed big & beautiful (Left Panel) */
          <div
            className="w-full lg:flex-1 relative flex flex-col items-stretch justify-start shrink-0 border-b lg:border-b-0 lg:border-r min-h-0 max-h-[48vh] sm:max-h-[52vh] lg:max-h-full lg:h-full overflow-y-auto custom-scrollbar z-10"
            style={{ borderColor: isLight ? 'rgba(255,255,255,0.60)' : 'rgba(255,255,255,0.12)' }}
          >
            {renderAuthorHeader(false)}
            {renderForkBanner()}
            <div className="w-full flex-1 flex flex-col justify-start p-5 sm:p-8 lg:p-10 pt-6 sm:pt-8 lg:pt-10 relative custom-scrollbar">
              {/* Large decorative accent glow — bottom corner */}
              <div className="absolute bottom-0 left-0 right-0 h-64 pointer-events-none" style={{
                background: `radial-gradient(ellipse 80% 60% at 40% 120%, ${postColor}22, transparent 70%)`,
              }} />
              {/* Faint brand watermark */}
              <div className="absolute bottom-8 right-8 font-black text-[5rem] lg:text-[7rem] tracking-tighter select-none leading-none opacity-[0.03] pointer-events-none"
                style={{ color: isLight ? '#000' : '#fff' }}>α</div>

              {(() => {
                const { cleanContent, frameStyle, watermark, watermarkAnim, bgm } = parsePostMetadata(raw.content || '');
                return (
                  <>
                    {bgm && (
                      <div className="mb-5 relative z-10">
                        <PostBgmBadge bgm={bgm} accentColor={postColor} isLight={isLight} />
                      </div>
                    )}
                    <div className="relative z-10 leading-snug font-bold tracking-tight w-full break-words [overflow-wrap:anywhere] [word-break:break-word] animate-in fade-in slide-in-from-top-4 duration-500"
                      style={{ fontSize: 'clamp(1.35rem, 3vw, 2.2rem)' }}>
                      <PostFrameRenderer
                        content={cleanContent}
                        frameStyle={frameStyle}
                        watermark={watermark}
                        watermarkAnim={watermarkAnim}
                        postTitleFont={raw.titleFont}
                        postTitleColor={raw.titleColor}
                        isLight={isLight}
                        themeColor={postColor}
                        fontsList={PREMIUM_FONTS}
                        collapsible={false}
                      />
                    </div>
                    {/* Reaction bar inside left panel for text-only posts */}
                    <div className="flex items-center gap-3 mt-6 relative z-10">
                      <button
                        onClick={() => toggleReaction(raw.id)}
                        className={`flex items-center gap-2.5 px-4 py-2 rounded-2xl border cursor-pointer text-xs font-black transition-all hover:scale-105 active:scale-95 ${raw.isLiked ? 'animate-heart-burst' : ''}`}
                        style={{
                          background: raw.isLiked ? `${postColor}22` : (isLight ? 'rgba(255,255,255,0.50)' : 'rgba(255,255,255,0.08)'),
                          borderColor: raw.isLiked ? `${postColor}60` : (isLight ? 'rgba(255,255,255,0.70)' : 'rgba(255,255,255,0.15)'),
                          color: raw.isLiked ? postColor : (isLight ? '#222' : 'rgba(255,255,255,0.75)'),
                          boxShadow: raw.isLiked ? `0 4px 16px ${postColor}40` : 'none',
                        }}>
                        <IconHeart filled={raw.isLiked} size={18} />
                        <span className="text-sm font-black">{raw._count?.reactions || 0}</span>
                      </button>
                      <div className="flex items-center gap-2 text-[10px] font-black tracking-[0.2em] uppercase"
                        style={{ color: isLight ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.22)' }}>
                        <IconComment />
                        {postComments.length} ECOS
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* ── Right Panel: Side Panel (Author + Caption + Comments when media, or Comments when text-only) ── */}
        <div className="w-full lg:w-[420px] xl:w-[460px] flex-1 lg:h-full flex flex-col min-h-0 overflow-hidden relative z-10">
          {hasMedia ? (
            <>
              {/* ── Author Header in Side Panel ── */}
              {renderAuthorHeader(true)}
              {renderForkBanner()}

              {/* ── Scrollable Body: Caption + Reactions + Comments List ── */}
              <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col min-h-0">
                {/* Caption & BGM */}
                {renderMediaCaption()}

                {/* Reaction Bar */}
                {renderReactionBar()}

                {/* Comments Section Header */}
                <div
                  className="px-5 py-2.5 sm:py-3 flex items-center justify-between shrink-0"
                  style={{
                    background: 'transparent',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black tracking-[0.2em] uppercase" style={{ color: postColor }}>
                      ECOS
                    </span>
                    <span
                      className="text-[10px] font-black px-2 py-0.5 rounded-full"
                      style={{
                        background: isLight ? 'rgba(255,255,255,0.70)' : 'rgba(255,255,255,0.10)',
                        color: isLight ? '#222' : 'rgba(255,255,255,0.75)',
                      }}
                    >
                      {postComments.length}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold opacity-40 uppercase tracking-widest">
                    Respostas
                  </span>
                </div>

                {/* Comments List */}
                <div className="p-3 sm:p-4 space-y-3">
                  {postComments.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 text-center"
                      style={{ color: isLight ? 'rgba(0,0,0,0.30)' : 'rgba(255,255,255,0.45)' }}>
                      <div className="scale-[1.6] mb-3 opacity-60"><IconComment /></div>
                      <p className="text-[10px] font-black uppercase tracking-[0.25em] leading-relaxed">
                        O silêncio é absoluto.<br />Sê o primeiro a ecoar.
                      </p>
                    </div>
                  ) : (
                    postComments.filter(cm => !cm.parentId).map((cm: any) => (
                      <div key={cm.id} className="rounded-2xl p-3 sm:p-3.5 transition-all"
                        style={{
                          background: isLight ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.04)',
                          border: `1px solid ${isLight ? 'rgba(255,255,255,0.70)' : 'rgba(255,255,255,0.08)'}`,
                        }}>
                        <CommentItem cm={cm} allComments={postComments} postId={selectedPostId}
                          postAuthorId={raw.authorId} authUser={authUser} myProfile={myProfile}
                          isLight={isLight} c={c} textPrimary={textPrimary} textSecondary={textSecondary}
                          borderCol={borderCol} cardBg="bg-transparent" hiddenComments={hiddenComments}
                          setHiddenComments={setHiddenComments}
                          onReply={(cm) => { setReplyingTo(cm); modalInputRef.current?.focus(); }} />
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* When text-only: Comments Header at the top of the right panel with close button */}
              <div
                className="px-5 py-3 sm:py-3.5 flex items-center justify-between shrink-0"
                style={{
                  borderColor: isLight ? 'rgba(255,255,255,0.50)' : 'rgba(255,255,255,0.08)',
                  background: 'transparent',
                }}
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black tracking-[0.2em] uppercase" style={{ color: postColor }}>
                    ECOS
                  </span>
                  <span
                    className="text-[10px] font-black px-2 py-0.5 rounded-full"
                    style={{
                      background: isLight ? 'rgba(255,255,255,0.70)' : 'rgba(255,255,255,0.10)',
                      color: isLight ? '#222' : 'rgba(255,255,255,0.75)',
                    }}
                  >
                    {postComments.length}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold opacity-40 uppercase tracking-widest hidden sm:inline">
                    Respostas
                  </span>
                  <button
                    onClick={handleClose}
                    className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition-all hover:scale-110 active:scale-95"
                    style={{
                      background: isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.08)',
                      border: isLight ? '1px solid rgba(0,0,0,0.09)' : '1px solid rgba(255,255,255,0.15)',
                      color: isLight ? '#555' : 'rgba(255,255,255,0.7)',
                    }}
                    title="Fechar"
                  >
                    <IconClose size={14} />
                  </button>
                </div>
              </div>

              {/* Comments List (Scrollable) */}
              <div className="flex-1 overflow-y-auto custom-scrollbar p-3 sm:p-4 space-y-3 min-h-0">
                {postComments.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center"
                    style={{ color: isLight ? 'rgba(0,0,0,0.30)' : 'rgba(255,255,255,0.45)' }}>
                    <div className="scale-[1.8] mb-4 opacity-60"><IconComment /></div>
                    <p className="text-[10px] font-black uppercase tracking-[0.25em] leading-relaxed">
                      O silêncio é absoluto.<br />Sê o primeiro a ecoar.
                    </p>
                  </div>
                ) : (
                  postComments.filter(cm => !cm.parentId).map((cm: any) => (
                    <div key={cm.id} className="rounded-2xl p-3 sm:p-3.5 transition-all"
                      style={{
                        background: isLight ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.04)',
                        border: `1px solid ${isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.07)'}`,
                      }}>
                      <CommentItem cm={cm} allComments={postComments} postId={selectedPostId}
                        postAuthorId={raw.authorId} authUser={authUser} myProfile={myProfile}
                        isLight={isLight} c={c} textPrimary={textPrimary} textSecondary={textSecondary}
                        borderCol={borderCol} cardBg="bg-transparent" hiddenComments={hiddenComments}
                        setHiddenComments={setHiddenComments}
                        onReply={(cm) => { setReplyingTo(cm); modalInputRef.current?.focus(); }} />
                    </div>
                  ))
                )}
              </div>
            </>
          )}
          {/* Comment Input — docked at the bottom of the right panel */}
          <div
            className="shrink-0 w-full z-30 pointer-events-auto rounded-b-[1.75rem] sm:rounded-b-[2.5rem] lg:rounded-bl-none lg:rounded-br-[2.5rem] overflow-hidden relative"
            style={{
              background: 'transparent',
              borderTop: isLight ? '1px solid rgba(255, 255, 255, 0.50)' : '1px solid rgba(255, 255, 255, 0.10)',
              boxShadow: 'none',
            }}
          >
            {replyingTo && (
              <div className="flex items-center justify-between px-4 pt-2.5">
                <span className="text-[10px] font-bold truncate max-w-[240px]" style={{ color: isLight ? '#888' : '#aaa' }}>
                  Ecoando <span style={{ color: postColor }}>@{replyingTo.author?.profile?.username}</span>
                </span>
                <button onClick={() => setReplyingTo(null)} className="bg-transparent border-none cursor-pointer opacity-50 hover:opacity-100 transition-opacity"
                  style={{ color: isLight ? '#666' : '#aaa' }}>
                  <IconClose size={12} />
                </button>
              </div>
            )}
            <div className="flex items-center gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-2.5 sm:py-3">
              <Avatar src={myProfile?.avatarUrl} name={myProfile?.username} size="sm"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl shrink-0"
                style={{ border: `1.5px solid ${postColor}50` }} />
              <input
                ref={modalInputRef}
                type="text"
                placeholder="Escreve o teu eco..."
                className={`flex-1 bg-transparent border-none outline-none text-xs sm:text-sm py-1 min-w-0 ${textPrimary}`}
                style={{ caretColor: postColor }}
                value={modalCommentText}
                onChange={e => setModalCommentText(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleModalComment()}
              />
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                  className="bg-transparent border-none cursor-pointer text-base sm:text-lg hover:scale-110 transition-transform">
                  😊
                </button>
                <button
                  onClick={handleModalComment}
                  disabled={!modalCommentText.trim() || submitting}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center border-none cursor-pointer disabled:opacity-30 transition-all hover:scale-110 active:scale-95"
                  style={{ background: `linear-gradient(135deg, ${postColor}, #ec4899)`, color: '#fff' }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                  </svg>
                </button>
              </div>
            </div>
            {showEmojiPicker && (
              <div className="absolute bottom-full right-2 sm:right-4 mb-2 z-[120] scale-[0.85] sm:scale-[0.9] origin-bottom-right max-w-[calc(100vw-2.5rem)]">
                <EmojiPicker onSelect={e => { setModalCommentText(prev => prev + e); setShowEmojiPicker(false); }} onClose={() => setShowEmojiPicker(false)} />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Fullscreen Media Viewer with Floating Animated Details ── */}
      {fullscreenMedia && allMedia.length > 0 && (
        <div
          className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/92 backdrop-blur-3xl animate-in fade-in duration-300 select-none overflow-hidden"
          onClick={(e) => { e.stopPropagation(); setFullscreenMedia(false); }}
        >
          {/* Ambient color bloom behind the image */}
          <div className="absolute inset-[-20%] blur-[160px] opacity-25 pointer-events-none -z-10">
            {isVideo(allMedia[currentMediaIndex]) ? (
              <video src={resolveLazerMediaUrl(allMedia[currentMediaIndex])} muted loop autoPlay className="w-full h-full object-cover" />
            ) : (
              <img src={resolveLazerMediaUrl(allMedia[currentMediaIndex])} className="w-full h-full object-cover" />
            )}
          </div>

          {/* Floating Top Bar */}
          <div
            className="absolute top-4 sm:top-6 left-4 sm:left-6 right-4 sm:right-6 flex items-center justify-between z-40 pointer-events-none animate-in slide-in-from-top-4 duration-500"
            onClick={e => e.stopPropagation()}
          >
            {/* Author Capsule */}
            <div
              onClick={() => { setFullscreenMedia(false); onProfileClick?.(raw.authorId); }}
              className="pointer-events-auto flex items-center gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-2 rounded-full border border-white/15 bg-white/10 dark:bg-black/40 backdrop-blur-2xl shadow-xl cursor-pointer transition-all hover:scale-105 active:scale-95"
            >
              <Avatar
                src={authorInfo.avatar}
                name={authorInfo.name}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border object-cover"
                style={{ borderColor: postColor }}
              />
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5 leading-none">
                  <span className="font-bold text-xs sm:text-sm text-white tracking-tight">{authorInfo.name}</span>
                  <IconVerified />
                </div>
                <span className="text-[10px] text-white/60 font-medium tracking-wide" title={new Date(raw.createdAt).toLocaleString('pt-PT')}>
                  @{authorInfo.profile?.username || 'user'} · {formatTimeAgo(raw.createdAt)} · {new Date(raw.createdAt).toLocaleDateString('pt-PT')}
                </span>
              </div>
            </div>

            {/* Close Button */}
            <button
              onClick={() => setFullscreenMedia(false)}
              className="pointer-events-auto w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center border border-white/20 bg-white/10 dark:bg-black/40 text-white backdrop-blur-2xl shadow-xl cursor-pointer transition-all hover:scale-110 hover:bg-white/20 active:scale-95"
              title="Fechar (Esc)"
            >
              <IconClose size={18} />
            </button>
          </div>

          {/* Center Media */}
          <div
            className="relative max-w-[96vw] sm:max-w-[88vw] max-h-[78vh] sm:max-h-[82vh] flex items-center justify-center z-20 pointer-events-auto"
            onClick={e => e.stopPropagation()}
          >
            {isVideo(allMedia[currentMediaIndex]) ? (
              <ModernVideoPlayer
                key={allMedia[currentMediaIndex]}
                src={resolveLazerMediaUrl(allMedia[currentMediaIndex])}
                accentColor={postColor}
                className="w-full max-h-[76vh] sm:max-h-[82vh] rounded-2xl sm:rounded-3xl overflow-hidden shadow-[0_0_60px_rgba(0,0,0,0.8)]"
                showControlsEnabled={true}
                initialMuted={false}
              />
            ) : (
              <img
                key={allMedia[currentMediaIndex]}
                src={resolveLazerMediaUrl(allMedia[currentMediaIndex])}
                alt="fullscreen media"
                className="max-w-[96vw] sm:max-w-[88vw] max-h-[76vh] sm:max-h-[82vh] object-contain rounded-2xl sm:rounded-3xl shadow-[0_0_60px_rgba(0,0,0,0.8)] animate-in zoom-in-95 duration-300 transition-transform duration-300 hover:scale-[1.01]"
              />
            )}

            {/* Nav Arrows if multiple */}
            {allMedia.length > 1 && (
              <>
                {currentMediaIndex > 0 && (
                  <button
                    onClick={(e) => { e.stopPropagation(); prevMedia(); }}
                    className="absolute -left-3 sm:-left-6 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center border border-white/20 bg-black/50 text-white backdrop-blur-xl shadow-2xl cursor-pointer transition-all hover:scale-110 active:scale-95"
                    title="Anterior"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>
                  </button>
                )}
                {currentMediaIndex < allMedia.length - 1 && (
                  <button
                    onClick={(e) => { e.stopPropagation(); nextMedia(); }}
                    className="absolute -right-3 sm:-right-6 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center border border-white/20 bg-black/50 text-white backdrop-blur-xl shadow-2xl cursor-pointer transition-all hover:scale-110 active:scale-95"
                    title="Seguinte"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M9 6l6 6-6 6" /></svg>
                  </button>
                )}
              </>
            )}
          </div>

          {/* Floating Details Dock at the Bottom (n_likes, n_pub, n_partilhas) */}
          <div
            className="absolute bottom-6 sm:bottom-8 left-1/2 -translate-x-1/2 z-40 pointer-events-auto animate-in slide-in-from-bottom-6 duration-500"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-1.5 sm:gap-3 p-1.5 sm:p-2 px-3.5 sm:px-5 rounded-full border border-white/20 bg-white/10 dark:bg-black/50 backdrop-blur-2xl shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
              {/* n_likes */}
              <button
                onClick={() => toggleReaction(raw.id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full border-none cursor-pointer transition-all hover:scale-110 active:scale-95 ${raw.isLiked ? 'text-rose-400' : 'text-white/80 hover:text-white'}`}
                style={{
                  background: raw.isLiked ? 'rgba(244,63,94,0.18)' : 'transparent',
                }}
                title={raw.isLiked ? 'Gostei' : 'Gostar'}
              >
                <span className={raw.isLiked ? 'animate-heart-burst scale-110' : ''}>
                  <IconHeart filled={raw.isLiked} size={18} />
                </span>
                <span className="font-extrabold text-xs sm:text-sm text-white tracking-tight">
                  {raw._count?.reactions || 0}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-white/50 hidden sm:inline">
                  Likes
                </span>
              </button>

              <div className="w-px h-4 bg-white/20" />

              {/* n_pub / n_ecos */}
              <div
                className="flex items-center gap-2 px-3 py-1.5 rounded-full text-white/80 transition-all hover:text-white"
                title="Total de Ecos / Comentários"
              >
                <span className="text-white/90">
                  <IconComment />
                </span>
                <span className="font-extrabold text-xs sm:text-sm text-white tracking-tight">
                  {postComments.length}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-white/50 hidden sm:inline">
                  Ecos
                </span>
              </div>

              <div className="w-px h-4 bg-white/20" />

              {/* n_partilhas */}
              <button
                onClick={() => onCapturePost?.(raw)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full border-none bg-transparent cursor-pointer text-white/80 transition-all hover:text-white hover:scale-110 active:scale-95"
                title="Capturar / Partilhar para Status"
              >
                <IconShare size={16} />
                <span className="font-extrabold text-xs sm:text-sm text-white tracking-tight">
                  {(raw as any)._count?.shares || (raw as any).sharesCount || 0}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-white/50 hidden sm:inline">
                  Partilhas
                </span>
              </button>
            </div>

            {/* Media dots pagination if multiple */}
            {allMedia.length > 1 && (
              <div className="flex items-center justify-center gap-1.5 mt-2.5">
                {allMedia.map((_: any, i: number) => (
                  <div
                    key={i}
                    onClick={() => setCurrentMediaIndex(i)}
                    className="rounded-full transition-all duration-300 cursor-pointer"
                    style={{
                      width: i === currentMediaIndex ? 18 : 6,
                      height: 5,
                      background: i === currentMediaIndex ? postColor : 'rgba(255,255,255,0.3)',
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}


// ─── Main Component ───────────────────────────────────────────────────────────
interface LazerHomeViewProps {
  user?: LazerUserProfile;
  onProfileClick?: (userId: string) => void;
  onCommunityClick?: (communityId?: string) => void;
  initialPostId?: string | null;
  onPostOpened?: () => void;
}

const TABS = [
  { id: 'For You', label: '🔥 Em Alta' },
  { id: 'Following', label: '👥 Seguindo' },
  { id: 'Anime', label: '✨ Anime' },
  { id: 'Manga', label: '📖 Mangá' },
  { id: 'Media', label: '📸 Mídia' },
  { id: 'Discussions', label: '💬 Debates' },
];

export function LazerHomeView({ user, onProfileClick, onCommunityClick, initialPostId, onPostOpened }: LazerHomeViewProps) {
  const { user: authUser } = useAuthStore();
  const {
    feedPosts, createPost, editPost, fetchComments, comments,
    fetchFriends, fetchMyCommunities, fetchExploreCommunities,
    trendingTropes, fetchTrendingTropes, trendingDiscussions, fetchTrendingDiscussions, votePost, exploreCommunities,
    watchingNow, fetchWatchingNow, submitCheckIn, isFriend, myCommunities
  } = useLazerStore();
  const { currentTrack, isPlaying } = useMusicStore();

  const [activeTab, setActiveTab] = useState('For You');
  const [searchQuery, setSearchQuery] = useState('');
  const [postText, setPostText] = useState('');
  const [showTag, setShowTag] = useState(false);
  const [tag, setTag] = useState('');
  const [isSparkle, setIsSparkle] = useState(false);
  const [isPosting, setIsPosting] = useState(false);
  const [mediaFiles, setMediaFiles] = useState<string[]>([]);
  const [mediaPreviews, setMediaPreviews] = useState<string[]>([]);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [initialMediaIndex, setInitialMediaIndex] = useState(0);
  const [selectedFont, setSelectedFont] = useState('default');
  const [selectedColor, setSelectedColor] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [activeDiscussion, setActiveDiscussion] = useState<string | null>(null);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [showTropesModal, setShowTropesModal] = useState(false);
  const [tropesModalSection, setTropesModalSection] = useState<'tropes' | 'debates'>('tropes');
  const [openDebateId, setOpenDebateId] = useState<string | null>(null);
  const [showAdvancedModal, setShowAdvancedModal] = useState(false);
  const [editingPost, setEditingPost] = useState<any | null>(null);
  const [capturingPost, setCapturingPost] = useState<any | null>(null);
  const [forkingPost, setForkingPost] = useState<any | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isLight = user?.themeMode === 'light';
  const c = user?.themeColor || '#e879f9';
  const cardBg = isLight ? 'glass-panel-light' : 'glass-panel-dark';
  const borderCol = 'rgba(255, 255, 255, 0.12)';
  const textPrimary = isLight ? 'text-[#111]' : 'text-[#fff]';
  const textSecondary = isLight ? 'text-[#666]' : 'text-[#888]';

  // Current user profile (for composer & comments)
  const myProfile = authUser?.profile || null;

  const composerColors = [...PREMIUM_COLORS, { id: 'dynamic', value: isLight ? '#000' : '#fff', label: isLight ? 'Black' : 'Pure' }];

  useEffect(() => {
    fetchFriends();
    fetchMyCommunities();
    fetchExploreCommunities();
    fetchTrendingTropes();
    fetchTrendingDiscussions(undefined, 20);
    fetchWatchingNow();
  }, []);

  useEffect(() => {
    if (initialPostId) {
      setSelectedPostId(initialPostId);
      onPostOpened?.();
    }
  }, [initialPostId]);

  const handleMediaPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach(file => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const dataUrl = ev.target?.result as string;
        setMediaPreviews(prev => [...prev, dataUrl]);
        setMediaFiles(prev => [...prev, dataUrl]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleRemoveMedia = (index: number) => {
    setMediaPreviews(prev => prev.filter((_, i) => i !== index));
    setMediaFiles(prev => prev.filter((_, i) => i !== index));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCreate = async () => {
    if (!postText.trim() && mediaFiles.length === 0) return;
    setIsPosting(true);

    const tropeNames = tag.split(' ')
      .map(t => t.replace('#', '').trim())
      .filter(Boolean);

    await createPost(
      postText,
      mediaFiles.length > 0 ? mediaFiles : undefined,
      tropeNames.length > 0 ? tropeNames : undefined,
      isSparkle,
      selectedFont !== 'default' ? selectedFont : undefined,
      selectedColor || undefined
    );
    setPostText(''); setMediaPreviews([]); setMediaFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setTag(''); setIsSparkle(false); setShowTag(false); setSelectedFont('default'); setSelectedColor('');
    setIsPosting(false);
  };

  const handleOpenPost = async (postId: string) => {
    setSelectedPostId(postId);
    if (!comments[postId]) await fetchComments(postId);
  };

  const displayPosts = useMemo(() => {
    return feedPosts.filter(p => {
      // 1. Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const contentMatch = p.content?.toLowerCase().includes(q);
        const authorProfile = p.author?.profile;
        const authorMatch = authorProfile?.displayName?.toLowerCase().includes(q) ||
                            authorProfile?.username?.toLowerCase().includes(q);
        const tropeMatch = p.tropes?.some((t: any) => t.name.toLowerCase().includes(q));
        if (!contentMatch && !authorMatch && !tropeMatch) return false;
      }
      // 2. Active tag filter
      if (activeTag) {
        const tagToMatch = activeTag.replace('#', '').toLowerCase();
        const hasTrope = p.tropes?.some((t: any) => t.name.toLowerCase() === tagToMatch);
        if (!hasTrope) return false;
      }
      // 3. Tab filter
      if (activeTab === 'Following') {
        const isFollowedOrMe = isFriend(p.authorId) || p.authorId === authUser?.id;
        if (!isFollowedOrMe) return false;
      } else if (activeTab === 'Media') {
        const img = p.imageUrl;
        const hasMedia = img && (
          (Array.isArray(img) && img.length > 0) ||
          (typeof img === 'string' && (img.startsWith('[') ? (JSON.parse(img || '[]') as any[]).length > 0 : img.length > 0))
        );
        if (!hasMedia) return false;
      } else if (activeTab === 'Discussions') {
        if ((p._count?.comments || 0) === 0 && !p.communityId) return false;
      } else if (activeTab !== 'For You') {
        const tabMap: Record<string, string> = { 'Anime': 'anime', 'Manga': 'manga' };
        if (tabMap[activeTab]) {
          const hasTrope = p.tropes?.some((t: any) => t.name.toLowerCase() === tabMap[activeTab]);
          if (!hasTrope) return false;
        }
      }
      return true;
    }).sort((a, b) => {
      if (activeTab !== 'Discussions') return 0;
      const engA = (a.score ?? a._count?.reactions ?? 0) + (a._count?.comments ?? 0) * 2;
      const engB = (b.score ?? b._count?.reactions ?? 0) + (b._count?.comments ?? 0) * 2;
      return engB - engA;
    });
  }, [feedPosts, searchQuery, activeTag, activeTab, isFriend, authUser?.id]);

  return (
    <>
      <style>{`
        @keyframes heart-burst {
          0% { transform: scale(1); }
          50% { transform: scale(1.4); filter: brightness(1.5) drop-shadow(0 0 10px currentColor); }
          100% { transform: scale(1); }
        }
        @keyframes glow-pulse {
          0%, 100% { text-shadow: 0 0 5px rgba(255,255,255,0.1); }
          50% { text-shadow: 0 0 15px rgba(255,255,255,0.4); }
        }
        @keyframes bgm-bar-1 { 0% { height: 20%; } 100% { height: 100%; } }
        @keyframes bgm-bar-2 { 0% { height: 95%; } 100% { height: 25%; } }
        @keyframes bgm-bar-3 { 0% { height: 40%; } 100% { height: 100%; } }
        .animate-heart-burst { animation: heart-burst 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275); }
        .animate-glow-pulse { animation: glow-pulse 3s infinite ease-in-out; }
      `}</style>

      <PostDetailModal
        selectedPostId={selectedPostId} setSelectedPostId={setSelectedPostId}
        feedPosts={feedPosts} comments={comments} authUser={authUser} myProfile={myProfile}
        isLight={isLight} c={c} textPrimary={textPrimary} textSecondary={textSecondary}
        borderCol={borderCol} cardBg={cardBg} onProfileClick={onProfileClick}
        initialIndex={initialMediaIndex}
        onEditPost={(p: any) => setEditingPost(p)}
        onCapturePost={(p: any) => setCapturingPost(p)}
        onForkPost={(p: any) => setForkingPost(p)} />

      {showTropesModal ? (
        <TropesModal
          c={c}
          isLight={isLight}
          initialSection={tropesModalSection}
          onClose={() => setShowTropesModal(false)}
          onTropeClick={(t) => { setActiveTag(t); setActiveTab(''); setShowTropesModal(false); }}
          onCommunityClick={(cid) => onCommunityClick?.(cid)}
          onProfileClick={onProfileClick}
        />
      ) : (
      <div className="h-full w-full font-['Nunito',sans-serif] relative rounded-none md:rounded-[3rem] border-0 md:border border-white/20 liquid-glass-shell flex flex-col overflow-hidden transition-all duration-300">
        {/* Specular crest light arc */}
        <div className="hidden md:block absolute top-0 left-[6%] right-[6%] h-[1.5px] rounded-full pointer-events-none bg-gradient-to-r from-transparent via-white/50 to-transparent blur-[0.3px] z-30" />

        <DiscussionThreadModal
          post={
            openDebateId
              ? trendingDiscussions.find((p) => p.id === openDebateId) ||
                feedPosts.find((p) => p.id === openDebateId) ||
                null
              : null
          }
          onClose={() => setOpenDebateId(null)}
          onVote={(id, vt) => votePost(id, vt)}
          onProfileClick={onProfileClick}
          onCommunityClick={(cid) => onCommunityClick?.(cid)}
          onTropeClick={(t) => { setActiveTag(t); setActiveTab(''); setOpenDebateId(null); }}
          relatedPosts={trendingDiscussions}
          onSelectPost={(p) => setOpenDebateId(p.id)}
          accentColor={c}
          isLight={isLight}
        />

        {(showAdvancedModal || editingPost || forkingPost) && (
          <AdvancedPostModal
            isOpen={showAdvancedModal || !!editingPost || !!forkingPost}
            initialPost={editingPost}
            forkSourcePost={forkingPost}
            onClose={() => {
              setShowAdvancedModal(false);
              setEditingPost(null);
              setForkingPost(null);
            }}
            onSubmit={async (data) => {
              if (editingPost) {
                const res = await editPost(
                  editingPost.id,
                  data.content,
                  data.mediaFiles,
                  data.tropeNames,
                  data.titleFont,
                  data.titleColor
                );
                if (res) {
                  setEditingPost(null);
                  setShowAdvancedModal(false);
                }
                return !!res;
              } else {
                const res = await createPost(
                  data.content,
                  data.mediaFiles,
                  data.tropeNames,
                  data.isSparkle,
                  data.titleFont,
                  data.titleColor,
                  undefined,
                  data.forkedFromId
                );
                if (res) {
                  setShowAdvancedModal(false);
                  setForkingPost(null);
                }
                return !!res;
              }
            }}
            c={c}
            isLight={isLight}
            textPrimary={textPrimary}
            textSecondary={textSecondary}
            borderCol={borderCol}
            cardBg={cardBg}
          />
        )}

        <AestheticCaptureModal
          isOpen={Boolean(capturingPost)}
          onClose={() => setCapturingPost(null)}
          mode="post"
          post={capturingPost}
          themeColor={c}
          isLight={isLight}
        />

        {/* ── Top Ambient Command Center ── */}
        <div className="relative px-4 sm:px-6 py-3.5 border-b border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0 backdrop-blur-xl bg-white/[0.02]">
          {/* Left: Mode Title + Live Status */}
          <div className="flex items-center gap-3.5">
            <div
              className="w-10 h-10 rounded-2xl border border-white/20 flex items-center justify-center shadow-lg relative shrink-0"
              style={{
                background: `radial-gradient(circle at 30% 30%, ${c}88, rgba(255,255,255,0.05))`,
              }}
            >
              <span className="text-lg">🪐</span>
              <span
                className="absolute -top-1 -right-1 w-3 h-3 rounded-full animate-ping opacity-75"
                style={{ background: c }}
              />
              <span
                className="absolute -top-1 -right-1 w-3 h-3 rounded-full border-2 border-[#09090b]"
                style={{ background: c }}
              />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-black tracking-tight text-white uppercase flex items-center gap-2">
                  Alpha Stream
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-white/10 text-white/80 border border-white/15">
                    Core
                  </span>
                </h1>
              </div>
              <p className="text-xs text-white/50 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Rede Cósmica Sincronizada · {feedPosts.length} transmissões ativas
              </p>
            </div>
          </div>

          {/* Right: Live Interactive Search & Pro Studio Pill */}
          <div className="flex items-center gap-3 flex-1 max-w-md justify-end">
            {/* Live Search Input */}
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-white/40">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Pesquisar transmissões, autores, tags..."
                className="w-full pl-9 pr-8 py-2 rounded-full text-xs font-medium text-white placeholder-white/40 bg-white/[0.04] hover:bg-white/[0.08] focus:bg-white/[0.1] border border-white/15 focus:border-white/30 outline-none transition-all backdrop-blur-xl"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute inset-y-0 right-2.5 flex items-center text-white/40 hover:text-white cursor-pointer"
                >
                  <IconClose size={12} />
                </button>
              )}
            </div>

            {/* Pro Studio Button */}
            <button
              onClick={() => setShowAdvancedModal(true)}
              className="px-4 py-2 rounded-full text-xs font-black uppercase tracking-wider text-black flex items-center gap-1.5 transition-all shadow-lg hover:scale-105 active:scale-95 cursor-pointer shrink-0"
              style={{
                background: `linear-gradient(135deg, #ffffff, ${c})`,
              }}
            >
              <IconSparkle />
              <span className="hidden sm:inline">Estúdio Alpha</span>
            </button>
          </div>
        </div>

        {/* ── Main 3-Column Spatial Grid (Independent Column Scroll on Desktop) ── */}
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden px-3 md:px-4 lg:px-6 custom-scrollbar">
          <div className="w-full lg:h-full min-h-0 grid grid-cols-1 lg:grid-cols-[230px_1fr_240px] xl:grid-cols-[260px_1fr_290px] gap-6 items-start lg:items-stretch">

            {/* ── Left Column: Alpha Identity & Spatial Pilot Station ── */}
            <aside className="hidden lg:flex flex-col gap-5 h-full min-h-0 overflow-y-auto overscroll-contain custom-scrollbar py-4 lg:py-6 pr-1">
              {/* User Holo-Card */}
              <div className="rounded-[2.4rem] overflow-hidden bg-white/[0.03] hover:bg-white/[0.06] border border-white/15 hover:border-white/25 backdrop-blur-2xl transition-all duration-300 shadow-xl relative group">
                <div className="absolute top-0 left-0 right-0 h-24 bg-gradient-to-b from-white/10 via-transparent to-transparent pointer-events-none" />

                {/* Banner */}
                <div
                  className="h-24 relative overflow-hidden"
                  style={{
                    backgroundImage: user?.bannerUrl
                      ? `url('${resolveUrl(user.bannerUrl)}')`
                      : `linear-gradient(135deg, ${c}88, rgba(255,255,255,0.05))`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}
                >
                  {user?.bannerUrl?.match(/\.(mp4|webm|mov)(\?|$)/i) && (
                    <video
                      src={resolveUrl(user.bannerUrl)}
                      autoPlay
                      muted
                      loop
                      playsInline
                      className="absolute inset-0 w-full h-full object-cover z-0"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
                </div>

                {/* Avatar & Info */}
                <div className="px-5 pb-5 relative text-center flex flex-col items-center">
                  <div
                    onClick={() => onProfileClick?.(authUser?.id || '')}
                    className="mt-[-40px] mb-2.5 w-20 h-20 rounded-2xl border-2 border-white/40 ring-4 ring-black/30 shadow-[0_8px_24px_rgba(0,0,0,0.4)] overflow-hidden shrink-0 cursor-pointer bg-white/10 backdrop-blur-md hover:scale-105 transition-transform relative z-10"
                  >
                    <Avatar
                      src={user?.avatarUrl}
                      name={user?.displayName || user?.username || 'U'}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div
                    onClick={() => onProfileClick?.(authUser?.id || '')}
                    className="cursor-pointer group/title w-full flex flex-col items-center"
                  >
                    <DisplayName
                      profile={user}
                      fallbackName={user?.displayName || 'Alpha'}
                      className="font-black text-base group-hover/title:text-emerald-300 transition-colors flex justify-center w-full"
                    />
                    <div className="text-xs text-white/50 font-bold mt-0.5">@{user?.username || 'user'}</div>
                  </div>

                  {user?.bio && (
                    <p className="text-[11px] text-white/70 line-clamp-2 mt-2 leading-relaxed px-1">
                      {user.bio}
                    </p>
                  )}

                  {/* Relics showcase */}
                  {user?.relics && user.relics.length > 0 && (
                    <div className="flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full bg-white/5 border border-white/10">
                      {user.relics.map((r, i) => (
                        <span key={i} className="text-sm hover:scale-125 transition-transform cursor-pointer">
                          {r}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Now Playing Bar if track active */}
                  {currentTrack && (
                    <div className="w-full mt-3 p-2 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center gap-2 text-left">
                      <div
                        className={`w-7 h-7 rounded-full bg-black/60 border border-white/20 flex items-center justify-center shrink-0 ${isPlaying ? 'animate-spin' : ''}`}
                        style={{ animationDuration: '4s' }}
                      >
                        <div className="w-2 h-2 rounded-full" style={{ background: c }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-black text-white truncate">{currentTrack.title}</p>
                        <p className="text-[9px] text-white/50 uppercase tracking-wider truncate">{currentTrack.artist}</p>
                      </div>
                    </div>
                  )}

                  {/* Stats Matrix */}
                  <div className="grid grid-cols-3 w-full text-center pt-3.5 mt-3.5 border-t border-white/[0.08]">
                    {(user?.stats?.slice(0, 3) || [
                      { label: 'POSTS', value: feedPosts.filter(p => p.authorId === authUser?.id).length.toString() },
                      { label: 'AMIGOS', value: '12' },
                      { label: 'ECOS', value: '88' },
                    ]).map((s) => (
                      <div key={s.label} className="cursor-pointer group/stat">
                        <div className="font-black text-sm text-white group-hover/stat:text-emerald-300 transition-colors">
                          {s.value}
                        </div>
                        <div className="text-[9px] font-bold tracking-widest mt-0.5 uppercase text-white/40">
                          {s.label}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* My Communities */}
              <MyCommunities
                c={c}
                isLight={isLight}
                textPrimary={textPrimary}
                textSecondary={textSecondary}
                borderCol={borderCol}
                cardBg={cardBg}
                onCommunityClick={onCommunityClick}
              />
            </aside>

            {/* ── Center Column: The Stream of Chronicles ── */}
            <main className="flex flex-col gap-5 w-full lg:h-full min-h-0 lg:overflow-y-auto lg:overscroll-contain custom-scrollbar py-3 md:py-4 lg:py-6 lg:pr-1">
              {/* Tabs Segmented Capsule */}
              <div className="shrink-0 p-1.5 rounded-full bg-white/[0.03] border border-white/10 backdrop-blur-2xl flex items-center gap-1.5 overflow-x-auto custom-scrollbar">
                {TABS.map((tab) => {
                  const isTabActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => {
                        setActiveTab(tab.id);
                        setActiveTag(null);
                      }}
                      className={`px-4 py-2 rounded-full text-xs font-black whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                        isTabActive
                          ? 'bg-white text-black shadow-lg scale-[1.02]'
                          : 'text-white/60 hover:text-white hover:bg-white/[0.06]'
                      }`}
                    >
                      <span>{tab.label}</span>
                    </button>
                  );
                })}

                {activeTag && (
                  <button
                    onClick={() => setActiveTag(null)}
                    className="px-3 py-1.5 rounded-full text-xs font-bold text-white bg-emerald-500/20 border border-emerald-500/40 flex items-center gap-1.5 cursor-pointer ml-auto"
                  >
                    <span>{activeTag}</span>
                    <IconClose size={12} />
                  </button>
                )}
              </div>

              {/* ── The Cosmic Studio (Composer) ── */}
              <div
                className={`rounded-[2.4rem] p-5 bg-white/[0.03] hover:bg-white/[0.05] border border-white/15 hover:border-white/25 backdrop-blur-2xl transition-all duration-300 shadow-2xl relative ${
                  showEmojiPicker ? 'z-40' : 'z-20'
                } ${isSparkle ? 'ring-2 ring-amber-400/30' : ''}`}
              >
                <div className="flex gap-4 items-start">
                  <div
                    onClick={() => onProfileClick?.(authUser?.id || '')}
                    className="cursor-pointer hover:scale-105 transition-transform shrink-0"
                  >
                    <Avatar
                      src={myProfile?.avatarUrl}
                      name={myProfile?.displayName || myProfile?.username || 'U'}
                      className="w-11 h-11 rounded-2xl border border-white/20 object-cover shadow-md"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-black text-white/50 uppercase tracking-wider flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: c }} />
                        Transmissão Cósmica
                      </span>
                      {isSparkle && (
                        <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/30 animate-pulse">
                          ✨ Sparkle Aura Ativa
                        </span>
                      )}
                    </div>

                    <textarea
                      className="w-full border-none resize-none text-sm bg-transparent min-h-[56px] outline-none text-white placeholder-white/35 font-medium leading-relaxed"
                      placeholder="O que está a acontecer no teu universo? Partilha histórias, ideias ou criações..."
                      value={postText}
                      onChange={(e) => setPostText(e.target.value)}
                      rows={2}
                    />

                    {/* Media Previews */}
                    {mediaPreviews.length > 0 && (
                      <div className="flex gap-2.5 overflow-x-auto pb-3 mt-2 custom-scrollbar">
                        {mediaPreviews.map((p, idx) => (
                          <div
                            key={idx}
                            className="relative shrink-0 w-28 h-28 rounded-2xl overflow-hidden border border-white/20 shadow-lg group/preview"
                          >
                            {p.match(/\.(mp4|webm|mov|ogg)(\?|$)/i) || p.startsWith('data:video') ? (
                              <video src={p} className="w-full h-full object-cover" muted />
                            ) : (
                              <img src={p} alt="preview" className="w-full h-full object-cover" />
                            )}
                            <button
                              onClick={() => handleRemoveMedia(idx)}
                              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 hover:bg-red-500 text-white flex items-center justify-center border-none cursor-pointer transition-all backdrop-blur-md shadow-md"
                            >
                              <IconClose size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {showTag && (
                      <input
                        type="text"
                        placeholder="#tag ou #tropes..."
                        value={tag}
                        onChange={(e) => setTag(e.target.value)}
                        className="w-full mt-2 text-xs px-3.5 py-2 rounded-xl border border-white/15 bg-white/[0.04] text-white placeholder-white/40 outline-none backdrop-blur-md"
                      />
                    )}

                    {/* Composer Action Toolbar */}
                    <div className="flex flex-wrap items-center justify-between pt-3.5 mt-3 border-t border-white/[0.08] gap-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <input
                          ref={fileInputRef}
                          type="file"
                          multiple
                          accept="image/*,video/*"
                          className="hidden"
                          onChange={handleMediaPick}
                        />

                        <button
                          onClick={() => fileInputRef.current?.click()}
                          className={`w-9 h-9 rounded-xl border border-white/10 hover:border-white/25 flex items-center justify-center transition-all cursor-pointer ${
                            mediaPreviews.length > 0 ? 'bg-white/15 text-white' : 'bg-white/5 text-white/70 hover:text-white'
                          }`}
                          title="Adicionar Imagem ou Vídeo"
                        >
                          <IconImage />
                        </button>

                        <button
                          onClick={() => setIsSparkle(!isSparkle)}
                          className={`w-9 h-9 rounded-xl border border-white/10 hover:border-white/25 flex items-center justify-center transition-all cursor-pointer ${
                            isSparkle ? 'bg-amber-400/20 text-amber-300 border-amber-400/40' : 'bg-white/5 text-white/70 hover:text-white'
                          }`}
                          title="Efeito Sparkle Holográfico"
                        >
                          <IconSparkle />
                        </button>

                        <button
                          onClick={() => setShowTag(!showTag)}
                          className={`w-9 h-9 rounded-xl border border-white/10 hover:border-white/25 flex items-center justify-center transition-all cursor-pointer ${
                            showTag ? 'bg-white/15 text-white' : 'bg-white/5 text-white/70 hover:text-white'
                          }`}
                          title="Adicionar Tags e Tropos"
                        >
                          <IconTag />
                        </button>

                        <div className="relative">
                          <button
                            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                            className="w-9 h-9 rounded-xl border border-white/10 hover:border-white/25 bg-white/5 text-white/70 hover:text-white flex items-center justify-center transition-all cursor-pointer"
                            title="Inserir Emoji"
                          >
                            <IconEmoji />
                          </button>
                          {showEmojiPicker && (
                            <div className="absolute top-full left-0 mt-2 z-50">
                              <EmojiPicker
                                onSelect={(e) => {
                                  setPostText((p) => p + e);
                                  setShowEmojiPicker(false);
                                }}
                                onClose={() => setShowEmojiPicker(false)}
                              />
                            </div>
                          )}
                        </div>

                        <CustomFontSelector
                          selected={selectedFont}
                          onSelect={setSelectedFont}
                          fonts={PREMIUM_FONTS}
                          borderColor="rgba(255,255,255,0.15)"
                          textColor="text-white"
                          isLightMode={false}
                        />

                        <div className="flex gap-1 items-center px-2 py-1.5 rounded-xl border border-white/15 bg-white/5">
                          {composerColors.map((col) => (
                            <button
                              key={col.id}
                              onClick={() => setSelectedColor(selectedColor === col.value ? '' : col.value)}
                              className="w-3.5 h-3.5 rounded-full border-none cursor-pointer transition-all hover:scale-125"
                              style={{
                                background: col.value,
                                outline: selectedColor === col.value ? '2px solid #fff' : 'none',
                                opacity: selectedColor === col.value ? 1 : 0.6,
                              }}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAdvancedModal(true)}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-black transition-all cursor-pointer hover:scale-105 active:scale-95 border border-white/15 bg-white/5 text-white/80 hover:text-white"
                          title="Abrir Estúdio Completo de Publicação"
                        >
                          <IconSparkle />
                          <span className="hidden sm:inline">Estúdio Avançado</span>
                        </button>

                        <button
                          onClick={handleCreate}
                          disabled={(!postText.trim() && mediaFiles.length === 0) || isPosting}
                          className="px-6 py-2 rounded-full font-black text-xs uppercase tracking-wider text-black cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:scale-105 active:scale-95 shadow-xl flex items-center gap-1.5"
                          style={{
                            background: `linear-gradient(135deg, #ffffff, ${c})`,
                          }}
                        >
                          {isPosting ? 'A publicar...' : 'Publicar ✦'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Active discussion banner */}
              {activeDiscussion && (
                <div className="rounded-2xl px-5 py-3.5 flex items-center justify-between border border-white/15 bg-white/[0.04] backdrop-blur-xl shadow-lg">
                  <div className="flex items-center gap-2.5">
                    <span className="text-base">💬</span>
                    <span className="text-sm font-black text-white">{activeDiscussion}</span>
                  </div>
                  <button onClick={() => setActiveDiscussion(null)} className="text-white/50 hover:text-white cursor-pointer transition-colors">
                    <IconClose size={14} />
                  </button>
                </div>
              )}

              {/* ── Dedicated Compact Hot Discussions Feed inside Lazer ── */}
              {(activeTab === 'For You' || activeTab === 'Discussions') && !searchQuery && !activeTag && trendingDiscussions.length > 0 && (
                <section className="rounded-[2.2rem] p-4 sm:p-5 liquid-glass-shell relative overflow-hidden flex flex-col gap-3.5">
                  <div className="hidden md:block absolute top-0 left-[8%] right-[8%] h-[1px] rounded-full pointer-events-none bg-gradient-to-r from-transparent via-white/50 to-transparent" />
                  <div className="flex items-center justify-between gap-2 px-1">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/25 flex items-center justify-center text-xs">
                        🔥
                      </span>
                      <div>
                        <h3 className="text-xs sm:text-sm font-black text-white tracking-tight leading-none">
                          Debates Quentes na Rede &amp; Guildas
                        </h3>
                        <p className="text-[10px] text-white/45 font-semibold mt-0.5">
                          Discussões em alta públicas e das tuas comunidades
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setTropesModalSection('debates');
                        setShowTropesModal(true);
                      }}
                      className="text-[11px] font-black uppercase tracking-wider bg-transparent border-none cursor-pointer hover:underline shrink-0"
                      style={{ color: c }}
                    >
                      Ver todos →
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {trendingDiscussions.slice(0, 3).map((d) => {
                      const title = (d.content || '').split('\n')[0];
                      const myVote = d.myVote ?? (d.isLiked ? 'upvote' : null);
                      const score = typeof d.score === 'number' ? d.score : (d.upvotes ?? d._count?.reactions ?? 0) - (d.downvotes ?? 0);
                      const replies = comments[d.id]?.length ?? d._count?.comments ?? 0;

                      return (
                        <div
                          key={`hot-${d.id}`}
                          onClick={() => setOpenDebateId(d.id)}
                          className="rounded-2xl p-3 bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 hover:border-white/25 transition-all cursor-pointer flex flex-col justify-between gap-2.5 group"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1.5 mb-1.5">
                              <span className="px-2 py-0.5 rounded-full bg-white/10 text-[9px] font-black text-white/80 truncate max-w-[140px]">
                                {d.community
                                  ? `${d.community.iconEmoji || '🌐'} c/${d.community.name}${!d.community.isPublic ? ' 🔒' : ''}`
                                  : '🪐 Rede Pública'}
                              </span>
                            </div>
                            <h4 className="text-xs font-black text-white group-hover:text-amber-300 transition-colors line-clamp-2 leading-snug">
                              <EmojiRenderer content={title} emojiSize={14} />
                            </h4>
                          </div>

                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-[10px] font-bold text-white/60"
                          >
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => votePost(d.id, 'upvote')}
                                className={`px-1.5 py-0.5 rounded-md border cursor-pointer transition-colors ${
                                  myVote === 'upvote'
                                    ? 'bg-emerald-500 text-black border-transparent font-black'
                                    : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                                }`}
                                title="Upvote"
                              >
                                ▲
                              </button>
                              <span className="px-1 font-black text-white tabular-nums">{score}</span>
                              <button
                                type="button"
                                onClick={() => votePost(d.id, 'downvote')}
                                className={`px-1.5 py-0.5 rounded-md border cursor-pointer transition-colors ${
                                  myVote === 'downvote'
                                    ? 'bg-rose-500 text-white border-transparent font-black'
                                    : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                                }`}
                                title="Downvote"
                              >
                                ▼
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => setOpenDebateId(d.id)}
                              className="bg-transparent border-none text-white/60 hover:text-white cursor-pointer font-bold"
                            >
                              💬 {replies}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* ── Posts Stream ── */}
              <div className="flex flex-col gap-5">
                {displayPosts.length === 0 ? (
                  <div className="py-24 text-center flex flex-col items-center justify-center gap-3 bg-white/[0.02] border border-white/10 rounded-[2.4rem] backdrop-blur-xl">
                    <div className="w-16 h-16 rounded-full bg-white/5 border border-white/15 flex items-center justify-center text-white/40 text-2xl">
                      🪐
                    </div>
                    <h4 className="text-sm font-black text-white uppercase tracking-widest">
                      {searchQuery ? `Nenhum resultado para "${searchQuery}"` : activeTag ? `Nenhuma publicação com ${activeTag}` : 'Nenhuma transmissão encontrada'}
                    </h4>
                    <p className="text-xs text-white/50 max-w-xs">
                      {searchQuery
                        ? 'Tenta pesquisar por outros termos ou limpa a pesquisa.'
                        : 'Sê o pioneiro a transmitir uma nova história para a constelação Alpha!'}
                    </p>
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        className="mt-2 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
                      >
                        Limpar Pesquisa
                      </button>
                    )}
                  </div>
                ) : (
                  displayPosts.map((post: any) => (
                    <div key={post.id} className="relative">
                      {post.isSparkle && <div className="absolute -top-1 -right-1 z-10 w-4 h-4 text-yellow-400 rotate-12"><IconSparkle /></div>}
                      <div className={post.isSparkle ? 'p-[2px] rounded-[2.4rem]' : ''} style={{ background: post.isSparkle ? `linear-gradient(135deg, ${c}, transparent, ${c})` : 'transparent' }}>
                        <PostCard
                          post={post}
                          isOwner={post.authorId === authUser?.id}
                          openModal={() => handleOpenPost(post.id)}
                          onProfileClick={onProfileClick}
                          authUser={authUser}
                          myProfile={myProfile}
                          isLight={isLight} c={c}
                          textPrimary={textPrimary} textSecondary={textSecondary}
                          cardBg={cardBg} borderCol={borderCol}
                          setSelectedPostId={setSelectedPostId}
                          setInitialMediaIndex={setInitialMediaIndex}
                          onEditPost={(p: any) => setEditingPost(p)}
                          onCapturePost={(p: any) => setCapturingPost(p)}
                          onForkPost={(p: any) => setForkingPost(p)} />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </main>

            {/* ── Right Column: Alpha Radar & Live Signals ── */}
            <aside className="hidden lg:flex flex-col gap-5 h-full min-h-0 overflow-y-auto overscroll-contain custom-scrollbar py-4 lg:py-6 pr-1">
              {/* Comunidades em Órbita */}
              <div className="rounded-[2.2rem] p-5 bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-white/20 backdrop-blur-2xl transition-all shadow-xl">
                <div className="flex items-center gap-2 mb-3.5">
                  <div className="w-7 h-7 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center border border-indigo-500/20">
                    <IconFlame />
                  </div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-white">Comunidades em Órbita</h3>
                  <button onClick={() => onCommunityClick?.()} className="ml-auto text-[10px] font-black uppercase tracking-widest bg-transparent border-none cursor-pointer hover:underline" style={{ color: c }}>Ver todas</button>
                </div>
                <div className="flex flex-col gap-3">
                  {exploreCommunities.length === 0 ? (
                    <div className="py-8 flex flex-col items-center justify-center gap-2 opacity-30">
                      <div className="text-2xl">🌐</div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-white">A carregar...</p>
                    </div>
                  ) : (
                    exploreCommunities.slice(0, 3).map(com => (
                      <CommunityPreviewCard
                        key={com.id}
                        community={com}
                        c={c}
                        isLight={isLight}
                        cardBg={cardBg}
                        borderCol={borderCol}
                        textPrimary={textPrimary}
                        textSecondary={textSecondary}
                        onClick={() => onCommunityClick?.(com.id)}
                      />
                    ))
                  )}
                </div>
              </div>

              {/* Trending Tropes */}
              <TrendingWidget
                c={c} isLight={isLight} textPrimary={textPrimary} textSecondary={textSecondary}
                borderCol={borderCol} cardBg={cardBg}
                onTagClick={(tag) => { setActiveTag(tag); setActiveTab(''); }}
                onVerTodas={() => {
                  setTropesModalSection('tropes');
                  setShowTropesModal(true);
                }} />

              {/* Watching Now Radar */}
              <WatchingWidget c={c} isLight={isLight} textPrimary={textPrimary} textSecondary={textSecondary} borderCol={borderCol} cardBg={cardBg} watchingNow={watchingNow} onSubmitCheckIn={submitCheckIn} />

              {/* Hot Discussions */}
              <HotDiscussionsWidget
                c={c}
                discussions={trendingDiscussions}
                onOpenThread={(id: string) => setOpenDebateId(id)}
                onVerTodos={() => {
                  setTropesModalSection('debates');
                  setShowTropesModal(true);
                }}
              />

              {/* Active Now Radar */}
              <ActiveNowWidget c={c} isLight={isLight} textPrimary={textPrimary} textSecondary={textSecondary} borderCol={borderCol} cardBg={cardBg}
                feedPosts={feedPosts} authUserId={authUser?.id} onProfileClick={onProfileClick} />
            </aside>
          </div>
        </div>
      </div>
      )}
    </>
  );
}
