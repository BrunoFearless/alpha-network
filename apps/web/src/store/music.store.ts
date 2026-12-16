import { create } from 'zustand';
import { useAuthStore } from './auth.store';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album?: string;
  genre?: string;
  audioUrl: string;
  coverUrl?: string;
  duration: number;
  plays: number;
  liked: boolean;
  likesCount: number;
  lyrics?: { time: number; text: string }[];
  collaborations?: { user: { profile: { displayName: string; username: string } } }[];
  authorId: string;
  author?: {
    id: string;
    profile?: { username: string; avatarUrl?: string; displayName?: string } | null;
  };
}

export interface Playlist {
  id: string;
  title: string;
  description?: string;
  coverUrl?: string;
  isPublic: boolean;
  authorId: string;
  author?: { id: string; profile?: { username: string; avatarUrl?: string } | null };
  tracks?: Array<{ track: Track; position: number }>;
  _count?: { tracks: number };
}

export interface RegisteredArtist {
  id: string;
  name: string;
  avatarUrl?: string;
  genre?: string;
  bio?: string;
  createdAt?: string;
}

interface MusicState {
  // Player
  currentTrack: Track | null;
  queue: Track[];
  queueIndex: number;
  isPlaying: boolean;
  volume: number;
  progress: number; // seconds
  duration: number; // seconds
  seekTrigger: number;
  shuffle: boolean;
  repeat: 'none' | 'one' | 'all';
  showPlayerModal: boolean;

  // Library
  tracks: Track[];
  likedTracks: Track[];
  playlists: Playlist[];
  artists: RegisteredArtist[];
  isLoading: boolean;
  searchQuery: string;
  activeGenre: string | null;

  // Actions - Player
  playTrack: (track: Track, queue?: Track[]) => void;
  togglePlay: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
  setVolume: (vol: number) => void;
  setProgress: (s: number) => void;
  setDuration: (d: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setShowPlayerModal: (show: boolean) => void;

  // Queue Management
  addToQueue: (track: Track) => void;
  playNext: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;

  // Actions - API
  fetchTracks: (search?: string, genre?: string) => Promise<void>;
  fetchLikedTracks: (token: string) => Promise<void>;
  fetchUserTracks: (userId: string) => Promise<Track[]>;
  fetchUserPlaylists: (userId: string) => Promise<Playlist[]>;
  getPlaylist: (id: string) => Promise<Playlist | null>;
  fetchArtists: () => Promise<RegisteredArtist[]>;
  registerArtist: (fd: FormData, token?: string) => Promise<RegisteredArtist | null>;
  likeTrack: (trackId: string, token: string) => Promise<void>;
  incrementPlay: (trackId: string) => void;
  setSearchQuery: (q: string) => void;
  setActiveGenre: (g: string | null) => void;
  fetchRadio: (genre?: string) => Promise<void>;
  createPlaylist: (fd: FormData, token: string) => Promise<boolean>;
  updatePlaylist: (id: string, fd: FormData, token: string) => Promise<boolean>;
  deletePlaylist: (id: string, token: string) => Promise<boolean>;
  addTrackToPlaylist: (playlistId: string, trackId: string, token: string) => Promise<boolean>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string, token: string) => Promise<boolean>;
  updateTrack: (id: string, fd: FormData, token: string) => Promise<boolean>;
  deleteTrack: (id: string, token: string) => Promise<boolean>;
}

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export const useMusicStore = create<MusicState>((set, get) => ({
  currentTrack: null,
  queue: [],
  queueIndex: 0,
  isPlaying: false,
  volume: 0.8,
  progress: 0,
  duration: 0,
  seekTrigger: 0,
  shuffle: false,
  repeat: 'none',
  showPlayerModal: false,
  tracks: [],
  likedTracks: [],
  playlists: [],
  artists: [],
  isLoading: false,
  searchQuery: '',
  activeGenre: null,

  playTrack: (track, queue) => {
    const newQueue = queue || get().queue;
    const idx = newQueue.findIndex(t => t.id === track.id);
    set({
      currentTrack: track,
      queue: newQueue.length > 0 ? newQueue : [track],
      queueIndex: idx >= 0 ? idx : 0,
      isPlaying: true,
      progress: 0,
      duration: track.duration || get().duration || 0,
    });
    get().incrementPlay(track.id);
  },

  togglePlay: () => set(s => ({ isPlaying: !s.isPlaying })),

  next: () => {
    const { queue, queueIndex, shuffle, repeat } = get();
    if (!queue.length) return;
    let nextIdx: number;
    if (shuffle) {
      if (queue.length === 1) nextIdx = 0;
      else {
        do {
          nextIdx = Math.floor(Math.random() * queue.length);
        } while (nextIdx === queueIndex && queue.length > 1);
      }
    } else {
      nextIdx = queueIndex + 1;
      if (nextIdx >= queue.length) {
        if (repeat === 'all') nextIdx = 0;
        else { set({ isPlaying: false }); return; }
      }
    }
    const nextSong = queue[nextIdx];
    set({
      currentTrack: nextSong,
      queueIndex: nextIdx,
      isPlaying: true,
      progress: 0,
      duration: nextSong.duration || 0,
    });
    get().incrementPlay(nextSong.id);
  },

  prev: () => {
    const { queue, queueIndex, progress } = get();
    if (!queue.length) return;
    if (progress > 3) {
      set({ progress: 0, seekTrigger: get().seekTrigger + 1 });
      return;
    }
    const prevIdx = queueIndex > 0 ? queueIndex - 1 : (get().repeat === 'all' ? queue.length - 1 : 0);
    const prevSong = queue[prevIdx];
    set({
      currentTrack: prevSong,
      queueIndex: prevIdx,
      isPlaying: true,
      progress: 0,
      duration: prevSong.duration || 0,
    });
  },

  seek: (s) => set(st => ({ progress: s, seekTrigger: st.seekTrigger + 1 })),
  setVolume: (vol) => set({ volume: vol }),
  setProgress: (s) => set({ progress: s }),
  setDuration: (d) => set({ duration: d }),
  toggleShuffle: () => set(s => ({ shuffle: !s.shuffle })),
  cycleRepeat: () => set(s => {
    const order: Array<'none' | 'all' | 'one'> = ['none', 'all', 'one'];
    const next = order[(order.indexOf(s.repeat) + 1) % order.length];
    return { repeat: next };
  }),
  setShowPlayerModal: (show) => set({ showPlayerModal: show }),

  addToQueue: (track) => set(s => {
    const exists = s.queue.some(t => t.id === track.id);
    return { queue: exists ? s.queue : [...s.queue, track] };
  }),

  playNext: (track) => set(s => {
    const newQueue = [...s.queue];
    newQueue.splice(s.queueIndex + 1, 0, track);
    return { queue: newQueue };
  }),

  removeFromQueue: (index) => set(s => {
    if (index === s.queueIndex) return s;
    const newQueue = s.queue.filter((_, i) => i !== index);
    const newIdx = index < s.queueIndex ? s.queueIndex - 1 : s.queueIndex;
    return { queue: newQueue, queueIndex: newIdx };
  }),

  reorderQueue: (from, to) => set(s => {
    if (from < 0 || from >= s.queue.length || to < 0 || to >= s.queue.length) return s;
    const newQueue = [...s.queue];
    const [moved] = newQueue.splice(from, 1);
    newQueue.splice(to, 0, moved);
    let newIdx = s.queueIndex;
    if (from === s.queueIndex) newIdx = to;
    else if (from < s.queueIndex && to >= s.queueIndex) newIdx--;
    else if (from > s.queueIndex && to <= s.queueIndex) newIdx++;
    return { queue: newQueue, queueIndex: newIdx };
  }),

  clearQueue: () => set(s => ({
    queue: s.currentTrack ? [s.currentTrack] : [],
    queueIndex: 0,
  })),

  fetchTracks: async (search, genre) => {
    set({ isLoading: true });
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (genre) params.set('genre', genre);
      const res = await fetch(`${API}/api/v1/music/tracks?${params}`);
      const json = await res.json();
      if (json.success) set({ tracks: json.data.tracks || [] });
    } catch (e) { console.error(e); }
    finally { set({ isLoading: false }); }
  },

  fetchLikedTracks: async (token) => {
    try {
      const res = await fetch(`${API}/api/v1/music/me/liked`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) set({ likedTracks: json.data || [] });
    } catch (e) { console.error(e); }
  },

  fetchUserTracks: async (userId) => {
    try {
      const res = await fetch(`${API}/api/v1/music/tracks/user/${userId}`);
      const json = await res.json();
      return json.success ? (json.data || []) : [];
    } catch { return []; }
  },

  fetchUserPlaylists: async (userId) => {
    try {
      const res = await fetch(`${API}/api/v1/music/playlists/user/${userId}`);
      const json = await res.json();
      return json.success ? (json.data || []) : [];
    } catch { return []; }
  },

  getPlaylist: async (id) => {
    try {
      const res = await fetch(`${API}/api/v1/music/playlists/${id}`);
      const json = await res.json();
      return json.success ? json.data : null;
    } catch (e) {
      console.error(e);
      return null;
    }
  },

  fetchArtists: async () => {
    try {
      const res = await fetch(`${API}/api/v1/music/artists`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        set({ artists: json.data });
        return json.data;
      }
    } catch (e) {
      console.error(e);
    }
    return [];
  },

  registerArtist: async (fd, token) => {
    try {
      const authToken = token || useAuthStore.getState().accessToken;
      const res = await fetch(`${API}/api/v1/music/artists`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
        body: fd,
      });
      const json = await res.json();
      if (json.success && json.data) {
        const newArtist = json.data;
        set(s => ({
          artists: [newArtist, ...s.artists.filter(a => a.name.toLowerCase() !== newArtist.name.toLowerCase())],
        }));
        return newArtist;
      }
    } catch (e) {
      console.error(e);
    }
    return null;
  },

  likeTrack: async (trackId, token) => {
    try {
      const res = await fetch(`${API}/api/v1/music/tracks/${trackId}/like`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        const liked = json.data.liked;
        set(s => {
          const updatedTracks = s.tracks.map(t => t.id === trackId
            ? { ...t, liked, likesCount: liked ? t.likesCount + 1 : Math.max(0, t.likesCount - 1) }
            : t
          );
          const target = updatedTracks.find(t => t.id === trackId);
          const updatedLiked = liked
            ? (target ? [...s.likedTracks.filter(t => t.id !== trackId), target] : s.likedTracks)
            : s.likedTracks.filter(t => t.id !== trackId);
          return {
            tracks: updatedTracks,
            likedTracks: updatedLiked,
            currentTrack: s.currentTrack?.id === trackId
              ? { ...s.currentTrack, liked, likesCount: liked ? s.currentTrack.likesCount + 1 : Math.max(0, s.currentTrack.likesCount - 1) }
              : s.currentTrack,
          };
        });
      }
    } catch (e) { console.error(e); }
  },

  incrementPlay: (trackId) => {
    fetch(`${API}/api/v1/music/tracks/${trackId}/play`, { method: 'POST' }).catch(() => {});
    set(s => ({
      tracks: s.tracks.map(t => t.id === trackId ? { ...t, plays: (t.plays || 0) + 1 } : t),
    }));
  },

  setSearchQuery: (q) => set({ searchQuery: q }),
  setActiveGenre: (g) => set({ activeGenre: g }),

  fetchRadio: async (genre) => {
    set({ isLoading: true, activeGenre: genre || null });
    try {
      const params = new URLSearchParams();
      if (genre && genre !== 'Todos') params.set('genre', genre);
      const res = await fetch(`${API}/api/v1/music/radio?${params}`);
      const json = await res.json();
      if (json.success && json.data.length > 0) {
        const radioTracks = json.data;
        set({
          tracks: radioTracks,
          queue: radioTracks,
          queueIndex: 0,
          currentTrack: radioTracks[0],
          isPlaying: true,
          progress: 0,
          duration: radioTracks[0].duration || 0,
        });
        get().incrementPlay(radioTracks[0].id);
      }
    } catch (e) { console.error(e); }
    finally { set({ isLoading: false }); }
  },

  createPlaylist: async (fd, token) => {
    try {
      const res = await fetch(`${API}/api/v1/music/playlists`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const json = await res.json();
      return json.success || false;
    } catch (e) {
      console.error(e);
      return false;
    }
  },

  addTrackToPlaylist: async (playlistId, trackId, token) => {
    try {
      const authToken = token || useAuthStore.getState().accessToken;
      const res = await fetch(`${API}/api/v1/music/playlists/${playlistId}/tracks/${trackId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json();
      return json.success || false;
    } catch (e) {
      console.error(e);
      return false;
    }
  },

  updatePlaylist: async (id, fd, token) => {
    try {
      const authToken = token || useAuthStore.getState().accessToken;
      const res = await fetch(`${API}/api/v1/music/playlists/${id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${authToken}` },
        body: fd,
      });
      const json = await res.json();
      return json.success || false;
    } catch (e) {
      console.error(e);
      return false;
    }
  },

  deletePlaylist: async (id, token) => {
    try {
      const authToken = token || useAuthStore.getState().accessToken;
      const res = await fetch(`${API}/api/v1/music/playlists/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json();
      return json.success || false;
    } catch (e) {
      console.error(e);
      return false;
    }
  },

  removeTrackFromPlaylist: async (playlistId, trackId, token) => {
    try {
      const authToken = token || useAuthStore.getState().accessToken;
      const res = await fetch(`${API}/api/v1/music/playlists/${playlistId}/tracks/${trackId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json();
      return json.success || false;
    } catch (e) {
      console.error(e);
      return false;
    }
  },

  updateTrack: async (id, fd, token) => {
    try {
      const authToken = token || useAuthStore.getState().accessToken;
      const res = await fetch(`${API}/api/v1/music/tracks/${id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${authToken}` },
        body: fd,
      });
      const json = await res.json();
      if (json.success && json.data) {
        const updated = json.data;
        set(s => ({
          tracks: s.tracks.map(t => t.id === id ? { ...t, ...updated } : t),
          currentTrack: s.currentTrack?.id === id ? { ...s.currentTrack, ...updated } : s.currentTrack,
        }));
        return true;
      }
      return false;
    } catch (e) {
      console.error(e);
      return false;
    }
  },

  deleteTrack: async (id, token) => {
    try {
      const authToken = token || useAuthStore.getState().accessToken;
      const res = await fetch(`${API}/api/v1/music/tracks/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json();
      if (json.success) {
        set(s => ({
          tracks: s.tracks.filter(t => t.id !== id),
          currentTrack: s.currentTrack?.id === id ? null : s.currentTrack,
        }));
        return true;
      }
      return false;
    } catch (e) {
      console.error(e);
      return false;
    }
  },
}));
