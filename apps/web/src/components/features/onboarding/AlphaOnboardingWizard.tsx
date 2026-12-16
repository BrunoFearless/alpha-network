'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useAuthStore } from '@/store/auth.store';
import { resolveUrl } from '@/lib/api';
import { DisplayName, FONT_OPTIONS, EFFECT_OPTIONS, COLOR_OPTIONS } from '@/components/ui/DisplayName';
import type { AmbientSettings } from '@/app/main/AmbientCustomizer';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

const BANNER_PRESETS = [
  { color: '#0d0e10', label: 'Void' },
  { color: '#1a1a2e', label: 'Midnight' },
  { color: '#4c1d95', label: 'Purple' },
  { color: '#1e3a5f', label: 'Ocean' },
  { color: '#14532d', label: 'Forest' },
  { color: '#7f1d1d', label: 'Crimson' },
  { color: '#0f172a', label: 'Slate' },
  { color: '#f8fafc', label: 'Pearl' },
];

const THEME_ACCENTS = [
  { label: 'Indigo', color: '#6366f1' },
  { label: 'Violet', color: '#8b5cf6' },
  { label: 'Pink', color: '#e879f9' },
  { label: 'Rose', color: '#f43f5e' },
  { label: 'Crimson', color: '#ef4444' },
  { label: 'Emerald', color: '#1ed760' },
  { label: 'Teal', color: '#14b8a6' },
  { label: 'Sky', color: '#0ea5e9' },
];

const AURORA_THEMES = [
  { id: 'aurora', label: 'Aurora Boreal', gradient: 'linear-gradient(135deg, #6366f1, #ec4899, #14b8a6)' },
  { id: 'midnight', label: 'Noite Espacial', gradient: 'linear-gradient(135deg, #09090b, #1e1b4b, #312e81)' },
  { id: 'ocean', label: 'Oceano Profundo', gradient: 'linear-gradient(135deg, #0ea5e9, #6366f1, #14b8a6)' },
  { id: 'forest', label: 'Esmeralda', gradient: 'linear-gradient(135deg, #10b981, #0ea5e9, #1e293b)' },
  { id: 'crimson', label: 'Cinema Carmesim', gradient: 'linear-gradient(135deg, #450a0a, #ef4444, #8b5cf6)' },
  { id: 'neon', label: 'Cyber Neon', gradient: 'linear-gradient(135deg, #ec4899, #6366f1, #14b8a6)' },
];

const STATUS_CHIPS = [
  '✨ Explorando a Alpha',
  '🎨 Criando arte',
  '🎧 No meu som',
  '🎬 Assistindo no Watch',
  '💻 Construindo projetos',
];

const NETWORK_SPACES = [
  {
    id: 'lazer',
    label: 'Alpha Lazer',
    desc: 'Feed social, amigos & perfil espacial',
    color: '#22c55e',
    emoji: '🎮',
    path: '/main/lazer',
    coreMode: 'lazer',
  },
  {
    id: 'art',
    label: 'Alpha Art',
    desc: 'Galeria, repositórios & forks criativos',
    color: '#e879f9',
    emoji: '🎨',
    path: '/main/lazer?view=art',
    coreMode: 'lazer',
  },
  {
    id: 'watch',
    label: 'Alpha Watch',
    desc: 'Cinema, Shorts & canais ao vivo',
    color: '#ef4444',
    emoji: '🎬',
    path: '/main/lazer?view=watch',
    coreMode: 'lazer',
  },
  {
    id: 'music',
    label: 'Alpha Music',
    desc: 'Discografias, playlists & som na rede',
    color: '#1ed760',
    emoji: '🎵',
    path: '/main/lazer?view=music',
    coreMode: 'lazer',
  },
  {
    id: 'community',
    label: 'Community',
    desc: 'Servidores, canais & voz em grupo',
    color: '#38bdf8',
    emoji: '🏘️',
    path: '/main/community',
    coreMode: 'community',
  },
  {
    id: 'creator',
    label: 'Creator',
    desc: 'Artigos, histórias & portfólio',
    color: '#a855f7',
    emoji: '✍️',
    path: '/main/creator',
    coreMode: 'creator',
  },
  {
    id: 'developer',
    label: 'Developer',
    desc: 'Projetos, código & ficheiros',
    color: '#3b82f6',
    emoji: '💻',
    path: '/main/developer',
    coreMode: 'developer',
  },
  {
    id: 'bots',
    label: 'Bots & IA',
    desc: 'Automações & assistentes inteligentes',
    color: '#14b8a6',
    emoji: '⚙️',
    path: '/main/bots',
    coreMode: 'bots',
  },
];

const STEPS = [
  { id: 'identity', title: 'Identidade', subtitle: 'Como queres ser conhecido na rede' },
  { id: 'media', title: 'Foto & Capa', subtitle: 'Dá rosto e atmosfera ao teu perfil' },
  { id: 'theme', title: 'Tema & Ambiente', subtitle: 'Escolhe o clima visual do teu espaço' },
  { id: 'style', title: 'Cores & Nome', subtitle: 'Personaliza o brilho do teu nome' },
  { id: 'spaces', title: 'Seus Modos', subtitle: 'Seleciona os mundos que queres explorar' },
];

interface AlphaOnboardingWizardProps {
  open: boolean;
  onClose: () => void;
  onApplyAmbient?: (patch: Partial<AmbientSettings>) => void;
  onNavigate?: (path: string) => void;
}

export function AlphaOnboardingWizard({
  open,
  onClose,
  onApplyAmbient,
  onNavigate,
}: AlphaOnboardingWizardProps) {
  const { user, accessToken, updateUserProfile } = useAuthStore();
  const profile = user?.profile;

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  // Step 1 — Identity
  const [displayName, setDisplayName] = useState('');
  const [status, setStatus] = useState('✨ Explorando a Alpha');
  const [bio, setBio] = useState('');

  // Step 2 — Avatar & Banner
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerColor, setBannerColor] = useState('#1a1a2e');

  // Step 3 — Theme & Environment
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>('dark');
  const [auroraTheme, setAuroraTheme] = useState('aurora');

  // Step 4 — Accent & Name Styling
  const [themeColor, setThemeColor] = useState('#6366f1');
  const [nameFont, setNameFont] = useState('inherit');
  const [nameEffect, setNameEffect] = useState('solido');
  const [nameColor, setNameColor] = useState('#FFFFFF');

  // Step 5 — Spaces
  const [selectedSpaces, setSelectedSpaces] = useState<string[]>(['lazer', 'art', 'watch', 'music']);
  const [startDestination, setStartDestination] = useState<string>('/main');

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const prevOpenRef = useRef(false);
  const avatarBlobRef = useRef<string | null>(null);
  const bannerBlobRef = useRef<string | null>(null);
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  // Initialize defaults only when wizard opens (avoids wiping step/previews on background profile refresh)
  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (!justOpened) return;

    let draftName = '';
    try {
      draftName = sessionStorage.getItem('alpha_onboarding_draft_name') || '';
    } catch {}

    const laz = (profile?.lazerData as any) || {};
    setDisplayName(draftName || profile?.displayName || profile?.username || '');
    setStatus(profile?.status || '✨ Explorando a Alpha');
    setBio(profile?.bio || '');
    setAvatarPreview(profile?.avatarUrl || null);
    setBannerPreview(profile?.bannerUrl || null);
    setAvatarFile(null);
    setBannerFile(null);
    setAvatarLoadError(false);
    setBannerColor(profile?.bannerColor || '#1a1a2e');
    setThemeMode(laz.themeMode === 'light' ? 'light' : 'dark');
    setAuroraTheme(profile?.auroraTheme || 'aurora');
    setThemeColor(laz.themeColor || '#6366f1');
    const resolvedInitialFont =
      FONT_OPTIONS.find((f) => f.id === profile?.nameFont || f.value === profile?.nameFont)?.value || 'inherit';
    setNameFont(resolvedInitialFont);
    setNameEffect(profile?.nameEffect || 'solido');
    setNameColor(profile?.nameColor || '#FFFFFF');
    if (Array.isArray(laz.favoriteSpaces) && laz.favoriteSpaces.length > 0) {
      setSelectedSpaces(laz.favoriteSpaces);
    }
    setStep(0);
  }, [open, profile]);

  // Revoke any active object URLs only when the component unmounts
  useEffect(() => {
    return () => {
      if (avatarBlobRef.current) URL.revokeObjectURL(avatarBlobRef.current);
      if (bannerBlobRef.current) URL.revokeObjectURL(bannerBlobRef.current);
    };
  }, []);

  // Scroll step body back to top on step change (important on mobile vertical scroll)
  useEffect(() => {
    bodyScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  if (!open) return null;

  const currentAurora = AURORA_THEMES.find((t) => t.id === auroraTheme) || AURORA_THEMES[0];
  const isLight = themeMode === 'light';
  const username = profile?.username || 'alpha';
  const effectiveName = displayName.trim() || username;

  const toggleSpace = (spaceId: string) => {
    setSelectedSpaces((prev) =>
      prev.includes(spaceId) ? prev.filter((id) => id !== spaceId) : [...prev, spaceId]
    );
  };

  const handleAvatarPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (avatarBlobRef.current) URL.revokeObjectURL(avatarBlobRef.current);
    const url = URL.createObjectURL(file);
    avatarBlobRef.current = url;
    setAvatarLoadError(false);
    setAvatarFile(file);
    setAvatarPreview(url);
  };

  const handleBannerPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (bannerBlobRef.current) URL.revokeObjectURL(bannerBlobRef.current);
    const url = URL.createObjectURL(file);
    bannerBlobRef.current = url;
    setBannerFile(file);
    setBannerPreview(url);
  };

  const handleFinish = async (skippedAll = false) => {
    if (!accessToken) {
      onClose();
      return;
    }

    setSaving(true);
    try {
      let finalAvatarUrl = avatarPreview?.startsWith('blob:') ? undefined : avatarPreview || undefined;
      let finalBannerUrl = bannerPreview?.startsWith('blob:') ? undefined : bannerPreview || undefined;

      if (!skippedAll && avatarFile) {
        const fd = new FormData();
        fd.append('file', avatarFile);
        const res = await fetch(`${API}/api/v1/users/me/avatar`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}` },
          body: fd,
        });
        if (res.ok) {
          const json = await res.json();
          finalAvatarUrl = json.data?.avatarUrl || finalAvatarUrl;
        }
      }

      if (!skippedAll && bannerFile) {
        const fd = new FormData();
        fd.append('file', bannerFile);
        const res = await fetch(`${API}/api/v1/users/me/banner`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}` },
          body: fd,
        });
        if (res.ok) {
          const json = await res.json();
          finalBannerUrl = json.data?.bannerUrl || finalBannerUrl;
        }
      }

      const existingLazerData = (profile?.lazerData as any) || {};
      const nextLazerData = skippedAll
        ? { ...existingLazerData, onboardingCompleted: true }
        : {
            ...existingLazerData,
            themeColor,
            themeMode,
            favoriteSpaces: selectedSpaces,
            onboardingCompleted: true,
          };

      const profilePayload = skippedAll
        ? { lazerData: nextLazerData }
        : {
            displayName: effectiveName.slice(0, 32),
            bio: bio.trim().slice(0, 200),
            status: status.trim().slice(0, 100),
            ...(finalAvatarUrl !== undefined && { avatarUrl: finalAvatarUrl }),
            ...(finalBannerUrl !== undefined && { bannerUrl: finalBannerUrl }),
            bannerColor,
            nameFont,
            nameEffect,
            nameColor,
            auroraTheme,
            lazerData: nextLazerData,
          };

      const res = await fetch(`${API}/api/v1/users/me`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(profilePayload),
      });

      let nextActiveModes = profile?.activeModes || [];
      if (!skippedAll && selectedSpaces.length > 0) {
        const coreModeSet = new Set<string>();
        selectedSpaces.forEach((spaceId) => {
          const def = NETWORK_SPACES.find((s) => s.id === spaceId);
          if (def?.coreMode) coreModeSet.add(def.coreMode);
        });
        const modesToSave = Array.from(coreModeSet);
        if (modesToSave.length > 0) {
          const modesRes = await fetch(`${API}/api/v1/users/me/modes`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({ modes: modesToSave }),
          });
          if (modesRes.ok) {
            nextActiveModes = modesToSave;
          }
        }
      }

      if (res.ok) {
        updateUserProfile({
          ...profilePayload,
          activeModes: nextActiveModes,
        });
      }

      if (!skippedAll && onApplyAmbient) {
        onApplyAmbient({
          accent: themeColor,
          mode: themeMode,
          wallpaperType: finalBannerUrl ? 'banner' : 'gradient',
          wallpaperGradient: currentAurora.gradient,
        });
      }

      try {
        sessionStorage.removeItem('alpha_onboarding_draft_name');
      } catch {}

      onClose();

      if (!skippedAll && startDestination && startDestination !== '/main' && onNavigate) {
        onNavigate(startDestination);
      }
    } catch (err) {
      console.error('Onboarding save error:', err);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const resolvedAvatar = avatarPreview
    ? avatarPreview.startsWith('blob:')
      ? avatarPreview
      : resolveUrl(avatarPreview)
    : null;

  const resolvedBanner = bannerPreview
    ? bannerPreview.startsWith('blob:')
      ? bannerPreview
      : resolveUrl(bannerPreview)
    : null;

  const activeStepMeta = STEPS[step];

  return (
    <div className="fixed inset-0 z-[1200] flex items-end sm:items-center justify-center p-0 sm:p-6 font-['Nunito',sans-serif] animate-in fade-in duration-300">
      {/* Backdrop */}
      <div
        className="absolute inset-0 backdrop-blur-2xl transition-colors duration-500"
        style={{
          background: isLight
            ? 'radial-gradient(circle at 20% 20%, rgba(255,255,255,0.82), rgba(226,232,240,0.92))'
            : `radial-gradient(circle at 20% 15%, ${themeColor}22, rgba(6,7,14,0.88) 65%)`,
        }}
      />

      {/* Ambient Floating Orbs */}
      <div
        className="absolute -top-24 -left-24 w-72 sm:w-96 h-72 sm:h-96 rounded-full blur-[100px] sm:blur-[120px] pointer-events-none transition-colors duration-500"
        style={{ background: `${themeColor}33` }}
      />
      <div
        className="absolute -bottom-24 -right-24 w-72 sm:w-96 h-72 sm:h-96 rounded-full blur-[100px] sm:blur-[120px] pointer-events-none transition-colors duration-500"
        style={{ background: `${nameColor === '#FFFFFF' ? themeColor : nameColor}26` }}
      />

      {/* Modal Shell (Full-height native sheet on Mobile, Spatial Liquid Glass on Desktop) */}
      <div
        className={`relative w-full max-w-3xl h-[100dvh] sm:h-auto sm:max-h-[90dvh] rounded-none sm:rounded-[2.25rem] border-0 sm:border shadow-[0_40px_120px_rgba(0,0,0,0.6)] flex flex-col overflow-hidden transition-all duration-300 ${
          isLight
            ? 'bg-white/90 sm:bg-white/85 sm:border-slate-200 text-slate-900'
            : 'bg-[#0c0e17]/92 sm:bg-[#0c0e17]/80 sm:border-white/15 text-white liquid-glass-shell'
        }`}
        style={{
          backdropFilter: 'blur(40px) saturate(150%)',
          WebkitBackdropFilter: 'blur(40px) saturate(150%)',
        }}
      >
        {/* Top Specular Highlight */}
        <div className="hidden sm:block absolute top-0 left-[12%] right-[12%] h-[1.5px] rounded-full pointer-events-none bg-gradient-to-r from-transparent via-white/70 to-transparent" />

        {/* ── Header & Step Progress ── */}
        <div
          className={`px-4 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-6 pb-3.5 sm:pb-4 border-b shrink-0 ${
            isLight ? 'border-slate-200/80' : 'border-white/10'
          }`}
        >
          <div className="flex items-center justify-between gap-2.5 sm:gap-4 mb-3.5 sm:mb-4">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl flex items-center justify-center font-black text-base sm:text-lg shadow-lg text-white shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${themeColor}, #ec4899)`,
                  boxShadow: `0 0 20px ${themeColor}55`,
                }}
              >
                α
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="text-[10px] font-black uppercase tracking-[0.18em]"
                    style={{ color: themeColor }}
                  >
                    Passo {step + 1} de {STEPS.length}
                  </span>
                </div>
                <h2 className="text-base sm:text-xl font-black tracking-tight leading-tight truncate">
                  {activeStepMeta.title}
                </h2>
                <p className={`text-[11px] sm:text-xs truncate ${isLight ? 'text-slate-500' : 'text-white/50'}`}>
                  {activeStepMeta.subtitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleFinish(true)}
              disabled={saving}
              className={`px-3 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition-all cursor-pointer border shrink-0 whitespace-nowrap ${
                isLight
                  ? 'border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                  : 'border-white/10 text-white/55 hover:text-white hover:bg-white/10'
              }`}
            >
              Pular tudo
            </button>
          </div>

          {/* Stepper Bar */}
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
            {STEPS.map((s, idx) => {
              const active = idx === step;
              const completed = idx < step;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(idx)}
                  className="group flex flex-col gap-1.5 text-left cursor-pointer bg-transparent border-none p-0"
                >
                  <div
                    className={`h-1.5 w-full rounded-full transition-all duration-300 ${
                      active || completed
                        ? ''
                        : isLight
                        ? 'bg-slate-200 group-hover:bg-slate-300'
                        : 'bg-white/10 group-hover:bg-white/20'
                    }`}
                    style={
                      active || completed
                        ? {
                            background: themeColor,
                            boxShadow: active ? `0 0 12px ${themeColor}88` : undefined,
                            opacity: completed ? 0.65 : 1,
                          }
                        : undefined
                    }
                  />
                  <span
                    className={`hidden sm:block text-[10px] font-bold truncate ${
                      active
                        ? isLight
                          ? 'text-slate-900'
                          : 'text-white'
                        : isLight
                        ? 'text-slate-400'
                        : 'text-white/40'
                    }`}
                  >
                    {s.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Scrollable Step Body ── */}
        <div
          ref={bodyScrollRef}
          className="flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:p-8 space-y-5 sm:space-y-6"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {/* STEP 1: IDENTIDADE */}
          {step === 0 && (
            <div className="space-y-4 sm:space-y-5 animate-in fade-in duration-200">
              <div
                className={`p-3.5 sm:p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.04] border-white/10'
                }`}
              >
                <div className="min-w-0">
                  <p className={`text-[10px] font-black uppercase tracking-wider ${isLight ? 'text-slate-400' : 'text-white/40'}`}>
                    O teu identificador único
                  </p>
                  <p className="text-sm font-black mt-0.5 truncate" style={{ color: themeColor }}>
                    @{username}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                    isLight ? 'bg-white text-slate-600 border border-slate-200' : 'bg-white/10 text-white/70'
                  }`}
                >
                  Conta Alpha
                </span>
              </div>

              <div>
                <label className={`block text-xs font-bold mb-2 ${isLight ? 'text-slate-700' : 'text-white/80'}`}>
                  Como queres que te chamem? (Nome de exibição)
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ex: Bruno Fearless"
                  className={`w-full px-4 py-3 rounded-2xl border text-base sm:text-sm font-semibold outline-none transition-all ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-900 focus:border-indigo-500'
                      : 'bg-white/[0.06] border-white/15 text-white placeholder-white/30 focus:border-white/40'
                  }`}
                />
              </div>

              <div>
                <label className={`block text-xs font-bold mb-2 ${isLight ? 'text-slate-700' : 'text-white/80'}`}>
                  Estado atual
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  placeholder="O que estás a fazer ou sentir agora?"
                  className={`w-full px-4 py-3 rounded-2xl border text-base sm:text-sm outline-none transition-all ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-900 focus:border-indigo-500'
                      : 'bg-white/[0.06] border-white/15 text-white placeholder-white/30 focus:border-white/40'
                  }`}
                />
                <div className="flex items-center gap-1.5 mt-2.5 overflow-x-auto no-scrollbar sm:flex-wrap pb-1 sm:pb-0">
                  {STATUS_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setStatus(chip)}
                      className={`px-3 py-1.5 sm:py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer border whitespace-nowrap shrink-0 ${
                        status === chip
                          ? 'text-white border-transparent'
                          : isLight
                          ? 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                          : 'bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10'
                      }`}
                      style={status === chip ? { background: themeColor } : undefined}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className={`text-xs font-bold ${isLight ? 'text-slate-700' : 'text-white/80'}`}>
                    Bio rápida
                  </label>
                  <span className={`text-[10px] font-mono ${isLight ? 'text-slate-400' : 'text-white/40'}`}>
                    {bio.length}/200
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={200}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Conta um pouco sobre ti, os teus gostos ou o que vais criar na Alpha..."
                  className={`w-full px-4 py-3 rounded-2xl border text-base sm:text-sm outline-none resize-none transition-all ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-900 focus:border-indigo-500'
                      : 'bg-white/[0.06] border-white/15 text-white placeholder-white/30 focus:border-white/40'
                  }`}
                />
              </div>
            </div>
          )}

          {/* STEP 2: FOTO & CAPA */}
          {step === 1 && (
            <div className="space-y-5 sm:space-y-6 animate-in fade-in duration-200">
              {/* Live Mini Cover + Avatar Card */}
              <div
                className={`rounded-3xl overflow-hidden border shadow-xl ${
                  isLight ? 'border-slate-200 bg-white' : 'border-white/15 bg-white/[0.03]'
                }`}
              >
                <div
                  onClick={() => bannerInputRef.current?.click()}
                  className="relative h-28 sm:h-44 w-full cursor-pointer group overflow-hidden"
                  style={{
                    backgroundColor: bannerColor,
                    backgroundImage: resolvedBanner ? `url(${resolvedBanner})` : undefined,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}
                >
                  <div className="absolute inset-0 bg-black/25 group-hover:bg-black/45 transition-colors flex items-center justify-center p-3">
                    <span className="px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full bg-black/60 backdrop-blur-md text-white text-[11px] sm:text-xs font-bold border border-white/20 shadow-lg text-center">
                      {resolvedBanner ? '🖼️ Trocar Capa' : '🖼️ Escolher Capa (Opcional)'}
                    </span>
                  </div>
                </div>

                <div className="px-4 sm:px-6 pb-5 sm:pb-6 -mt-11 sm:-mt-12 flex flex-col sm:flex-row items-center sm:items-end justify-between gap-3.5 sm:gap-4 relative z-10">
                  <div className="flex flex-col sm:flex-row items-center sm:items-end gap-2.5 sm:gap-4 text-center sm:text-left">
                    <div className="relative shrink-0">
                      <div
                        onClick={() => avatarInputRef.current?.click()}
                        className="relative w-[88px] h-[88px] sm:w-24 sm:h-24 rounded-full overflow-hidden border-4 cursor-pointer group shadow-2xl"
                        style={{ borderColor: isLight ? '#ffffff' : '#0c0e17', backgroundColor: themeColor }}
                      >
                        {resolvedAvatar && !avatarLoadError ? (
                          <img
                            src={resolvedAvatar}
                            alt={effectiveName}
                            onError={() => setAvatarLoadError(true)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-white font-black text-2xl">
                            {effectiveName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="hidden sm:flex absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity items-center justify-center text-white text-[10px] font-black uppercase tracking-wider">
                          Foto
                        </div>
                      </div>
                      {/* Always-visible touch camera badge for mobile */}
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        className="absolute -bottom-0.5 -right-0.5 w-8 h-8 rounded-full border-2 flex items-center justify-center text-white text-xs shadow-lg cursor-pointer"
                        style={{ backgroundColor: themeColor, borderColor: isLight ? '#ffffff' : '#0c0e17' }}
                        title="Escolher foto"
                      >
                        📷
                      </button>
                    </div>

                    <div className="pb-0.5 sm:pb-1 min-w-0">
                      <h3 className="text-base sm:text-lg font-black leading-tight truncate max-w-[240px]">
                        {effectiveName}
                      </h3>
                      <p className={`text-xs truncate ${isLight ? 'text-slate-500' : 'text-white/50'}`}>@{username}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-center gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      className="flex-1 sm:flex-none px-4 py-2.5 sm:py-2 rounded-full text-xs font-black text-white shadow-lg cursor-pointer transition-transform active:scale-95 sm:hover:scale-105"
                      style={{ background: themeColor }}
                    >
                      + Foto de Perfil
                    </button>
                    {resolvedAvatar && !avatarLoadError && (
                      <button
                        type="button"
                        onClick={() => {
                          if (avatarBlobRef.current) {
                            URL.revokeObjectURL(avatarBlobRef.current);
                            avatarBlobRef.current = null;
                          }
                          setAvatarFile(null);
                          setAvatarPreview(null);
                          setAvatarLoadError(false);
                        }}
                        className={`px-3.5 py-2.5 sm:py-2 rounded-full text-xs font-bold cursor-pointer border ${
                          isLight
                            ? 'border-slate-200 text-slate-500 hover:bg-slate-100'
                            : 'border-white/15 text-white/60 hover:bg-white/10'
                        }`}
                      >
                        Remover
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarPick}
              />
              <input
                ref={bannerInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleBannerPick}
              />

              {/* Banner Color Presets */}
              <div>
                <p className={`text-xs font-bold mb-2.5 ${isLight ? 'text-slate-700' : 'text-white/80'}`}>
                  Ou escolhe uma cor sólida para a capa
                </p>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 sm:gap-2.5">
                  {BANNER_PRESETS.map((preset) => {
                    const selected = !resolvedBanner && bannerColor === preset.color;
                    return (
                      <button
                        key={preset.color}
                        type="button"
                        onClick={() => {
                          setBannerFile(null);
                          setBannerPreview(null);
                          setBannerColor(preset.color);
                        }}
                        className={`flex items-center gap-2 px-3 py-2.5 sm:py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          selected
                            ? 'scale-105 shadow-md'
                            : isLight
                            ? 'border-slate-200 bg-white hover:bg-slate-50'
                            : 'border-white/10 bg-white/5 hover:bg-white/10'
                        }`}
                        style={selected ? { borderColor: themeColor } : undefined}
                      >
                        <span
                          className="w-4 h-4 rounded-full border border-white/20"
                          style={{ background: preset.color }}
                        />
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: TEMA & AMBIENTE */}
          {step === 2 && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div>
                <p className={`text-xs font-bold mb-3 ${isLight ? 'text-slate-700' : 'text-white/80'}`}>
                  Modo de Aparência
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    {
                      id: 'dark' as const,
                      title: 'Modo Escuro Espacial',
                      desc: 'Vidro translúcido profundo com brilho neon',
                      previewBg: 'linear-gradient(135deg, #09090b, #1e1b4b)',
                      previewCard: 'rgba(255,255,255,0.08)',
                      previewText: '#ffffff',
                    },
                    {
                      id: 'light' as const,
                      title: 'Modo Claro Cristalino',
                      desc: 'Visual arejado, luminoso e suave aos olhos',
                      previewBg: 'linear-gradient(135deg, #f8fafc, #e2e8f0)',
                      previewCard: 'rgba(255,255,255,0.85)',
                      previewText: '#0f172a',
                    },
                  ].map((opt) => {
                    const active = themeMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setThemeMode(opt.id)}
                        className={`p-4 rounded-3xl border text-left transition-all cursor-pointer flex flex-col gap-3 ${
                          active
                            ? 'scale-[1.01] shadow-xl'
                            : isLight
                            ? 'border-slate-200 bg-white hover:border-slate-300'
                            : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                        }`}
                        style={active ? { borderColor: themeColor, boxShadow: `0 0 0 1px ${themeColor}` } : undefined}
                      >
                        <div
                          className="h-24 rounded-2xl p-3 flex items-end border border-white/10"
                          style={{ background: opt.previewBg }}
                        >
                          <div
                            className="w-full p-2.5 rounded-xl backdrop-blur-md flex items-center gap-2 border border-white/15"
                            style={{ background: opt.previewCard, color: opt.previewText }}
                          >
                            <div className="w-6 h-6 rounded-full" style={{ background: themeColor }} />
                            <div className="flex-1">
                              <div className="text-[11px] font-black">{effectiveName}</div>
                              <div className="text-[9px] opacity-60">Alpha Network</div>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-black">{opt.title}</p>
                            <p className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-white/50'}`}>{opt.desc}</p>
                          </div>
                          {active && (
                            <span
                              className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-black shrink-0"
                              style={{ background: themeColor }}
                            >
                              ✓
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className={`text-xs font-bold mb-3 ${isLight ? 'text-slate-700' : 'text-white/80'}`}>
                  Atmosfera Aurora do Ambiente
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {AURORA_THEMES.map((theme) => {
                    const active = auroraTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setAuroraTheme(theme.id)}
                        className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'scale-[1.02] shadow-lg'
                            : isLight
                            ? 'border-slate-200 bg-white'
                            : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
                        }`}
                        style={active ? { borderColor: themeColor, boxShadow: `0 0 0 1px ${themeColor}` } : undefined}
                      >
                        <div
                          className="h-14 rounded-xl mb-2 border border-white/15"
                          style={{ background: theme.gradient }}
                        />
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold truncate">{theme.label}</span>
                          {active && (
                            <span className="text-[10px] font-black" style={{ color: themeColor }}>
                              ●
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: CORES & ESTILO DO NOME */}
          {step === 3 && (
            <div className="space-y-5 sm:space-y-6 animate-in fade-in duration-200">
              {/* Live Name & Theme Preview Card (sticky on mobile so edits show live!) */}
              <div
                className="sticky top-0 z-10 p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-white/15 overflow-hidden shadow-2xl backdrop-blur-xl"
                style={{
                  background: isLight
                    ? 'linear-gradient(135deg, rgba(255,255,255,0.96), rgba(241,245,249,0.96))'
                    : `linear-gradient(135deg, ${themeColor}26, rgba(12,14,23,0.95))`,
                }}
              >
                <div className="flex items-center gap-3.5 sm:gap-4">
                  <div
                    className="w-12 h-12 sm:w-16 sm:h-16 rounded-full overflow-hidden border-2 shrink-0 flex items-center justify-center font-black text-base sm:text-xl text-white shadow-lg"
                    style={{ borderColor: themeColor, background: themeColor }}
                  >
                    {resolvedAvatar && !avatarLoadError ? (
                      <img
                        src={resolvedAvatar}
                        alt={effectiveName}
                        onError={() => setAvatarLoadError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      effectiveName.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <DisplayName
                      profile={{
                        displayName: effectiveName,
                        username,
                        nameFont: FONT_OPTIONS.find((f) => f.id === nameFont)?.value || nameFont,
                        nameEffect,
                        nameColor,
                      }}
                      fallbackName={effectiveName}
                      style={{ fontSize: 20, fontWeight: 900 }}
                    />
                    <p className={`text-[11px] sm:text-xs font-semibold mt-0.5 truncate ${isLight ? 'text-slate-500' : 'text-white/50'}`}>
                      @{username} · {status || 'Membro Alpha'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Accent / Theme Color */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <label className={`text-xs font-bold ${isLight ? 'text-slate-700' : 'text-white/80'}`}>
                    Cor Principal do Perfil & Ambiente
                  </label>
                  <input
                    type="color"
                    value={themeColor}
                    onChange={(e) => setThemeColor(e.target.value)}
                    className="w-9 h-7 rounded cursor-pointer bg-transparent border-0"
                    title="Cor personalizada"
                  />
                </div>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                  {THEME_ACCENTS.map((item) => {
                    const active = themeColor.toLowerCase() === item.color.toLowerCase();
                    return (
                      <button
                        key={item.color}
                        type="button"
                        onClick={() => setThemeColor(item.color)}
                        className={`flex items-center gap-2 px-3 py-2.5 sm:py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          active
                            ? 'scale-105 shadow-md'
                            : isLight
                            ? 'border-slate-200 bg-white'
                            : 'border-white/10 bg-white/5 hover:bg-white/10'
                        }`}
                        style={active ? { borderColor: item.color, boxShadow: `0 0 12px ${item.color}44` } : undefined}
                      >
                        <span className="w-3.5 h-3.5 rounded-full" style={{ background: item.color }} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Name Font */}
              <div>
                <label className={`block text-xs font-bold mb-2.5 ${isLight ? 'text-slate-700' : 'text-white/80'}`}>
                  Tipografia do Nome
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {FONT_OPTIONS.map((f) => {
                    const active = nameFont === f.id || nameFont === f.value;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setNameFont(f.value)}
                        className={`px-3 py-2.5 rounded-xl border text-xs transition-all cursor-pointer truncate ${
                          active
                            ? 'font-black shadow-md'
                            : isLight
                            ? 'border-slate-200 bg-white text-slate-700'
                            : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10'
                        }`}
                        style={{
                          fontFamily: f.value,
                          ...(active ? { borderColor: themeColor, color: themeColor } : {}),
                        }}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Name Effect */}
              <div>
                <label className={`block text-xs font-bold mb-2.5 ${isLight ? 'text-slate-700' : 'text-white/80'}`}>
                  Efeito do Nome
                </label>
                <div className="flex flex-wrap gap-2">
                  {EFFECT_OPTIONS.map((ef) => {
                    const active = nameEffect === ef.id;
                    return (
                      <button
                        key={ef.id}
                        type="button"
                        onClick={() => setNameEffect(ef.id)}
                        className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          active
                            ? 'text-white border-transparent shadow-md'
                            : isLight
                            ? 'border-slate-200 bg-white text-slate-700'
                            : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10'
                        }`}
                        style={active ? { background: themeColor } : undefined}
                      >
                        {ef.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Name Color */}
              <div>
                <label className={`block text-xs font-bold mb-2.5 ${isLight ? 'text-slate-700' : 'text-white/80'}`}>
                  Cor do Nome
                </label>
                <div className="flex flex-wrap items-center gap-3 sm:gap-2.5">
                  {COLOR_OPTIONS.map((c) => {
                    const active = nameColor.toLowerCase() === c.toLowerCase();
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNameColor(c)}
                        className={`w-9 h-9 sm:w-8 sm:h-8 rounded-full transition-transform cursor-pointer border-2 ${
                          active ? 'scale-110 shadow-lg' : 'border-white/20 hover:scale-105'
                        }`}
                        style={{
                          background: c,
                          borderColor: active ? themeColor : undefined,
                        }}
                        title={c}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: SEUS MODOS NA REDE */}
          {step === 4 && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div>
                <p className={`text-xs font-bold mb-3 ${isLight ? 'text-slate-700' : 'text-white/80'}`}>
                  Quais modos da Alpha Network combinam contigo?
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {NETWORK_SPACES.map((space) => {
                    const selected = selectedSpaces.includes(space.id);
                    return (
                      <button
                        key={space.id}
                        type="button"
                        onClick={() => toggleSpace(space.id)}
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3.5 ${
                          selected
                            ? 'shadow-lg'
                            : isLight
                            ? 'border-slate-200 bg-white hover:bg-slate-50'
                            : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
                        }`}
                        style={
                          selected
                            ? {
                                borderColor: space.color,
                                background: isLight ? `${space.color}12` : `${space.color}18`,
                              }
                            : undefined
                        }
                      >
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl shrink-0"
                          style={{ background: `${space.color}26` }}
                        >
                          {space.emoji}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-black truncate">{space.label}</p>
                          <p className={`text-[11px] truncate ${isLight ? 'text-slate-500' : 'text-white/50'}`}>
                            {space.desc}
                          </p>
                        </div>
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0 border ${
                            selected
                              ? 'text-white border-transparent'
                              : isLight
                              ? 'border-slate-300 text-transparent'
                              : 'border-white/20 text-transparent'
                          }`}
                          style={selected ? { background: space.color } : undefined}
                        >
                          ✓
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className={`block text-xs font-bold mb-2.5 ${isLight ? 'text-slate-700' : 'text-white/80'}`}>
                  Por onde queres começar agora?
                </label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: '🏠 Ambiente Alpha', path: '/main' },
                    { label: '🎮 Feed do Lazer', path: '/main/lazer' },
                    { label: '🎨 Alpha Art', path: '/main/lazer?view=art' },
                    { label: '🎬 Alpha Watch', path: '/main/lazer?view=watch' },
                    { label: '🎵 Alpha Music', path: '/main/lazer?view=music' },
                  ].map((dest) => {
                    const active = startDestination === dest.path;
                    return (
                      <button
                        key={dest.path}
                        type="button"
                        onClick={() => setStartDestination(dest.path)}
                        className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                          active
                            ? 'text-white border-transparent shadow-md'
                            : isLight
                            ? 'border-slate-200 bg-white text-slate-600'
                            : 'border-white/10 bg-white/5 text-white/65 hover:text-white'
                        }`}
                        style={active ? { background: themeColor } : undefined}
                      >
                        {dest.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Footer Navigation ── */}
        <div
          className={`px-4 sm:px-8 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:py-4 border-t flex items-center justify-between gap-2.5 sm:gap-3 shrink-0 ${
            isLight ? 'border-slate-200/80 bg-slate-50/90' : 'border-white/10 bg-white/[0.03]'
          }`}
        >
          <button
            type="button"
            onClick={() => (step === 0 ? handleFinish(true) : setStep((s) => s - 1))}
            disabled={saving}
            className={`px-4 sm:px-5 py-3 sm:py-2.5 rounded-full text-xs font-bold border transition-all cursor-pointer shrink-0 whitespace-nowrap ${
              isLight
                ? 'border-slate-200 text-slate-600 hover:bg-slate-100'
                : 'border-white/15 text-white/70 hover:text-white hover:bg-white/10'
            }`}
          >
            {step === 0 ? (
              <>
                <span className="sm:hidden">Depois</span>
                <span className="hidden sm:inline">Configurar Depois</span>
              </>
            ) : (
              '← Voltar'
            )}
          </button>

          <div className="flex items-center gap-2 sm:gap-2.5 flex-1 sm:flex-none justify-end">
            {step < STEPS.length - 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  className={`hidden sm:inline-flex px-4 py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    isLight ? 'text-slate-500 hover:text-slate-800' : 'text-white/50 hover:text-white'
                  }`}
                >
                  Pular etapa
                </button>
                <button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  className="flex-1 sm:flex-none px-6 py-3 sm:py-2.5 rounded-full text-xs font-black uppercase tracking-wider text-white shadow-xl hover:scale-105 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                  style={{
                    background: `linear-gradient(135deg, ${themeColor}, #ec4899)`,
                    boxShadow: `0 6px 20px ${themeColor}44`,
                  }}
                >
                  Continuar →
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleFinish(false)}
                disabled={saving}
                className="flex-1 sm:flex-none px-6 sm:px-7 py-3 sm:py-2.5 rounded-full text-xs font-black uppercase tracking-wider text-white shadow-xl hover:scale-105 active:scale-95 transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap"
                style={{
                  background: `linear-gradient(135deg, ${themeColor}, #10b981)`,
                  boxShadow: `0 6px 24px ${themeColor}55`,
                }}
              >
                {saving ? 'A guardar...' : 'Concluir & Entrar ✨'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
