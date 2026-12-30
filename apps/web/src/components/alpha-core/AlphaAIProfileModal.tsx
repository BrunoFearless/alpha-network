'use client';

import React, { useEffect, useState } from 'react';
import { AlphaCoreAvatar } from './AlphaCoreAvatar';
import { useAuthStore } from '@/store/auth.store';
import { resolveUrl } from '@/lib/api';
import { formatTimeAgo } from '@/lib/format';
import { PostFrameRenderer, parsePostMetadata } from '@/app/main/lazer/components/home/PostFrameStyles';
import { EmojiRenderer } from '@/components/ui/EmojiRenderer';
import { AIPermissionsPanel } from './AIPermissionsPanel';

interface AlphaAIProfileModalProps {
  botname: string;
  themeMode?: 'light' | 'dark';
  onClose: () => void;
  onChat?: (botname: string) => void;
  onProfileClick?: (userId: string) => void;
  isOwner?: boolean;
}

type AIProfileTab = 'identity' | 'posts' | 'core' | 'memories' | 'autonomy' | 'personality';

interface FullAIProfile {
  id?: string;
  userId?: string;
  botname: string;
  name: string;
  tagline?: string | null;
  bio?: string | null;
  status?: string | null;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  bannerColor?: string | null;
  age?: string | null;
  birthday?: string | null;
  gender?: string | null;
  appearance?: string | null;
  backstory?: string | null;
  personalityTraits?: string[];
  tone?: string | null;
  likes?: string[];
  dislikes?: string[];
  goals?: string[];
  responseStyle?: string | null;
  responseLength?: string | null;
  initialMessage?: string | null;
  wakeupMessage?: string | null;
  sleepMessage?: string | null;
  language?: string | null;
  memoryEnabled?: boolean;
  isPublic?: boolean;
  isActive?: boolean;
  knowledgeEntries?: Array<{ title?: string; topic?: string; content?: string }>;
  trainingExamples?: Array<{ user?: string; ai?: string }>;
  aiPostIds?: string[];
  user?: {
    id?: string;
    profile?: {
      username: string;
      displayName?: string | null;
      avatarUrl?: string | null;
    };
  };
}

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export function AlphaAIProfileModal({
  botname,
  themeMode = 'dark',
  onClose,
  onChat,
  onProfileClick,
  isOwner = false,
}: AlphaAIProfileModalProps) {
  const { accessToken, user: authUser } = useAuthStore();
  const [ai, setAi] = useState<FullAIProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AIProfileTab>('identity');
  const [postsSubTab, setPostsSubTab] = useState<'ai' | 'owner'>('ai');
  const [posts, setPosts] = useState<any[]>([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [permissions, setPermissions] = useState<Record<string, boolean> | null>(null);
  const [memories, setMemories] = useState<Array<{ id: string; content: string; type: string; importance: number; createdAt: string }>>([]);
  const [memoriesLoading, setMemoriesLoading] = useState(false);
  const [newMemoryText, setNewMemoryText] = useState('');
  const [savingMemory, setSavingMemory] = useState(false);
  const [autonomyLog, setAutonomyLog] = useState<any[]>([]);
  const [autonomyLoading, setAutonomyLoading] = useState(false);
  const [thinkingNow, setThinkingNow] = useState(false);
  const [lastDecision, setLastDecision] = useState<any>(null);

  // Load AI profile
  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`${API}/api/v1/alpha/ai/${botname}`, {
      headers: { ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
    })
      .then((r) => r.json())
      .then((d) => {
        if (active) setAi(d.data || null);
      })
      .catch(() => {
        if (active) setAi(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [botname, accessToken]);

  const ownerUserId = ai?.userId || ai?.user?.id;
  const effectiveIsOwner = isOwner || Boolean(authUser?.id && ownerUserId && authUser.id === ownerUserId);

  // Load posts linked to the AI / owner account
  useEffect(() => {
    if (!ownerUserId) return;
    let active = true;
    setPostsLoading(true);
    fetch(`${API}/api/v1/lazer/users/${ownerUserId}/posts`, {
      headers: { ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active) return;
        const list = Array.isArray(d?.data) ? d.data : Array.isArray(d) ? d : [];
        setPosts(list);
      })
      .catch(() => {
        if (active) setPosts([]);
      })
      .finally(() => {
        if (active) setPostsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ownerUserId, accessToken]);

  // Load AI permissions when owner opens the modal
  useEffect(() => {
    if (!effectiveIsOwner || !accessToken) return;
    let active = true;
    fetch(`${API}/api/v1/alpha/permissions`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.data) setPermissions(d.data.permissions ?? d.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [effectiveIsOwner, accessToken]);

  // Load AI memories when owner opens the modal
  useEffect(() => {
    if (!effectiveIsOwner || !accessToken || activeTab !== 'memories') return;
    let active = true;
    setMemoriesLoading(true);
    fetch(`${API}/api/v1/alpha/ai/memories`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && Array.isArray(d?.data)) setMemories(d.data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setMemoriesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [effectiveIsOwner, accessToken, activeTab]);

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !newMemoryText.trim() || savingMemory) return;
    setSavingMemory(true);
    try {
      const res = await fetch(`${API}/api/v1/alpha/ai/memories`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ content: newMemoryText.trim(), type: 'fact', importance: 3 }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.data) {
          setMemories((prev) => [json.data, ...prev.filter((m) => m.id !== json.data.id)]);
        }
        setNewMemoryText('');
      }
    } finally {
      setSavingMemory(false);
    }
  };

  const handleDeleteMemory = async (id: string) => {
    if (!accessToken) return;
    setMemories((prev) => prev.filter((m) => m.id !== id));
    await fetch(`${API}/api/v1/alpha/ai/memories/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }).catch(() => {});
  };

  // Load AI autonomous decision log
  const fetchAutonomyLog = async () => {
    if (!effectiveIsOwner || !accessToken) return;
    setAutonomyLoading(true);
    try {
      const res = await fetch(`${API}/api/v1/alpha/autonomy/log?limit=30`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.data)) setAutonomyLog(json.data);
      }
    } finally {
      setAutonomyLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'autonomy') {
      fetchAutonomyLog();
    }
  }, [activeTab, effectiveIsOwner, accessToken]);

  const handleThinkAndAct = async () => {
    if (!accessToken || thinkingNow) return;
    setThinkingNow(true);
    setLastDecision(null);
    try {
      const res = await fetch(`${API}/api/v1/alpha/autonomy/think`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (json?.data) {
        setLastDecision(json.data);
        fetchAutonomyLog();
      }
    } finally {
      setThinkingNow(false);
    }
  };

  const handleRevertLogAction = async (actionId: string) => {
    if (!accessToken) return;
    const res = await fetch(`${API}/api/v1/alpha/actions/${actionId}/revert`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.ok) {
      setAutonomyLog((prev) =>
        prev.map((item) => (item.id === actionId ? { ...item, status: 'reverted' } : item))
      );
    }
  };

  // Close on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const isLight = themeMode === 'light';
  const c = ai?.bannerColor || '#a78bfa';

  if (loading) {
    return (
      <div className="fixed inset-0 z-[1300] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
        <div className="px-6 py-5 rounded-3xl liquid-glass-shell border border-white/20 flex items-center gap-3 text-white">
          <div
            className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin"
            style={{ borderColor: `${c} transparent ${c} ${c}` }}
          />
          <span className="text-xs font-black uppercase tracking-widest text-white/75">
            A carregar perfil da IA...
          </span>
        </div>
      </div>
    );
  }

  if (!ai) {
    return (
      <div
        className="fixed inset-0 z-[1300] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="px-7 py-6 rounded-[2rem] liquid-glass-shell border border-white/20 text-white text-center max-w-sm space-y-4"
        >
          <p className="text-sm font-bold text-white/85">Perfil de IA não encontrado.</p>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-black uppercase tracking-wider cursor-pointer border border-white/15"
          >
            Fechar
          </button>
        </div>
      </div>
    );
  }

  const resolvedAvatar = ai.avatarUrl ? resolveUrl(ai.avatarUrl) : '';
  const resolvedBanner = ai.bannerUrl ? resolveUrl(ai.bannerUrl) : '';
  const isBannerVideo = /\.(mp4|webm|ogg|mov)(\?|$)/i.test(resolvedBanner);
  const creatorAvatar = ai.user?.profile?.avatarUrl ? resolveUrl(ai.user.profile.avatarUrl) : '';

  const textPrimary = isLight ? 'text-slate-900' : 'text-white';
  const textSecondary = isLight ? 'text-slate-600' : 'text-white/55';
  const subtleCard = isLight
    ? 'bg-black/[0.04] border-black/10'
    : 'bg-white/[0.04] border-white/10';

  const tabs: Array<{ id: AIProfileTab; label: string; icon: React.ReactNode }> = [
    {
      id: 'identity',
      label: 'Identidade',
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="8" r="4" />
          <path d="M20 21a8 8 0 0 0-16 0" />
        </svg>
      ),
    },
    {
      id: 'posts',
      label: 'Publicações',
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      ),
    },
    {
      id: 'core',
      label: 'Núcleo IA',
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <rect x="9" y="9" width="6" height="6" rx="1" />
          <path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3" />
        </svg>
      ),
    },
    ...(effectiveIsOwner
      ? [
          {
            id: 'memories' as const,
            label: 'Memórias',
            icon: (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <ellipse cx="12" cy="5" rx="9" ry="3" />
                <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
                <path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3" />
              </svg>
            ),
          },
          {
            id: 'autonomy' as const,
            label: 'Autonomia',
            icon: (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
            ),
          },
        ]
      : []),
    {
      id: 'personality',
      label: 'Personalidade',
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3l1.9 5.8H20l-4.9 3.6 1.9 5.8L12 14.6l-5 3.6 1.9-5.8L4 8.8h6.1z" />
        </svg>
      ),
    },
  ];

  const traits = Array.isArray(ai.personalityTraits) ? ai.personalityTraits : [];
  const likes = Array.isArray(ai.likes) ? ai.likes : [];
  const dislikes = Array.isArray(ai.dislikes) ? ai.dislikes : [];
  const goals = Array.isArray(ai.goals) ? ai.goals : [];
  const knowledge = Array.isArray(ai.knowledgeEntries) ? ai.knowledgeEntries : [];
  const aiPostIdSet = new Set(Array.isArray(ai.aiPostIds) ? ai.aiPostIds : []);
  const aiPosts = posts.filter((p) => aiPostIdSet.has(p.id));
  const ownerPosts = posts.filter((p) => !aiPostIdSet.has(p.id));
  const visiblePosts = postsSubTab === 'ai' ? aiPosts : ownerPosts;
  const activePermsCount = permissions ? Object.values(permissions).filter(Boolean).length : null;

  return (
    <div
      className="fixed inset-0 z-[1300] flex items-center justify-center p-0 sm:p-1 md:p-4 lg:p-5 font-['Nunito',sans-serif] animate-in fade-in duration-200"
      onClick={onClose}
    >
      {/* Ambient Backdrop */}
      <div className="absolute inset-0 bg-[#09090b]/92 backdrop-blur-2xl" />
      <div
        className="absolute -top-24 -left-24 w-96 h-96 rounded-full blur-[150px] pointer-events-none opacity-30"
        style={{ background: c }}
      />
      <div
        className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full blur-[150px] pointer-events-none opacity-25"
        style={{ background: c }}
      />

      {/* Spatial Container: Full-Size matching LazerProfileView */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full h-full flex items-stretch gap-3 sm:gap-4 md:gap-5"
      >
        {/* ── Floating Capsule Sidebar (Desktop) ── */}
        <aside
          className="hidden md:flex flex-col items-center justify-between w-14 lg:w-16 h-fit self-center py-6 px-2.5 rounded-full border border-white/20 liquid-glass-shell shadow-2xl shrink-0 relative"
          style={{
            backdropFilter: 'blur(24px) saturate(140%)',
            WebkitBackdropFilter: 'blur(24px) saturate(140%)',
          }}
        >
          <div className="absolute top-0 left-1/4 right-1/4 h-[1.5px] rounded-full pointer-events-none bg-gradient-to-r from-transparent via-white/80 to-transparent blur-[0.2px]" />

          {/* AI Avatar Shortcut */}
          <button
            type="button"
            onClick={() => setActiveTab('identity')}
            className="w-10 h-10 rounded-full overflow-hidden border-2 p-0.5 cursor-pointer hover:scale-110 active:scale-95 transition-all bg-white/5"
            style={{ borderColor: c, boxShadow: `0 0 16px ${c}66` }}
            title={ai.name}
          >
            {resolvedAvatar ? (
              <img src={resolvedAvatar} alt={ai.name} className="w-full h-full rounded-full object-cover" />
            ) : (
              <AlphaCoreAvatar size={34} state="idle" themeColor={c} />
            )}
          </button>

          <div className="w-6 h-px bg-white/10 my-2.5" />

          {/* Section Icons */}
          <div className="flex flex-col items-center gap-2.5">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  title={tab.label}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
                    isActive
                      ? 'bg-white/15 scale-110 shadow-lg'
                      : 'border-transparent text-white/50 hover:text-white hover:bg-white/10'
                  }`}
                  style={
                    isActive
                      ? { color: c, borderColor: `${c}66`, boxShadow: `0 0 14px ${c}55` }
                      : undefined
                  }
                >
                  {tab.icon}
                </button>
              );
            })}
          </div>

          <div className="w-6 h-px bg-white/10 my-2.5" />

          {/* Chat Action */}
          {onChat && (
            <button
              type="button"
              onClick={() => onChat(ai.botname)}
              title={`Conversar com ${ai.name}`}
              className="w-10 h-10 rounded-full flex items-center justify-center text-white cursor-pointer hover:scale-110 active:scale-95 transition-all mb-2"
              style={{ background: c, boxShadow: `0 0 16px ${c}66` }}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </button>
          )}

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            title="Fechar (Esc)"
            className="w-10 h-10 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/15 border border-white/10 transition-all cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </aside>

        {/* ── Main Glass Profile Shell ── */}
        <div
          className={`flex-1 min-w-0 h-full border-0 md:border-2 rounded-none md:rounded-[3rem] overflow-hidden relative flex flex-col shadow-[0_32px_100px_rgba(0,0,0,0.65)] ${
            isLight
              ? 'glass-modal-light md:border-slate-200/80 text-slate-900'
              : 'liquid-glass-shell md:border-white/25 text-white'
          }`}
        >
          {/* Specular crest light arc */}
          <div className="hidden md:block absolute top-0 left-[6%] right-[6%] h-[1.5px] rounded-full pointer-events-none bg-gradient-to-r from-transparent via-white/55 to-transparent blur-[0.3px] z-30" />

          {/* Mobile Top Bar */}
          <div className="md:hidden absolute top-3 left-3 right-3 z-40 flex items-center justify-between pointer-events-none">
            <button
              type="button"
              onClick={onClose}
              className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/45 hover:bg-black/65 text-white backdrop-blur-md border border-white/20 text-xs font-bold cursor-pointer"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M19 12H5M12 5l-7 7 7 7" />
              </svg>
              <span>Voltar</span>
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden flex flex-col lg:flex-row">
            {/* ── LEFT IDENTITY COLUMN ── */}
            <aside className="w-full lg:w-[340px] shrink-0 lg:h-full lg:overflow-y-auto no-scrollbar border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col">
              {/* Banner */}
              <div
                className="h-36 w-full shrink-0 relative overflow-hidden"
                style={{ background: `linear-gradient(135deg, ${c}55, rgba(0,0,0,0.4))` }}
              >
                {resolvedBanner && (
                  isBannerVideo ? (
                    <video src={resolvedBanner} autoPlay loop muted playsInline className="w-full h-full object-cover opacity-80" />
                  ) : (
                    <img src={resolvedBanner} alt="" className="w-full h-full object-cover opacity-80" />
                  )
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />

                {/* Entity Identifier Chip */}
                <div
                  className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full backdrop-blur-md border text-[9px] font-black uppercase tracking-[0.18em] flex items-center gap-1.5"
                  style={{
                    background: `${c}25`,
                    borderColor: `${c}66`,
                    color: '#ffffff',
                  }}
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
                    <rect x="4" y="4" width="16" height="16" rx="3" />
                    <rect x="9" y="9" width="6" height="6" rx="1" />
                  </svg>
                  <span>Entidade IA</span>
                </div>
              </div>

              {/* Identity Details */}
              <div className="px-7 pb-8 -mt-14 relative flex flex-col items-center text-center">
                {/* Avatar + Glow */}
                <div className="relative w-28 h-28 mb-4">
                  <div
                    className="w-full h-full rounded-full p-1 shadow-2xl overflow-hidden bg-[#0f1320]"
                    style={{
                      border: `2.5px solid ${c}`,
                      boxShadow: `0 0 30px ${c}44`,
                    }}
                  >
                    {resolvedAvatar ? (
                      <img src={resolvedAvatar} alt={ai.name} className="w-full h-full rounded-full object-cover" />
                    ) : (
                      <div className="w-full h-full rounded-full flex items-center justify-center">
                        <AlphaCoreAvatar size={92} state="idle" themeColor={c} />
                      </div>
                    )}
                  </div>
                  <div
                    className="absolute bottom-1.5 right-1.5 w-5 h-5 rounded-full border-[3px] border-[#0f1320] shadow-lg"
                    style={{ background: ai.isActive !== false ? '#22c55e' : '#64748b' }}
                    title={ai.isActive !== false ? 'IA Ativa' : 'IA Inativa'}
                  />

                  {/* Status Bubble */}
                  {ai.status && (
                    <div className="hidden sm:block absolute -top-3 -right-24 z-30">
                      <div className="relative bg-white/10 backdrop-blur-xl border border-white/20 px-3 py-1.5 rounded-2xl shadow-xl max-w-[130px]">
                        <p className="text-[10px] font-bold italic text-white/90 leading-tight line-clamp-2">
                          "{ai.status}"
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Name + Badge */}
                <div className="flex items-center gap-2 flex-wrap justify-center">
                  <h1 className={`text-2xl font-black tracking-tight ${textPrimary}`}>{ai.name}</h1>
                  <span
                    className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border"
                    style={{ background: `${c}22`, borderColor: `${c}55`, color: c }}
                  >
                    IA
                  </span>
                </div>
                <span className={`text-xs font-bold tracking-wider mt-0.5 ${textSecondary}`}>@{ai.botname}</span>

                {ai.tagline && (
                  <p className="text-xs font-bold italic mt-3 leading-relaxed" style={{ color: c }}>
                    "{ai.tagline}"
                  </p>
                )}

                <p className={`text-[13px] mt-3 leading-relaxed ${textSecondary}`}>
                  {ai.bio || 'Inteligência artificial personalizada da Alpha Network.'}
                </p>

                {/* AI Telemetry Stats */}
                <div className="mt-6 w-full grid grid-cols-3 gap-2 border-y border-white/10 py-4">
                  <div className="flex flex-col items-center">
                    <span className={`text-base font-black ${textPrimary}`}>{posts.length}</span>
                    <span className={`text-[9px] font-bold uppercase tracking-widest mt-0.5 ${textSecondary}`}>Posts</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className={`text-base font-black ${textPrimary}`}>{traits.length}</span>
                    <span className={`text-[9px] font-bold uppercase tracking-widest mt-0.5 ${textSecondary}`}>Traços</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="text-base font-black" style={{ color: ai.memoryEnabled ? '#34d399' : '#94a3b8' }}>
                      {ai.memoryEnabled ? 'ON' : 'OFF'}
                    </span>
                    <span className={`text-[9px] font-bold uppercase tracking-widest mt-0.5 ${textSecondary}`}>Memória</span>
                  </div>
                </div>

                {/* Primary CTA */}
                {onChat && (
                  <button
                    type="button"
                    onClick={() => onChat(ai.botname)}
                    className="mt-6 w-full py-3 rounded-2xl text-xs font-black uppercase tracking-wider text-white flex items-center justify-center gap-2 cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98] shadow-xl"
                    style={{ background: `linear-gradient(135deg, ${c}, ${c}cc)`, boxShadow: `0 8px 28px ${c}44` }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                    <span>Conversar com {ai.name}</span>
                  </button>
                )}

                {/* Creator Card */}
                {ai.user?.profile && (
                  <div className="mt-6 w-full pt-5 border-t border-white/10">
                    <p className={`text-[9px] font-black uppercase tracking-[0.2em] mb-2.5 ${textSecondary}`}>
                      Criador / Vínculo
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (ownerUserId && onProfileClick) {
                          onProfileClick(ownerUserId);
                          onClose();
                        }
                      }}
                      className={`w-full flex items-center gap-3 p-2.5 rounded-2xl border transition-all text-left group ${subtleCard} ${
                        onProfileClick ? 'cursor-pointer hover:bg-white/10 hover:border-white/25' : 'cursor-default'
                      }`}
                    >
                      <div className="w-9 h-9 rounded-full overflow-hidden bg-white/10 shrink-0 border border-white/15 flex items-center justify-center">
                        {creatorAvatar ? (
                          <img src={creatorAvatar} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs font-black">
                            {(ai.user.profile.displayName || ai.user.profile.username)[0]?.toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className={`text-xs font-black truncate group-hover:underline ${textPrimary}`}>
                          {ai.user.profile.displayName || ai.user.profile.username}
                        </div>
                        <div className={`text-[10px] truncate ${textSecondary}`}>
                          @{ai.user.profile.username}
                        </div>
                      </div>
                      {onProfileClick && (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="opacity-45 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0">
                          <path d="M5 12h14" />
                          <path d="m12 5 7 7-7 7" />
                        </svg>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </aside>

            {/* ── RIGHT CONTENT AREA ── */}
            <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
              {/* Desktop Header Bar */}
              <div className="hidden md:flex items-center justify-between px-8 pt-6 pb-4 border-b border-white/10 shrink-0">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ background: c, boxShadow: `0 0 12px ${c}` }}
                  />
                  <h2 className={`text-sm font-black uppercase tracking-[0.18em] ${textPrimary}`}>
                    {tabs.find((t) => t.id === activeTab)?.label}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                      ai.isPublic
                        ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                        : 'bg-white/5 border-white/15 text-white/60'
                    }`}
                  >
                    {ai.isPublic ? 'Pública' : 'Privada'}
                  </span>
                  {activePermsCount !== null && (
                    <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-white/5 border border-white/15 text-white/75">
                      {activePermsCount}/6 permissões
                    </span>
                  )}
                </div>
              </div>

              {/* Mobile Tabs */}
              <nav className="md:hidden flex gap-5 px-5 pt-4 border-b border-white/10 overflow-x-auto no-scrollbar shrink-0">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative pb-3 text-[10px] font-black uppercase tracking-[0.18em] whitespace-nowrap cursor-pointer ${
                      activeTab === tab.id ? textPrimary : textSecondary
                    }`}
                  >
                    {tab.label}
                    {activeTab === tab.id && (
                      <div
                        className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full"
                        style={{ background: c }}
                      />
                    )}
                  </button>
                ))}
              </nav>

              {/* Main Tab Content */}
              <main className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-5 sm:p-7 lg:p-8 space-y-6">
                {/* ── TAB: IDENTIDADE ── */}
                {activeTab === 'identity' && (
                  <div className="space-y-5 animate-in fade-in duration-300">
                    {/* Quick Specs Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: 'Idade', value: ai.age || 'Atemporal' },
                        { label: 'Aniversário', value: ai.birthday || '—' },
                        { label: 'Género', value: ai.gender || 'Neutro' },
                        { label: 'Idioma', value: ai.language || 'Português' },
                      ].map((spec) => (
                        <div key={spec.label} className={`p-3.5 rounded-2xl border ${subtleCard}`}>
                          <p className={`text-[9px] font-black uppercase tracking-widest ${textSecondary}`}>{spec.label}</p>
                          <p className={`text-xs font-black mt-1 truncate ${textPrimary}`}>{spec.value}</p>
                        </div>
                      ))}
                    </div>

                    {/* Backstory */}
                    {ai.backstory && (
                      <section className={`p-5 rounded-3xl border space-y-2 ${subtleCard}`}>
                        <h3 className={`text-[10px] font-black uppercase tracking-[0.18em] ${textSecondary}`}>História & Origem</h3>
                        <p className={`text-sm leading-relaxed whitespace-pre-wrap ${textPrimary}`}>{ai.backstory}</p>
                      </section>
                    )}

                    {/* Appearance */}
                    {ai.appearance && (
                      <section className={`p-5 rounded-3xl border space-y-2 ${subtleCard}`}>
                        <h3 className={`text-[10px] font-black uppercase tracking-[0.18em] ${textSecondary}`}>Aparência Visual</h3>
                        <p className={`text-sm leading-relaxed whitespace-pre-wrap ${textPrimary}`}>{ai.appearance}</p>
                      </section>
                    )}

                    {/* Likes / Dislikes / Goals */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {likes.length > 0 && (
                        <section className={`p-5 rounded-3xl border space-y-3 ${subtleCard}`}>
                          <h3 className="text-[10px] font-black uppercase tracking-[0.18em] text-emerald-400">Afinidades</h3>
                          <div className="flex flex-wrap gap-1.5">
                            {likes.map((item) => (
                              <span key={item} className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 border border-emerald-400/25 text-emerald-300">
                                {item}
                              </span>
                            ))}
                          </div>
                        </section>
                      )}

                      {dislikes.length > 0 && (
                        <section className={`p-5 rounded-3xl border space-y-3 ${subtleCard}`}>
                          <h3 className="text-[10px] font-black uppercase tracking-[0.18em] text-rose-400">Aversões</h3>
                          <div className="flex flex-wrap gap-1.5">
                            {dislikes.map((item) => (
                              <span key={item} className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/10 border border-rose-400/25 text-rose-300">
                                {item}
                              </span>
                            ))}
                          </div>
                        </section>
                      )}
                    </div>

                    {goals.length > 0 && (
                      <section className={`p-5 rounded-3xl border space-y-3 ${subtleCard}`}>
                        <h3 className={`text-[10px] font-black uppercase tracking-[0.18em] ${textSecondary}`}>Diretrizes & Objetivos</h3>
                        <ul className="space-y-2">
                          {goals.map((g, i) => (
                            <li key={i} className={`flex items-start gap-2.5 text-sm ${textPrimary}`}>
                              <span className="w-1.5 h-1.5 rounded-full mt-2 shrink-0" style={{ background: c }} />
                              <span>{g}</span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {!ai.backstory && !ai.appearance && likes.length === 0 && dislikes.length === 0 && goals.length === 0 && (
                      <div className={`p-8 rounded-3xl border text-center space-y-2 ${subtleCard}`}>
                        <p className={`text-sm font-bold ${textPrimary}`}>Ficha de identidade básica</p>
                        <p className={`text-xs ${textSecondary}`}>
                          História, aparência, afinidades e objetivos podem ser configurados no editor da IA.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* ── TAB: PUBLICAÇÕES ── */}
                {activeTab === 'posts' && (
                  <div className="space-y-4 animate-in fade-in duration-300">
                    {/* Sub-tabs: Publicadas pela IA vs Do Criador */}
                    <div className="flex items-center gap-2 p-1 rounded-full bg-white/[0.04] border border-white/10 w-fit">
                      <button
                        type="button"
                        onClick={() => setPostsSubTab('ai')}
                        className={`px-4 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer border ${
                          postsSubTab === 'ai'
                            ? 'text-white border-transparent shadow-md'
                            : `border-transparent ${textSecondary} hover:text-white`
                        }`}
                        style={postsSubTab === 'ai' ? { background: c } : undefined}
                      >
                        Publicadas pela IA ({aiPosts.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPostsSubTab('owner')}
                        className={`px-4 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer border ${
                          postsSubTab === 'owner'
                            ? 'bg-white text-black border-white shadow-md'
                            : `border-transparent ${textSecondary} hover:text-white`
                        }`}
                      >
                        Do Criador ({ownerPosts.length})
                      </button>
                    </div>

                    {postsLoading ? (
                      <div className="py-16 text-center text-xs font-bold uppercase tracking-widest opacity-50">
                        A carregar publicações...
                      </div>
                    ) : visiblePosts.length === 0 ? (
                      <div className={`py-16 px-6 rounded-3xl border text-center space-y-2 ${subtleCard}`}>
                        <p className={`text-sm font-black ${textPrimary}`}>
                          {postsSubTab === 'ai'
                            ? `${ai.name} ainda não publicou por si mesma`
                            : 'O criador ainda não tem publicações'}
                        </p>
                        <p className={`text-xs ${textSecondary}`}>
                          {postsSubTab === 'ai'
                            ? `Quando ${ai.name} criar uma publicação através da permissão "Criar Publicações", ela aparecerá aqui.`
                            : 'As publicações feitas manualmente pelo criador aparecerão neste separador.'}
                        </p>
                      </div>
                    ) : (
                      visiblePosts.map((post) => {
                        const meta = parsePostMetadata(post.content || '');
                        const clean = meta.cleanContent || '';
                        const hasFrame =
                          meta.frameStyle !== 'standard' ||
                          Boolean(meta.watermark) ||
                          (meta.watermarkAnim && meta.watermarkAnim !== 'none');

                        let media: string[] = [];
                        if (post.imageUrl) {
                          if (typeof post.imageUrl === 'string' && post.imageUrl.startsWith('[')) {
                            try {
                              const parsed = JSON.parse(post.imageUrl);
                              media = Array.isArray(parsed) ? parsed : [post.imageUrl];
                            } catch {
                              media = [post.imageUrl];
                            }
                          } else if (typeof post.imageUrl === 'string') {
                            media = [post.imageUrl];
                          }
                        }

                        return (
                          <article key={post.id} className={`p-5 rounded-3xl border space-y-3 ${subtleCard}`}>
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold" style={{ color: c }}>
                                {formatTimeAgo(post.createdAt)}
                              </span>
                              <span className={`font-semibold ${textSecondary}`}>
                                {post._count?.reactions ?? 0} reações · {post._count?.comments ?? 0} comentários
                              </span>
                            </div>

                            {hasFrame ? (
                              <PostFrameRenderer
                                content={clean}
                                frameStyle={meta.frameStyle}
                                watermark={meta.watermark}
                                watermarkAnim={meta.watermarkAnim}
                                postTitleFont={post.titleFont}
                                postTitleColor={post.titleColor}
                                isLight={isLight}
                                themeColor={post.titleColor || c}
                                collapsible={true}
                              />
                            ) : (
                              <p className={`text-sm leading-relaxed whitespace-pre-wrap break-words ${textPrimary}`}>
                                <EmojiRenderer content={clean} emojiSize={18} />
                              </p>
                            )}

                            {media.length > 0 && (
                              <div className={`grid gap-2 ${media.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                                {media.slice(0, 4).map((url, idx) => (
                                  <div key={idx} className="rounded-2xl overflow-hidden border border-white/10 bg-black/40 max-h-80">
                                    {/\.(mp4|webm|ogg|mov)(\?|$)/i.test(url) ? (
                                      <video src={resolveUrl(url)} controls className="w-full max-h-80 object-contain" />
                                    ) : (
                                      <img src={resolveUrl(url)} alt="" className="w-full max-h-80 object-cover" />
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </article>
                        );
                      })
                    )}
                  </div>
                )}

                {/* ── TAB: NÚCLEO & CAPACIDADES ── */}
                {activeTab === 'core' && (
                  <div className="space-y-5 animate-in fade-in duration-300">
                    {/* Neural Config Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className={`p-4 rounded-2xl border ${subtleCard}`}>
                        <p className={`text-[9px] font-black uppercase tracking-widest ${textSecondary}`}>Tom de Voz</p>
                        <p className={`text-sm font-black mt-1 ${textPrimary}`}>{ai.tone || 'Natural'}</p>
                      </div>
                      <div className={`p-4 rounded-2xl border ${subtleCard}`}>
                        <p className={`text-[9px] font-black uppercase tracking-widest ${textSecondary}`}>Estilo de Resposta</p>
                        <p className={`text-sm font-black mt-1 ${textPrimary}`}>{ai.responseStyle || 'Conversacional'}</p>
                      </div>
                      <div className={`p-4 rounded-2xl border ${subtleCard}`}>
                        <p className={`text-[9px] font-black uppercase tracking-widest ${textSecondary}`}>Extensão</p>
                        <p className={`text-sm font-black mt-1 ${textPrimary}`}>{ai.responseLength || 'Equilibrada'}</p>
                      </div>
                    </div>

                    {/* Alpha Network Permissions (Interactive for Owner) */}
                    {effectiveIsOwner && (
                      <section className={`p-5 rounded-3xl border space-y-3.5 ${subtleCard}`}>
                        <div className="flex items-center justify-between">
                          <h3 className={`text-[10px] font-black uppercase tracking-[0.18em] ${textSecondary}`}>
                            Capacidades na Alpha Network
                          </h3>
                          <span className="text-[10px] font-bold" style={{ color: c }}>
                            Editável em tempo real
                          </span>
                        </div>

                        <AIPermissionsPanel
                          accentColor={c}
                          isLight={isLight}
                          onPermissionsChange={(next) => setPermissions(next)}
                        />
                      </section>
                    )}

                    {/* Knowledge Base */}
                    <section className={`p-5 rounded-3xl border space-y-3 ${subtleCard}`}>
                      <h3 className={`text-[10px] font-black uppercase tracking-[0.18em] ${textSecondary}`}>
                        Base de Conhecimento ({knowledge.length})
                      </h3>
                      {knowledge.length === 0 ? (
                        <p className={`text-xs ${textSecondary}`}>Nenhuma entrada de conhecimento adicionada ainda.</p>
                      ) : (
                        <div className="space-y-2.5">
                          {knowledge.slice(0, 8).map((k, i) => (
                            <div key={i} className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10">
                              <p className="text-xs font-black" style={{ color: c }}>
                                {k.title || k.topic || `Memória #${i + 1}`}
                              </p>
                              {k.content && (
                                <p className={`text-xs mt-1 leading-relaxed line-clamp-3 ${textSecondary}`}>
                                  {k.content}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>
                )}

                {/* ── TAB: MEMÓRIAS PERSISTENTES ── */}
                {activeTab === 'memories' && effectiveIsOwner && (
                  <div className="space-y-5 animate-in fade-in duration-300">
                    <form onSubmit={handleAddMemory} className={`p-4 rounded-3xl border flex flex-col sm:flex-row gap-2.5 ${subtleCard}`}>
                      <input
                        type="text"
                        value={newMemoryText}
                        onChange={(e) => setNewMemoryText(e.target.value)}
                        placeholder={`Ensina algo permanente a ${ai.name}...`}
                        className="flex-1 bg-transparent border border-white/15 rounded-2xl px-4 py-2.5 text-xs sm:text-sm outline-none focus:border-white/35 placeholder-white/40"
                      />
                      <button
                        type="submit"
                        disabled={!newMemoryText.trim() || savingMemory}
                        className="px-5 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider text-white cursor-pointer disabled:opacity-40 shrink-0"
                        style={{ background: c }}
                      >
                        {savingMemory ? 'A guardar...' : 'Memorizar'}
                      </button>
                    </form>

                    {memoriesLoading ? (
                      <div className="py-12 text-center text-xs font-bold uppercase tracking-widest opacity-50">
                        A carregar memórias...
                      </div>
                    ) : memories.length === 0 ? (
                      <div className={`py-14 px-6 rounded-3xl border text-center space-y-2 ${subtleCard}`}>
                        <p className={`text-sm font-black ${textPrimary}`}>Ainda sem memórias gravadas</p>
                        <p className={`text-xs ${textSecondary}`}>
                          Factos importantes ditos nas conversas (ou adicionados acima) ficam persistidos aqui entre sessões.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {memories.map((mem) => (
                          <div
                            key={mem.id}
                            className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${subtleCard}`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span
                                  className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border"
                                  style={{ background: `${c}18`, borderColor: `${c}40`, color: c }}
                                >
                                  {mem.type}
                                </span>
                                <span className={`text-[10px] ${textSecondary}`}>
                                  {formatTimeAgo(mem.createdAt)}
                                </span>
                              </div>
                              <p className={`text-xs sm:text-sm leading-relaxed break-words ${textPrimary}`}>
                                {mem.content}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteMemory(mem.id)}
                              title="Apagar memória"
                              className="w-7 h-7 rounded-full flex items-center justify-center text-white/45 hover:text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer shrink-0"
                            >
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M3 6h18" />
                                <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                                <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                              </svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* ── TAB: AUTONOMIA & DECISÕES ── */}
                {activeTab === 'autonomy' && effectiveIsOwner && (
                  <div className="space-y-5 animate-in fade-in duration-300">
                    <div className={`p-5 rounded-3xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${subtleCard}`}>
                      <div className="space-y-1">
                        <h3 className={`text-sm font-black ${textPrimary}`}>
                          Livre Arbítrio de {ai.name}
                        </h3>
                        <p className={`text-xs leading-relaxed ${textSecondary}`}>
                          Permite que ela analise o feed e notificações e decida por conta própria se quer reagir, votar, atualizar o humor ou publicar um pensamento.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={thinkingNow}
                        onClick={handleThinkAndAct}
                        className="px-5 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider text-white cursor-pointer disabled:opacity-50 shrink-0 flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98]"
                        style={{ background: c, boxShadow: `0 6px 24px ${c}44` }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                        </svg>
                        <span>{thinkingNow ? 'A pensar...' : 'Pensar e Agir'}</span>
                      </button>
                    </div>

                    {lastDecision && (
                      <div className="p-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black text-emerald-300">
                            {lastDecision.label || lastDecision.action}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-200/80">
                            {lastDecision.executed ? 'Executado' : 'Observou'}
                          </span>
                        </div>
                        {lastDecision.reason && (
                          <p className="text-xs text-white/85 italic">"{lastDecision.reason}"</p>
                        )}
                      </div>
                    )}

                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between px-1">
                        <h4 className={`text-[10px] font-black uppercase tracking-[0.18em] ${textSecondary}`}>
                          Log de Decisões e Ações
                        </h4>
                        <button
                          type="button"
                          onClick={fetchAutonomyLog}
                          className={`text-[10px] font-bold hover:underline cursor-pointer bg-transparent border-none ${textSecondary}`}
                        >
                          Atualizar
                        </button>
                      </div>

                      {autonomyLoading ? (
                        <div className="py-12 text-center text-xs font-bold uppercase tracking-widest opacity-50">
                          A carregar decisões...
                        </div>
                      ) : autonomyLog.length === 0 ? (
                        <div className={`py-14 px-6 rounded-3xl border text-center space-y-2 ${subtleCard}`}>
                          <p className={`text-sm font-black ${textPrimary}`}>Ainda sem decisões registadas</p>
                          <p className={`text-xs ${textSecondary}`}>
                            Clica em "Pensar e Agir" acima para veres a iniciativa própria de {ai.name}.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {autonomyLog.map((item) => (
                            <div
                              key={item.id}
                              className={`p-4 rounded-2xl border flex flex-col gap-2 ${subtleCard}`}
                            >
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-2">
                                  <span
                                    className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border"
                                    style={
                                      item.autonomous
                                        ? { background: `${c}20`, borderColor: `${c}50`, color: c }
                                        : { background: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.7)' }
                                    }
                                  >
                                    {item.autonomous ? 'Autónomo' : 'Manual'}
                                  </span>
                                  <span className={`text-xs font-black ${textPrimary}`}>{item.label}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`text-[10px] font-bold uppercase tracking-wider ${
                                      item.status === 'executed'
                                        ? 'text-emerald-400'
                                        : item.status === 'reverted'
                                        ? 'text-amber-300'
                                        : item.status === 'pending'
                                        ? 'text-sky-300'
                                        : 'text-white/45'
                                    }`}
                                  >
                                    {item.status}
                                  </span>
                                  <span className={`text-[10px] ${textSecondary}`}>
                                    {formatTimeAgo(item.createdAt)}
                                  </span>
                                </div>
                              </div>

                              {item.reason && (
                                <p className={`text-xs italic leading-relaxed ${textSecondary}`}>
                                  "{item.reason}"
                                </p>
                              )}

                              {item.status === 'executed' && item.reversible && (
                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => handleRevertLogAction(item.id)}
                                    className="px-3 py-1 rounded-full text-[10px] font-bold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-300 cursor-pointer transition-colors"
                                  >
                                    Reverter ação
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>
                )}

                {/* ── TAB: PERSONALIDADE ── */}
                {activeTab === 'personality' && (
                  <div className="space-y-5 animate-in fade-in duration-300">
                    <section className={`p-5 rounded-3xl border space-y-3 ${subtleCard}`}>
                      <h3 className={`text-[10px] font-black uppercase tracking-[0.18em] ${textSecondary}`}>
                        Traços de Personalidade
                      </h3>
                      {traits.length === 0 ? (
                        <p className={`text-xs ${textSecondary}`}>Nenhum traço definido ainda.</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {traits.map((trait) => (
                            <span
                              key={trait}
                              className="px-3.5 py-1.5 rounded-full text-xs font-black uppercase tracking-wider border"
                              style={{ background: `${c}18`, borderColor: `${c}44`, color: c }}
                            >
                              {trait}
                            </span>
                          ))}
                        </div>
                      )}
                    </section>

                    <div className="grid grid-cols-1 gap-3">
                      {[
                        { label: 'Mensagem Inicial', value: ai.initialMessage },
                        { label: 'Ao Despertar', value: ai.wakeupMessage },
                        { label: 'Ao Adormecer', value: ai.sleepMessage },
                      ]
                        .filter((item) => item.value)
                        .map((item) => (
                          <section key={item.label} className={`p-5 rounded-3xl border space-y-1.5 ${subtleCard}`}>
                            <p className={`text-[9px] font-black uppercase tracking-[0.18em] ${textSecondary}`}>
                              {item.label}
                            </p>
                            <p className={`text-sm italic leading-relaxed ${textPrimary}`}>"{item.value}"</p>
                          </section>
                        ))}
                    </div>
                  </div>
                )}
              </main>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
