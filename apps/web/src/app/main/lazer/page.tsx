'use client';
import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useAuthStore } from '@/store/auth.store';
import { useLazerStore } from '@/store/lazer.store';
import { useChatStore } from '@/store/chat.store';
import { LazerProfileView } from './components/profile/LazerProfileView';
import { LazerProfileEditor } from './components/profile/LazerProfileEditor';
import { DEMO_USER, LazerUserProfile } from './components/profile/types';
import { ThemeBg } from './components/profile/ThemeBg';
import { LazerHomeView } from './components/home/LazerHomeView';
import { ExploreModal } from './components/modals/ExploreModal';
import { LazerNotificationsView } from './components/notifications/LazerNotificationsView';
import { LazerFriendsView } from './components/friends/LazerFriendsView';
import { CommunityModal } from './components/modals/CommunityModal';
import { MessagesModal } from './components/modals/MessagesModal';
import { UserProfileModal } from './components/modals/UserProfileModal';
import { useAlphaCoreStore } from '@/store/useAlphaCoreStore';
import { AlphaCoreAvatar } from '@/components/alpha-core/AlphaCoreAvatar';
import AlphaCoreChat from '@/components/alpha-core/AlphaCoreChat';
import { LazerSidebar } from './components/layout/LazerSidebar';
import { LazerShell } from './components/layout/LazerShell';
import { LazerMusicView } from './components/music/LazerMusicView';
import { AlphaMusicPlayer } from './components/music/AlphaMusicPlayer';
import { LazerWatchView } from './components/watch/LazerWatchView';
import { AlphaWatchPiP } from './components/watch/AlphaWatchPiP';
import { LazerArtView } from './components/art/LazerArtView';
import { LazerMessagesView } from './components/messages/LazerMessagesView';
import { LazerCommunityView } from './components/community/LazerCommunityView';
import { resolveUrl } from '@/lib/api';

type ActiveView = 'feed' | 'explore' | 'profile' | 'notifications' | 'friends' | 'community' | 'messages' | 'music' | 'watch' | 'art';

export default function LazerPage() {
  const { user: authUser, accessToken, updateUserProfile } = useAuthStore();
  const [activeView, setActiveView] = useState<ActiveView>('feed');
  const { isOpen: isChatOpen, openChat, status: alphaStatus } = useAlphaCoreStore();
  const [isEditing, setIsEditing] = useState(false);
  const [showSavedMessage, setShowSavedMessage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [modalProfileUserId, setModalProfileUserId] = useState<string | null>(null);
  const [autoOpenPostId, setAutoOpenPostId] = useState<string | null>(null);
  // Track when notifications were last "seen" — stops pulsing when panel is open
  const [notifsSeen, setNotifsSeen] = useState(false);
  const [communityId, setCommunityId] = useState<string | null>(null);
  const [messagesMobileView, setMessagesMobileView] = useState<'list' | 'chat'>('list');

  const navigateToCommunity = (id?: string) => {
    setCommunityId(id || null);
    setActiveView('community');
  };

  const { userPosts, feedPosts, fetchFeed, fetchUserPosts, fetchFriends, friendRequests } = useLazerStore();

  // Detect Spotify callback success and refresh user session
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('spotify') === 'success') {
      // Remove param from URL without reload
      const newUrl = window.location.pathname;
      window.history.replaceState({}, '', newUrl);
      // Refresh user data so spotifyEnabled is up to date
      const { refresh } = useAuthStore.getState();
      refresh().then(() => {
        // Navigate to profile so the SpotifyCard appears immediately
        setActiveView('profile');
      });
    }
  }, []);

  // Handle external links (e.g. from Alpha Core)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const view = params.get('view');
    const userId = params.get('userId');
    const postId = params.get('post');
    const communityId = params.get('community');

    if (view === 'profile' && userId) {
      navigateToProfile(userId);
    } else if (view === 'art') {
      setActiveView('art');
    } else if (view === 'music') {
      setActiveView('music');
    } else if (view === 'watch') {
      setActiveView('watch');
    } else if (postId) {
      navigateToPost(postId);
    } else if (communityId) {
      navigateToCommunity(communityId);
    }
  }, []);

  useEffect(() => { fetchFeed(); fetchFriends(); }, []);

  useEffect(() => {
    if (activeView === 'profile' && authUser?.id) {
      fetchUserPosts(authUser.id);
    }
    // Mark notifs as seen when panel opens
    if (activeView === 'notifications') {
      setNotifsSeen(true);
    } else {
      setNotifsSeen(false);
    }
  }, [activeView, authUser?.id]);

  // Reset mobile messages view when leaving messages
  useEffect(() => {
    if (activeView !== 'messages') {
      setMessagesMobileView('list');
    }
  }, [activeView]);

  // Scroll to top and ensure any other user's profile modal is closed whenever the view changes
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setModalProfileUserId(null);
    if (contentRef.current) {
      contentRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
    // Also reset window scroll just in case
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeView]);

  const handleSelectView = (view: ActiveView) => {
    setModalProfileUserId(null);
    setActiveView(view);
  };

  const navigateToProfile = (userId: string) => {
    if (!userId || userId === authUser?.id) {
      setModalProfileUserId(null);
      setActiveView('profile');
      return;
    }
    setModalProfileUserId(userId);
  };

  const navigateToPost = (postId: string) => {
    setModalProfileUserId(null);
    setAutoOpenPostId(postId);
    setActiveView('feed');
  };

  const startPrivateChat = async (userId: string) => {
    setModalProfileUserId(null);
    const { startConversation } = useChatStore.getState();
    const conversationId = await startConversation(userId);
    if (conversationId) {
      setActiveView('messages');
    }
  };

  const myProfileData = useMemo<LazerUserProfile>(() => {
    if (!authUser) return DEMO_USER;
    const p = authUser.profile || ((authUser as any).username ? authUser : {}) as any;
    const laz = p.lazerData || {};
    return {
      userId: authUser.id || '',
      displayName: p.displayName || authUser.email?.split('@')[0] || p.username,
      username: p.username || 'unknown',
      status: p.status || '', bio: p.bio || '',
      avatarUrl: p.avatarUrl || null, bannerUrl: p.bannerUrl || null,
      listening: laz.listening || '', stats: laz.stats || DEMO_USER.stats,
      primaryAction: 'Editar Perfil',
      quickActions: laz.quickActions || ['Match', 'Message', 'Battle', 'Trade'],
      communities: laz.communities || [],
      sectionLabel: laz.sectionLabel || 'A MINHA COLEÇÃO',
      relics: laz.relics || ['🗡️', '🛡️'],
      nameFont: p.nameFont || 'default', nameEffect: p.nameEffect || 'none', nameColor: p.nameColor || '#e879f9',
      themeColor: laz.themeColor || '#e879f9', themeMode: laz.themeMode || 'dark',
      bannerColor: p.bannerColor,
      chronicles: userPosts.map((post: any, idx: number) => {
        let img = post.imageUrl ?? null;
        if (typeof img === 'string' && img.startsWith('[')) {
          try { img = JSON.parse(img); } catch { /* keep as string */ }
        }
        return { id: post.id, side: idx % 2 === 0 ? 'left' : 'right', title: post.tag || '', quote: post.content, img };
      }),
      spotifyEnabled: p.spotifyEnabled || false,
      lastPlayedTrack: p.lastPlayedTrack || null,
      foregroundUrl: laz.personaUrl || null,
      bgImageUrl: laz.bgImageUrl || null,
      aiAssistant: authUser.alphaAI?.isActive ? {
        name: authUser.alphaAI.name,
        botname: authUser.alphaAI.botname,
        avatarUrl: authUser.alphaAI.avatarUrl,
        themeColor: authUser.alphaAI.bannerColor || '#a78bfa',
      } : undefined,
    };
  }, [authUser, userPosts]);

  async function handleSaveProfile(newUser: LazerUserProfile, files: { avatar: File | null; banner: File | null; bgImage: File | null }) {
    setIsSaving(true);
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    // Sanitize: preserve undefined (unchanged) vs null (cleared by user)
    const sanitize = (url: string | null | undefined) => (url?.startsWith('blob:') ? undefined : url);
    let avatarUrl = sanitize(newUser.avatarUrl), bannerUrl = sanitize(newUser.bannerUrl), bgImageUrl = sanitize(newUser.bgImageUrl);
    try {
      if (files.avatar) {
        const fd = new FormData(); fd.append('file', files.avatar);
        const res = await fetch(`${apiUrl}/api/v1/users/me/avatar`, {
          method: 'POST', headers: { ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) }, body: fd,
        });
        if (res.ok) { const j = await res.json(); avatarUrl = j.data?.avatarUrl || j.data?.url || avatarUrl; }
      }
      if (files.banner) {
        const fd = new FormData(); fd.append('file', files.banner);
        const res = await fetch(`${apiUrl}/api/v1/users/me/banner`, {
          method: 'POST', headers: { ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) }, body: fd,
        });
        if (res.ok) { const j = await res.json(); bannerUrl = j.data?.bannerUrl || j.data?.url || bannerUrl; }
      }
      if (files.bgImage) {
        const fd = new FormData(); fd.append('file', files.bgImage);
        // Pointing to the new dedicated bgImage endpoint so it doesn't overwrite the banner
        const res = await fetch(`${apiUrl}/api/v1/users/me/bgImage`, {
          method: 'POST', headers: { ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) }, body: fd,
        });
        if (res.ok) { const j = await res.json(); bgImageUrl = j.data?.bgImageUrl || j.data?.url || bgImageUrl; }
      }

      // ── Read existing lazerData from the current auth profile to PRESERVE fields like
      //    personaUrl (transparent persona) and ambient bgImageUrl that were set independently.
      const authProfile = authUser?.profile as any;
      const existingLazerData = authProfile?.lazerData || {};

      // bgImageUrl: use the newly uploaded one, or explicitly cleared (null), or fallback to existing (undefined)
      const finalBgImageUrl = bgImageUrl !== undefined ? bgImageUrl : (existingLazerData.bgImageUrl || null);

      const payload = {
        displayName: newUser.displayName, avatarUrl, bannerUrl, bannerColor: newUser.bannerColor,
        bio: newUser.bio, status: newUser.status, nameFont: newUser.nameFont,
        nameEffect: newUser.nameEffect, nameColor: newUser.nameColor,
        lazerData: {
          // Spread existing lazerData FIRST so nothing is lost
          ...existingLazerData,
          // Then apply the new values from the editor
          listening: newUser.listening, stats: newUser.stats,
          quickActions: newUser.quickActions, communities: newUser.communities,
          sectionLabel: newUser.sectionLabel, relics: newUser.relics,
          themeColor: newUser.themeColor, themeMode: newUser.themeMode,
          bgImageUrl: finalBgImageUrl,
        },
      };
      const response = await fetch(`${apiUrl}/api/v1/users/me`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
        body: JSON.stringify(payload),
      });
      if (response.ok) {
        updateUserProfile(payload);
        setIsEditing(false);
        setShowSavedMessage(true);
        setTimeout(() => setShowSavedMessage(false), 3000);
      }
    } catch (e) { console.error('handleSaveProfile error', e); }
    finally { setIsSaving(false); }
  }

  // Always MY colors for bottom nav
  const c = myProfileData.themeColor || '#e879f9';
  const themeMode = myProfileData.themeMode || 'dark';
  const isLight = themeMode === 'light';

  // ── Notification counts ──────────────────────────────────────────────────
  const myId = authUser?.id;
  const pendingRequests = friendRequests.filter(r => r.toUserId === myId && r.status === 'pending').length;

  // Count reactions + comments on MY posts from the feed
  const myPosts = feedPosts.filter(p => p.authorId === myId);
  const notifFromPosts = myPosts.filter(p =>
    (p._count?.reactions || 0) > 0 || (p._count?.comments || 0) > 0
  ).length;

  const totalNotifs = pendingRequests + notifFromPosts;

  // Badge only appears if > 0 AND panel is not currently open (stops pulsing)
  const showNotifBadge = totalNotifs > 0 && activeView !== 'notifications' && !notifsSeen;
  const showFriendBadge = pendingRequests > 0 && activeView !== 'friends';

  return (
    <div className="w-full relative flex bg-[#09090b] h-[100dvh] overflow-hidden md:pl-1 lg:pl-2 md:gap-[2px]" style={{ overscrollBehavior: 'none' }}>
      <div className="fixed inset-0 pointer-events-none z-0">
        <ThemeBg color={c} mode={themeMode} />
      </div>
      {/* Sidebar (Estrutura) - Ocultada nos modos com sidebar própria (Profile, Music, Explore, Watch, Art, Messages, Community, Notifications e Friends) */}
      {!['profile', 'music', 'explore', 'watch', 'art', 'messages', 'community', 'notifications', 'friends'].includes(activeView) && (
        <LazerSidebar
          activeView={activeView}
          setActiveView={handleSelectView}
          themeColor={c}
          alphaStatus={alphaStatus}
          onAlphaClick={openChat}
          userAvatar={authUser?.profile?.avatarUrl ? resolveUrl(authUser.profile.avatarUrl) : undefined}
          userName={authUser?.profile?.displayName || authUser?.profile?.username}
          hideMobileNav={activeView === 'messages' && messagesMobileView === 'chat'}
        />
      )}

      {/* Main Content Area */}
      <div
        ref={contentRef}
        className={`flex-1 animate-in fade-in duration-300 relative h-[100dvh] overflow-hidden p-0 sm:p-1 md:py-4 md:pr-4 ${
          ['profile', 'music', 'explore', 'watch', 'art', 'messages', 'community', 'notifications', 'friends'].includes(activeView) ? 'md:pl-4 lg:pl-5' : 'md:pl-0 lg:pl-0'
        } lg:py-5 lg:pr-5 pb-20 md:pb-4 lg:pb-5 flex flex-col`}
        style={{ overscrollBehavior: 'none' }}
      >
        {activeView === 'feed' && (
          <LazerHomeView
            user={myProfileData}
            onProfileClick={navigateToProfile}
            onCommunityClick={navigateToCommunity}
            initialPostId={autoOpenPostId}
            onPostOpened={() => setAutoOpenPostId(null)} />
        )}
        {activeView === 'profile' && (
          <LazerProfileView
            user={myProfileData}
            isOwnProfile={true}
            onClose={() => setActiveView('feed')}
            onEdit={() => setIsEditing(true)}
            viewingUserId={authUser?.id}
            onProfileClick={navigateToProfile}
            onPostClick={navigateToPost}
            onChatClick={startPrivateChat} />
        )}

        {/* Full-screen modals */}
        {activeView === 'explore' && (
          <ExploreModal
            onClose={() => setActiveView('feed')}
            onSelectView={handleSelectView}
            onPostClick={navigateToPost}
            onCommunityClick={navigateToCommunity}
            onProfileClick={navigateToProfile}
            themeColor={c}
            themeMode={themeMode}
            userAvatar={authUser?.profile?.avatarUrl ? resolveUrl(authUser.profile.avatarUrl) : undefined}
            userName={authUser?.profile?.displayName || authUser?.profile?.username}
          />
        )}
        {activeView === 'notifications' && (
          <LazerNotificationsView
            onClose={() => setActiveView('feed')}
            onSelectView={handleSelectView}
            themeColor={c}
            themeMode={themeMode}
            userAvatar={authUser?.profile?.avatarUrl ? resolveUrl(authUser.profile.avatarUrl) : undefined}
            userName={authUser?.profile?.displayName || authUser?.profile?.username}
            onPostClick={navigateToPost}
            onProfileClick={navigateToProfile}
          />
        )}
        {activeView === 'friends' && (
          <LazerFriendsView
            onClose={() => setActiveView('feed')}
            onSelectView={handleSelectView}
            themeColor={c}
            themeMode={themeMode}
            userAvatar={authUser?.profile?.avatarUrl ? resolveUrl(authUser.profile.avatarUrl) : undefined}
            userName={authUser?.profile?.displayName || authUser?.profile?.username}
            onProfileClick={navigateToProfile}
            onChatClick={startPrivateChat}
          />
        )}
        {activeView === 'community' && (
          <LazerCommunityView
            onClose={() => setActiveView('feed')}
            onSelectView={handleSelectView}
            themeColor={c}
            themeMode={themeMode}
            userAvatar={authUser?.profile?.avatarUrl ? resolveUrl(authUser.profile.avatarUrl) : undefined}
            userName={authUser?.profile?.displayName || authUser?.profile?.username}
            initialCommunityId={communityId}
            onProfileClick={navigateToProfile}
          />
        )}
        {activeView === 'messages' && (
          <LazerMessagesView
            onClose={() => setActiveView('feed')}
            onSelectView={handleSelectView}
            onProfileClick={navigateToProfile}
            themeColor={c}
            themeMode={themeMode}
            userAvatar={authUser?.profile?.avatarUrl ? resolveUrl(authUser.profile.avatarUrl) : undefined}
            userName={authUser?.profile?.displayName || authUser?.profile?.username}
          />
        )}
        {activeView === 'music' && (
          <LazerMusicView
            onClose={() => setActiveView('feed')}
            onSelectView={handleSelectView}
            themeColor={c}
            themeMode={themeMode}
            userAvatar={authUser?.profile?.avatarUrl ? resolveUrl(authUser.profile.avatarUrl) : undefined}
            userName={authUser?.profile?.displayName || authUser?.profile?.username || 'Maxim'}
          />
        )}
        {activeView === 'watch' && (
          <LazerWatchView
            onClose={() => setActiveView('feed')}
            onSelectView={handleSelectView}
            themeColor={c}
            themeMode={themeMode}
            userAvatar={authUser?.profile?.avatarUrl ? resolveUrl(authUser.profile.avatarUrl) : undefined}
            userName={authUser?.profile?.displayName || authUser?.profile?.username || 'Cinema'}
          />
        )}
        {activeView === 'art' && (
          <LazerArtView
            onClose={() => setActiveView('feed')}
            onSelectView={handleSelectView}
            themeColor={c}
            themeMode={themeMode}
            userAvatar={authUser?.profile?.avatarUrl ? resolveUrl(authUser.profile.avatarUrl) : undefined}
            userName={authUser?.profile?.displayName || authUser?.profile?.username || 'Artista'}
          />
        )}

        {/* Full-screen overlay modal for viewing another user's profile */}
        {modalProfileUserId && (
          <div
            onClick={() => setModalProfileUserId(null)}
            className="fixed inset-0 z-50 bg-[#09090b] p-0 sm:p-1 md:p-4 lg:p-5 flex flex-col animate-in fade-in duration-200 pointer-events-auto"
          >
            <div className="w-full h-full flex flex-col" onClick={(e) => e.stopPropagation()}>
              <UserProfileModal
                userId={modalProfileUserId}
                onClose={() => setModalProfileUserId(null)}
                onProfileClick={navigateToProfile}
                onPostClick={navigateToPost}
                onChatClick={startPrivateChat}
                themeColor={c}
                themeMode={themeMode}
                myBgImageUrl={myProfileData.bgImageUrl}
              />
            </div>
          </div>
        )}

        {isEditing && (
          <LazerProfileEditor user={myProfileData} onClose={() => setIsEditing(false)} onSave={handleSaveProfile} />
        )}

        {showSavedMessage && (
          <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-green-500 text-white px-6 py-3 border-[3px] border-green-400 rounded-full font-bold shadow-[0_8px_32px_rgba(34,197,94,0.4)] z-[300]">
            ✓ Perfil guardado com sucesso!
          </div>
        )}

        {/* Global Music Player — anchored inside the content area */}
        <AlphaMusicPlayer />

        {/* Global Watch PiP Player */}
        <AlphaWatchPiP onExpand={() => setActiveView('watch')} />
      </div>

      {/* Alpha Core Phase 3 Integration */}
      {isChatOpen && (
        <AlphaCoreChat
          themeColor={c}
          themeMode={themeMode}
          currentMode="Lazer"
          floating={true}
          onClose={() => useAlphaCoreStore.getState().closeChat()}
        />
      )}


    </div>
  );
}
