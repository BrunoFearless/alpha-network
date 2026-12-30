'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useLazerStore, LazerComment } from '@/store/lazer.store';
import { useAuthStore } from '@/store/auth.store';
import { resolveUrl } from '@/lib/api';
import { Avatar } from '@/components/ui';
import { DisplayName } from '@/components/ui/DisplayName';
import { EmojiRenderer } from '@/components/ui/EmojiRenderer';
import { PostFrameRenderer, parsePostMetadata } from '../home/PostFrameStyles';

function timeAgo(dateString: string): string {
  if (!dateString) return '';
  const diffMs = Date.now() - new Date(dateString).getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'agora';
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `há ${diffH} h`;
  const diffD = Math.floor(diffH / 24);
  return `há ${diffD} ${diffD === 1 ? 'dia' : 'dias'}`;
}

function isVideoUrl(url?: string | null) {
  if (!url) return false;
  return /\.(mp4|webm|mov|ogg)(\?|$)/i.test(url);
}

function extractFirstMedia(imageUrl?: string | null): string | null {
  if (!imageUrl) return null;
  if (imageUrl.startsWith('[')) {
    try {
      const arr = JSON.parse(imageUrl);
      return Array.isArray(arr) && arr.length > 0 ? arr[0] : null;
    } catch {
      return imageUrl;
    }
  }
  return imageUrl;
}

export function ArrowUpIcon({ filled = false, size = 16 }: { filled?: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3l8 8h-5v9h-6v-9H4l8-8z" />
    </svg>
  );
}

export function ArrowDownIcon({ filled = false, size = 16 }: { filled?: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 21l-8-8h5V4h6v9h5l-8 8z" />
    </svg>
  );
}

export function PencilIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

export function PinIcon({ filled = false, size = 14 }: { filled?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  );
}

export function TrashIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
      <line x1="10" x2="10" y1="11" y2="17" />
      <line x1="14" x2="14" y1="11" y2="17" />
    </svg>
  );
}

export function MoreDotsIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className="shrink-0 block">
      <circle cx="5" cy="12" r="2.2" fill="currentColor" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" />
      <circle cx="19" cy="12" r="2.2" fill="currentColor" />
    </svg>
  );
}

export function CloseIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

export interface GlassConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  isLight?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function GlassConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Eliminar',
  cancelLabel = 'Cancelar',
  loading = false,
  isLight = false,
  onConfirm,
  onCancel,
}: GlassConfirmModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-150"
      onClick={(e) => {
        e.stopPropagation();
        if (!loading) onCancel();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-sm rounded-[28px] border p-6 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-2xl overflow-hidden animate-in zoom-in-95 duration-150 ${
          isLight
            ? 'bg-white/85 border-slate-200/80 text-slate-900'
            : 'bg-white/[0.08] border-white/20 text-white'
        }`}
        style={{
          WebkitBackdropFilter: 'blur(32px) saturate(160%)',
          backdropFilter: 'blur(32px) saturate(160%)',
        }}
      >
        <div className="absolute top-0 left-1/4 right-1/4 h-[1.5px] rounded-full pointer-events-none bg-gradient-to-r from-transparent via-white/80 to-transparent" />

        <div className="flex flex-col items-center text-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-400 flex items-center justify-center shadow-[0_0_24px_rgba(244,63,94,0.2)]">
            <TrashIcon size={20} />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-base font-black tracking-tight">{title}</h3>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-white/65'}`}>
              {description}
            </p>
          </div>

          <div className="flex items-center gap-2.5 w-full mt-2">
            <button
              type="button"
              disabled={loading}
              onClick={onCancel}
              className={`flex-1 py-2.5 px-4 rounded-2xl text-xs font-bold border transition-all cursor-pointer disabled:opacity-50 ${
                isLight
                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                  : 'bg-white/[0.07] hover:bg-white/[0.14] border-white/15 text-white/85'
              }`}
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={onConfirm}
              className="flex-1 py-2.5 px-4 rounded-2xl text-xs font-black bg-rose-500 hover:bg-rose-400 text-white shadow-[0_0_20px_rgba(244,63,94,0.35)] border border-rose-400/50 transition-all cursor-pointer disabled:opacity-50"
            >
              {loading ? 'A eliminar...' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ThreadCommentProps {
  comment: LazerComment;
  allComments: LazerComment[];
  postId: string;
  postAuthorId: string;
  accentColor: string;
  isLight: boolean;
  onProfileClick?: (userId: string) => void;
  onRequestDelete?: (commentId: string) => void;
  depth?: number;
}

function ThreadCommentNode({
  comment,
  allComments,
  postId,
  postAuthorId,
  accentColor,
  isLight,
  onProfileClick,
  onRequestDelete,
  depth = 0,
}: ThreadCommentProps) {
  const { user: authUser } = useAuthStore();
  const { addComment, editComment, deleteComment, toggleCommentReaction } = useLazerStore();

  const [collapsed, setCollapsed] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [isEditingComment, setIsEditingComment] = useState(false);
  const [editCommentText, setEditCommentText] = useState(comment.content);
  const [savingCommentEdit, setSavingCommentEdit] = useState(false);

  const replies = useMemo(
    () => allComments.filter((c) => c.parentId === comment.id),
    [allComments, comment.id]
  );

  const profile = comment.author?.profile;
  const authorName = profile?.displayName || profile?.username || 'Membro Alpha';
  const isOP = comment.authorId === postAuthorId;
  const isCommentOwner = authUser?.id === comment.authorId;
  const canDelete = isCommentOwner || authUser?.id === postAuthorId;

  const handleSaveCommentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCommentText.trim() || savingCommentEdit) return;
    setSavingCommentEdit(true);
    const ok = await editComment(postId, comment.id, editCommentText.trim());
    setSavingCommentEdit(false);
    if (ok) setIsEditingComment(false);
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || sendingReply) return;
    setSendingReply(true);
    const ok = await addComment(postId, replyText.trim(), comment.id);
    setSendingReply(false);
    if (ok) {
      setReplyText('');
      setReplyOpen(false);
      setCollapsed(false);
    }
  };

  return (
    <div className="relative flex flex-col">
      <div className="flex gap-2.5 items-start">
        {/* Left Avatar + Vertical Thread Line */}
        <div className="flex flex-col items-center shrink-0 self-stretch">
          <div
            onClick={() => onProfileClick?.(comment.authorId)}
            className="cursor-pointer hover:scale-105 transition-transform relative z-10"
          >
            <Avatar
              src={profile?.avatarUrl ? resolveUrl(profile.avatarUrl) : undefined}
              name={authorName}
              size="xs"
              className="w-7 h-7 rounded-full border border-white/15"
            />
          </div>
          {!collapsed && (replies.length > 0 || replyOpen) && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="w-5 flex-1 min-h-[16px] mt-1 flex justify-center group/line cursor-pointer bg-transparent border-none p-0"
              title="Recolher fio"
            >
              <div className="w-[1.5px] h-full rounded-full bg-white/15 group-hover/line:bg-white/60 transition-colors" />
            </button>
          )}
        </div>

        {/* Right Comment Content */}
        <div className="flex-1 min-w-0 pb-3">
          {/* Author Header */}
          <div className="flex items-center gap-1.5 flex-wrap leading-none min-h-[28px]">
            <button
              type="button"
              onClick={() => onProfileClick?.(comment.authorId)}
              className="bg-transparent border-none p-0 cursor-pointer text-left"
            >
              <DisplayName
                profile={profile}
                fallbackName={authorName}
                className={`text-xs font-bold hover:underline ${isLight ? 'text-slate-900' : 'text-white'}`}
              />
            </button>

            {isOP && (
              <span
                className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider"
                style={{ background: `${accentColor}28`, color: accentColor }}
              >
                OP
              </span>
            )}

            <span className={`text-[11px] ${isLight ? 'text-slate-400' : 'text-white/40'}`}>
              · {timeAgo(comment.createdAt)}
            </span>

            {collapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                className="ml-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-white/75 hover:text-white cursor-pointer border-none"
              >
                + Expandir ({replies.length + 1})
              </button>
            )}
          </div>

          {!collapsed && (
            <>
              {isEditingComment ? (
                <form onSubmit={handleSaveCommentEdit} className="mt-1.5 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={editCommentText}
                    onChange={(e) => setEditCommentText(e.target.value)}
                    autoFocus
                    className={`flex-1 px-3.5 py-1.5 rounded-full border text-base sm:text-xs outline-none ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-900'
                        : 'bg-white/[0.08] border-white/20 text-white'
                    }`}
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="submit"
                      disabled={!editCommentText.trim() || savingCommentEdit}
                      className="px-3.5 py-1.5 rounded-full text-[11px] font-black text-black cursor-pointer disabled:opacity-40"
                      style={{ background: accentColor }}
                    >
                      {savingCommentEdit ? '...' : 'Guardar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingComment(false);
                        setEditCommentText(comment.content);
                      }}
                      className="px-3 py-1.5 rounded-full text-[11px] font-bold bg-white/10 text-white/70 hover:text-white cursor-pointer border-none"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              ) : (
                <p
                  className={`text-[13px] leading-relaxed mt-1 whitespace-pre-wrap break-words ${
                    isLight ? 'text-slate-800' : 'text-white/90'
                  }`}
                >
                  <EmojiRenderer content={comment.content} emojiSize={16} />
                </p>
              )}

              {/* Reddit-style Action Row under Comment */}
              <div className="flex items-center gap-3 mt-2 text-xs font-bold text-white/50">
                {replies.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCollapsed(true)}
                    className="w-5 h-5 rounded-full border border-white/25 flex items-center justify-center text-[11px] leading-none text-white/60 hover:text-white hover:border-white/50 cursor-pointer bg-transparent"
                    title="Recolher comentários"
                  >
                    −
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => toggleCommentReaction(postId, comment.id)}
                  className={`flex items-center gap-1.5 px-2 py-1 rounded-full transition-colors cursor-pointer bg-transparent border-none ${
                    comment.isLiked ? 'text-emerald-400' : 'text-white/55 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <ArrowUpIcon filled={!!comment.isLiked} size={14} />
                  <span className="tabular-nums text-[11px]">{comment._count?.reactions || 0}</span>
                </button>

                {depth < 5 && (
                  <button
                    type="button"
                    onClick={() => setReplyOpen(!replyOpen)}
                    className="flex items-center gap-1.5 px-2 py-1 rounded-full text-white/55 hover:text-white hover:bg-white/[0.06] cursor-pointer bg-transparent border-none text-[11px] transition-colors"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                    <span>Responder</span>
                  </button>
                )}

                <div className="ml-auto flex items-center gap-2.5">
                  {isCommentOwner && !isEditingComment && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditCommentText(comment.content);
                        setIsEditingComment(true);
                      }}
                      className="text-[11px] text-white/40 hover:text-white cursor-pointer bg-transparent border-none transition-colors"
                    >
                      Editar
                    </button>
                  )}

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        if (onRequestDelete) {
                          onRequestDelete(comment.id);
                        } else {
                          deleteComment(postId, comment.id);
                        }
                      }}
                      className="text-[11px] text-white/40 hover:text-rose-400 cursor-pointer bg-transparent border-none transition-colors"
                    >
                      Eliminar
                    </button>
                  )}
                </div>
              </div>

              {/* Inline Reply Input */}
              {replyOpen && (
                <form onSubmit={handleSendReply} className="mt-2.5 flex items-center gap-2">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Responder a ${authorName}...`}
                    autoFocus
                    className={`flex-1 px-3.5 py-2 rounded-full border text-base sm:text-xs outline-none ${
                      isLight
                        ? 'bg-white border-slate-200 text-slate-900'
                        : 'bg-white/[0.06] border-white/15 text-white placeholder-white/35 focus:border-white/40'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={!replyText.trim() || sendingReply}
                    className="px-4 py-2 rounded-full text-xs font-black text-black cursor-pointer disabled:opacity-40"
                    style={{ background: accentColor }}
                  >
                    {sendingReply ? '...' : 'Responder'}
                  </button>
                </form>
              )}

              {/* Child Replies */}
              {replies.length > 0 && (
                <div className="mt-3 space-y-1">
                  {replies.map((reply) => (
                    <div key={reply.id} className="relative pl-3 sm:pl-4">
                      {/* Curved Reddit connector elbow */}
                      <div className="absolute -left-[15px] top-0 w-4 h-4 border-l-[1.5px] border-b-[1.5px] border-white/15 rounded-bl-xl pointer-events-none" />
                      <ThreadCommentNode
                        comment={reply}
                        allComments={allComments}
                        postId={postId}
                        postAuthorId={postAuthorId}
                        accentColor={accentColor}
                        isLight={isLight}
                        onProfileClick={onProfileClick}
                        onRequestDelete={onRequestDelete}
                        depth={depth + 1}
                      />
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export interface DiscussionThreadPost {
  id: string;
  authorId: string;
  author?: any;
  authorName?: string;
  authorHandle?: string;
  authorAvatar?: string | null;
  authorProfile?: any;
  content: string;
  imageUrl?: string | null;
  titleFont?: string | null;
  titleColor?: string | null;
  createdAt: string;
  upvotes?: number;
  downvotes?: number;
  score?: number;
  myVote?: 'upvote' | 'downvote' | null;
  isLiked?: boolean;
  reactions?: number;
  comments?: number;
  isPinned?: boolean;
  _count?: { reactions?: number; comments?: number };
  tropes?: any[];
  communityId?: string | null;
  community?: {
    id: string;
    name: string;
    iconEmoji?: string;
    iconUrl?: string | null;
    accentColor?: string | null;
    isPublic: boolean;
  } | null;
}

interface DiscussionThreadModalProps {
  post: DiscussionThreadPost | null;
  onClose: () => void;
  onVote: (postId: string, voteType: 'upvote' | 'downvote') => void;
  onProfileClick?: (userId: string) => void;
  onCommunityClick?: (communityId: string) => void;
  onTropeClick?: (tropeName: string) => void;
  relatedPosts?: DiscussionThreadPost[];
  onSelectPost?: (post: DiscussionThreadPost) => void;
  initialEditing?: boolean;
  onPostUpdated?: (postId: string, updated: { content: string; isPinned?: boolean }) => void;
  onPostDeleted?: (postId: string) => void;
  accentColor?: string;
  isLight?: boolean;
}

export function DiscussionThreadModal({
  post,
  onClose,
  onVote,
  onProfileClick,
  onCommunityClick,
  onTropeClick,
  relatedPosts,
  onSelectPost,
  initialEditing = false,
  onPostUpdated,
  onPostDeleted,
  accentColor = '#6366f1',
  isLight = false,
}: DiscussionThreadModalProps) {
  const { user: authUser } = useAuthStore();
  const {
    comments,
    fetchComments,
    addComment,
    editPost,
    deletePost,
    pinPost,
    deleteComment,
    trendingDiscussions,
    fetchTrendingDiscussions,
  } = useLazerStore();
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [commentSort, setCommentSort] = useState<'top' | 'new'>('top');
  const [commentSearch, setCommentSearch] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isEditingPost, setIsEditingPost] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');
  const [savingPostEdit, setSavingPostEdit] = useState(false);
  const [pendingDeletePost, setPendingDeletePost] = useState(false);
  const [pendingDeleteCommentId, setPendingDeleteCommentId] = useState<string | null>(null);
  const [deletingItem, setDeletingItem] = useState(false);

  useEffect(() => {
    if (post?.id) {
      fetchComments(post.id);
      if (!relatedPosts && trendingDiscussions.length === 0) {
        fetchTrendingDiscussions(undefined, 15);
      }
      const pLines = post.content.split('\n');
      setEditTitle(pLines[0] || '');
      setEditBody(pLines.slice(1).join('\n'));
      setIsEditingPost(initialEditing);
      setMenuOpen(false);
    }
  }, [post?.id, initialEditing]);

  const postComments = useMemo(() => {
    if (!post?.id) return [];
    const list = comments[post.id] || [];
    if (!commentSearch.trim()) return list;
    const q = commentSearch.toLowerCase();
    return list.filter(
      (c) =>
        c.content.toLowerCase().includes(q) ||
        c.author?.profile?.displayName?.toLowerCase().includes(q) ||
        c.author?.profile?.username?.toLowerCase().includes(q)
    );
  }, [comments, post?.id, commentSearch]);

  const rootComments = useMemo(() => {
    const roots = commentSearch.trim()
      ? postComments
      : postComments.filter((c) => !c.parentId);
    if (commentSort === 'top') {
      return [...roots].sort((a, b) => (b._count?.reactions || 0) - (a._count?.reactions || 0));
    }
    return [...roots].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [postComments, commentSort, commentSearch]);

  const computedRelated = useMemo(() => {
    if (!post) return [];
    const pool = relatedPosts && relatedPosts.length > 0 ? relatedPosts : trendingDiscussions;
    const postTropeNames = new Set((post.tropes || []).map((t: any) => t.name?.toLowerCase()));
    return pool
      .filter((p) => p.id !== post.id)
      .sort((a, b) => {
        const sameComA = a.communityId && a.communityId === post.communityId ? 2 : 0;
        const sameComB = b.communityId && b.communityId === post.communityId ? 2 : 0;
        const sharedTropesA = (a.tropes || []).some((t: any) => postTropeNames.has(t.name?.toLowerCase())) ? 1 : 0;
        const sharedTropesB = (b.tropes || []).some((t: any) => postTropeNames.has(t.name?.toLowerCase())) ? 1 : 0;
        return sameComB + sharedTropesB - (sameComA + sharedTropesA);
      })
      .slice(0, 6);
  }, [post, relatedPosts, trendingDiscussions]);

  if (!post) return null;

  const parsedMeta = parsePostMetadata(post.content || '');
  const cleanContent = parsedMeta.cleanContent || '';
  const hasStyledFrame =
    parsedMeta.frameStyle !== 'standard' ||
    Boolean(parsedMeta.watermark) ||
    (parsedMeta.watermarkAnim && parsedMeta.watermarkAnim !== 'none');
  const lines = cleanContent.split('\n');
  const title = lines[0];
  const body = lines.slice(1).join('\n').trim();

  const authorProfile = post.author?.profile || post.authorProfile;
  const postAuthorId = post.authorId || post.author?.id;
  const isPostOwner = Boolean(authUser?.id && postAuthorId && authUser.id === postAuthorId);
  const authorName =
    authorProfile?.displayName || authorProfile?.username || post.authorName || 'Membro Alpha';
  const authorHandle = authorProfile?.username || post.authorHandle || 'alpha';
  const authorAvatar = authorProfile?.avatarUrl || post.authorAvatar;

  const myVote = post.myVote ?? (post.isLiked ? 'upvote' : null);
  const score =
    typeof post.score === 'number'
      ? post.score
      : (post.upvotes ?? post._count?.reactions ?? post.reactions ?? 0) - (post.downvotes ?? 0);
  const totalCommentsCount = Math.max(
    (comments[post.id] || []).length,
    post._count?.comments ?? post.comments ?? 0
  );

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || submitting) return;
    setSubmitting(true);
    const ok = await addComment(post.id, commentText.trim());
    setSubmitting(false);
    if (ok) setCommentText('');
  };

  const handleShare = () => {
    try {
      const shareUrl = `${window.location.origin}/main/lazer?post=${post.id}`;
      navigator.clipboard?.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {}
  };

  let mediaItems: string[] = [];
  if (post.imageUrl) {
    if (post.imageUrl.startsWith('[')) {
      try {
        mediaItems = JSON.parse(post.imageUrl);
      } catch {
        mediaItems = [post.imageUrl];
      }
    } else {
      mediaItems = [post.imageUrl];
    }
  }

  return (
    <div
      className="fixed inset-0 z-[1100] flex items-end sm:items-center justify-center p-0 sm:p-4 lg:p-6 font-['Nunito',sans-serif] animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/80 backdrop-blur-2xl" />

      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-8xl h-[100dvh] sm:h-[92dvh] flex items-stretch gap-4 lg:gap-5"
      >
        {/* Left Floating Card: Main Post + Comments */}
        <div
          className={`flex-1 min-w-0 h-full rounded-none sm:rounded-[2rem] border-0 sm:border shadow-[0_32px_100px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden ${
            isLight
              ? 'bg-white/95 sm:border-slate-200 text-slate-900'
              : 'bg-[#090b10]/96 sm:border-white/15 text-white liquid-glass-shell'
          }`}
        >
        {/* Top Reddit-style Window Bar */}
        <div
          className={`px-4 sm:px-6 pt-[max(0.85rem,env(safe-area-inset-top))] sm:py-3.5 pb-3 border-b flex items-center justify-between gap-3 shrink-0 ${
            isLight ? 'border-slate-200 bg-slate-50/70' : 'border-white/[0.08] bg-white/[0.02]'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className={`w-8 h-8 rounded-full flex items-center justify-center border cursor-pointer shrink-0 transition-all ${
                isLight
                  ? 'border-slate-200 text-slate-700 hover:bg-slate-200'
                  : 'border-white/15 bg-white/[0.06] text-white/80 hover:text-white hover:bg-white/15'
              }`}
              title="Voltar"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
            </button>

            <div className="flex items-center gap-2.5 min-w-0">
              {post.community ? (
                <button
                  type="button"
                  onClick={() => {
                    onCommunityClick?.(post.community!.id);
                    onClose();
                  }}
                  className="flex items-center gap-2 bg-transparent border-none p-0 cursor-pointer group min-w-0 text-left"
                >
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-sm shrink-0 border border-white/15 overflow-hidden"
                    style={{ background: post.community.accentColor || accentColor }}
                  >
                    {post.community.iconUrl ? (
                      <img src={resolveUrl(post.community.iconUrl)} alt="" className="w-full h-full object-cover" />
                    ) : (
                      post.community.iconEmoji || '🌐'
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-black">
                      <span className="group-hover:underline truncate">c/{post.community.name}</span>
                      {!post.community.isPublic && <span title="Comunidade Privada">🔒</span>}
                      <span className={`font-medium ${isLight ? 'text-slate-400' : 'text-white/40'}`}>
                        · {timeAgo(post.createdAt)}
                      </span>
                    </div>
                    <p className={`text-[11px] truncate ${isLight ? 'text-slate-500' : 'text-white/50'}`}>
                      u/{authorHandle}
                    </p>
                  </div>
                </button>
              ) : (
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar
                    src={authorAvatar ? resolveUrl(authorAvatar) : undefined}
                    name={authorName}
                    className="w-8 h-8 rounded-full border border-white/15 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-black">
                      <span className="truncate">🪐 Rede Pública</span>
                      <span className={`font-medium ${isLight ? 'text-slate-400' : 'text-white/40'}`}>
                        · {timeAgo(post.createdAt)}
                      </span>
                    </div>
                    <p className={`text-[11px] truncate ${isLight ? 'text-slate-500' : 'text-white/50'}`}>
                      u/{authorHandle}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className={`w-8 h-8 rounded-full flex items-center justify-center border cursor-pointer shrink-0 transition-all ${
                  isLight
                    ? 'border-slate-200 bg-slate-100/80 text-slate-700 hover:bg-slate-200'
                    : 'border-white/15 bg-white/[0.06] text-white/80 hover:text-white hover:bg-white/15'
                }`}
                title="Opções da publicação"
              >
                <MoreDotsIcon size={16} />
              </button>

              {menuOpen && (
                <div
                  className={`absolute right-0 top-10 w-48 rounded-2xl border shadow-2xl p-1.5 z-50 backdrop-blur-2xl ${
                    isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-neutral-900/95 border-white/15 text-white'
                  }`}
                >
                  {isPostOwner && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setIsEditingPost(true);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold hover:bg-white/10 transition-colors cursor-pointer bg-transparent border-none text-inherit flex items-center gap-2.5"
                      >
                        <PencilIcon size={14} />
                        <span>Editar</span>
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          setMenuOpen(false);
                          const ok = await pinPost(post.id);
                          if (ok) {
                            onPostUpdated?.(post.id, { content: post.content, isPinned: !post.isPinned });
                          }
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold hover:bg-white/10 transition-colors cursor-pointer bg-transparent border-none text-inherit flex items-center gap-2.5"
                      >
                        <PinIcon filled={Boolean(post.isPinned)} size={14} />
                        <span>{post.isPinned ? 'Desafixar' : 'Fixar debate'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setPendingDeletePost(true);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer bg-transparent border-none flex items-center gap-2.5"
                      >
                        <TrashIcon size={14} />
                        <span>Eliminar</span>
                      </button>

                      <div className={`my-1 h-px ${isLight ? 'bg-slate-200' : 'bg-white/10'}`} />
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      handleShare();
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold hover:bg-white/10 transition-colors cursor-pointer bg-transparent border-none text-inherit flex items-center gap-2.5"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                    </svg>
                    <span>{copiedLink ? 'Link copiado' : 'Copiar link'}</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className={`w-8 h-8 rounded-full flex items-center justify-center border cursor-pointer shrink-0 transition-all ${
                isLight
                  ? 'border-slate-200 text-slate-600 hover:bg-slate-100'
                  : 'border-white/15 text-white/60 hover:text-white hover:bg-white/10'
              }`}
              title="Fechar"
            >
              <CloseIcon size={15} />
            </button>
          </div>
        </div>

        {/* Main Thread Scrollable Container */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Left Main Scrollable Thread + Comments */}
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-8 py-5 space-y-5">
            {/* Author Row (clickable to profile) */}
            <div
              onClick={() => onProfileClick?.(post.authorId)}
              className="flex items-center gap-2.5 w-fit cursor-pointer group"
            >
              <Avatar
                src={authorAvatar ? resolveUrl(authorAvatar) : undefined}
                name={authorName}
                className="w-7 h-7 rounded-full border border-white/15"
              />
              <span className="text-xs font-bold group-hover:underline">{authorName}</span>
              <span className={`text-[11px] ${isLight ? 'text-slate-400' : 'text-white/45'}`}>
                @{authorHandle}
              </span>
            </div>

            {/* Bold Title & Body (or Inline Post Editor) */}
            {isEditingPost ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const nextContent = [editTitle.trim(), editBody.trim()].filter(Boolean).join('\n');
                  if (!nextContent || savingPostEdit) return;
                  setSavingPostEdit(true);
                  const ok = await editPost(
                    post.id,
                    nextContent,
                    post.imageUrl || undefined,
                    post.tropes?.map((t: any) => t.name)
                  );
                  setSavingPostEdit(false);
                  if (ok) {
                    onPostUpdated?.(post.id, { content: nextContent });
                    setIsEditingPost(false);
                  }
                }}
                className={`p-4 rounded-2xl border space-y-3 ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.04] border-white/15'
                }`}
              >
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Título do debate..."
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-base font-black outline-none ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-900'
                      : 'bg-white/[0.06] border-white/15 text-white'
                  }`}
                />
                <textarea
                  rows={4}
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                  placeholder="Conteúdo da publicação..."
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none resize-none ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-900'
                      : 'bg-white/[0.06] border-white/15 text-white'
                  }`}
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingPost(false)}
                    className="px-4 py-2 rounded-full text-xs font-bold bg-white/10 text-white/70 hover:text-white cursor-pointer border-none"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={!editTitle.trim() || savingPostEdit}
                    className="px-5 py-2 rounded-full text-xs font-black text-black cursor-pointer disabled:opacity-40"
                    style={{ background: accentColor }}
                  >
                    {savingPostEdit ? 'A guardar...' : 'Guardar alterações'}
                  </button>
                </div>
              </form>
            ) : (
              <>
                {hasStyledFrame ? (
                  <div className="w-full break-words [overflow-wrap:anywhere]">
                    <PostFrameRenderer
                      content={cleanContent}
                      frameStyle={parsedMeta.frameStyle}
                      watermark={parsedMeta.watermark}
                      watermarkAnim={parsedMeta.watermarkAnim}
                      postTitleFont={post.titleFont}
                      postTitleColor={post.titleColor}
                      isLight={isLight}
                      themeColor={post.titleColor || accentColor}
                      collapsible={false}
                    />
                  </div>
                ) : (
                  <h1
                    className="text-xl sm:text-2xl font-black leading-snug tracking-tight break-words"
                    style={{ color: post.titleColor || undefined }}
                  >
                    <EmojiRenderer content={title} emojiSize={24} />
                  </h1>
                )}

                {/* Trope Flair Chips */}
                {post.tropes && post.tropes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 -mt-1">
                    {post.tropes.map((t: any) => (
                      <button
                        key={t.id || t.name}
                        type="button"
                        onClick={() => {
                          onTropeClick?.(t.name);
                          onClose();
                        }}
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-bold border border-white/15 cursor-pointer hover:scale-105 transition-transform"
                        style={{ background: `${accentColor}20`, color: isLight ? '#1e293b' : '#ffffff' }}
                      >
                        {t.iconEmoji || '✨'} #{t.name}
                      </button>
                    ))}
                  </div>
                )}

                {/* Body (when standard frame) */}
                {!hasStyledFrame && body && (
                  <p
                    className={`text-sm leading-relaxed whitespace-pre-wrap break-words ${
                      isLight ? 'text-slate-700' : 'text-white/85'
                    }`}
                  >
                    <EmojiRenderer content={body} emojiSize={18} />
                  </p>
                )}
              </>
            )}

            {/* Media Showcase */}
            {mediaItems.length > 0 && (
              <div className="grid grid-cols-1 gap-3">
                {mediaItems.map((src, i) => (
                  <div
                    key={i}
                    className="rounded-2xl overflow-hidden border border-white/10 bg-black/50 flex items-center justify-center max-h-[460px]"
                  >
                    {isVideoUrl(src) ? (
                      <video src={resolveUrl(src)} controls className="w-full max-h-[460px] object-contain" />
                    ) : (
                      <img src={resolveUrl(src)} alt="" className="w-full max-h-[460px] object-cover" />
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Modern Reddit Horizontal Action Pill Bar: [ ⇧ score ⇩ ] [ 💬 count ] [ ↗ Partilhar ] */}
            <div className="flex items-center flex-wrap gap-2.5 pt-1">
              <div
                className={`inline-flex items-center rounded-full border ${
                  myVote === 'upvote'
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                    : myVote === 'downvote'
                    ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                    : isLight
                    ? 'bg-slate-100 border-slate-200 text-slate-700'
                    : 'bg-white/[0.06] border-white/10 text-white/85'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onVote(post.id, 'upvote')}
                  className={`p-2 rounded-l-full hover:bg-white/10 transition-colors cursor-pointer bg-transparent border-none ${
                    myVote === 'upvote' ? 'text-emerald-400' : 'hover:text-emerald-400'
                  }`}
                  title="Upvote"
                >
                  <ArrowUpIcon filled={myVote === 'upvote'} size={16} />
                </button>
                <span className="px-1.5 text-xs font-black tabular-nums">{score}</span>
                <button
                  type="button"
                  onClick={() => onVote(post.id, 'downvote')}
                  className={`p-2 rounded-r-full hover:bg-white/10 transition-colors cursor-pointer bg-transparent border-none ${
                    myVote === 'downvote' ? 'text-rose-400' : 'hover:text-rose-400'
                  }`}
                  title="Downvote"
                >
                  <ArrowDownIcon filled={myVote === 'downvote'} size={16} />
                </button>
              </div>

              <div
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-bold ${
                  isLight
                    ? 'bg-slate-100 border-slate-200 text-slate-700'
                    : 'bg-white/[0.06] border-white/10 text-white/85'
                }`}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                <span className="tabular-nums">{totalCommentsCount}</span>
              </div>

              <button
                type="button"
                onClick={handleShare}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-bold cursor-pointer transition-colors ${
                  isLight
                    ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                    : 'bg-white/[0.06] border-white/10 text-white/85 hover:bg-white/[0.12]'
                }`}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="18" cy="5" r="3" />
                  <circle cx="6" cy="12" r="3" />
                  <circle cx="18" cy="19" r="3" />
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                </svg>
                <span>{copiedLink ? 'Link copiado!' : 'Partilhar'}</span>
              </button>
            </div>

            {/* Reddit-style "Participar da conversa" Pill Composer */}
            <form onSubmit={handleSubmitComment} className="flex flex-col sm:flex-row gap-2 pt-1">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Participar da conversa..."
                className={`flex-1 px-4 py-3 rounded-full border text-base sm:text-sm outline-none transition-all ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-900 focus:border-indigo-500'
                    : 'bg-white/[0.04] border-white/15 text-white placeholder-white/40 focus:border-white/40 focus:bg-white/[0.07]'
                }`}
              />
              <button
                type="submit"
                disabled={!commentText.trim() || submitting}
                className="px-6 py-3 rounded-full text-xs font-black uppercase tracking-wider text-black shadow-lg cursor-pointer disabled:opacity-40 shrink-0 transition-transform active:scale-95"
                style={{ background: accentColor }}
              >
                {submitting ? 'A enviar...' : 'Comentar'}
              </button>
            </form>

            {/* Comments Toolbar: Sort + Search inside debate */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/[0.08]">
              <div className="flex items-center gap-2">
                <span className={`text-xs ${isLight ? 'text-slate-500' : 'text-white/50'}`}>Ordenar por:</span>
                {[
                  { id: 'top' as const, label: 'Melhores' },
                  { id: 'new' as const, label: 'Recentes' },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setCommentSort(s.id)}
                    className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer border-none transition-all ${
                      commentSort === s.id
                        ? 'bg-white text-black'
                        : isLight
                        ? 'bg-slate-100 text-slate-600'
                        : 'bg-white/[0.06] text-white/60 hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={commentSearch}
                onChange={(e) => setCommentSearch(e.target.value)}
                placeholder="Pesquisar comentários..."
                className={`px-3.5 py-1.5 rounded-full border text-xs outline-none w-full sm:w-48 ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-900'
                    : 'bg-white/[0.04] border-white/10 text-white placeholder-white/35 focus:border-white/30'
                }`}
              />
            </div>

            {/* Recursive Comment Tree */}
            <div className="space-y-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              {rootComments.length === 0 ? (
                <div className="py-12 text-center opacity-50 text-xs">
                  {commentSearch.trim()
                    ? `Nenhum comentário encontrado para "${commentSearch}".`
                    : 'Ainda não há comentários neste debate. Sê o primeiro a participar!'}
                </div>
              ) : (
                rootComments.map((cm) => (
                  <ThreadCommentNode
                    key={cm.id}
                    comment={cm}
                    allComments={postComments}
                    postId={post.id}
                    postAuthorId={post.authorId}
                    accentColor={accentColor}
                    isLight={isLight}
                    onProfileClick={onProfileClick}
                    onRequestDelete={(commentId) => setPendingDeleteCommentId(commentId)}
                  />
                ))
              )}
            </div>
          </div>
          </div>
        </div>

        {/* Right Floating Card: Posts Relacionados (Separated Border) */}
        {computedRelated.length > 0 && (
          <aside
            className={`hidden lg:flex flex-col w-80 xl:w-[340px] shrink-0 h-full rounded-[2rem] border shadow-[0_32px_100px_rgba(0,0,0,0.75)] overflow-hidden p-5 gap-4 ${
              isLight
                ? 'bg-white/95 border-slate-200 text-slate-900'
                : 'bg-[#090b10]/96 border-white/15 text-white liquid-glass-shell'
            }`}
          >
            <div className="flex items-center justify-between shrink-0 pb-2 border-b border-white/[0.08]">
              <h3
                className={`text-xs font-black uppercase tracking-wider ${
                  isLight ? 'text-slate-600' : 'text-white/75'
                }`}
              >
                Posts relacionados
              </h3>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col divide-y divide-white/[0.07]">
              {computedRelated.map((rel) => {
                const relTitle = parsePostMetadata(rel.content || '').cleanContent.split('\n')[0];
                const relScore =
                  typeof rel.score === 'number'
                    ? rel.score
                    : (rel.upvotes ?? rel._count?.reactions ?? ('reactions' in rel ? rel.reactions : 0) ?? 0) - (rel.downvotes ?? 0);
                const relComments = (comments[rel.id] || []).length || rel._count?.comments || ('comments' in rel ? rel.comments : 0) || 0;
                const relThumb = extractFirstMedia(rel.imageUrl);

                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectPost?.(rel)}
                    className="py-3.5 first:pt-0 flex items-start gap-3 text-left bg-transparent border-none cursor-pointer group w-full"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] mb-1">
                        <span className="truncate font-bold text-white/70">
                          {rel.community
                            ? `${rel.community.iconEmoji || '🌐'} c/${rel.community.name}${!rel.community.isPublic ? ' 🔒' : ''}`
                            : '🪐 Rede Pública'}
                        </span>
                        <span className="text-white/35 shrink-0">· {timeAgo(rel.createdAt)}</span>
                      </div>

                      {rel.tropes?.[0] && (
                        <span className="inline-block mb-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-white/10 text-white/80">
                          {rel.tropes[0].iconEmoji} #{rel.tropes[0].name}
                        </span>
                      )}

                      <p
                        className={`text-xs font-bold leading-snug line-clamp-2 group-hover:underline ${
                          isLight ? 'text-slate-900' : 'text-white/95'
                        }`}
                      >
                        <EmojiRenderer content={relTitle} emojiSize={14} />
                      </p>

                      <p className={`text-[11px] mt-1.5 ${isLight ? 'text-slate-400' : 'text-white/40'}`}>
                        {relScore} upvotes · {relComments} comentários
                      </p>
                    </div>

                    {relThumb && !isVideoUrl(relThumb) && (
                      <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-white/10 bg-black/30 mt-1">
                        <img src={resolveUrl(relThumb)} alt="" className="w-full h-full object-cover" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </aside>
        )}
      </div>

      <GlassConfirmModal
        open={pendingDeletePost || Boolean(pendingDeleteCommentId)}
        title={pendingDeletePost ? 'Eliminar discussão?' : 'Eliminar comentário?'}
        description={
          pendingDeletePost
            ? 'Esta ação é permanente e removerá a discussão e todos os seus comentários.'
            : 'Esta ação é permanente e removerá este comentário da discussão.'
        }
        loading={deletingItem}
        isLight={isLight}
        onCancel={() => {
          if (deletingItem) return;
          setPendingDeletePost(false);
          setPendingDeleteCommentId(null);
        }}
        onConfirm={async () => {
          setDeletingItem(true);
          try {
            if (pendingDeletePost) {
              const ok = await deletePost(post.id);
              if (ok) {
                setPendingDeletePost(false);
                onPostDeleted?.(post.id);
                onClose();
              }
            } else if (pendingDeleteCommentId) {
              await deleteComment(post.id, pendingDeleteCommentId);
              setPendingDeleteCommentId(null);
            }
          } finally {
            setDeletingItem(false);
          }
        }}
      />
    </div>
  );
}
