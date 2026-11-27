/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Image as ImageIcon,
  Mic,
  MicOff,
  Palette,
  Paperclip,
  Phone,
  PhoneOff,
  Reply,
  RotateCcw,
  Search,
  SendHorizontal,
  Square,
  Video,
  Volume2,
  X,
} from 'lucide-react';

type ChatMode = 'text' | 'data';
type MessageSender = 'me' | 'them';

interface ReplyQuote {
  id: string;
  senderName: string;
  text: string;
}

interface ReactionEntry {
  count: number;
  byMe: boolean;
}

interface ChatMessage {
  id: string;
  sender: MessageSender;
  text: string;
  mode: ChatMode;
  timestamp: string;
  read?: boolean;
  replyTo?: ReplyQuote;
  imageUrl?: string;
  fileName?: string;
  reactions?: Record<string, ReactionEntry>;
}

const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏'] as const;

const DEFAULT_WALLPAPER_URL = '/assets/aistudio/image_e05992d2.png';
const WALLPAPER_STORAGE_KEY = 'aizer_react_wallpaper';

type WallpaperConfig =
  | { type: 'preset'; id: string }
  | { type: 'gallery'; dataUrl: string };

interface WallpaperPreset {
  id: string;
  label: string;
  isDefault?: boolean;
  style: React.CSSProperties;
  swatchStyle: React.CSSProperties;
}

const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'default',
    label: 'Aizer Doodle',
    isDefault: true,
    style: {
      backgroundColor: '#0E2346',
      backgroundImage: `url('${DEFAULT_WALLPAPER_URL}')`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
    },
    swatchStyle: {
      backgroundColor: '#0E2346',
      backgroundImage: `url('${DEFAULT_WALLPAPER_URL}')`,
      backgroundSize: '130%',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
    },
  },
  {
    id: 'grid',
    label: 'Midnight Grid',
    style: {
      backgroundColor: '#0B141A',
      backgroundImage:
        'linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)',
      backgroundSize: '24px 24px',
    },
    swatchStyle: {
      backgroundColor: '#0B141A',
      backgroundImage:
        'linear-gradient(rgba(255,255,255,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.09) 1px, transparent 1px)',
      backgroundSize: '14px 14px',
    },
  },
  {
    id: 'diamonds',
    label: 'Soft Diamonds',
    style: {
      backgroundColor: '#0D1821',
      backgroundImage:
        'repeating-linear-gradient(45deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 16px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 16px)',
    },
    swatchStyle: {
      backgroundColor: '#0D1821',
      backgroundImage:
        'repeating-linear-gradient(45deg, rgba(255,255,255,0.09) 0px, rgba(255,255,255,0.09) 1px, transparent 1px, transparent 10px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.09) 0px, rgba(255,255,255,0.09) 1px, transparent 1px, transparent 10px)',
    },
  },
  {
    id: 'dots',
    label: 'Dot Matrix',
    style: {
      backgroundColor: '#0B131A',
      backgroundImage: 'radial-gradient(rgba(255,255,255,0.085) 1.2px, transparent 1.2px)',
      backgroundSize: '18px 18px',
    },
    swatchStyle: {
      backgroundColor: '#0B131A',
      backgroundImage: 'radial-gradient(rgba(255,255,255,0.18) 1.2px, transparent 1.2px)',
      backgroundSize: '10px 10px',
    },
  },
  {
    id: 'rings',
    label: 'Geo Waves',
    style: {
      backgroundColor: '#0F1A24',
      backgroundImage:
        'repeating-radial-gradient(circle at 0 0, rgba(42,127,255,0.06) 0, rgba(42,127,255,0.06) 1px, transparent 1px, transparent 22px)',
    },
    swatchStyle: {
      backgroundColor: '#0F1A24',
      backgroundImage:
        'repeating-radial-gradient(circle at 0 0, rgba(42,127,255,0.16) 0, rgba(42,127,255,0.16) 1px, transparent 1px, transparent 12px)',
    },
  },
  {
    id: 'clean',
    label: 'Clean Slate',
    style: {
      backgroundColor: '#0C1317',
      backgroundImage: 'none',
    },
    swatchStyle: {
      backgroundColor: '#111B21',
      backgroundImage: 'none',
    },
  },
];

function readStoredWallpaper(): WallpaperConfig {
  try {
    const raw = localStorage.getItem(WALLPAPER_STORAGE_KEY);
    if (!raw) return { type: 'preset', id: 'default' };
    const parsed = JSON.parse(raw) as WallpaperConfig;
    if (parsed && (parsed.type === 'preset' || parsed.type === 'gallery')) {
      return parsed;
    }
  } catch {
    // Fallback to default
  }
  return { type: 'preset', id: 'default' };
}

function compressWallpaperImage(file: File, maxDim = 1280, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to decode image'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-1',
    sender: 'them',
    text: 'Hey! Did you get a chance to check the new layout?',
    mode: 'data',
    timestamp: '5:01 PM',
  },
  {
    id: 'msg-2',
    sender: 'me',
    text: 'Yes, just sent the updated assets over Data mode.',
    mode: 'data',
    timestamp: '5:02 PM',
    read: true,
  },
  {
    id: 'msg-3',
    sender: 'me',
    text: 'Switched to Text mode now—this stays green even if mode changes later.',
    mode: 'text',
    timestamp: '5:04 PM',
    read: true,
  },
  {
    id: 'msg-4',
    sender: 'them',
    text: 'Super clean! My bubbles stay light blue and easy to follow.',
    mode: 'data',
    timestamp: '5:06 PM',
    replyTo: {
      id: 'msg-3',
      senderName: 'You',
      text: 'Switched to Text mode now—this stays green even if mode changes later.',
    },
  },
];

function formatCurrentTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function readStoredMode(): ChatMode {
  try {
    return localStorage.getItem('textMode') === 'true' ? 'text' : 'data';
  } catch {
    return 'data';
  }
}

function DoubleTickIcon({ read }: { read?: boolean }) {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 16 11"
      fill="none"
      aria-label={read ? 'Seen' : 'Delivered'}
      className="shrink-0 text-white"
    >
      <path
        d="M11.071 1.429L4.786 8.357L1.929 5.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.5 1.429L8.214 8.357L6.7 6.843"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [draft, setDraft] = useState('');
  const [sendMode, setSendMode] = useState<ChatMode>(() => readStoredMode());
  const [avatarError, setAvatarError] = useState(false);

  const [callMenuOpen, setCallMenuOpen] = useState(false);
  const [activeCall, setActiveCall] = useState<'voice' | 'video' | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);
  const [callMuted, setCallMuted] = useState(false);
  const [callSpeaker, setCallSpeaker] = useState(true);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMatchPos, setActiveMatchPos] = useState(0);

  const [attachOpen, setAttachOpen] = useState(false);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [backNotice, setBackNotice] = useState(false);
  const [reactionPickerMsgId, setReactionPickerMsgId] = useState<string | null>(null);
  const [viewerImage, setViewerImage] = useState<ChatMessage | null>(null);
  const [pendingPasteImage, setPendingPasteImage] = useState<{
    url: string;
    fileName: string;
    fileSize: string;
    caption: string;
  } | null>(null);

  const [wallpaper, setWallpaper] = useState<WallpaperConfig>(() => readStoredWallpaper());
  const [wallpaperModalOpen, setWallpaperModalOpen] = useState(false);
  const [pendingNewMessages, setPendingNewMessages] = useState(0);

  const messagesContainerRef = useRef<HTMLElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const prevMessagesCountRef = useRef<number>(INITIAL_MESSAGES.length);
  const isNearBottomRef = useRef<boolean>(true);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const callDropdownRef = useRef<HTMLDivElement | null>(null);
  const attachMenuRef = useRef<HTMLDivElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const wallpaperGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const reactionPickerRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const pressStartRef = useRef<{ x: number; y: number } | null>(null);

  // Sync Text/Data send mode controlled from Home Page via localStorage
  useEffect(() => {
    const syncMode = () => setSendMode(readStoredMode());
    window.addEventListener('storage', syncMode);
    window.addEventListener('focus', syncMode);
    return () => {
      window.removeEventListener('storage', syncMode);
      window.removeEventListener('focus', syncMode);
    };
  }, []);

  const handleMessagesScroll = () => {
    const container = messagesContainerRef.current;
    if (!container) return;
    const distance = container.scrollHeight - container.scrollTop - container.clientHeight;
    const nearBottom = distance <= 80;
    isNearBottomRef.current = nearBottom;
    if (nearBottom) {
      setPendingNewMessages(0);
    }
  };

  const scrollToLatestMessages = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    isNearBottomRef.current = true;
    setPendingNewMessages(0);
  };

  // Scroll to bottom only when near bottom or sending own message; otherwise show New Messages FAB
  useEffect(() => {
    const prevCount = prevMessagesCountRef.current;
    const addedCount = messages.length - prevCount;
    prevMessagesCountRef.current = messages.length;

    if (addedCount <= 0) return;

    const latest = messages[messages.length - 1];
    if (latest?.sender === 'me' || isNearBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setPendingNewMessages(0);
    } else {
      setPendingNewMessages((prev) => prev + addedCount);
    }
  }, [messages]);

  // Auto-resize expanding message textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = '42px';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [draft]);

  // Close header call dropdown, attachment menu & reaction picker on outside click / Escape
  useEffect(() => {
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (callDropdownRef.current && !callDropdownRef.current.contains(target)) {
        setCallMenuOpen(false);
      }
      if (attachMenuRef.current && !attachMenuRef.current.contains(target)) {
        setAttachOpen(false);
      }
      if (reactionPickerRef.current && !reactionPickerRef.current.contains(target)) {
        setReactionPickerMsgId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setReactionPickerMsgId(null);
        setCallMenuOpen(false);
        setAttachOpen(false);
        setViewerImage(null);
        setPendingPasteImage(null);
        setWallpaperModalOpen(false);
      }
    };
    const handleWindowPaste = (event: ClipboardEvent) => {
      if (document.activeElement === textareaRef.current) return;
      const items = event.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item?.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            event.preventDefault();
            openPastedImagePreview(blob);
          }
          break;
        }
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('paste', handleWindowPaste);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('paste', handleWindowPaste);
    };
  }, []);

  // Active call timer
  useEffect(() => {
    if (!activeCall) {
      setCallSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeCall]);

  const searchMatches = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return [];
    return messages
      .filter((msg) => msg.text.toLowerCase().includes(query) || msg.fileName?.toLowerCase().includes(query))
      .map((msg) => msg.id);
  }, [messages, searchQuery]);

  useEffect(() => {
    setActiveMatchPos(0);
  }, [searchQuery]);

  useEffect(() => {
    if (searchMatches.length === 0) return;
    const matchId = searchMatches[activeMatchPos % searchMatches.length];
    const targetEl = messageRefs.current[matchId];
    targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeMatchPos, searchMatches]);

  const handleBack = () => {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    setBackNotice(true);
    window.setTimeout(() => setBackNotice(false), 1800);
  };

  const handleSendMessage = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;

    const currentMode = readStoredMode();
    setSendMode(currentMode);

    const newMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'me',
      text: trimmed,
      mode: currentMode,
      timestamp: formatCurrentTime(),
      read: false,
      ...(replyingTo
        ? {
            replyTo: {
              id: replyingTo.id,
              senderName: replyingTo.sender === 'me' ? 'You' : 'Yaw',
              text: replyingTo.text || replyingTo.fileName || 'Photo',
            },
          }
        : {}),
    };

    setMessages((prev) => [...prev, newMessage]);
    setDraft('');
    setReplyingTo(null);
    textareaRef.current?.focus();
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleVoiceAction = () => {
    if (isRecording) {
      const currentMode = readStoredMode();
      setSendMode(currentMode);
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}`,
          sender: 'me',
          text: 'Voice message (0:04)',
          mode: currentMode,
          timestamp: formatCurrentTime(),
          read: false,
        },
      ]);
      setIsRecording(false);
    } else {
      setIsRecording(true);
    }
  };

  const openPastedImagePreview = (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    const kb = Math.max(1, Math.round(file.size / 1024));
    setPendingPasteImage({
      url: objectUrl,
      fileName: file.name || `pasted-image-${Date.now()}.png`,
      fileSize: kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`,
      caption: '',
    });
  };

  const handleComposerPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item?.type.startsWith('image/')) {
        const blob = item.getAsFile();
        if (blob) {
          e.preventDefault();
          openPastedImagePreview(blob);
          return;
        }
      }
    }
  };

  const handleSendPendingImage = () => {
    if (!pendingPasteImage) return;
    const currentMode = readStoredMode();
    setSendMode(currentMode);
    setMessages((prev) => [
      ...prev,
      {
        id: `msg-${Date.now()}`,
        sender: 'me',
        text: pendingPasteImage.caption.trim() || pendingPasteImage.fileName,
        imageUrl: pendingPasteImage.url,
        mode: currentMode,
        timestamp: formatCurrentTime(),
        read: false,
      },
    ]);
    setPendingPasteImage(null);
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>, kind: 'image' | 'file') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const currentMode = readStoredMode();
    setSendMode(currentMode);

    if (kind === 'image') {
      openPastedImagePreview(file);
      e.target.value = '';
      setAttachOpen(false);
      return;
    } else {
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}`,
          sender: 'me',
          text: `Shared file: ${file.name}`,
          fileName: file.name,
          mode: currentMode,
          timestamp: formatCurrentTime(),
          read: false,
        },
      ]);
    }

    e.target.value = '';
    setAttachOpen(false);
  };

  const scrollToMessage = (id: string) => {
    const el = messageRefs.current[id];
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const toggleReaction = (messageId: string, emoji: string) => {
    setMessages((prev) =>
      prev.map((msg) => {
        if (msg.id !== messageId) return msg;
        const current = { ...(msg.reactions || {}) };
        const existing = current[emoji];
        if (existing?.byMe) {
          if (existing.count <= 1) {
            delete current[emoji];
          } else {
            current[emoji] = { count: existing.count - 1, byMe: false };
          }
        } else {
          current[emoji] = {
            count: (existing?.count || 0) + 1,
            byMe: true,
          };
        }
        return { ...msg, reactions: current };
      })
    );
    setReactionPickerMsgId(null);
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressStartRef.current = null;
  };

  const handleBubblePointerDown = (e: React.PointerEvent<HTMLDivElement>, messageId: string) => {
    if (e.button === 2) return;
    if ((e.target as HTMLElement).closest('button')) return;
    clearLongPress();
    pressStartRef.current = { x: e.clientX, y: e.clientY };
    longPressTimerRef.current = window.setTimeout(() => {
      setReactionPickerMsgId(messageId);
      pressStartRef.current = null;
      longPressTimerRef.current = null;
    }, 450);
  };

  const handleBubblePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pressStartRef.current) return;
    const dx = Math.abs(e.clientX - pressStartRef.current.x);
    const dy = Math.abs(e.clientY - pressStartRef.current.y);
    if (dx > 8 || dy > 8) {
      clearLongPress();
    }
  };

  const updateWallpaper = (next: WallpaperConfig) => {
    setWallpaper(next);
    try {
      localStorage.setItem(WALLPAPER_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleWallpaperFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const dataUrl = await compressWallpaperImage(file, 1280, 0.8);
      updateWallpaper({ type: 'gallery', dataUrl });
      setWallpaperModalOpen(false);
    } catch {
      // Ignore load error
    }
  };

  const activeWallpaperPreset =
    wallpaper.type === 'preset'
      ? WALLPAPER_PRESETS.find((p) => p.id === wallpaper.id) || WALLPAPER_PRESETS[0]
      : null;

  const wallpaperBgStyle: React.CSSProperties =
    wallpaper.type === 'gallery'
      ? {
          backgroundColor: '#0B141A',
          backgroundImage: `url("${wallpaper.dataUrl}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        }
      : activeWallpaperPreset!.style;

  const isDefaultWallpaperActive =
    wallpaper.type === 'preset' && Boolean(activeWallpaperPreset?.isDefault);

  const formattedTimer = `${String(Math.floor(callSeconds / 60)).padStart(2, '0')}:${String(
    callSeconds % 60
  ).padStart(2, '0')}`;

  const activeMatchId =
    searchMatches.length > 0 ? searchMatches[activeMatchPos % searchMatches.length] : null;

  return (
    <div className="h-dvh w-full bg-[#070C10] flex justify-center overflow-hidden">
      <div className="w-full max-w-3xl h-full flex flex-col bg-[#0C1317] md:border-x md:border-white/[0.08] shadow-2xl relative">
        {/* CHAT HEADER — Clean layout without Data/Text pill */}
        <header className="h-16 shrink-0 flex items-center gap-2.5 px-3 bg-[#141C23]/90 backdrop-blur-xl border-b border-white/[0.09] relative z-20">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Back"
            className="w-10 h-10 shrink-0 rounded-full bg-white/[0.08] hover:bg-white/[0.14] active:scale-95 text-white flex items-center justify-center transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A7FFF]"
          >
            <ArrowLeft className="w-[19px] h-[19px]" />
          </button>

          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            aria-label="Contact info"
            className={`w-[42px] h-[42px] shrink-0 rounded-full overflow-hidden border-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A7FFF] ${
              sendMode === 'text' ? 'border-[#25D366]' : 'border-[#007AFF]'
            }`}
          >
            {!avatarError ? (
              <img
                src="/images/profile.jpg"
                alt="Yaw"
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="w-full h-full flex items-center justify-center bg-[#2A7FFF] text-white text-sm font-bold">
                Y
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="flex-1 min-w-0 flex flex-col justify-center gap-[1px] text-left cursor-pointer focus-visible:outline-none"
          >
            <span className="text-[16px] font-bold leading-[1.2] text-white truncate">Yaw</span>
            <span
              className={`text-[11.5px] leading-[1.2] truncate ${
                sendMode === 'text' ? 'text-[#25D366]' : 'text-[#3B9BFF]'
              }`}
            >
              Online
            </span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Search messages"
              aria-expanded={searchOpen}
              className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.14] active:scale-95 text-white flex items-center justify-center transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A7FFF]"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>

            <div className="relative inline-flex items-center" ref={callDropdownRef}>
              <button
                type="button"
                onClick={() => setCallMenuOpen((prev) => !prev)}
                aria-label="Call options"
                aria-haspopup="menu"
                aria-expanded={callMenuOpen}
                className="h-10 px-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] active:scale-95 text-white flex items-center gap-1 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A7FFF]"
              >
                <Phone className="w-[17px] h-[17px]" />
                <ChevronDown className="w-3 h-3 opacity-80" />
              </button>

              {callMenuOpen && (
                <div
                  role="menu"
                  className="absolute top-[calc(100%+8px)] right-0 min-w-[158px] p-1.5 rounded-[14px] bg-[#11191E] border border-white/[0.09] shadow-[0_14px_36px_rgba(0,0,0,0.45)] flex flex-col gap-0.5 z-50"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setCallMenuOpen(false);
                      setActiveCall('voice');
                    }}
                    className="w-full h-10 px-3 rounded-[10px] text-[13.5px] font-semibold text-white hover:bg-white/[0.09] flex items-center gap-2.5 text-left transition cursor-pointer whitespace-nowrap"
                  >
                    <Phone className="w-4 h-4 text-[#25D366]" />
                    <span>Voice Call</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setCallMenuOpen(false);
                      setActiveCall('video');
                    }}
                    className="w-full h-10 px-3 rounded-[10px] text-[13.5px] font-semibold text-white hover:bg-white/[0.09] flex items-center gap-2.5 text-left transition cursor-pointer whitespace-nowrap"
                  >
                    <Video className="w-4 h-4 text-[#2A7FFF]" />
                    <span>Video Call</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* BACK FEEDBACK NOTICE (when opened standalone with no history) */}
        {backNotice && (
          <div className="bg-[#141C23] border-b border-white/[0.08] px-4 py-1.5 text-center text-xs text-[#8E9BA3]">
            Viewing standalone chat screen
          </div>
        )}

        {/* COLLAPSIBLE SEARCH BAR */}
        {searchOpen && (
          <div className="shrink-0 flex items-center gap-2 px-3 py-2 bg-[#141C23]/95 border-b border-white/[0.09] z-10">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search messages..."
              autoFocus
              className="flex-1 min-w-0 h-10 px-3.5 rounded-full bg-[#11191E] border border-white/[0.09] text-sm text-white placeholder:text-[#8E9BA3] outline-none focus:border-[#2A7FFF]"
            />
            <span className="min-w-[40px] text-center text-[11px] text-[#8E9BA3] tabular-nums">
              {searchMatches.length === 0
                ? '0/0'
                : `${(activeMatchPos % searchMatches.length) + 1}/${searchMatches.length}`}
            </span>
            <button
              type="button"
              aria-label="Previous match"
              disabled={searchMatches.length === 0}
              onClick={() =>
                setActiveMatchPos((prev) =>
                  prev === 0 ? Math.max(0, searchMatches.length - 1) : prev - 1
                )
              }
              className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-40 text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next match"
              disabled={searchMatches.length === 0}
              onClick={() => setActiveMatchPos((prev) => prev + 1)}
              className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-40 text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Close search"
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery('');
              }}
              className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* SCROLLABLE MESSAGES STAGE + STATIONARY WALLPAPER */}
        <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden bg-[#0C1317]">
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 z-0 transition-transform duration-300 ${
              isDefaultWallpaperActive ? 'scale-[1.22]' : 'scale-100'
            }`}
            style={wallpaperBgStyle}
          />
          <main
            ref={messagesContainerRef}
            onScroll={handleMessagesScroll}
            className="relative z-10 flex-1 overflow-y-auto no-scrollbar p-[15px] flex flex-col gap-[4px] bg-transparent"
          >
            <div className="self-center my-2 text-[11px] font-medium text-[#8E9BA3]">Today</div>

          {messages.map((msg) => {
            const isMe = msg.sender === 'me';
            const isActiveMatch = activeMatchId === msg.id;
            const isSearchMatch = searchMatches.includes(msg.id);

            const bubbleColorClasses = !isMe
              ? 'bg-[#2A7FFF] text-white rounded-bl-[4px] ml-[5px] shadow-[0_3px_12px_rgba(42,127,255,0.26)]'
              : msg.mode === 'text'
              ? 'bg-[#005C4B] text-white rounded-br-[4px] mr-[5px] shadow-[0_3px_12px_rgba(0,92,75,0.30)]'
              : 'bg-[#134E9E] text-white rounded-br-[4px] mr-[5px] shadow-[0_3px_12px_rgba(19,78,158,0.32)]';

            const tailColor = !isMe ? '#2A7FFF' : msg.mode === 'text' ? '#005C4B' : '#134E9E';
            const hasMediaAttachment = Boolean(msg.imageUrl || msg.fileName);

            return (
              <div
                key={msg.id}
                ref={(el) => {
                  messageRefs.current[msg.id] = el;
                }}
                className={`group flex items-end gap-1.5 ${isMe ? 'justify-end' : 'justify-start'}`}
              >
                {isMe && (
                  <button
                    type="button"
                    onClick={() => setReplyingTo(msg)}
                    aria-label="Reply to message"
                    className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 w-7 h-7 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-[#8E9BA3] hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
                  >
                    <Reply className="w-3.5 h-3.5" />
                  </button>
                )}

                <div
                  onPointerDown={(e) => handleBubblePointerDown(e, msg.id)}
                  onPointerMove={handleBubblePointerMove}
                  onPointerUp={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setReactionPickerMsgId(msg.id);
                  }}
                  className={`relative w-fit max-w-[75%] px-[8px] py-[6px] rounded-[18px] text-[14px] leading-[1.35] break-words select-none transition-transform duration-150 ${bubbleColorClasses} ${
                    isActiveMatch
                      ? 'ring-2 ring-white scale-[1.01]'
                      : isSearchMatch
                      ? 'ring-1 ring-white/50'
                      : ''
                  }`}
                >
                  {/* Corner emoji reaction picker triggered on long-press */}
                  {reactionPickerMsgId === msg.id && (
                    <div
                      ref={reactionPickerRef}
                      role="toolbar"
                      aria-label="Emoji reactions"
                      onPointerDown={(e) => e.stopPropagation()}
                      className={`absolute -top-[42px] ${
                        isMe ? 'right-0' : 'left-0'
                      } z-30 flex items-center gap-0.5 px-1.5 py-1 rounded-full bg-[#141C23]/95 border border-white/15 shadow-[0_10px_28px_rgba(0,0,0,0.45)] backdrop-blur-md`}
                    >
                      {REACTION_EMOJIS.map((emoji) => {
                        const isSelected = Boolean(msg.reactions?.[emoji]?.byMe);
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleReaction(msg.id, emoji);
                            }}
                            aria-label={`React with ${emoji}`}
                            className={`w-[30px] h-[30px] rounded-full text-[17px] flex items-center justify-center transition-transform hover:scale-115 active:scale-125 cursor-pointer ${
                              isSelected ? 'bg-[#2A7FFF]/35' : 'hover:bg-white/10'
                            }`}
                          >
                            {emoji}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Small corner tail */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-0 w-[9px] h-[11px] ${
                      isMe ? '-right-[5px]' : '-left-[5px]'
                    }`}
                    style={{
                      backgroundColor: tailColor,
                      clipPath: isMe
                        ? 'polygon(0 0, 0 100%, 100% 100%)'
                        : 'polygon(100% 0, 100% 100%, 0 100%)',
                    }}
                  />

                  {msg.replyTo && (
                    <button
                      type="button"
                      onClick={() => scrollToMessage(msg.replyTo!.id)}
                      className="w-full text-left flex flex-col gap-0.5 px-2 py-1 mb-1 rounded-[10px] bg-black/20 border border-white/15 cursor-pointer"
                    >
                      <span className="text-[10px] font-semibold text-white">
                        {msg.replyTo.senderName}
                      </span>
                      <span className="text-[11px] text-white/85 truncate">{msg.replyTo.text}</span>
                    </button>
                  )}

                  {msg.imageUrl && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setViewerImage(msg);
                      }}
                      aria-label="Open attached image"
                      className="block p-0 border-0 bg-transparent rounded-[12px] mb-1 overflow-hidden cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <img
                        src={msg.imageUrl}
                        alt={msg.text}
                        className="block max-w-[220px] w-full rounded-[12px] object-cover"
                      />
                    </button>
                  )}

                  {msg.fileName && (
                    <div className="flex items-center gap-2 py-0.5">
                      <FileText className="w-4 h-4 shrink-0 text-white" />
                      <span className="text-[13px] font-medium truncate">{msg.fileName}</span>
                    </div>
                  )}

                  {hasMediaAttachment ? (
                    <div className="mt-[2px] flex items-center justify-end gap-[3px] leading-none">
                      <span className="inline-flex items-center text-[10px] leading-none text-white/70 tabular-nums whitespace-nowrap">
                        {msg.timestamp}
                      </span>
                      {isMe && <DoubleTickIcon read={msg.read} />}
                    </div>
                  ) : (
                    <div>
                      <span className="whitespace-pre-wrap">{msg.text}</span>
                      <span className="inline-flex items-center gap-[3px] ml-[4px] align-middle leading-none whitespace-nowrap">
                        <span className="inline-flex items-center text-[10px] leading-none text-white/70 tabular-nums">
                          {msg.timestamp}
                        </span>
                        {isMe && <DoubleTickIcon read={msg.read} />}
                      </span>
                    </div>
                  )}

                  {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {Object.entries(msg.reactions).map(([emoji, info]) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleReaction(msg.id, emoji);
                          }}
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[12px] leading-none border cursor-pointer transition ${
                            info.byMe
                              ? 'bg-black/30 border-white/40 text-white'
                              : 'bg-black/20 border-white/20 text-white/95'
                          }`}
                        >
                          <span>{emoji}</span>
                          {info.count > 1 && <span className="text-[10px] tabular-nums">{info.count}</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {!isMe && (
                  <button
                    type="button"
                    onClick={() => setReplyingTo(msg)}
                    aria-label="Reply to message"
                    className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 w-7 h-7 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-[#8E9BA3] hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
                  >
                    <Reply className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
            <div ref={messagesEndRef} />
          </main>

          {pendingNewMessages > 0 && (
            <button
              type="button"
              onClick={scrollToLatestMessages}
              aria-label="Scroll to new messages"
              className="absolute right-3.5 bottom-3.5 z-20 inline-flex items-center gap-1.5 h-[38px] pl-2.5 pr-3.5 rounded-full bg-[#141C23]/95 backdrop-blur-md border border-white/15 text-white text-[12.5px] font-semibold shadow-[0_8px_24px_rgba(0,0,0,0.42)] hover:bg-[#1C2731] active:scale-95 transition cursor-pointer"
            >
              <span
                className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold leading-5 text-center tabular-nums ${
                  sendMode === 'text' ? 'bg-[#25D366] text-[#07131A]' : 'bg-[#2A7FFF] text-white'
                }`}
              >
                {pendingNewMessages > 99 ? '99+' : pendingNewMessages}
              </span>
              <span className="whitespace-nowrap">New Messages</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-90" />
            </button>
          )}
        </div>

        {/* REPLY PREVIEW BAR */}
        {replyingTo && (
          <div className="shrink-0 flex items-center justify-between gap-2.5 px-3 py-2 bg-[#11191E] border-t border-white/[0.09]">
            <div className="min-w-0 flex-1 flex flex-col gap-0.5 pl-2">
              <span className="text-[11px] font-bold text-[#2A7FFF]">
                Replying to {replyingTo.sender === 'me' ? 'You' : 'Yaw'}
              </span>
              <span className="text-[12px] text-[#8E9BA3] truncate">
                {replyingTo.text || replyingTo.fileName}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setReplyingTo(null)}
              aria-label="Cancel reply"
              className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* INPUT BAR */}
        <div className="shrink-0 min-h-[65px] px-2.5 py-[9px] bg-[#141C23]/85 backdrop-blur-xl border-t border-white/[0.09] flex items-end gap-2 relative z-20">
          <div className="relative" ref={attachMenuRef}>
            <button
              type="button"
              onClick={() => setAttachOpen((prev) => !prev)}
              aria-label="Attachments"
              aria-expanded={attachOpen}
              className="w-[42px] h-[42px] shrink-0 rounded-full bg-white/[0.08] hover:bg-white/[0.14] active:scale-90 text-white flex items-center justify-center transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A7FFF]"
            >
              <Paperclip className="w-[18px] h-[18px]" />
            </button>

            {attachOpen && (
              <div className="absolute left-0 bottom-[54px] w-44 p-2 rounded-[18px] bg-[#11191E] border border-white/[0.09] shadow-[0_12px_38px_rgba(0,0,0,0.45)] flex flex-col gap-1 z-30">
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="w-full px-3.5 py-2.5 rounded-xl text-left text-sm text-white hover:bg-white/[0.08] flex items-center gap-2.5 cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4 text-[#2A7FFF]" />
                  <span>Gallery</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full px-3.5 py-2.5 rounded-xl text-left text-sm text-white hover:bg-white/[0.08] flex items-center gap-2.5 cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-[#25D366]" />
                  <span>File</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttachOpen(false);
                    setWallpaperModalOpen(true);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl text-left text-sm text-white hover:bg-white/[0.08] flex items-center gap-2.5 cursor-pointer"
                >
                  <Palette className="w-4 h-4 text-[#A78BFA]" />
                  <span>Wallpaper</span>
                </button>
              </div>
            )}
          </div>

          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => handleFilePicked(e, 'image')}
            className="hidden"
          />
          <input
            ref={fileInputRef}
            type="file"
            onChange={(e) => handleFilePicked(e, 'file')}
            className="hidden"
          />
          <input
            ref={wallpaperGalleryInputRef}
            type="file"
            accept="image/*"
            onChange={handleWallpaperFilePicked}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            aria-label="Camera or photo"
            className="w-[42px] h-[42px] shrink-0 rounded-full bg-white/[0.08] hover:bg-white/[0.14] active:scale-90 text-white flex items-center justify-center transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A7FFF]"
          >
            <Camera className="w-[18px] h-[18px]" />
          </button>

          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleComposerKeyDown}
            onPaste={handleComposerPaste}
            placeholder={isRecording ? 'Recording voice note...' : 'Message...'}
            rows={1}
            aria-label="Message input"
            className="flex-1 min-w-0 min-h-[42px] max-h-[160px] px-3.5 py-2.5 rounded-[22px] bg-[#11191E] border border-white/[0.09] text-white text-[15px] leading-[1.4] placeholder:text-[#8E9BA3] resize-none overflow-y-auto no-scrollbar outline-none focus:border-[#2A7FFF]"
          />

          {draft.trim().length > 0 ? (
            <button
              type="button"
              onClick={handleSendMessage}
              aria-label="Send message"
              className={`w-[44px] h-[44px] shrink-0 rounded-full text-white flex items-center justify-center active:scale-90 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                sendMode === 'text'
                  ? 'bg-[#005C4B] shadow-[0_0_16px_rgba(0,92,75,0.42)]'
                  : 'bg-[#134E9E] shadow-[0_0_16px_rgba(19,78,158,0.44)]'
              }`}
            >
              <SendHorizontal className="w-[19px] h-[19px]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleVoiceAction}
              aria-label={isRecording ? 'Stop and send voice note' : 'Record voice message'}
              className={`w-[44px] h-[44px] shrink-0 rounded-full text-white flex items-center justify-center active:scale-90 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                isRecording
                  ? 'bg-red-500 shadow-[0_0_16px_rgba(239,68,68,0.5)]'
                  : sendMode === 'text'
                  ? 'bg-[#005C4B] shadow-[0_0_16px_rgba(0,92,75,0.42)]'
                  : 'bg-[#134E9E] shadow-[0_0_16px_rgba(19,78,158,0.44)]'
              }`}
            >
              {isRecording ? (
                <Square className="w-4 h-4 fill-current" />
              ) : (
                <Mic className="w-[19px] h-[19px]" />
              )}
            </button>
          )}
        </div>

        {/* CONTACT PROFILE SHEET */}
        {profileOpen && (
          <div className="absolute inset-0 z-40 bg-[#0C1317] flex flex-col">
            <div className="h-16 px-4 flex items-center gap-3 border-b border-white/[0.09] bg-[#141C23]">
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                aria-label="Close contact info"
                className="w-10 h-10 rounded-full bg-white/[0.08] text-white flex items-center justify-center cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <strong className="text-[16px] font-semibold text-white">Contact info</strong>
            </div>
            <div className="flex flex-col items-center text-center px-6 py-8 gap-2">
              <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-[#2A7FFF]">
                {!avatarError ? (
                  <img
                    src="/images/profile.jpg"
                    alt="Yaw"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="w-full h-full flex items-center justify-center bg-[#2A7FFF] text-white text-2xl font-bold">
                    Y
                  </span>
                )}
              </div>
              <h2 className="text-xl font-bold text-white mt-2">Yaw</h2>
              <p className="text-xs text-[#25D366]">Online</p>
              <p className="text-xs text-[#8E9BA3] mt-2 tabular-nums">
                {messages.length} messages in conversation
              </p>
              <button
                type="button"
                onClick={() => setWallpaperModalOpen(true)}
                className="mt-5 w-full max-w-xs h-11 px-4 rounded-2xl bg-[#141C23] border border-white/[0.09] hover:bg-white/[0.08] text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <Palette className="w-4 h-4 text-[#2A7FFF]" />
                <span>Chat wallpaper</span>
              </button>
            </div>
          </div>
        )}

        {/* VOICE / VIDEO CALL OVERLAY */}
        {activeCall && (
          <div className="absolute inset-0 z-50 bg-gradient-to-b from-[#07131A] to-[#111B21] flex flex-col justify-between px-6 py-8">
            <div className="flex justify-start">
              <button
                type="button"
                onClick={() => setActiveCall(null)}
                aria-label="Minimize call"
                className="w-10 h-10 rounded-full bg-white/[0.1] text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col items-center text-center gap-2.5">
              <div className="w-28 h-28 rounded-full overflow-hidden border-2 border-[#2A7FFF]">
                {!avatarError ? (
                  <img
                    src="/images/profile.jpg"
                    alt="Yaw"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="w-full h-full flex items-center justify-center bg-[#2A7FFF] text-white text-3xl font-bold">
                    Y
                  </span>
                )}
              </div>
              <h2 className="text-2xl font-bold text-white mt-2">Yaw</h2>
              <p className="text-sm text-[#8E9BA3]">
                {activeCall === 'video' ? 'Video call' : 'Voice call'}
              </p>
              <span className="text-sm font-medium text-white tabular-nums">{formattedTimer}</span>
            </div>

            <div className="flex items-center justify-center gap-6">
              <button
                type="button"
                onClick={() => setCallMuted((prev) => !prev)}
                className={`w-16 h-16 rounded-full flex flex-col items-center justify-center gap-1 text-white cursor-pointer transition ${
                  callMuted ? 'bg-[#2A7FFF]' : 'bg-white/[0.12]'
                }`}
              >
                {callMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                <span className="text-[10px]">Mute</span>
              </button>

              <button
                type="button"
                onClick={() => setCallSpeaker((prev) => !prev)}
                className={`w-16 h-16 rounded-full flex flex-col items-center justify-center gap-1 text-white cursor-pointer transition ${
                  callSpeaker ? 'bg-[#2A7FFF]' : 'bg-white/[0.12]'
                }`}
              >
                <Volume2 className="w-5 h-5" />
                <span className="text-[10px]">Speaker</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveCall(null)}
                aria-label="End call"
                className="w-16 h-16 rounded-full bg-red-500 hover:bg-red-600 flex flex-col items-center justify-center gap-1 text-white cursor-pointer transition"
              >
                <PhoneOff className="w-5 h-5" />
                <span className="text-[10px]">End</span>
              </button>
            </div>
          </div>
        )}

        {/* IMAGE MODAL (OPENED ON CLICKING BUBBLE IMAGE) */}
        {viewerImage?.imageUrl && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Attached image preview"
            onClick={() => setViewerImage(null)}
            className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex flex-col justify-between p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="m-0 text-sm font-semibold text-white truncate">
                  {viewerImage.sender === 'me' ? 'You' : 'Yaw'}
                </p>
                <p className="m-0 text-[11px] text-white/60 tabular-nums">
                  {viewerImage.timestamp}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={viewerImage.imageUrl}
                  download={viewerImage.text || 'aizerchat-image.png'}
                  aria-label="Download image"
                  className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition"
                >
                  <Download className="w-[18px] h-[18px]" />
                </a>
                <button
                  type="button"
                  onClick={() => setViewerImage(null)}
                  aria-label="Close image modal"
                  className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 flex items-center justify-center py-4">
              <img
                src={viewerImage.imageUrl}
                alt={viewerImage.text}
                onClick={(e) => e.stopPropagation()}
                className="max-w-full max-h-[80vh] object-contain rounded-2xl shadow-2xl"
              />
            </div>

            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-center gap-3 pb-2"
            >
              <button
                type="button"
                onClick={() => {
                  const target = viewerImage;
                  setViewerImage(null);
                  setReplyingTo(target);
                }}
                className="px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
              >
                <Reply className="w-3.5 h-3.5" />
                <span>Reply</span>
              </button>
            </div>
          </div>
        )}

        {/* PASTED / SELECTED IMAGE PREVIEW MODAL */}
        {pendingPasteImage && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Send pasted image"
            onClick={() => setPendingPasteImage(null)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-[#11191E] border border-white/[0.1] p-4 shadow-2xl flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="m-0 text-sm font-semibold text-white truncate">
                    {pendingPasteImage.fileName}
                  </p>
                  <p className="m-0 text-[11px] text-[#8E9BA3] tabular-nums">
                    {pendingPasteImage.fileSize}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingPasteImage(null)}
                  aria-label="Cancel pasted image"
                  className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="w-full max-h-[50vh] rounded-2xl bg-black/30 overflow-hidden flex items-center justify-center">
                <img
                  src={pendingPasteImage.url}
                  alt={pendingPasteImage.fileName}
                  className="max-w-full max-h-[50vh] object-contain"
                />
              </div>

              <input
                type="text"
                value={pendingPasteImage.caption}
                onChange={(e) =>
                  setPendingPasteImage((prev) =>
                    prev ? { ...prev, caption: e.target.value } : null
                  )
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSendPendingImage();
                }}
                placeholder="Add a caption..."
                className="w-full h-10 px-3.5 rounded-full bg-[#0C1317] border border-white/[0.1] text-sm text-white placeholder:text-[#8E9BA3] outline-none focus:border-[#2A7FFF]"
              />

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPendingPasteImage(null)}
                  className="flex-1 h-11 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] text-white text-sm font-semibold cursor-pointer transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSendPendingImage}
                  className={`flex-1 h-11 rounded-2xl text-white text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    sendMode === 'text' ? 'bg-[#005C4B]' : 'bg-[#134E9E]'
                  }`}
                >
                  <SendHorizontal className="w-4 h-4" />
                  <span>Send</span>
                </button>
              </div>
            </div>
          </div>
        )}
        {/* WALLPAPER PICKER MODAL */}
        {wallpaperModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Chat wallpaper"
            onClick={() => setWallpaperModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl bg-[#11191E] border border-white/[0.1] p-4 shadow-2xl flex flex-col gap-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="m-0 text-[16px] font-bold text-white">Chat wallpaper</h3>
                  <p className="m-0 mt-0.5 text-[12px] text-[#8E9BA3]">
                    Choose a subtle pattern or pick from your gallery
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setWallpaperModalOpen(false)}
                  aria-label="Close wallpaper picker"
                  className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {WALLPAPER_PRESETS.map((preset) => {
                  const isSelected = wallpaper.type === 'preset' && wallpaper.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => updateWallpaper({ type: 'preset', id: preset.id })}
                      className={`p-1.5 rounded-2xl border bg-[#0C1317] flex flex-col items-center gap-1.5 cursor-pointer transition ${
                        isSelected
                          ? 'border-[#2A7FFF] ring-2 ring-[#2A7FFF]/35'
                          : 'border-white/[0.09] hover:border-white/25'
                      }`}
                    >
                      <div
                        className="w-full h-[66px] rounded-xl border border-white/[0.07]"
                        style={preset.swatchStyle}
                      />
                      <span className="text-[11.5px] font-semibold text-white truncate max-w-full">
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => wallpaperGalleryInputRef.current?.click()}
                  className="flex-1 h-11 rounded-2xl bg-[#2A7FFF] hover:bg-[#1E6CE6] text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <ImageIcon className="w-4 h-4" />
                  <span>Choose from Gallery</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateWallpaper({ type: 'preset', id: 'default' })}
                  className="h-11 px-4 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
