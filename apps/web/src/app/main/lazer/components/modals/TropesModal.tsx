'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useLazerStore, TrendingTrope, LazerPost } from '@/store/lazer.store';
import { resolveUrl } from '@/lib/api';
import { Avatar } from '@/components/ui';
import { EmojiRenderer } from '@/components/ui/EmojiRenderer';
import { DiscussionThreadModal } from '../community/DiscussionThreadModal';

const IconClose = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);
const IconFlame = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
  </svg>
);
const IconArrowRight = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <path d="M5 12h14M12 5l7 7-7 7" />
  </svg>
);
const IconTrendingUp = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
    <polyline points="17 6 23 6 23 12" />
  </svg>
);
const IconSparkle = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z" />
  </svg>
);
const IconMessage = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

function timeAgo(dateString: string): string {
  if (!dateString) return '';
  const diffMs = Date.now() - new Date(dateString).getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'agora';
  if (diffMin < 60) return `${diffMin}m`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH}h`;
  return `${Math.floor(diffH / 24)}d`;
}

interface TropesModalProps {
  onClose: () => void;
  c: string;
  isLight: boolean;
  onTropeClick?: (tropeName: string) => void;
  onCommunityClick?: (communityId: string) => void;
  onProfileClick?: (userId: string) => void;
  initialSection?: 'tropes' | 'debates';
  initialTrope?: string | null;
}

export function TropesModal({
  onClose,
  c,
  isLight,
  onTropeClick,
  onCommunityClick,
  onProfileClick,
  initialSection = 'tropes',
  initialTrope = null,
}: TropesModalProps) {
  const {
    trendingTropes,
    fetchTrendingTropes,
    trendingDiscussions,
    fetchTrendingDiscussions,
    votePost,
    comments,
  } = useLazerStore();

  const [section, setSection] = useState<'tropes' | 'debates'>(initialSection);
  const [activeTab, setActiveTab] = useState<'Top 100' | 'Rising' | 'New'>('Top 100');
  const [selectedTrope, setSelectedTrope] = useState<string | null>(initialTrope);
  const [scopeFilter, setScopeFilter] = useState<'all' | 'network' | 'communities'>('all');
  const [hoverTrope, setHoverTrope] = useState<string | null>(null);
  const [openThreadId, setOpenThreadId] = useState<string | null>(null);

  useEffect(() => {
    if (trendingTropes.length === 0) fetchTrendingTropes();
    fetchTrendingDiscussions(selectedTrope || undefined, 30);
  }, [selectedTrope]);

  const sortedTropes = useMemo(() => {
    const list = [...trendingTropes];
    if (activeTab === 'Rising') {
      return list.sort((a, b) => (b.metrics?.talking || 0) - (a.metrics?.talking || 0));
    }
    if (activeTab === 'New') {
      return list.reverse();
    }
    return list;
  }, [trendingTropes, activeTab]);

  const visibleDiscussions = useMemo(() => {
    return trendingDiscussions.filter((post) => {
      if (scopeFilter === 'network' && post.communityId) return false;
      if (scopeFilter === 'communities' && !post.communityId) return false;
      return true;
    });
  }, [trendingDiscussions, scopeFilter]);

  const textPrimary = isLight ? 'text-black' : 'text-white';
  const textSecondary = isLight ? 'text-black/60' : 'text-white/60';
  const cardBgStyle = isLight ? 'rgba(255, 255, 255, 0.42)' : 'rgba(255, 255, 255, 0.04)';
  const borderCol = isLight ? `${c}30` : `${c}20`;

  const openThreadPost = openThreadId
    ? trendingDiscussions.find((p) => p.id === openThreadId) || null
    : null;

  return (
    <div
      className={`h-full w-full font-['Nunito',sans-serif] relative rounded-none md:rounded-[3rem] border-0 md:border flex flex-col overflow-hidden transition-all duration-300 animate-in fade-in ${
        isLight
          ? 'glass-modal-light md:border-slate-200 text-slate-900'
          : 'liquid-glass-shell md:border-white/20 text-white'
      }`}
    >
      {/* Specular crest light arc */}
      <div className="hidden md:block absolute top-0 left-[6%] right-[6%] h-[1.5px] rounded-full pointer-events-none bg-gradient-to-r from-transparent via-white/50 to-transparent blur-[0.3px] z-30" />

      {/* Background Orbs */}
      <div
        className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full opacity-15 blur-[120px] pointer-events-none"
        style={{ background: c }}
      />
      <div
        className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full opacity-15 blur-[100px] pointer-events-none"
        style={{ background: '#fbbf24' }}
      />

      {/* Header */}
      <div className="w-full flex items-center justify-between px-4 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-3 sm:py-5 shrink-0 relative z-10">
        <button
          onClick={onClose}
          className={`w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center rounded-full border border-transparent cursor-pointer transition-all hover:scale-110 active:scale-95 ${textPrimary}`}
          style={{ background: isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.06)' }}
        >
          <IconClose />
        </button>

        {/* Main Section Switcher: Tropes vs Debates */}
        <div
          className="flex gap-1.5 p-1.5 rounded-2xl"
          style={{ background: isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)' }}
        >
          <button
            onClick={() => setSection('tropes')}
            className="px-4 sm:px-5 py-2 rounded-xl font-black text-xs sm:text-sm tracking-wide transition-all border-none cursor-pointer"
            style={{
              background: section === 'tropes' ? c : 'transparent',
              color: section === 'tropes' ? '#000' : isLight ? '#555' : '#aaa',
              boxShadow: section === 'tropes' ? `0 4px 14px ${c}40` : 'none',
            }}
          >
            🔥 Tropes em Alta
          </button>
          <button
            onClick={() => setSection('debates')}
            className="px-4 sm:px-5 py-2 rounded-xl font-black text-xs sm:text-sm tracking-wide transition-all border-none cursor-pointer flex items-center gap-1.5"
            style={{
              background: section === 'debates' ? c : 'transparent',
              color: section === 'debates' ? '#000' : isLight ? '#555' : '#aaa',
              boxShadow: section === 'debates' ? `0 4px 14px ${c}40` : 'none',
            }}
          >
            <span>💬 Debates Quentes</span>
            {trendingDiscussions.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/20">
                {trendingDiscussions.length}
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 pb-20 relative z-10 w-full max-w-[1200px] mx-auto">
        <div className="flex flex-col md:flex-row gap-6 md:gap-12 md:items-end mb-8 sm:mb-10">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <span
                className="flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-2xl shrink-0"
                style={{ background: `linear-gradient(135deg, ${c}, #fbbf24)`, color: '#000' }}
              >
                <IconFlame />
              </span>
              <h1 className={`text-3xl sm:text-4xl md:text-5xl font-black uppercase tracking-tight ${textPrimary}`}>
                {section === 'tropes' ? 'Trendings' : 'Debates Quentes'}
              </h1>
            </div>
            <p className={`text-sm sm:text-base font-medium mt-2 max-w-xl leading-relaxed ${textSecondary}`}>
              {section === 'tropes'
                ? 'Os tópicos e vibes que dominam as publicações públicas e as tuas comunidades. Clica num Trope para abrir os debates.'
                : 'As discussões mais quentes da rede pública e das comunidades (públicas e privadas onde participas).'}
            </p>
          </div>

          {section === 'tropes' ? (
            <div
              className="flex gap-1.5 p-1.5 rounded-2xl shrink-0 self-start md:self-auto"
              style={{ background: isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)' }}
            >
              {(['Top 100', 'Rising', 'New'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className="px-4 sm:px-5 py-2 rounded-xl font-bold text-xs sm:text-sm tracking-wide transition-all border-none cursor-pointer"
                  style={{
                    background: activeTab === tab ? c : 'transparent',
                    color: activeTab === tab ? '#000' : isLight ? '#666' : '#999',
                    boxShadow: activeTab === tab ? `0 4px 14px ${c}40` : 'none',
                  }}
                >
                  {tab}
                </button>
              ))}
            </div>
          ) : (
            <div
              className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl shrink-0 self-start md:self-auto"
              style={{ background: isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)' }}
            >
              {[
                { id: 'all' as const, label: 'Tudo' },
                { id: 'network' as const, label: '🪐 Rede Pública' },
                { id: 'communities' as const, label: '🏘️ Communities' },
              ].map((sc) => (
                <button
                  key={sc.id}
                  onClick={() => setScopeFilter(sc.id)}
                  className="px-3.5 sm:px-4 py-2 rounded-xl font-bold text-xs tracking-wide transition-all border-none cursor-pointer"
                  style={{
                    background: scopeFilter === sc.id ? c : 'transparent',
                    color: scopeFilter === sc.id ? '#000' : isLight ? '#666' : '#999',
                  }}
                >
                  {sc.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Active Trope Filter Banner inside Debates */}
        {section === 'debates' && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-4 mb-4">
            <button
              onClick={() => setSelectedTrope(null)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-black border cursor-pointer whitespace-nowrap transition-all ${
                !selectedTrope ? 'bg-white text-black border-white' : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
              }`}
            >
              Todos os Tópicos
            </button>
            {trendingTropes.slice(0, 12).map((t) => {
              const isSel = selectedTrope?.toLowerCase() === t.name.toLowerCase();
              return (
                <button
                  key={t.id}
                  onClick={() => setSelectedTrope(isSel ? null : t.name)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer whitespace-nowrap transition-all flex items-center gap-1 ${
                    isSel
                      ? 'text-black border-transparent shadow-md'
                      : 'bg-white/5 border-white/10 text-white/70 hover:text-white'
                  }`}
                  style={isSel ? { background: c } : undefined}
                >
                  <span>{t.iconEmoji}</span>
                  <span>#{t.name}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* CONTENT: TROPES GRID OR DEBATES STREAM */}
        {section === 'tropes' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {sortedTropes.length === 0 ? (
              <div className="col-span-full py-20 flex flex-col items-center justify-center opacity-50">
                <IconTrendingUp />
                <p className={`mt-4 font-bold text-lg ${textPrimary}`}>Nenhum trope em alta no momento.</p>
              </div>
            ) : (
              sortedTropes.map((trope: TrendingTrope, idx: number) => {
                const rankColor = idx === 0 ? '#fbbf24' : idx === 1 ? '#94a3b8' : idx === 2 ? '#b45309' : c;

                return (
                  <div
                    key={trope.id}
                    onMouseEnter={() => setHoverTrope(trope.id)}
                    onMouseLeave={() => setHoverTrope(null)}
                    className="group relative rounded-[28px] p-6 transition-all duration-300 overflow-hidden cursor-pointer flex flex-col"
                    style={{
                      background: cardBgStyle,
                      border: `1.5px solid ${hoverTrope === trope.id ? rankColor : borderCol}`,
                      boxShadow: hoverTrope === trope.id ? `0 12px 40px ${rankColor}15` : '0 4px 20px rgba(0,0,0,0.05)',
                      transform: hoverTrope === trope.id ? 'translateY(-4px)' : 'none',
                    }}
                    onClick={() => {
                      setSelectedTrope(trope.name);
                      setSection('debates');
                    }}
                  >
                    <div
                      className="absolute -right-4 -bottom-8 text-[120px] font-black opacity-[0.03] pointer-events-none select-none transition-transform duration-300 group-hover:scale-110 group-hover:-translate-y-2 group-hover:rotate-[-5deg]"
                      style={{ color: textPrimary }}
                    >
                      {idx + 1}
                    </div>

                    <div className="flex items-start justify-between relative z-10 mb-4">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-10 h-10 flex items-center justify-center font-black text-lg rounded-full"
                          style={{ background: `${rankColor}15`, color: rankColor, boxShadow: `0 0 20px ${rankColor}20` }}
                        >
                          #{idx + 1}
                        </div>
                        <span className="text-3xl">{trope.iconEmoji}</span>
                      </div>
                      <span
                        className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border"
                        style={{
                          background: 'rgba(0,0,0,0.2)',
                          borderColor: isLight ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.1)',
                          color: textPrimary,
                        }}
                      >
                        {trope.category}
                      </span>
                    </div>

                    <h3 className={`text-xl font-black mb-1 truncate ${textPrimary}`}>#{trope.name}</h3>
                    <p className={`text-xs font-medium line-clamp-2 min-h-[32px] ${textSecondary}`}>
                      {trope.description || 'Uma vibe incrível a dominar a Alpha Network.'}
                    </p>

                    <div className="mt-5 pt-4 flex items-center gap-3 relative z-10 border-t" style={{ borderColor: borderCol }}>
                      <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: '#f59e0b' }}>
                        <IconSparkle /> {trope.metrics?.sparkles?.toLocaleString() || 0}
                      </div>
                      <div
                        className="flex items-center gap-1.5 text-xs font-bold"
                        style={{ color: isLight ? '#64748b' : '#94a3b8' }}
                      >
                        <IconMessage /> {trope.metrics?.talking?.toLocaleString() || 0}
                      </div>

                      {onTropeClick && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onTropeClick(trope.name);
                            onClose();
                          }}
                          className="ml-auto px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border border-white/15 bg-white/5 hover:bg-white/15 cursor-pointer"
                          style={{ color: textPrimary }}
                        >
                          Filtrar Feed
                        </button>
                      )}

                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center transition-all bg-transparent group-hover:bg-black group-hover:text-white"
                        style={{ color: textPrimary }}
                      >
                        <IconArrowRight />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* DEBATES QUENTES LIST (REDDIT STYLE) */
          <div className="flex flex-col gap-4 max-w-4xl mx-auto">
            {visibleDiscussions.length === 0 ? (
              <div className="py-20 text-center opacity-50 flex flex-col items-center gap-2">
                <span className="text-3xl">💬</span>
                <p className={`font-bold text-base ${textPrimary}`}>
                  {selectedTrope
                    ? `Nenhum debate quente encontrado para #${selectedTrope}.`
                    : 'Nenhum debate em destaque ainda.'}
                </p>
              </div>
            ) : (
              visibleDiscussions.map((post: LazerPost, idx: number) => {
                const lines = post.content.split('\n');
                const title = lines[0];
                const body = lines.slice(1).join('\n').trim();
                const authorName =
                  post.author?.profile?.displayName || post.author?.profile?.username || 'Utilizador';
                const myVote = post.myVote ?? (post.isLiked ? 'upvote' : null);
                const score =
                  typeof post.score === 'number'
                    ? post.score
                    : (post.upvotes ?? post._count?.reactions ?? 0) - (post.downvotes ?? 0);
                const liveComments = comments[post.id]?.length ?? post._count?.comments ?? 0;

                return (
                  <div
                    key={post.id}
                    onClick={() => setOpenThreadId(post.id)}
                    className="p-4 sm:p-5 rounded-3xl border transition-all cursor-pointer flex gap-3 sm:gap-4 hover:border-white/25"
                    style={{ background: cardBgStyle, borderColor: borderCol }}
                  >
                    {/* Vote Rail */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex flex-col items-center gap-1 pt-0.5 shrink-0"
                    >
                      <button
                        type="button"
                        onClick={() => votePost(post.id, 'upvote')}
                        className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black border cursor-pointer transition-all ${
                          myVote === 'upvote'
                            ? 'bg-emerald-500 text-black border-transparent scale-105'
                            : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                        }`}
                      >
                        ▲
                      </button>
                      <span
                        className={`text-xs font-black tabular-nums ${
                          myVote === 'upvote'
                            ? 'text-emerald-400'
                            : myVote === 'downvote'
                            ? 'text-rose-400'
                            : textPrimary
                        }`}
                      >
                        {score}
                      </span>
                      <button
                        type="button"
                        onClick={() => votePost(post.id, 'downvote')}
                        className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black border cursor-pointer transition-all ${
                          myVote === 'downvote'
                            ? 'bg-rose-500 text-white border-transparent scale-105'
                            : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                        }`}
                      >
                        ▼
                      </button>
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center flex-wrap gap-2 mb-2 text-[11px]">
                        <span
                          className="px-2 py-0.5 rounded-full font-black text-[10px]"
                          style={{ background: `${c}22`, color: c }}
                        >
                          #{idx + 1} Em Alta
                        </span>

                        {post.community ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onCommunityClick?.(post.community!.id);
                              onClose();
                            }}
                            className="px-2.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[10px] font-black text-white border-none cursor-pointer flex items-center gap-1"
                          >
                            <span>{post.community.iconEmoji || '🌐'}</span>
                            <span>c/{post.community.name}</span>
                            {!post.community.isPublic && <span>🔒</span>}
                          </button>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-white/80">
                            🪐 Público
                          </span>
                        )}

                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            onProfileClick?.(post.authorId);
                          }}
                          className="flex items-center gap-1.5 ml-auto cursor-pointer hover:underline"
                        >
                          <Avatar
                            src={post.author?.profile?.avatarUrl ? resolveUrl(post.author.profile.avatarUrl) : undefined}
                            name={authorName}
                            className="w-5 h-5 rounded-full"
                          />
                          <span className={`font-bold ${textSecondary}`}>{authorName}</span>
                          <span className={textSecondary}>· {timeAgo(post.createdAt)}</span>
                        </div>
                      </div>

                      <h3 className={`text-base sm:text-lg font-black leading-snug mb-1.5 ${textPrimary}`}>
                        <EmojiRenderer content={title} emojiSize={20} />
                      </h3>

                      {body && (
                        <p className={`text-xs sm:text-sm line-clamp-3 leading-relaxed mb-2.5 ${textSecondary}`}>
                          <EmojiRenderer content={body} emojiSize={16} />
                        </p>
                      )}

                      <div className="flex items-center flex-wrap gap-2 pt-2 border-t border-white/10">
                        <span className={`text-xs font-bold flex items-center gap-1.5 ${textPrimary}`}>
                          💬 {liveComments} {liveComments === 1 ? 'resposta' : 'respostas'}
                        </span>

                        {post.tropes?.slice(0, 3).map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTrope(t.name);
                            }}
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/5 border border-white/10 text-white/75 hover:text-white cursor-pointer"
                          >
                            {t.iconEmoji} #{t.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Full Thread Debate Modal */}
      <DiscussionThreadModal
        post={openThreadPost}
        onClose={() => setOpenThreadId(null)}
        onVote={(id, vt) => votePost(id, vt)}
        onProfileClick={(uid) => {
          onProfileClick?.(uid);
          onClose();
        }}
        onCommunityClick={(cid) => {
          onCommunityClick?.(cid);
          onClose();
        }}
        onTropeClick={(trope) => {
          setSelectedTrope(trope);
          setSection('debates');
        }}
        relatedPosts={trendingDiscussions}
        onSelectPost={(p) => setOpenThreadId(p.id)}
        accentColor={c}
        isLight={isLight}
      />
    </div>
  );
}
