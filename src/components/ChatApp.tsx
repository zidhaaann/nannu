import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Info,
  Lock,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  blobToDataUrl,
  compressImageFile,
  computeKeyFingerprint,
  decryptBytes,
  decryptJson,
  deriveEncryptionKey,
  encryptBytes,
  encryptJson,
} from '../lib/crypto';
import { APP_NAME, MEDIA_BUCKET, supabase } from '../lib/supabase';
import { getThemeById } from '../lib/themes';
import type {
  ChatMessage,
  DbMessageRow,
  MessagePayload,
  ProfilePayload,
  UserProfile,
} from '../lib/types';
import { Avatar } from './Avatar';
import { ImageLightbox } from './ImageLightbox';
import { InfoDrawer } from './InfoDrawer';
import { LoginScreen } from './LoginScreen';
import { MessageBubble } from './MessageBubble';
import { MessageComposer } from './MessageComposer';
import { Sidebar } from './Sidebar';

interface ChatAppProps {
  previewMode?: boolean;
  onExitPreview?: () => void;
}

const SESSION_KEY_STORAGE = 'nannu_session_secret_v1';
const THEME_STORAGE = 'nannu_chat_theme_v1';
const DARK_STORAGE = 'nannu_dark_mode_v1';
const AUTOLOCK_STORAGE = 'nannu_autolock_min_v1';

const DEMO_ME_ID = 'demo-me';
const DEMO_PARTNER_ID = 'demo-partner';

function createInitialDemoMessages(): ChatMessage[] {
  const now = Date.now();
  return [
    {
      id: 'd1',
      senderId: DEMO_PARTNER_ID,
      payload: { type: 'text', text: 'Hey! This place looks so neat and private 🥺✨' },
      reactions: { [DEMO_ME_ID]: '❤️' },
      seenBy: [DEMO_ME_ID],
      deletedAt: null,
      createdAt: new Date(now - 1000 * 60 * 18).toISOString(),
      updatedAt: new Date(now - 1000 * 60 * 18).toISOString(),
    },
    {
      id: 'd2',
      senderId: DEMO_ME_ID,
      payload: { type: 'text', text: 'Yup, only us two can open it. Every message is end-to-end encrypted 🔒' },
      reactions: {},
      seenBy: [DEMO_PARTNER_ID],
      deletedAt: null,
      createdAt: new Date(now - 1000 * 60 * 16).toISOString(),
      updatedAt: new Date(now - 1000 * 60 * 16).toISOString(),
    },
    {
      id: 'd3',
      senderId: DEMO_PARTNER_ID,
      payload: { type: 'text', text: 'Try double-tapping a message for ❤️, changing themes in Details, or leaving a Note above!' },
      reactions: {},
      seenBy: [DEMO_ME_ID],
      deletedAt: null,
      createdAt: new Date(now - 1000 * 60 * 10).toISOString(),
      updatedAt: new Date(now - 1000 * 60 * 10).toISOString(),
    },
  ];
}

function formatDayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

export const ChatApp: React.FC<ChatAppProps> = ({ previewMode = false, onExitPreview }) => {
  // Visual preferences
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const stored = localStorage.getItem(DARK_STORAGE);
    return stored ? stored === 'true' : true;
  });
  const [themeId, setThemeId] = useState<string>(() => localStorage.getItem(THEME_STORAGE) || 'classic');
  const [autoLockMinutes, setAutoLockMinutes] = useState<number>(() => {
    const raw = localStorage.getItem(AUTOLOCK_STORAGE);
    return raw ? Number(raw) : 15;
  });

  // Auth & Encryption state
  const [authLoading, setAuthLoading] = useState(!previewMode);
  const [authError, setAuthError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(previewMode ? DEMO_ME_ID : null);
  const [userEmail, setUserEmail] = useState<string | null>(previewMode ? 'you@preview.local' : null);
  const [cryptoKey, setCryptoKey] = useState<CryptoKey | null>(null);
  const [fingerprint, setFingerprint] = useState('');

  // Profiles & Chat state
  const [me, setMe] = useState<UserProfile>({
    id: previewMode ? DEMO_ME_ID : '',
    username: 'you',
    displayName: previewMode ? 'You' : 'Me',
    bio: 'Private space',
    avatarUrl: null,
    noteText: previewMode ? 'Miss you ❤️' : null,
    noteUpdatedAt: null,
    lastSeen: null,
  });
  const [partner, setPartner] = useState<UserProfile | null>(
    previewMode
      ? {
          id: DEMO_PARTNER_ID,
          username: 'nannu',
          displayName: 'Nannu',
          bio: 'Always yours',
          avatarUrl: null,
          noteText: 'Listening to songs 🎧',
          noteUpdatedAt: new Date().toISOString(),
          lastSeen: new Date().toISOString(),
        }
      : null
  );
  const [partnerOnline, setPartnerOnline] = useState(previewMode);
  const [partnerTyping, setPartnerTyping] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>(previewMode ? createInitialDemoMessages() : []);
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});

  // UI state
  const [mobileShowChat, setMobileShowChat] = useState(previewMode);
  const [showInfo, setShowInfo] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [lightbox, setLightbox] = useState<{ url: string; caption?: string } | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const channelRef = useRef<ReturnType<NonNullable<typeof supabase>['channel']> | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const lastTypingSentRef = useRef<number>(0);
  const mediaObjectUrlsRef = useRef<string[]>([]);

  const theme = useMemo(() => getThemeById(themeId), [themeId]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  }, []);

  // Sync dark mode class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem(DARK_STORAGE, String(darkMode));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', darkMode ? '#000000' : '#ffffff');
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem(THEME_STORAGE, themeId);
  }, [themeId]);

  useEffect(() => {
    localStorage.setItem(AUTOLOCK_STORAGE, String(autoLockMinutes));
  }, [autoLockMinutes]);

  // Update tab title discreetly: only show app name after unlock
  useEffect(() => {
    document.title = previewMode ? `${APP_NAME} (Preview)` : cryptoKey ? APP_NAME : 'Private Space';
  }, [cryptoKey, previewMode]);

  // Cleanup decrypted object URLs on unmount
  useEffect(() => {
    return () => {
      mediaObjectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // Auto-lock inactivity timer (Live mode only)
  useEffect(() => {
    if (previewMode || !cryptoKey || autoLockMinutes <= 0) return;
    let timer = window.setTimeout(() => {
      sessionStorage.removeItem(SESSION_KEY_STORAGE);
      setCryptoKey(null);
      setMessages([]);
      setFingerprint('');
    }, autoLockMinutes * 60_000);

    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        sessionStorage.removeItem(SESSION_KEY_STORAGE);
        setCryptoKey(null);
        setMessages([]);
        setFingerprint('');
      }, autoLockMinutes * 60_000);
    };

    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [previewMode, cryptoKey, autoLockMinutes]);

  // Initialize Supabase session
  useEffect(() => {
    if (previewMode || !supabase) return;

    let active = true;
    const init = async () => {
      const { data } = await supabase!.auth.getSession();
      if (!active) return;
      if (data.session?.user) {
        setUserId(data.session.user.id);
        setUserEmail(data.session.user.email ?? null);
        // Restore tab-session key if user explicitly opted in
        const saved = sessionStorage.getItem(SESSION_KEY_STORAGE);
        if (saved) {
          try {
            const key = await deriveEncryptionKey(saved, 'nannu-room');
            const fp = await computeKeyFingerprint(key);
            if (active) {
              setCryptoKey(key);
              setFingerprint(fp);
            }
          } catch {
            sessionStorage.removeItem(SESSION_KEY_STORAGE);
          }
        }
      }
      setAuthLoading(false);
    };
    void init();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session?.user) {
        setUserId(session.user.id);
        setUserEmail(session.user.email ?? null);
      } else {
        setUserId(null);
        setUserEmail(null);
        setCryptoKey(null);
        setFingerprint('');
        setMessages([]);
        sessionStorage.removeItem(SESSION_KEY_STORAGE);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [previewMode]);

  // Decrypt helper for DB message rows
  const decryptRow = useCallback(
    async (row: DbMessageRow, key: CryptoKey): Promise<ChatMessage> => {
      if (row.deleted_at) {
        return {
          id: row.id,
          senderId: row.sender_id,
          payload: { type: 'text', text: '' },
          reactions: row.reactions || {},
          seenBy: row.seen_by || [],
          deletedAt: row.deleted_at,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        };
      }
      try {
        const payload = await decryptJson<MessagePayload>(key, row.ciphertext);
        return {
          id: row.id,
          senderId: row.sender_id,
          payload,
          reactions: row.reactions || {},
          seenBy: row.seen_by || [],
          deletedAt: row.deleted_at,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        };
      } catch {
        return {
          id: row.id,
          senderId: row.sender_id,
          payload: { type: 'text', text: '' },
          decryptionError: true,
          reactions: row.reactions || {},
          seenBy: row.seen_by || [],
          deletedAt: row.deleted_at,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        };
      }
    },
    []
  );

  // Decrypt encrypted media attachment from private Supabase Storage bucket
  const fetchAndDecryptMedia = useCallback(
    async (message: ChatMessage, key: CryptoKey) => {
      if (!supabase || !message.payload.mediaPath || message.decryptionError || message.deletedAt) {
        return;
      }
      const { data, error } = await supabase.storage
        .from(MEDIA_BUCKET)
        .download(message.payload.mediaPath);
      if (error || !data) return;
      try {
        const buf = await data.arrayBuffer();
        const blob = await decryptBytes(key, buf, message.payload.mediaMime || 'application/octet-stream');
        const url = URL.createObjectURL(blob);
        mediaObjectUrlsRef.current.push(url);
        setMediaUrls((prev) => ({ ...prev, [message.id]: url }));
      } catch {
        // Ignore wrong-key media decryption error
      }
    },
    []
  );

  // Load messages, profiles & realtime subscription after login + unlock
  useEffect(() => {
    if (previewMode || !supabase || !userId || !cryptoKey) return;

    let cancelled = false;

    const loadProfiles = async () => {
      const { data: rows } = await supabase!.from('profiles').select('*');
      if (!rows || cancelled) return;

      for (const row of rows) {
        let extra: ProfilePayload = {};
        if (row.encrypted_meta) {
          try {
            extra = await decryptJson<ProfilePayload>(cryptoKey, row.encrypted_meta);
          } catch {
            // Different key or unencrypted initial profile
          }
        }
        const profile: UserProfile = {
          id: row.id,
          username: row.username || 'user',
          displayName: extra.displayName || row.display_name || row.username || 'User',
          bio: extra.bio || '',
          avatarUrl: row.avatar_url || null,
          noteText: extra.noteText ?? null,
          noteUpdatedAt: row.updated_at || null,
          lastSeen: row.last_seen || null,
        };
        if (row.id === userId) {
          setMe(profile);
        } else {
          setPartner(profile);
        }
      }
    };

    const loadMessages = async () => {
      const { data: rows, error } = await supabase!
        .from('messages')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(200);

      if (error || !rows || cancelled) return;
      const decrypted = await Promise.all(
        (rows as DbMessageRow[]).map((r) => decryptRow(r, cryptoKey))
      );
      if (cancelled) return;
      setMessages(decrypted);

      // Decrypt media attachments lazily
      decrypted.forEach((m) => {
        if (m.payload.mediaPath) {
          void fetchAndDecryptMedia(m, cryptoKey);
        }
      });

      // Mark unread incoming messages as seen
      const unseen = decrypted.filter(
        (m) => m.senderId !== userId && !m.seenBy.includes(userId) && !m.deletedAt
      );
      for (const m of unseen) {
        const nextSeen = Array.from(new Set([...m.seenBy, userId]));
        await supabase!.from('messages').update({ seen_by: nextSeen }).eq('id', m.id);
      }
    };

    void loadProfiles();
    void loadMessages();

    // Realtime channel: Postgres changes + Presence (online) + Broadcast (typing)
    const channel = supabase.channel('nannu-private-room', {
      config: { presence: { key: userId } },
    });

    channel
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        async (payload) => {
          const row = payload.new as DbMessageRow;
          const msg = await decryptRow(row, cryptoKey);
          if (cancelled) return;
          setMessages((prev) => {
            if (prev.some((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
          if (msg.payload.mediaPath) {
            void fetchAndDecryptMedia(msg, cryptoKey);
          }
          if (msg.senderId !== userId && !msg.seenBy.includes(userId)) {
            await supabase!
              .from('messages')
              .update({ seen_by: Array.from(new Set([...msg.seenBy, userId])) })
              .eq('id', msg.id);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages' },
        async (payload) => {
          const row = payload.new as DbMessageRow;
          const msg = await decryptRow(row, cryptoKey);
          if (cancelled) return;
          setMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        () => {
          void loadProfiles();
        }
      )
      .on('broadcast', { event: 'typing' }, (payload) => {
        if (payload.payload?.userId && payload.payload.userId !== userId) {
          setPartnerTyping(true);
          if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
          typingTimeoutRef.current = window.setTimeout(() => setPartnerTyping(false), 3000);
        }
      })
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const otherOnline = Object.keys(state).some((k) => k !== userId);
        setPartnerOnline(otherOnline);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ user_id: userId, online_at: new Date().toISOString() });
        }
      });

    channelRef.current = channel;

    return () => {
      cancelled = true;
      void channel.unsubscribe();
      channelRef.current = null;
    };
  }, [previewMode, userId, cryptoKey, decryptRow, fetchAndDecryptMedia]);

  // Auto-scroll to bottom on new messages or typing
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, partnerTyping]);

  // Auth handlers
  const handleLogin = async (email: string, password: string) => {
    if (!supabase) return;
    setAuthLoading(true);
    setAuthError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setAuthLoading(false);
    if (error) {
      setAuthError('Invalid email or password.');
    }
  };

  const handleUnlock = async (secretKey: string, rememberSession: boolean) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const key = await deriveEncryptionKey(secretKey, 'nannu-room');
      const fp = await computeKeyFingerprint(key);
      if (rememberSession) {
        sessionStorage.setItem(SESSION_KEY_STORAGE, secretKey.trim());
      } else {
        sessionStorage.removeItem(SESSION_KEY_STORAGE);
      }
      setCryptoKey(key);
      setFingerprint(fp);
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Could not unlock key.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLockNow = () => {
    if (previewMode) {
      showToast('Preview mode has no encryption lock.');
      return;
    }
    sessionStorage.removeItem(SESSION_KEY_STORAGE);
    setCryptoKey(null);
    setFingerprint('');
    setMessages([]);
    setShowInfo(false);
  };

  const handleSignOut = async () => {
    if (previewMode) {
      onExitPreview?.();
      return;
    }
    sessionStorage.removeItem(SESSION_KEY_STORAGE);
    setCryptoKey(null);
    setMessages([]);
    setShowInfo(false);
    await supabase?.auth.signOut();
  };

  // Send helpers
  const buildReplyRef = (target: ChatMessage | null): MessagePayload['replyTo'] => {
    if (!target) return undefined;
    return {
      id: target.id,
      senderId: target.senderId,
      type: target.payload.type,
      preview: (target.payload.text || target.payload.caption || '').slice(0, 80),
    };
  };

  const sendPayload = async (payload: MessagePayload, localMediaPreviewUrl?: string) => {
    if (!userId) return;

    if (previewMode) {
      const fakeId = `demo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const msg: ChatMessage = {
        id: fakeId,
        senderId: userId,
        payload: { ...payload, mediaDataUrl: localMediaPreviewUrl ?? payload.mediaDataUrl },
        reactions: {},
        seenBy: [DEMO_PARTNER_ID],
        deletedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, msg]);
      setReplyingTo(null);
      return;
    }

    if (!supabase || !cryptoKey) return;

    try {
      const ciphertext = await encryptJson(cryptoKey, payload);
      const { data, error } = await supabase
        .from('messages')
        .insert({
          sender_id: userId,
          ciphertext,
          reactions: {},
          seen_by: [userId],
        })
        .select('*')
        .single();

      if (error) {
        showToast('Could not send message. Check permissions.');
        return;
      }

      const row = data as DbMessageRow;
      if (localMediaPreviewUrl) {
        setMediaUrls((prev) => ({ ...prev, [row.id]: localMediaPreviewUrl }));
      }
      setMessages((prev) => {
        if (prev.some((m) => m.id === row.id)) return prev;
        return [
          ...prev,
          {
            id: row.id,
            senderId: row.sender_id,
            payload,
            reactions: row.reactions || {},
            seenBy: row.seen_by || [],
            deletedAt: null,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          },
        ];
      });
      setReplyingTo(null);
    } catch {
      showToast('Encryption or network error.');
    }
  };

  const handleSendText = async (text: string) => {
    if (editingMessage) {
      const updatedPayload: MessagePayload = {
        ...editingMessage.payload,
        text,
        edited: true,
      };
      if (previewMode) {
        setMessages((prev) =>
          prev.map((m) => (m.id === editingMessage.id ? { ...m, payload: updatedPayload } : m))
        );
        setEditingMessage(null);
        return;
      }
      if (!supabase || !cryptoKey) return;
      const ciphertext = await encryptJson(cryptoKey, updatedPayload);
      const { error } = await supabase
        .from('messages')
        .update({ ciphertext, updated_at: new Date().toISOString() })
        .eq('id', editingMessage.id);
      if (error) {
        showToast('Could not edit message.');
      } else {
        setMessages((prev) =>
          prev.map((m) => (m.id === editingMessage.id ? { ...m, payload: updatedPayload } : m))
        );
      }
      setEditingMessage(null);
      return;
    }

    await sendPayload({
      type: 'text',
      text,
      replyTo: buildReplyRef(replyingTo),
    });
  };

  const handleSendHeart = async () => {
    await sendPayload({ type: 'heart', replyTo: buildReplyRef(replyingTo) });
  };

  const handleSendImage = async (file: File, caption: string) => {
    try {
      const compressed = await compressImageFile(file);
      if (previewMode) {
        const dataUrl = await blobToDataUrl(
          new Blob([compressed.buffer], { type: compressed.mimeType })
        );
        await sendPayload(
          {
            type: 'image',
            caption: caption || undefined,
            mediaMime: compressed.mimeType,
            mediaWidth: compressed.width,
            mediaHeight: compressed.height,
            replyTo: buildReplyRef(replyingTo),
          },
          dataUrl
        );
        return;
      }

      if (!supabase || !cryptoKey || !userId) return;
      const encryptedBlob = await encryptBytes(cryptoKey, compressed.buffer);
      const path = `${userId}/${Date.now()}-${crypto.randomUUID()}.bin`;
      const { error } = await supabase.storage
        .from(MEDIA_BUCKET)
        .upload(path, encryptedBlob, { contentType: 'application/octet-stream' });

      if (error) {
        showToast('Photo upload failed.');
        return;
      }

      const localUrl = URL.createObjectURL(
        new Blob([compressed.buffer], { type: compressed.mimeType })
      );
      mediaObjectUrlsRef.current.push(localUrl);

      await sendPayload(
        {
          type: 'image',
          caption: caption || undefined,
          mediaPath: path,
          mediaMime: compressed.mimeType,
          mediaWidth: compressed.width,
          mediaHeight: compressed.height,
          replyTo: buildReplyRef(replyingTo),
        },
        localUrl
      );
    } catch {
      showToast('Could not encrypt image.');
    }
  };

  const handleSendAudio = async (blob: Blob, durationSec: number) => {
    try {
      const buffer = await blob.arrayBuffer();
      if (previewMode) {
        const dataUrl = await blobToDataUrl(blob);
        await sendPayload(
          {
            type: 'audio',
            mediaMime: blob.type || 'audio/webm',
            mediaDuration: durationSec,
            replyTo: buildReplyRef(replyingTo),
          },
          dataUrl
        );
        return;
      }

      if (!supabase || !cryptoKey || !userId) return;
      const encryptedBlob = await encryptBytes(cryptoKey, buffer);
      const path = `${userId}/${Date.now()}-${crypto.randomUUID()}.bin`;
      const { error } = await supabase.storage
        .from(MEDIA_BUCKET)
        .upload(path, encryptedBlob, { contentType: 'application/octet-stream' });

      if (error) {
        showToast('Voice note upload failed.');
        return;
      }

      const localUrl = URL.createObjectURL(blob);
      mediaObjectUrlsRef.current.push(localUrl);

      await sendPayload(
        {
          type: 'audio',
          mediaPath: path,
          mediaMime: blob.type || 'audio/webm',
          mediaDuration: durationSec,
          replyTo: buildReplyRef(replyingTo),
        },
        localUrl
      );
    } catch {
      showToast('Could not encrypt voice note.');
    }
  };

  const handleReact = async (message: ChatMessage, emoji: string) => {
    if (!userId) return;
    const nextReactions = { ...(message.reactions || {}) };
    if (nextReactions[userId] === emoji) {
      delete nextReactions[userId];
    } else {
      nextReactions[userId] = emoji;
    }

    setMessages((prev) =>
      prev.map((m) => (m.id === message.id ? { ...m, reactions: nextReactions } : m))
    );

    if (!previewMode && supabase) {
      await supabase.from('messages').update({ reactions: nextReactions }).eq('id', message.id);
    }
  };

  const handleUnsend = async (message: ChatMessage) => {
    const now = new Date().toISOString();
    setMessages((prev) =>
      prev.map((m) =>
        m.id === message.id ? { ...m, deletedAt: now, payload: { type: 'text', text: '' } } : m
      )
    );
    if (!previewMode && supabase) {
      await supabase
        .from('messages')
        .update({ deleted_at: now, ciphertext: '' })
        .eq('id', message.id);
    }
  };

  const handleTyping = () => {
    if (previewMode || !channelRef.current || !userId) return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 1500) return;
    lastTypingSentRef.current = now;
    void channelRef.current.send({
      type: 'broadcast',
      event: 'typing',
      payload: { userId },
    });
  };

  const handleSaveNote = async (noteText: string) => {
    const nextNote = noteText || null;
    setMe((prev) => ({ ...prev, noteText: nextNote }));
    if (previewMode) return;
    if (!supabase || !cryptoKey || !userId) return;
    const meta: ProfilePayload = {
      displayName: me.displayName,
      bio: me.bio,
      noteText: nextNote,
    };
    const encrypted = await encryptJson(cryptoKey, meta);
    await supabase
      .from('profiles')
      .update({ encrypted_meta: encrypted, updated_at: new Date().toISOString() })
      .eq('id', userId);
  };

  const handleUpdateProfile = async (displayName: string, bio: string) => {
    setMe((prev) => ({ ...prev, displayName, bio }));
    if (previewMode) return;
    if (!supabase || !cryptoKey || !userId) return;
    const meta: ProfilePayload = {
      displayName,
      bio,
      noteText: me.noteText,
    };
    const encrypted = await encryptJson(cryptoKey, meta);
    await supabase
      .from('profiles')
      .update({ display_name: displayName, encrypted_meta: encrypted, updated_at: new Date().toISOString() })
      .eq('id', userId);
  };

  const handleJumpToReply = (messageId: string) => {
    const el = document.getElementById(`msg-${messageId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightId(messageId);
    window.setTimeout(() => setHighlightId(null), 1300);
  };

  // Filtered messages for search
  const visibleMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter(
      (m) =>
        !m.deletedAt &&
        !m.decryptionError &&
        (m.payload.text?.toLowerCase().includes(q) || m.payload.caption?.toLowerCase().includes(q))
    );
  }, [messages, searchQuery]);

  const lastMessage = messages.length > 0 ? messages[messages.length - 1] : null;
  const lastOwnSeenId = useMemo(() => {
    if (!partner) return null;
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.senderId === me.id && !m.deletedAt && m.seenBy.includes(partner.id)) {
        return m.id;
      }
    }
    return null;
  }, [messages, me.id, partner]);

  const unreadCount = useMemo(() => {
    if (mobileShowChat) return 0;
    return messages.filter((m) => m.senderId !== me.id && !m.seenBy.includes(me.id) && !m.deletedAt)
      .length;
  }, [messages, me.id, mobileShowChat]);

  // Auth / Unlock gates (Live mode)
  if (!previewMode) {
    if (authLoading && !userId) {
      return (
        <div className="min-h-dvh w-full bg-white dark:bg-black flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-pink-500 border-t-transparent rounded-full animate-spin" />
        </div>
      );
    }

    if (!userId) {
      return (
        <LoginScreen
          mode="login"
          onLogin={handleLogin}
          onUnlock={handleUnlock}
          error={authError}
          loading={authLoading}
        />
      );
    }

    if (!cryptoKey) {
      return (
        <LoginScreen
          mode="unlock"
          emailHint={userEmail ?? undefined}
          onLogin={handleLogin}
          onUnlock={handleUnlock}
          onSignOut={() => void handleSignOut()}
          error={authError}
          loading={authLoading}
        />
      );
    }
  }

  return (
    <div className="h-dvh w-full flex bg-white dark:bg-black text-neutral-900 dark:text-neutral-100 overflow-hidden">
      {/* Sidebar: always visible on desktop, toggleable on mobile */}
      <div className={`${mobileShowChat ? 'hidden md:flex' : 'flex'} w-full md:w-auto h-full`}>
        <Sidebar
          appName={APP_NAME}
          me={me}
          partner={partner}
          partnerOnline={partnerOnline}
          lastMessage={lastMessage}
          unreadCount={unreadCount}
          darkMode={darkMode}
          isPreview={previewMode}
          onToggleTheme={() => setDarkMode((v) => !v)}
          onSelectChat={() => setMobileShowChat(true)}
          onSaveNote={handleSaveNote}
          onLockNow={handleLockNow}
        />
      </div>

      {/* Main Chat Panel */}
      <main
        className={`${mobileShowChat ? 'flex' : 'hidden md:flex'} flex-1 flex-col min-w-0 h-full relative`}
        style={{ background: darkMode ? theme.chatBgDark : theme.chatBgLight }}
      >
        {/* Preview Banner */}
        {previewMode && (
          <div className="px-4 py-1.5 bg-gradient-to-r from-violet-600/90 to-pink-600/90 text-white text-[11px] flex items-center justify-between">
            <span>UI Preview Mode — local demo only (connect Supabase for real E2EE chat)</span>
            {onExitPreview && (
              <button type="button" onClick={onExitPreview} className="font-semibold underline ml-3 shrink-0">
                Setup
              </button>
            )}
          </div>
        )}

        {/* Chat Header (Instagram DM style) */}
        <header className="px-3 sm:px-5 py-3 border-b border-neutral-200/80 dark:border-neutral-800/80 bg-white/85 dark:bg-black/85 backdrop-blur-md flex items-center justify-between gap-3 safe-top z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileShowChat(false)}
              className="md:hidden p-1.5 -ml-1 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-900 text-neutral-800 dark:text-neutral-100"
              aria-label="Back to inbox"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            <Avatar
              name={partner?.displayName || 'N'}
              src={partner?.avatarUrl}
              size="md"
              online={partnerOnline}
            />

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-white truncate">
                  {partner?.displayName || 'Private Chat'}
                </h2>
                <Lock className="w-3 h-3 text-emerald-500 shrink-0" />
              </div>
              <p className="text-[11.5px] text-neutral-500 dark:text-neutral-400 truncate">
                {partnerTyping ? (
                  <span className="text-pink-500 font-medium">Typing...</span>
                ) : partnerOnline ? (
                  'Active now'
                ) : (
                  'End-to-end encrypted'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowSearch((v) => !v);
                if (showSearch) setSearchQuery('');
              }}
              className="p-2 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-900 text-neutral-700 dark:text-neutral-200 transition"
              title="Search messages"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setShowInfo(true)}
              className="p-2 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-900 text-neutral-700 dark:text-neutral-200 transition"
              title="Details & privacy"
            >
              <Info className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Search bar inside chat */}
        {showSearch && (
          <div className="px-4 py-2 border-b border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-[#0c0c0c] flex items-center gap-2 z-10">
            <Search className="w-4 h-4 text-neutral-400 shrink-0" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search decrypted messages..."
              className="flex-1 bg-transparent text-sm text-neutral-900 dark:text-white focus:outline-none"
            />
            <span className="text-[11px] text-neutral-400 tabular-nums">
              {searchQuery ? `${visibleMessages.length} found` : ''}
            </span>
            <button
              type="button"
              onClick={() => {
                setShowSearch(false);
                setSearchQuery('');
              }}
              className="p-1 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Messages scroll container */}
        <div className="flex-1 overflow-y-auto chat-scroll px-3 sm:px-5 py-4">
          {/* IG-style intro profile card */}
          {!searchQuery && (
            <div className="flex flex-col items-center text-center pt-6 pb-8">
              <Avatar
                name={partner?.displayName || 'N'}
                src={partner?.avatarUrl}
                size="xl"
                ring
              />
              <h3 className="mt-3 text-lg font-bold text-neutral-900 dark:text-white">
                {partner?.displayName || 'Private Chat'}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {partner?.bio || 'Only you and your partner are in this conversation'}
              </p>
              <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Messages are end-to-end encrypted</span>
              </div>
            </div>
          )}

          {/* Message list grouped with date separators */}
          {visibleMessages.map((msg, idx) => {
            const prev = visibleMessages[idx - 1];
            const next = visibleMessages[idx + 1];
            const day = new Date(msg.createdAt).toDateString();
            const prevDay = prev ? new Date(prev.createdAt).toDateString() : null;
            const showDayDivider = day !== prevDay;

            const isFirstInGroup =
              !prev ||
              showDayDivider ||
              prev.senderId !== msg.senderId ||
              new Date(msg.createdAt).getTime() - new Date(prev.createdAt).getTime() > 5 * 60_000;

            const isLastInGroup =
              !next ||
              new Date(next.createdAt).toDateString() !== day ||
              next.senderId !== msg.senderId ||
              new Date(next.createdAt).getTime() - new Date(msg.createdAt).getTime() > 5 * 60_000;

            return (
              <React.Fragment key={msg.id}>
                {showDayDivider && (
                  <div className="my-5 flex items-center justify-center">
                    <span className="px-3 py-1 rounded-full text-[11px] font-medium text-neutral-500 dark:text-neutral-400 bg-neutral-100/80 dark:bg-neutral-900/80">
                      {formatDayLabel(msg.createdAt)}
                    </span>
                  </div>
                )}

                <MessageBubble
                  message={msg}
                  isOwn={msg.senderId === me.id}
                  isFirstInGroup={isFirstInGroup}
                  isLastInGroup={isLastInGroup}
                  showSeen={msg.id === lastOwnSeenId}
                  partner={partner}
                  currentUserId={me.id}
                  theme={theme}
                  decryptedMediaUrl={mediaUrls[msg.id]}
                  highlight={highlightId === msg.id}
                  onReply={(m) => {
                    setEditingMessage(null);
                    setReplyingTo(m);
                  }}
                  onReact={(m, emoji) => void handleReact(m, emoji)}
                  onEdit={(m) => {
                    setReplyingTo(null);
                    setEditingMessage(m);
                  }}
                  onUnsend={(m) => void handleUnsend(m)}
                  onOpenImage={(url, caption) => setLightbox({ url, caption })}
                  onJumpToReply={handleJumpToReply}
                />
              </React.Fragment>
            );
          })}

          {/* Typing Indicator */}
          {partnerTyping && (
            <div className="flex items-end gap-2 mt-3 animate-pop-in">
              <Avatar
                name={partner?.displayName || 'N'}
                src={partner?.avatarUrl}
                size="sm"
                className="!w-7 !h-7"
              />
              <div className="px-4 py-3 rounded-[22px] bg-neutral-100 dark:bg-[#262626] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-neutral-400 animate-typing-dot" />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-neutral-400 animate-typing-dot"
                  style={{ animationDelay: '0.18s' }}
                />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-neutral-400 animate-typing-dot"
                  style={{ animationDelay: '0.36s' }}
                />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} className="h-2" />
        </div>

        {/* Sticky Composer */}
        <MessageComposer
          replyingTo={replyingTo}
          editingMessage={editingMessage}
          partner={partner}
          currentUserId={me.id}
          theme={theme}
          onCancelContext={() => {
            setReplyingTo(null);
            setEditingMessage(null);
          }}
          onSendText={handleSendText}
          onSendHeart={handleSendHeart}
          onSendImage={handleSendImage}
          onSendAudio={handleSendAudio}
          onTyping={handleTyping}
        />

        {/* Toast notification */}
        {toast && (
          <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-black text-xs font-medium shadow-xl animate-pop-in">
            {toast}
          </div>
        )}
      </main>

      {/* Info & Privacy Drawer */}
      {showInfo && (
        <>
          <div
            className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setShowInfo(false)}
          />
          <InfoDrawer
            me={me}
            partner={partner}
            partnerOnline={partnerOnline}
            themeId={themeId}
            fingerprint={fingerprint || (previewMode ? 'DEMO · MODE · PREVIEW' : '')}
            autoLockMinutes={autoLockMinutes}
            mediaMessages={messages}
            mediaUrls={mediaUrls}
            onSelectTheme={setThemeId}
            onChangeAutoLock={setAutoLockMinutes}
            onUpdateProfile={handleUpdateProfile}
            onOpenImage={(url, caption) => setLightbox({ url, caption })}
            onLockNow={handleLockNow}
            onSignOut={() => void handleSignOut()}
            onClose={() => setShowInfo(false)}
          />
        </>
      )}

      {/* Lightbox */}
      {lightbox && (
        <ImageLightbox
          src={lightbox.url}
          caption={lightbox.caption}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
};
