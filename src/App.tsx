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
  FileText,
  Image as ImageIcon,
  Mic,
  MicOff,
  Paperclip,
  Phone,
  PhoneOff,
  Reply,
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

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const callDropdownRef = useRef<HTMLDivElement | null>(null);
  const attachMenuRef = useRef<HTMLDivElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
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

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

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
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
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

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>, kind: 'image' | 'file') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const currentMode = readStoredMode();
    setSendMode(currentMode);

    if (kind === 'image') {
      const objectUrl = URL.createObjectURL(file);
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}`,
          sender: 'me',
          text: file.name,
          imageUrl: objectUrl,
          mode: currentMode,
          timestamp: formatCurrentTime(),
          read: false,
        },
      ]);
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

        {/* SCROLLABLE MESSAGES AREA */}
        <main
          className="flex-1 overflow-y-auto no-scrollbar p-[15px] flex flex-col gap-[4px] bg-[#0C1317] bg-cover bg-center"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, rgba(42,127,255,0.06), transparent 45%), radial-gradient(circle at 80% 75%, rgba(0,92,75,0.07), transparent 50%)',
          }}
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
                    <img
                      src={msg.imageUrl}
                      alt={msg.text}
                      className="block max-w-[220px] w-full rounded-[12px] mb-1 object-cover"
                    />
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
      </div>
    </div>
  );
}
