/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Download,
  Eye,
  FileText,
  Forward,
  Image as ImageIcon,
  Mic,
  MicOff,
  Palette,
  Paperclip,
  Pause,
  Pencil,
  Phone,
  PhoneOff,
  Play,
  Reply,
  RotateCcw,
  Search,
  SendHorizontal,
  Trash2,
  Video,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import {
  formatSpeedLabel,
  getNextVoiceSpeed,
  getOfflineQueueKey,
  getStoredVoiceSpeed,
  loadOfflineQueue,
  saveOfflineQueue,
  setStoredVoiceSpeed,
} from '../js/aizer-chat-shared.js';

type ChatMode = 'text' | 'data';
type MessageSender = 'me' | 'them';

interface MediaItem {
  kind: 'image' | 'video';
  url: string;
  thumbUrl?: string;
  duration?: string;
  fileName?: string;
}

interface ReplyQuote {
  id: string;
  senderName: string;
  text: string;
  mediaType?: 'image' | 'video';
  thumbUrl?: string;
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
  sentAtMs?: number;
  delivered?: boolean;
  deliveredAtMs?: number;
  read?: boolean;
  readAtMs?: number;
  deliveryStatus?: 'pending' | 'sent' | 'delivered' | 'read' | 'failed';
  replyTo?: ReplyQuote;
  imageUrl?: string;
  videoUrl?: string;
  videoThumbUrl?: string;
  videoDuration?: string;
  mediaItems?: MediaItem[];
  viewOnce?: boolean;
  viewOnceOpened?: boolean;
  fileName?: string;
  audioUrl?: string;
  audioDuration?: string;
  audioDurationSec?: number;
  audioFileSize?: string;
  edited?: boolean;
  editedAt?: string;
  forwarded?: boolean;
  reactions?: Record<string, ReactionEntry>;
}

const REACT_OFFLINE_QUEUE_KEY = getOfflineQueueKey('react_preview', 'default');
const FORWARD_TARGETS = [
  { id: 'this-chat', name: 'This chat (Alex)', subtitle: 'Current conversation' },
  { id: 'saved', name: 'Saved Notes', subtitle: 'Private self-chat' },
  { id: 'support', name: 'AizerChat Admin', subtitle: 'Official updates & help' },
];

const MAX_SINGLE_VIDEO_BYTES = 200 * 1024 * 1024;
const MAX_VIDEO_BATCH_TOTAL_BYTES = 200 * 1024 * 1024;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const TARGET_COMPRESSED_VIDEO_BYTES = 50 * 1024 * 1024;
const MAX_VIDEO_BYTES_PER_MINUTE = 15 * 1024 * 1024;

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

function formatVideoDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.max(0, Math.round(seconds));
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

const VOICE_WAVEFORM_HEIGHTS = [8, 14, 10, 20, 15, 11, 18, 22, 13, 19, 12, 21, 16, 10, 17, 20, 13, 9];
const VOICE_BAR_MIN_PX = 4;
const VOICE_BAR_MAX_PX = 24;
const VOICE_REC_BAR_COUNT = 42;

function formatVoiceFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  const kb = Math.max(1, Math.round(bytes / 1024));
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
}

function canAnalyzeAudioUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('data:') || url.startsWith('blob:')) return true;
  if (typeof window === 'undefined') return false;
  try {
    return new URL(url, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

function blobToPlayableAudioUrl(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:')) {
        resolve(reader.result);
      } else {
        resolve(URL.createObjectURL(blob));
      }
    };
    reader.onerror = () => {
      resolve(URL.createObjectURL(blob));
    };
    reader.readAsDataURL(blob);
  });
}

interface ReactVideoMeta {
  duration: string;
  durationSec: number;
  width: number;
  height: number;
  thumbUrl?: string;
}

function extractReactVideoMeta(file: File): Promise<ReactVideoMeta> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let settled = false;
    let timeoutId = 0;

    const done = (
      duration: string,
      durationSec: number,
      width: number,
      height: number,
      thumbUrl?: string
    ) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      URL.revokeObjectURL(objectUrl);
      resolve({ duration, durationSec, width, height, thumbUrl });
    };

    timeoutId = window.setTimeout(() => {
      const dur = Number.isFinite(video.duration) ? video.duration : 0;
      done(formatVideoDuration(dur), dur, video.videoWidth || 0, video.videoHeight || 0);
    }, 1800);

    video.onloadedmetadata = () => {
      const durationSec = Number.isFinite(video.duration) ? video.duration : 0;
      const duration = formatVideoDuration(durationSec);
      const rawW = video.videoWidth || 320;
      const rawH = video.videoHeight || 240;
      const seekTo = Math.min(0.15, Math.max(0, durationSec / 4));
      video.currentTime = seekTo;
      video.onseeked = () => {
        try {
          const maxDim = 320;
          const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(rawW * scale));
          canvas.height = Math.max(1, Math.round(rawH * scale));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const thumbUrl = canvas.toDataURL('image/jpeg', 0.6);
            done(duration, durationSec, rawW, rawH, thumbUrl);
            return;
          }
        } catch {
          // Ignore canvas errors
        }
        done(duration, durationSec, rawW, rawH);
      };
    };

    video.onerror = () => {
      done('0:00', 0, 0, 0);
    };
    video.src = objectUrl;
  });
}

let sharedReactAudioCtx: AudioContext | null = null;

function getReactAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    if (!sharedReactAudioCtx || sharedReactAudioCtx.state === 'closed') {
      sharedReactAudioCtx = new AudioCtx();
    }
    if (sharedReactAudioCtx.state === 'suspended') {
      sharedReactAudioCtx.resume().catch(() => {});
    }
    return sharedReactAudioCtx;
  } catch {
    return null;
  }
}

async function compressReactVideoFile(
  file: File,
  meta: ReactVideoMeta,
  onProgress?: (pct: number) => void,
  options?: { maxDim?: number; maxMinDim?: number; fps?: number; bitrateFactor?: number; throwOnStall?: boolean }
): Promise<Blob> {
  const maxDim = options?.maxDim ?? 1280;
  const maxMinDim = options?.maxMinDim ?? 720;
  const fps = options?.fps ?? 30;
  const bitrateFactor = options?.bitrateFactor ?? 1;
  const throwOnStall = Boolean(options?.throwOnStall);

  let effectiveDurationSec = Math.max(1, meta.durationSec || 0);
  const maxByMin = Math.min(
    TARGET_COMPRESSED_VIDEO_BYTES,
    Math.max(4 * 1024 * 1024, (effectiveDurationSec / 60) * MAX_VIDEO_BYTES_PER_MINUTE)
  );
  const hasKnownMeta = meta.durationSec > 0 && meta.width > 0 && meta.height > 0;
  const needsResize = meta.width > 0 && meta.height > 0 && (Math.max(meta.width, meta.height) > maxDim || Math.min(meta.width, meta.height) > maxMinDim);
  const needsShrink = file.size > maxByMin || file.size > TARGET_COMPRESSED_VIDEO_BYTES;

  if (hasKnownMeta && !needsResize && !needsShrink) {
    if (file.size > MAX_SINGLE_VIDEO_BYTES) throw new Error('VIDEO_TOO_LONG_TRIM');
    return file;
  }
  if (typeof MediaRecorder === 'undefined') {
    if (file.size > MAX_SINGLE_VIDEO_BYTES) throw new Error('VIDEO_TOO_LONG_TRIM');
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  const useDirectCaptureStream = Boolean((options as { useDirectCaptureStream?: boolean } | undefined)?.useDirectCaptureStream);

  const out = await new Promise<Blob>((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = false;
    video.volume = 1;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.preload = 'auto';
    video.style.cssText =
      'position:fixed;left:-9999px;top:-9999px;width:2px;height:2px;opacity:0.001;pointer-events:none;';
    document.body.appendChild(video);

    let raf = 0;
    let safetyTimer = 0;
    let watchdogTimer = 0;
    let stopFallbackTimer = 0;
    let recorderStopping = false;
    let settled = false;
    let activeStream: MediaStream | null = null;
    let audioSourceNode: MediaElementAudioSourceNode | null = null;
    let audioDestNode: MediaStreamAudioDestinationNode | null = null;
    let analyserNode: AnalyserNode | null = null;
    let analyserBuf: Uint8Array<ArrayBuffer> | null = null;
    let silentGainNode: GainNode | null = null;
    let preWiredAudioTracks: MediaStreamTrack[] = [];
    let capturedAudioSignal = false;
    let peakAudioDecodedBytes = 0;

    const wireWebAudioBeforeSrc = async () => {
      if (useDirectCaptureStream) return;
      try {
        const audioCtx = getReactAudioContext();
        if (!audioCtx) return;
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume().catch(() => {});
        }
        if (audioCtx.state === 'running') {
          audioSourceNode = audioCtx.createMediaElementSource(video);
          audioDestNode = audioCtx.createMediaStreamDestination();
          analyserNode = audioCtx.createAnalyser();
          analyserNode.fftSize = 256;
          analyserBuf = new Uint8Array(analyserNode.fftSize);
          silentGainNode = audioCtx.createGain();
          silentGainNode.gain.value = 0;
          audioSourceNode.connect(audioDestNode);
          audioSourceNode.connect(analyserNode);
          audioSourceNode.connect(silentGainNode);
          silentGainNode.connect(audioCtx.destination);
          preWiredAudioTracks = audioDestNode.stream.getAudioTracks();
        }
      } catch {
        preWiredAudioTracks = [];
      }
    };

    const cleanup = () => {
      window.clearTimeout(safetyTimer);
      window.clearInterval(watchdogTimer);
      window.clearTimeout(stopFallbackTimer);
      cancelAnimationFrame(raf);
      if (activeStream) {
        activeStream.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // Ignore
          }
        });
      }
      try {
        audioSourceNode?.disconnect();
      } catch {
        // Ignore
      }
      try {
        analyserNode?.disconnect();
      } catch {
        // Ignore
      }
      try {
        silentGainNode?.disconnect();
      } catch {
        // Ignore
      }
      try {
        audioDestNode?.disconnect();
        audioDestNode?.stream?.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // Ignore
          }
        });
      } catch {
        // Ignore
      }
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
        video.remove();
      } catch {
        // Ignore
      }
      URL.revokeObjectURL(objectUrl);
    };

    const failOrFallback = (code: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (throwOnStall) {
        reject(new Error(code));
      } else {
        resolve(file);
      }
    };

    const resetSafetyTimer = (durSec: number) => {
      window.clearTimeout(safetyTimer);
      safetyTimer = window.setTimeout(() => {
        failOrFallback('VIDEO_COMPRESSION_STALLED');
      }, Math.max(15000, durSec * 1500 + 8000));
    };

    resetSafetyTimer(effectiveDurationSec);

    video.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (throwOnStall) {
        reject(new Error('VIDEO_COMPRESSION_FAILED'));
      } else {
        resolve(file);
      }
    };

    video.onloadedmetadata = async () => {
      try {
        const w0 = video.videoWidth || 1280;
        const h0 = video.videoHeight || 720;
        if (Number.isFinite(video.duration) && video.duration > 0) {
          effectiveDurationSec = Math.max(0.5, video.duration);
          resetSafetyTimer(effectiveDurationSec);
        }
        const realNeedsResize = Math.max(w0, h0) > maxDim || Math.min(w0, h0) > maxMinDim;
        const realMaxByMin = Math.min(
          TARGET_COMPRESSED_VIDEO_BYTES,
          Math.max(4 * 1024 * 1024, (effectiveDurationSec / 60) * MAX_VIDEO_BYTES_PER_MINUTE)
        );
        if (!realNeedsResize && file.size <= realMaxByMin && file.size <= TARGET_COMPRESSED_VIDEO_BYTES) {
          settled = true;
          cleanup();
          resolve(file);
          return;
        }

        const scale = Math.min(1, maxDim / Math.max(w0, h0), maxMinDim / Math.min(w0, h0));
        const outW = Math.max(2, Math.floor((w0 * scale) / 2) * 2);
        const outH = Math.max(2, Math.floor((h0 * scale) / 2) * 2);

        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx || typeof canvas.captureStream !== 'function') {
          settled = true;
          cleanup();
          resolve(file);
          return;
        }

        const streamTracks = [...canvas.captureStream(fps).getVideoTracks()];
        let hasAudioTrack = false;
        let usedWebAudioCapture = false;
        if (preWiredAudioTracks.length > 0) {
          hasAudioTrack = true;
          usedWebAudioCapture = true;
          preWiredAudioTracks.forEach((t) => streamTracks.push(t));
        }
        if (!hasAudioTrack) {
          try {
            const capVideo = video as HTMLVideoElement & {
              captureStream?: () => MediaStream;
              mozCaptureStream?: () => MediaStream;
            };
            const vStream =
              typeof capVideo.captureStream === 'function'
                ? capVideo.captureStream()
                : typeof capVideo.mozCaptureStream === 'function'
                ? capVideo.mozCaptureStream()
                : null;
            if (vStream) {
              const vAudio = vStream.getAudioTracks();
              if (vAudio.length > 0) {
                hasAudioTrack = true;
                vAudio.forEach((t) => streamTracks.push(t));
              }
            }
          } catch {
            // Ignore captureStream fallback error
          }
        }

        const mimeCandidates = hasAudioTrack
          ? ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4']
          : ['video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
        const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

        const isWebmAudioMuxable = hasAudioTrack && (!mimeType || mimeType.includes('webm'));
        if (!isWebmAudioMuxable && file.size <= TARGET_COMPRESSED_VIDEO_BYTES) {
          settled = true;
          cleanup();
          resolve(file);
          return;
        }

        activeStream = new MediaStream(streamTracks);
        const maxBpsMin = Math.floor((MAX_VIDEO_BYTES_PER_MINUTE * 8) / 60);
        const maxBps50 = Math.floor((TARGET_COMPRESSED_VIDEO_BYTES * 0.94 * 8) / Math.max(1, effectiveDurationSec));
        const audioBitsPerSecond = hasAudioTrack ? 128_000 : 0;
        const videoBitsPerSecond = Math.max(
          280_000,
          Math.round(Math.min(maxBpsMin, maxBps50) * bitrateFactor - audioBitsPerSecond)
        );

        const recOptions: MediaRecorderOptions = mimeType
          ? hasAudioTrack
            ? { mimeType, videoBitsPerSecond, audioBitsPerSecond }
            : { mimeType, videoBitsPerSecond }
          : hasAudioTrack
          ? { videoBitsPerSecond, audioBitsPerSecond }
          : { videoBitsPerSecond };
        const recorder = new MediaRecorder(activeStream, recOptions);
        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        const sampleAudioActivity = () => {
          const decodedBytes = (video as HTMLVideoElement & { webkitAudioDecodedByteCount?: number }).webkitAudioDecodedByteCount;
          if (typeof decodedBytes === 'number') {
            peakAudioDecodedBytes = Math.max(peakAudioDecodedBytes, decodedBytes);
          }
          if (analyserNode && analyserBuf && !capturedAudioSignal) {
            analyserNode.getByteTimeDomainData(analyserBuf);
            for (let k = 0; k < analyserBuf.length; k += 1) {
              if (Math.abs(analyserBuf[k] - 128) > 1) {
                capturedAudioSignal = true;
                break;
              }
            }
          }
        };
        const finalize = () => {
          if (settled) return;
          settled = true;
          sampleAudioActivity();
          const vWithMeta = video as HTMLVideoElement & {
            mozHasAudio?: boolean;
            audioTracks?: { length: number };
          };
          const sourceHasAudio = Boolean(
            vWithMeta.mozHasAudio ||
            (vWithMeta.audioTracks && vWithMeta.audioTracks.length > 0) ||
            peakAudioDecodedBytes > 0
          );
          const webAudioDroppedSound = Boolean(
            usedWebAudioCapture && sourceHasAudio && !capturedAudioSignal
          );
          cleanup();
          if (webAudioDroppedSound) {
            if (file.size <= TARGET_COMPRESSED_VIDEO_BYTES) {
              resolve(file);
              return;
            }
            reject(new Error('VIDEO_AUDIO_SILENT'));
            return;
          }
          const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
          if (blob.size === 0) {
            if (throwOnStall) {
              reject(new Error('VIDEO_COMPRESSION_FAILED'));
            } else {
              resolve(file);
            }
          } else if (blob.size > file.size && file.size <= TARGET_COMPRESSED_VIDEO_BYTES) {
            resolve(file);
          } else {
            resolve(blob);
          }
        };
        recorder.onstop = finalize;
        recorder.onerror = () => {
          failOrFallback('VIDEO_COMPRESSION_STALLED');
        };

        const triggerStop = () => {
          if (settled || recorderStopping) return;
          recorderStopping = true;
          cancelAnimationFrame(raf);
          try {
            ctx.drawImage(video, 0, 0, outW, outH);
          } catch {
            // Ignore
          }
          if (recorder.state !== 'inactive') {
            try {
              recorder.stop();
            } catch {
              finalize();
              return;
            }
            stopFallbackTimer = window.setTimeout(finalize, 2000);
          } else {
            finalize();
          }
        };

        const tick = () => {
          if (settled || recorderStopping) return;
          if (video.ended) {
            triggerStop();
            return;
          }
          if (!video.paused) {
            ctx.drawImage(video, 0, 0, outW, outH);
            sampleAudioActivity();
            if (onProgress && effectiveDurationSec > 0) {
              onProgress(Math.min(99, Math.round((video.currentTime / effectiveDurationSec) * 100)));
            }
            raf = requestAnimationFrame(tick);
          }
        };
        video.onended = triggerStop;

        let lastTime = -1;
        let stallSeconds = 0;
        watchdogTimer = window.setInterval(() => {
          if (settled || recorderStopping) return;
          sampleAudioActivity();
          if (video.ended || (effectiveDurationSec > 0 && video.currentTime >= effectiveDurationSec - 0.05 && stallSeconds >= 1)) {
            triggerStop();
            return;
          }
          if (video.paused && !video.ended) {
            video.play().then(tick).catch(() => {});
          }
          if (Math.abs(video.currentTime - lastTime) < 0.01) {
            stallSeconds += 1;
            if (stallSeconds >= 5) {
              if (chunks.length > 0 && video.currentTime >= effectiveDurationSec * 0.85) {
                triggerStop();
              } else {
                failOrFallback('VIDEO_COMPRESSION_STALLED');
              }
            }
          } else {
            lastTime = video.currentTime;
            stallSeconds = 0;
          }
        }, 1000);

        await video.play();
        ctx.drawImage(video, 0, 0, outW, outH);
        recorder.start(250);
        tick();
      } catch {
        failOrFallback('VIDEO_COMPRESSION_FAILED');
      }
    };

    wireWebAudioBeforeSrc().finally(() => {
      if (!settled) {
        video.src = objectUrl;
      }
    });
  });

  if (out.size > MAX_SINGLE_VIDEO_BYTES) {
    throw new Error('VIDEO_TOO_LONG_TRIM');
  }
  return out;
}

async function compressReactVideoWithRetry(
  file: File,
  meta: ReactVideoMeta,
  onProgress?: (pct: number) => void,
  onAttemptChange?: (attempt: number) => void
): Promise<Blob> {
  const presets: {
    maxDim: number;
    maxMinDim: number;
    fps: number;
    bitrateFactor: number;
    throwOnStall: boolean;
    useDirectCaptureStream?: boolean;
  }[] = [
    { maxDim: 1280, maxMinDim: 720, fps: 30, bitrateFactor: 1.0, throwOnStall: true },
    { maxDim: 854, maxMinDim: 480, fps: 24, bitrateFactor: 0.72, throwOnStall: true },
    { maxDim: 854, maxMinDim: 480, fps: 24, bitrateFactor: 0.6, throwOnStall: true },
  ];
  let lastErr: unknown = null;
  for (let i = 0; i < presets.length; i += 1) {
    if (i > 0) {
      onAttemptChange?.(i + 1);
      await new Promise((r) => window.setTimeout(r, i === 1 ? 600 : 1400));
    }
    try {
      return await compressReactVideoFile(file, meta, onProgress, presets[i]);
    } catch (err) {
      lastErr = err;
      if (err instanceof Error && err.message === 'VIDEO_TOO_LONG_TRIM') throw err;
      if (err instanceof Error && err.message === 'VIDEO_AUDIO_SILENT' && presets[i + 1]) {
        presets[i + 1] = { ...presets[i + 1], useDirectCaptureStream: true };
      }
    }
  }
  if (file.size <= TARGET_COMPRESSED_VIDEO_BYTES) {
    return file;
  }
  throw lastErr instanceof Error ? lastErr : new Error('VIDEO_COMPRESSION_FAILED');
}

function formatExactDateTime(ms?: number): string {
  if (!ms || !Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  const day = sameDay(d, today)
    ? 'Today'
    : sameDay(d, yesterday)
    ? 'Yesterday'
    : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const time = d.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });
  return `${day}, ${time}`;
}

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

const BASE_TS = Date.now() - 10 * 60 * 1000;

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-1',
    sender: 'them',
    text: 'Hey! Did you get a chance to check the new layout?',
    mode: 'data',
    timestamp: '5:01 PM',
    sentAtMs: BASE_TS,
    delivered: true,
    deliveredAtMs: BASE_TS + 1200,
    read: true,
    readAtMs: BASE_TS + 4500,
  },
  {
    id: 'msg-2',
    sender: 'me',
    text: 'Yes, just sent the updated assets over Data mode.',
    mode: 'data',
    timestamp: '5:02 PM',
    sentAtMs: BASE_TS + 60_000,
    delivered: true,
    deliveredAtMs: BASE_TS + 61_400,
    read: true,
    readAtMs: BASE_TS + 78_200,
  },
  {
    id: 'msg-3',
    sender: 'me',
    text: 'Switched to Text mode now—this stays green even if mode changes later.',
    mode: 'text',
    timestamp: '5:04 PM',
    sentAtMs: BASE_TS + 180_000,
    delivered: true,
    deliveredAtMs: BASE_TS + 181_100,
    read: true,
    readAtMs: BASE_TS + 195_600,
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

function MessageStatusIcon({
  msg,
  onRetry,
}: {
  msg: ChatMessage;
  onRetry?: (id: string) => void;
}) {
  if (msg.deliveryStatus === 'failed') {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onRetry?.(msg.id);
        }}
        title="Not sent due to poor network — tap to retry"
        aria-label="Retry sending message"
        className="inline-flex items-center gap-0.5 ml-0.5 px-1.5 py-[1px] rounded-full bg-amber-500/30 hover:bg-amber-500/45 text-amber-200 text-[9.5px] font-bold leading-tight cursor-pointer transition"
      >
        <AlertCircle className="w-2.5 h-2.5 shrink-0" />
        <span>Retry</span>
      </button>
    );
  }
  if (msg.deliveryStatus === 'pending') {
    return (
      <span
        className="inline-flex items-center shrink-0"
        title="Not sent yet — waiting for internet connection"
        aria-label="Not sent yet — waiting for internet connection"
      >
        <Clock className="w-[12px] h-[12px] text-white/85" />
      </span>
    );
  }
  if (msg.deliveryStatus === 'sent' && !msg.delivered && !msg.read) {
    return <Check className="w-[11px] h-[11px] shrink-0 text-white/90" aria-label="Sent" />;
  }
  return <DoubleTickIcon read={msg.read} />;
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
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const queued = loadOfflineQueue(REACT_OFFLINE_QUEUE_KEY) as ChatMessage[];
    if (!queued.length) return INITIAL_MESSAGES;
    const existingIds = new Set(INITIAL_MESSAGES.map((m) => m.id));
    const validQueued = queued
      .filter((item) => item && item.id && !existingIds.has(item.id))
      .map((item) => ({
        ...item,
        deliveryStatus: (typeof navigator !== 'undefined' && !navigator.onLine ? 'pending' : 'failed') as ChatMessage['deliveryStatus'],
      }));
    return validQueued.length ? [...INITIAL_MESSAGES, ...validQueued] : INITIAL_MESSAGES;
  });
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
  const [isRecordingPaused, setIsRecordingPaused] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordingWaveBars, setRecordingWaveBars] = useState<number[]>(() =>
    Array.from({ length: VOICE_REC_BAR_COUNT }, () => 3)
  );
  const [voiceSpeed, setVoiceSpeed] = useState<number>(() => getStoredVoiceSpeed());
  const [recPreviewReady, setRecPreviewReady] = useState(false);
  const [recPreviewPlaying, setRecPreviewPlaying] = useState(false);
  const [recPreviewProgressPct, setRecPreviewProgressPct] = useState(0);
  const [recPreviewTimeSec, setRecPreviewTimeSec] = useState(0);
  const [playingAudioMsgId, setPlayingAudioMsgId] = useState<string | null>(null);
  const [audioProgressMap, setAudioProgressMap] = useState<Record<string, number>>({});
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editDraftText, setEditDraftText] = useState('');
  const [forwardMsg, setForwardMsg] = useState<ChatMessage | null>(null);
  const [deleteConfirmMsgId, setDeleteConfirmMsgId] = useState<string | null>(null);
  const [backNotice, setBackNotice] = useState(false);
  const [reactionPickerMsgId, setReactionPickerMsgId] = useState<string | null>(null);
  const [viewerState, setViewerState] = useState<{
    message: ChatMessage;
    items: MediaItem[];
    index: number;
  } | null>(null);
  const [viewOnceModal, setViewOnceModal] = useState<ChatMessage | null>(null);
  const [viewOncePrivacyBlur, setViewOncePrivacyBlur] = useState(false);
  const [pendingPasteMedia, setPendingPasteMedia] = useState<{
    items: (MediaItem & { rawFile?: File; meta?: ReactVideoMeta })[];
    fileName: string;
    fileSize: string;
    caption: string;
    viewOnce: boolean;
  } | null>(null);
  const [uploadStatus, setUploadStatus] = useState<{ label: string; pct: number; isError?: boolean } | null>(null);
  const [pausedBatch, setPausedBatch] = useState<{
    items: (MediaItem & { rawFile?: File; meta?: ReactVideoMeta })[];
    startIndex: number;
    caption: string;
    mode: 'text' | 'data';
    cumulativeVideoBytes: number;
  } | null>(null);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [messageInfoMsgId, setMessageInfoMsgId] = useState<string | null>(null);

  const [wallpaper, setWallpaper] = useState<WallpaperConfig>(() => readStoredWallpaper());
  const [wallpaperModalOpen, setWallpaperModalOpen] = useState(false);
  const [pendingNewMessages, setPendingNewMessages] = useState(0);
  const [audioCurrentTimeMap, setAudioCurrentTimeMap] = useState<Record<string, number>>({});
  const [scrubbingMsgId, setScrubbingMsgId] = useState<string | null>(null);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [reactionPopCounts, setReactionPopCounts] = useState<Record<string, number>>({});
  const [storageGuideDismissed, setStorageGuideDismissed] = useState(false);
  const [networkState, setNetworkState] = useState<'online' | 'slow' | 'offline'>(() => {
    if (typeof navigator === 'undefined') return 'online';
    if (!navigator.onLine) return 'offline';
    const conn = (navigator as Navigator & { connection?: { effectiveType?: string; downlink?: number } }).connection;
    if (conn) {
      const t = String(conn.effectiveType || '').toLowerCase();
      if (t === 'slow-2g' || t === '2g' || (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 0.35)) {
        return 'slow';
      }
    }
    return 'online';
  });
  const [reconnectingFlash, setReconnectingFlash] = useState(false);

  const messagesContainerRef = useRef<HTMLElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const messagesRef = useRef<ChatMessage[]>(messages);
  const voiceSpeedRef = useRef<number>(voiceSpeed);
  const recPreviewAudioRef = useRef<HTMLAudioElement | null>(null);
  const recPreviewUrlRef = useRef<string>('');
  const recPreviewRafRef = useRef<number | null>(null);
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
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const recordingStartRef = useRef<number>(0);
  const recAccumMsRef = useRef<number>(0);
  const recDiscardRef = useRef<boolean>(false);
  const recordingIntervalRef = useRef<number | null>(null);
  const recAudioCtxRef = useRef<AudioContext | null>(null);
  const recAnalyserRef = useRef<AnalyserNode | null>(null);
  const recSourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const recTimeDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const recRafRef = useRef<number | null>(null);
  const recLastSampleRef = useRef<number>(0);
  const recWaveHistoryRef = useRef<number[]>(Array.from({ length: VOICE_REC_BAR_COUNT }, () => 3));
  const voiceAudioPlayerRef = useRef<{
    msgId: string;
    audio: HTMLAudioElement;
    sourceNode: MediaElementAudioSourceNode | null;
    analyser: AnalyserNode | null;
    freqData: Uint8Array<ArrayBuffer> | null;
  } | null>(null);
  const voiceBarRefs = useRef<Record<string, (HTMLSpanElement | null)[]>>({});
  const playbackRafRef = useRef<number | null>(null);

  // Release active microphone or voice playback resources on unmount
  useEffect(() => {
    return () => {
      if (playbackRafRef.current !== null) {
        window.cancelAnimationFrame(playbackRafRef.current);
        playbackRafRef.current = null;
      }
      if (recRafRef.current !== null) {
        window.cancelAnimationFrame(recRafRef.current);
        recRafRef.current = null;
      }
      if (recordingIntervalRef.current !== null) {
        window.clearInterval(recordingIntervalRef.current);
        recordingIntervalRef.current = null;
      }
      try {
        recSourceNodeRef.current?.disconnect();
        recAnalyserRef.current?.disconnect();
      } catch {
        // Ignore recorder analyser cleanup failure
      }
      recSourceNodeRef.current = null;
      recAnalyserRef.current = null;
      if (recAudioCtxRef.current) {
        recAudioCtxRef.current.close().catch(() => {});
        recAudioCtxRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          recDiscardRef.current = true;
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore recorder cleanup failure
        }
      }
      audioStreamRef.current?.getTracks().forEach((track) => track.stop());
      audioStreamRef.current = null;
      if (voiceAudioPlayerRef.current) {
        try {
          voiceAudioPlayerRef.current.audio.pause();
          voiceAudioPlayerRef.current.sourceNode?.disconnect();
          voiceAudioPlayerRef.current.analyser?.disconnect();
        } catch {
          // Ignore audio graph cleanup failure
        }
        voiceAudioPlayerRef.current = null;
      }
    };
  }, []);

  // Keep refs fresh for auto-play next and persist pending/failed offline queue across reloads
  useEffect(() => {
    messagesRef.current = messages;
    const queued = messages.filter(
      (m) =>
        (m.deliveryStatus === 'pending' || m.deliveryStatus === 'failed') &&
        (!m.audioUrl || m.audioUrl.length <= 1200000)
    );
    saveOfflineQueue(REACT_OFFLINE_QUEUE_KEY, queued);
  }, [messages]);

  useEffect(() => {
    voiceSpeedRef.current = voiceSpeed;
    if (voiceAudioPlayerRef.current) {
      voiceAudioPlayerRef.current.audio.playbackRate = voiceSpeed;
    }
    if (recPreviewAudioRef.current) {
      recPreviewAudioRef.current.playbackRate = voiceSpeed;
    }
  }, [voiceSpeed]);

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

  // Sync unread badge in document title
  useEffect(() => {
    document.title = pendingNewMessages > 0 ? `(${pendingNewMessages > 99 ? '99+' : pendingNewMessages}) AizerChat` : 'AizerChat';
    return () => {
      document.title = 'AizerChat';
    };
  }, [pendingNewMessages]);

  // Monitor online / offline / poor network connectivity and auto-flush pending messages
  useEffect(() => {
    const checkConnection = () => {
      if (!navigator.onLine) {
        setNetworkState('offline');
        return;
      }
      const conn = (navigator as Navigator & { connection?: { effectiveType?: string; downlink?: number } }).connection;
      const t = String(conn?.effectiveType || '').toLowerCase();
      const slow = t === 'slow-2g' || t === '2g' || (typeof conn?.downlink === 'number' && conn.downlink > 0 && conn.downlink < 0.35);
      setNetworkState(slow ? 'slow' : 'online');
    };

    const handleOffline = () => {
      setReconnectingFlash(false);
      setNetworkState('offline');
    };

    const handleOnline = () => {
      checkConnection();
      setMessages((prev) => {
        const hasUnsent = prev.some((m) => m.deliveryStatus === 'pending' || m.deliveryStatus === 'failed');
        if (!hasUnsent) return prev;
        setReconnectingFlash(true);
        window.setTimeout(() => setReconnectingFlash(false), 2600);
        const now = Date.now();
        return prev.map((m) =>
          m.deliveryStatus === 'pending' || m.deliveryStatus === 'failed'
            ? { ...m, deliveryStatus: 'delivered', delivered: true, deliveredAtMs: now }
            : m
        );
      });
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    const conn = (navigator as Navigator & { connection?: EventTarget }).connection;
    conn?.addEventListener?.('change', checkConnection);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      conn?.removeEventListener?.('change', checkConnection);
    };
  }, []);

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
        setMessageInfoMsgId(null);
        setCallMenuOpen(false);
        setAttachOpen(false);
        setViewerState(null);
        setViewOnceModal(null);
        setPendingPasteMedia(null);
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

  // Screenshot blocking & privacy shield when View Once viewer is active
  useEffect(() => {
    if (!viewOnceModal) {
      setViewOncePrivacyBlur(false);
      return;
    }
    const handleCaptureAttempt = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (
        key === 'printscreen' ||
        ((e.ctrlKey || e.metaKey) && (key === 's' || key === 'p' || key === 'u')) ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['s', '3', '4', '5'].includes(key))
      ) {
        e.preventDefault();
        setViewOncePrivacyBlur(true);
        window.setTimeout(() => setViewOncePrivacyBlur(false), 1200);
      }
    };
    const handleVisibilityOrBlur = () => {
      setViewOncePrivacyBlur(document.hidden || !document.hasFocus());
    };
    window.addEventListener('keydown', handleCaptureAttempt);
    window.addEventListener('blur', handleVisibilityOrBlur);
    window.addEventListener('focus', handleVisibilityOrBlur);
    document.addEventListener('visibilitychange', handleVisibilityOrBlur);
    return () => {
      window.removeEventListener('keydown', handleCaptureAttempt);
      window.removeEventListener('blur', handleVisibilityOrBlur);
      window.removeEventListener('focus', handleVisibilityOrBlur);
      document.removeEventListener('visibilitychange', handleVisibilityOrBlur);
    };
  }, [viewOnceModal]);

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

    let replyQuote: ReplyQuote | undefined;
    if (replyingTo) {
      const senderLabel = replyingTo.sender === 'me' ? 'You' : 'Yaw';
      let mediaType: 'image' | 'video' | undefined;
      let thumbUrl: string | undefined;

      if (!replyingTo.viewOnce) {
        if (replyingTo.mediaItems && replyingTo.mediaItems.length > 0) {
          const first = replyingTo.mediaItems[0];
          mediaType = first.kind;
          thumbUrl = first.thumbUrl || first.url;
        } else if (replyingTo.imageUrl) {
          mediaType = 'image';
          thumbUrl = replyingTo.imageUrl;
        }
      }

      replyQuote = {
        id: replyingTo.id,
        senderName: senderLabel,
        text:
          replyingTo.text ||
          replyingTo.fileName ||
          (replyingTo.audioUrl
            ? `Voice message (${replyingTo.audioDuration || '0:00'})`
            : mediaType === 'video'
            ? 'Video'
            : 'Photo'),
        ...(mediaType ? { mediaType, thumbUrl } : {}),
      };
    }

    const nowMs = Date.now();
    const isOffline = typeof navigator !== 'undefined' && (!navigator.onLine || networkState === 'offline');
    const isSlow = networkState === 'slow';
    const newMessage: ChatMessage = {
      id: `msg-${nowMs}`,
      sender: 'me',
      text: trimmed,
      mode: currentMode,
      timestamp: formatCurrentTime(),
      sentAtMs: nowMs,
      delivered: !isOffline && !isSlow,
      deliveredAtMs: !isOffline && !isSlow ? nowMs + 700 : undefined,
      read: false,
      deliveryStatus: isOffline ? 'pending' : isSlow ? 'pending' : 'delivered',
      ...(replyQuote ? { replyTo: replyQuote } : {}),
    };

    setMessages((prev) => [...prev, newMessage]);
    setDraft('');
    setReplyingTo(null);
    textareaRef.current?.focus();

    if (isSlow && !isOffline) {
      window.setTimeout(() => {
        if (!navigator.onLine) return;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === newMessage.id && m.deliveryStatus === 'pending'
              ? { ...m, deliveryStatus: 'delivered', delivered: true, deliveredAtMs: Date.now() }
              : m
          )
        );
      }, 2800);
    } else if (!isOffline) {
      setPartnerTyping(true);
      window.setTimeout(() => setPartnerTyping(false), 2600);
    }
  };

  const handleRetryMessage = (msgId: string) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showMediaNotice('Still offline — message will send once connected.');
      return;
    }
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, deliveryStatus: 'pending' } : m))
    );
    window.setTimeout(() => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId ? { ...m, deliveryStatus: 'delivered', delivered: true, deliveredAtMs: Date.now() } : m
        )
      );
    }, 650);
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const stopRecWaveformAnalyser = () => {
    if (recRafRef.current !== null) {
      window.cancelAnimationFrame(recRafRef.current);
      recRafRef.current = null;
    }
    try {
      recSourceNodeRef.current?.disconnect();
      recAnalyserRef.current?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    recSourceNodeRef.current = null;
    recAnalyserRef.current = null;
    recTimeDataRef.current = null;
    if (recAudioCtxRef.current) {
      recAudioCtxRef.current.close().catch(() => {});
      recAudioCtxRef.current = null;
    }
  };

  const startRecWaveformAnalyser = (stream: MediaStream) => {
    stopRecWaveformAnalyser();
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.4;
      source.connect(analyser);

      recAudioCtxRef.current = ctx;
      recSourceNodeRef.current = source;
      recAnalyserRef.current = analyser;
      recTimeDataRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      recLastSampleRef.current = 0;

      const sampleFrame = (ts: number) => {
        const activeRecorder = mediaRecorderRef.current;
        if (!activeRecorder || activeRecorder.state === 'inactive') {
          recRafRef.current = null;
          return;
        }
        if (activeRecorder.state === 'recording' && recAnalyserRef.current && recTimeDataRef.current) {
          if (ts - recLastSampleRef.current >= 55) {
            recLastSampleRef.current = ts;
            recAnalyserRef.current.getByteTimeDomainData(recTimeDataRef.current);
            let sumSq = 0;
            for (let i = 0; i < recTimeDataRef.current.length; i += 1) {
              const v = (recTimeDataRef.current[i] - 128) / 128;
              sumSq += v * v;
            }
            const rms = Math.sqrt(sumSq / recTimeDataRef.current.length);
            const shaped = Math.min(1, Math.pow(rms * 4.5, 0.72));
            const heightPx = Math.round(3 + shaped * 21);
            const next = [...recWaveHistoryRef.current.slice(1), heightPx];
            recWaveHistoryRef.current = next;
            setRecordingWaveBars(next);
          }
        }
        recRafRef.current = window.requestAnimationFrame(sampleFrame);
      };

      recRafRef.current = window.requestAnimationFrame(sampleFrame);
    } catch {
      // Continue recording smoothly without live visual analyser
    }
  };

  const resetVoiceRecordingUI = () => {
    if (recordingIntervalRef.current !== null) {
      window.clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }
    stopRecWaveformAnalyser();
    setIsRecording(false);
    setIsRecordingPaused(false);
    setRecordingSeconds(0);
    recAccumMsRef.current = 0;
    recordingStartRef.current = 0;
    const flat = Array.from({ length: VOICE_REC_BAR_COUNT }, () => 3);
    recWaveHistoryRef.current = flat;
    setRecordingWaveBars(flat);
  };

  const clearRecPreview = () => {
    if (recPreviewRafRef.current !== null) {
      window.cancelAnimationFrame(recPreviewRafRef.current);
      recPreviewRafRef.current = null;
    }
    if (recPreviewAudioRef.current) {
      try {
        recPreviewAudioRef.current.pause();
        recPreviewAudioRef.current.src = '';
      } catch {
        // Ignore preview cleanup failure
      }
      recPreviewAudioRef.current = null;
    }
    if (recPreviewUrlRef.current) {
      try {
        URL.revokeObjectURL(recPreviewUrlRef.current);
      } catch {
        // Ignore revoke failure
      }
      recPreviewUrlRef.current = '';
    }
    setRecPreviewReady(false);
    setRecPreviewPlaying(false);
    setRecPreviewProgressPct(0);
    setRecPreviewTimeSec(0);
  };

  const prepareRecPreview = () => {
    clearRecPreview();
    if (!audioChunksRef.current.length) return;
    const mimeType = mediaRecorderRef.current?.mimeType || 'audio/webm';
    const previewBlob = new Blob(audioChunksRef.current, { type: mimeType });
    if (!previewBlob.size) return;
    const url = URL.createObjectURL(previewBlob);
    const audio = new Audio(url);
    audio.playbackRate = voiceSpeedRef.current;
    audio.onended = () => {
      if (recPreviewRafRef.current !== null) {
        window.cancelAnimationFrame(recPreviewRafRef.current);
        recPreviewRafRef.current = null;
      }
      setRecPreviewPlaying(false);
      setRecPreviewProgressPct(0);
      setRecPreviewTimeSec(Math.max(0, Math.floor(recAccumMsRef.current / 1000)));
    };
    recPreviewUrlRef.current = url;
    recPreviewAudioRef.current = audio;
    setRecPreviewTimeSec(Math.max(0, Math.floor(recAccumMsRef.current / 1000)));
    setRecPreviewReady(true);
  };

  const tickRecPreview = () => {
    const audio = recPreviewAudioRef.current;
    if (!audio || audio.paused || audio.ended) {
      recPreviewRafRef.current = null;
      return;
    }
    const dur =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : Math.max(1, recAccumMsRef.current / 1000);
    setRecPreviewProgressPct(Math.min(100, Math.max(0, (audio.currentTime / dur) * 100)));
    setRecPreviewTimeSec(Math.floor(audio.currentTime));
    recPreviewRafRef.current = window.requestAnimationFrame(tickRecPreview);
  };

  const toggleRecPreviewPlayback = async () => {
    if (!recPreviewAudioRef.current) {
      prepareRecPreview();
    }
    const audio = recPreviewAudioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      if (recPreviewRafRef.current !== null) {
        window.cancelAnimationFrame(recPreviewRafRef.current);
        recPreviewRafRef.current = null;
      }
      setRecPreviewPlaying(false);
    } else {
      cleanupVoicePlayer(true);
      setPlayingAudioMsgId(null);
      audio.playbackRate = voiceSpeedRef.current;
      try {
        await audio.play();
        setRecPreviewPlaying(true);
        recPreviewRafRef.current = window.requestAnimationFrame(tickRecPreview);
      } catch {
        showMediaNotice('Could not play recording preview.');
      }
    }
  };

  const seekRecPreview = (ratio: number) => {
    const audio = recPreviewAudioRef.current;
    if (!audio) return;
    const clamped = Math.min(1, Math.max(0, ratio));
    const dur =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : Math.max(1, recAccumMsRef.current / 1000);
    audio.currentTime = clamped * dur;
    setRecPreviewProgressPct(clamped * 100);
    setRecPreviewTimeSec(Math.floor(audio.currentTime));
  };

  const toggleRecordingPause = () => {
    const activeRecorder = mediaRecorderRef.current;
    if (!activeRecorder || activeRecorder.state === 'inactive') return;
    try {
      if (activeRecorder.state === 'recording') {
        recAccumMsRef.current += Math.max(0, Date.now() - recordingStartRef.current);
        recordingStartRef.current = 0;
        try {
          activeRecorder.requestData?.();
        } catch {
          // Ignore optional requestData failure
        }
        activeRecorder.pause();
        setIsRecordingPaused(true);
        window.setTimeout(() => {
          if (mediaRecorderRef.current?.state === 'paused') {
            prepareRecPreview();
          }
        }, 80);
      } else if (activeRecorder.state === 'paused') {
        clearRecPreview();
        activeRecorder.resume();
        recordingStartRef.current = Date.now();
        setIsRecordingPaused(false);
      }
    } catch {
      showMediaNotice('Pause is not supported on this browser.');
    }
  };

  const stopVoiceRecording = (shouldDiscard: boolean) => {
    clearRecPreview();
    recDiscardRef.current = shouldDiscard;
    if (recordingIntervalRef.current !== null) {
      window.clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }
    stopRecWaveformAnalyser();
    const activeRecorder = mediaRecorderRef.current;
    if (activeRecorder && activeRecorder.state !== 'inactive') {
      activeRecorder.stop();
    } else {
      audioStreamRef.current?.getTracks().forEach((track) => track.stop());
      audioStreamRef.current = null;
      mediaRecorderRef.current = null;
      audioChunksRef.current = [];
      resetVoiceRecordingUI();
    }
  };

  const discardVoiceRecording = () => {
    if (!isRecording) return;
    stopVoiceRecording(true);
  };

  const sendVoiceRecording = () => {
    if (!isRecording) return;
    stopVoiceRecording(false);
  };

  const handleVoiceAction = async () => {
    if (isRecording) {
      stopVoiceRecording(false);
      return;
    }

    if (
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      showMediaNotice('Voice recording is not supported on this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMimeTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const chosenMimeType =
        preferredMimeTypes.find((type) => {
          try {
            return MediaRecorder.isTypeSupported(type);
          } catch {
            return false;
          }
        }) || '';

      const recorder = chosenMimeType
        ? new MediaRecorder(stream, { mimeType: chosenMimeType, audioBitsPerSecond: 32000 })
        : new MediaRecorder(stream);

      audioStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      recDiscardRef.current = false;
      recAccumMsRef.current = 0;
      recordingStartRef.current = Date.now();
      const flat = Array.from({ length: VOICE_REC_BAR_COUNT }, () => 3);
      recWaveHistoryRef.current = flat;
      setRecordingWaveBars(flat);
      setRecordingSeconds(0);
      setIsRecordingPaused(false);
      setIsRecording(true);

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        stream.getTracks().forEach((track) => track.stop());
        audioStreamRef.current = null;
        mediaRecorderRef.current = null;
        audioChunksRef.current = [];
        resetVoiceRecordingUI();
        showMediaNotice('Voice recording encountered an audio error.');
      };

      recorder.onstop = async () => {
        const wasDiscarded = recDiscardRef.current;
        recDiscardRef.current = false;

        const runningMs =
          recordingStartRef.current > 0 ? Math.max(0, Date.now() - recordingStartRef.current) : 0;
        const totalMs = recAccumMsRef.current + runningMs;

        stream.getTracks().forEach((track) => track.stop());
        audioStreamRef.current = null;
        mediaRecorderRef.current = null;

        const rawChunks = audioChunksRef.current;
        audioChunksRef.current = [];
        resetVoiceRecordingUI();

        if (wasDiscarded) {
          return;
        }

        const rawDurationSec = Math.max(0.5, totalMs / 1000);
        const elapsedSec = Math.max(1, Math.round(rawDurationSec));

        const finalMimeType = recorder.mimeType || chosenMimeType || 'audio/webm';
        const audioBlob = new Blob(rawChunks, { type: finalMimeType });
        if (audioBlob.size === 0) {
          showMediaNotice('No audio was captured. Please try again.');
          return;
        }

        const playableUrl = await blobToPlayableAudioUrl(audioBlob);
        const currentMode = readStoredMode();
        setSendMode(currentMode);

        const nowMs = Date.now();
        const isOffline =
          (typeof navigator !== 'undefined' && !navigator.onLine) || networkState === 'offline';
        const isSlow = networkState === 'slow';
        const voiceMessage: ChatMessage = {
          id: `msg-${nowMs}`,
          sender: 'me',
          text: '',
          mode: currentMode,
          timestamp: formatCurrentTime(),
          sentAtMs: nowMs,
          delivered: !isOffline && !isSlow,
          deliveredAtMs: !isOffline && !isSlow ? nowMs + 700 : undefined,
          read: false,
          deliveryStatus: isOffline || isSlow ? 'pending' : 'delivered',
          audioUrl: playableUrl,
          audioDuration: formatVideoDuration(elapsedSec),
          audioDurationSec: rawDurationSec,
          audioFileSize: formatVoiceFileSize(audioBlob.size),
        };

        setMessages((prev) => [...prev, voiceMessage]);
        if (isOffline) {
          showMediaNotice('No internet connection — voice note queued until online.');
        } else if (isSlow) {
          showMediaNotice('Poor network — voice note waiting to send.');
        }
      };

      recorder.start(250);
      startRecWaveformAnalyser(stream);
      recordingIntervalRef.current = window.setInterval(() => {
        const runningMs =
          recordingStartRef.current > 0 ? Math.max(0, Date.now() - recordingStartRef.current) : 0;
        const totalSec = Math.max(0, Math.floor((recAccumMsRef.current + runningMs) / 1000));
        setRecordingSeconds(totalSec);
      }, 250);
    } catch {
      audioStreamRef.current?.getTracks().forEach((track) => track.stop());
      audioStreamRef.current = null;
      mediaRecorderRef.current = null;
      audioChunksRef.current = [];
      resetVoiceRecordingUI();
      showMediaNotice('Microphone access is required to record voice notes.');
    }
  };

  const resetVoiceBarHeights = (msgId: string) => {
    const bars = voiceBarRefs.current[msgId];
    if (!bars) return;
    for (let i = 0; i < VOICE_WAVEFORM_HEIGHTS.length; i += 1) {
      const bar = bars[i];
      if (bar) {
        bar.style.height = `${VOICE_WAVEFORM_HEIGHTS[i]}px`;
      }
    }
  };

  const updateVoiceBarFrequencies = (
    msgId: string,
    analyser: AnalyserNode | null,
    freqData: Uint8Array<ArrayBuffer> | null
  ) => {
    const bars = voiceBarRefs.current[msgId];
    if (!bars || !analyser || !freqData) return;

    analyser.getByteFrequencyData(freqData);
    const barCount = VOICE_WAVEFORM_HEIGHTS.length;
    // Focus on the active speech frequency range (~80 Hz – ~7 kHz) across fftSize 128 bins
    const usableBins = Math.max(barCount, Math.min(freqData.length, 40));

    for (let i = 0; i < barCount; i += 1) {
      const bar = bars[i];
      if (!bar) continue;

      const startBin = Math.floor((i / barCount) * usableBins);
      const endBin = Math.max(startBin + 1, Math.floor(((i + 1) / barCount) * usableBins));
      let sum = 0;
      for (let b = startBin; b < endBin && b < freqData.length; b += 1) {
        sum += freqData[b];
      }
      const avgNorm = sum / ((endBin - startBin) * 255);
      // Slight gentle boost for quieter mid/high speech harmonics
      const shaped = Math.min(1, Math.pow(avgNorm * (1 + i * 0.03), 0.78));
      const baseHeight = VOICE_WAVEFORM_HEIGHTS[i];
      const liveHeight = Math.round(
        VOICE_BAR_MIN_PX + shaped * (VOICE_BAR_MAX_PX - VOICE_BAR_MIN_PX)
      );
      const blended = Math.max(VOICE_BAR_MIN_PX, Math.min(VOICE_BAR_MAX_PX, Math.round(baseHeight * 0.25 + liveHeight * 0.75)));
      bar.style.height = `${blended}px`;
    }
  };

  const cleanupVoicePlayer = (resetProgress = false) => {
    stopPlaybackProgressLoop();
    const current = voiceAudioPlayerRef.current;
    if (!current) return;
    resetVoiceBarHeights(current.msgId);
    try {
      current.audio.pause();
      if (resetProgress) {
        current.audio.currentTime = 0;
      }
      current.sourceNode?.disconnect();
      current.analyser?.disconnect();
    } catch {
      // Ignore cleanup errors
    }
    if (resetProgress) {
      setAudioProgressMap((prev) => ({ ...prev, [current.msgId]: 0 }));
      setAudioCurrentTimeMap((prev) => ({ ...prev, [current.msgId]: 0 }));
    }
    voiceAudioPlayerRef.current = null;
  };

  const stopPlaybackProgressLoop = () => {
    if (playbackRafRef.current !== null) {
      window.cancelAnimationFrame(playbackRafRef.current);
      playbackRafRef.current = null;
    }
  };

  const syncPlaybackProgress = (msgId: string, audio: HTMLAudioElement, fallbackDurationSec: number) => {
    const duration =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : Math.max(fallbackDurationSec || 1, audio.currentTime || 1);
    const pct = Math.min(100, Math.max(0, (audio.currentTime / duration) * 100));
    setAudioProgressMap((prev) => {
      const prevPct = prev[msgId] ?? 0;
      if (Math.abs(prevPct - pct) < 0.25) return prev;
      return { ...prev, [msgId]: pct };
    });
    setAudioCurrentTimeMap((prev) => {
      const cur = Math.floor(audio.currentTime);
      if (prev[msgId] === cur) return prev;
      return { ...prev, [msgId]: cur };
    });
  };

  const startPlaybackProgressLoop = (
    msgId: string,
    audio: HTMLAudioElement,
    fallbackDurationSec: number
  ) => {
    stopPlaybackProgressLoop();
    const tick = () => {
      const active = voiceAudioPlayerRef.current;
      if (!active || active.msgId !== msgId) {
        playbackRafRef.current = null;
        return;
      }
      if (audio.paused || audio.ended) {
        playbackRafRef.current = null;
        resetVoiceBarHeights(msgId);
        return;
      }
      syncPlaybackProgress(msgId, audio, fallbackDurationSec);
      updateVoiceBarFrequencies(msgId, active.analyser, active.freqData);
      playbackRafRef.current = window.requestAnimationFrame(tick);
    };
    playbackRafRef.current = window.requestAnimationFrame(tick);
  };

  const ensureVoiceAudioPlayer = (msg: ChatMessage) => {
    if (!msg.audioUrl) return null;
    const current = voiceAudioPlayerRef.current;
    if (current && current.msgId === msg.id) return current;

    if (current) {
      cleanupVoicePlayer(true);
    }

    const audio = new Audio(msg.audioUrl);
    let sourceNode: MediaElementAudioSourceNode | null = null;
    let analyser: AnalyserNode | null = null;
    let freqData: Uint8Array<ArrayBuffer> | null = null;

    if (canAnalyzeAudioUrl(msg.audioUrl)) {
      const audioCtx = getReactAudioContext();
      if (audioCtx) {
        try {
          if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
          }
          sourceNode = audioCtx.createMediaElementSource(audio);
          analyser = audioCtx.createAnalyser();
          analyser.fftSize = 128;
          analyser.smoothingTimeConstant = 0.72;
          freqData = new Uint8Array(analyser.frequencyBinCount);
          sourceNode.connect(analyser);
          analyser.connect(audioCtx.destination);
        } catch {
          try {
            sourceNode?.disconnect();
            analyser?.disconnect();
          } catch {
            // Ignore audio graph fallback cleanup
          }
          sourceNode = null;
          analyser = null;
          freqData = null;
        }
      }
    }

    const player = { msgId: msg.id, audio, sourceNode, analyser, freqData };
    audio.playbackRate = voiceSpeedRef.current;
    voiceAudioPlayerRef.current = player;

    audio.ontimeupdate = () => {
      syncPlaybackProgress(msg.id, audio, msg.audioDurationSec || 1);
    };

    audio.onended = () => {
      stopPlaybackProgressLoop();
      resetVoiceBarHeights(msg.id);
      setPlayingAudioMsgId((prev) => (prev === msg.id ? null : prev));
      setAudioProgressMap((prev) => ({ ...prev, [msg.id]: 0 }));
      setAudioCurrentTimeMap((prev) => ({ ...prev, [msg.id]: 0 }));
      if (voiceAudioPlayerRef.current?.msgId === msg.id) {
        try {
          voiceAudioPlayerRef.current.sourceNode?.disconnect();
          voiceAudioPlayerRef.current.analyser?.disconnect();
        } catch {
          // Ignore cleanup errors
        }
        voiceAudioPlayerRef.current = null;
      }
      // Auto-play next voice note in sequence
      const list = messagesRef.current;
      const curIdx = list.findIndex((item) => item.id === msg.id);
      if (curIdx >= 0) {
        const nextVoice = list
          .slice(curIdx + 1)
          .find((item) => Boolean(item.audioUrl) && item.deliveryStatus !== 'pending' && item.deliveryStatus !== 'failed');
        if (nextVoice) {
          window.setTimeout(() => toggleVoicePlayback(nextVoice), 120);
        }
      }
    };

    audio.onerror = () => {
      stopPlaybackProgressLoop();
      resetVoiceBarHeights(msg.id);
      setPlayingAudioMsgId((prev) => (prev === msg.id ? null : prev));
      if (voiceAudioPlayerRef.current?.msgId === msg.id) {
        try {
          voiceAudioPlayerRef.current.sourceNode?.disconnect();
          voiceAudioPlayerRef.current.analyser?.disconnect();
        } catch {
          // Ignore cleanup errors
        }
        voiceAudioPlayerRef.current = null;
      }
      showMediaNotice('Unable to play this voice note.');
    };

    return player;
  };

  const seekVoiceNote = (msg: ChatMessage, ratio: number) => {
    if (!msg.audioUrl) return;
    const clamped = Math.min(1, Math.max(0, ratio));
    const pct = clamped * 100;
    setAudioProgressMap((prev) => ({ ...prev, [msg.id]: pct }));
    const player = ensureVoiceAudioPlayer(msg);
    if (!player) return;
    const applySeek = () => {
      const dur =
        Number.isFinite(player.audio.duration) && player.audio.duration > 0
          ? player.audio.duration
          : msg.audioDurationSec || 0;
      if (dur > 0) {
        player.audio.currentTime = clamped * dur;
        setAudioCurrentTimeMap((prev) => ({ ...prev, [msg.id]: Math.floor(clamped * dur) }));
      }
    };
    if (player.audio.readyState >= 1) {
      applySeek();
    } else {
      player.audio.addEventListener('loadedmetadata', applySeek, { once: true });
    }
  };

  const toggleVoicePlayback = (msg: ChatMessage) => {
    if (!msg.audioUrl) return;
    const current = voiceAudioPlayerRef.current;

    if (current && current.msgId === msg.id) {
      if (!current.audio.paused) {
        current.audio.pause();
        stopPlaybackProgressLoop();
        resetVoiceBarHeights(msg.id);
        setPlayingAudioMsgId(null);
      } else {
        const audioCtx = getReactAudioContext();
        if (audioCtx && audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        current.audio
          .play()
          .then(() => {
            setPlayingAudioMsgId(msg.id);
            startPlaybackProgressLoop(msg.id, current.audio, msg.audioDurationSec || 1);
          })
          .catch(() => {
            stopPlaybackProgressLoop();
            resetVoiceBarHeights(msg.id);
            setPlayingAudioMsgId(null);
          });
      }
      return;
    }

    const player = ensureVoiceAudioPlayer(msg);
    if (!player) return;

    setPlayingAudioMsgId(msg.id);
    player.audio.playbackRate = voiceSpeedRef.current;
    player.audio
      .play()
      .then(() => {
        startPlaybackProgressLoop(msg.id, player.audio, msg.audioDurationSec || 1);
      })
      .catch(() => {
        stopPlaybackProgressLoop();
        resetVoiceBarHeights(msg.id);
        setPlayingAudioMsgId(null);
        showMediaNotice('Unable to play this voice note.');
      });
  };

  const openPastedImagePreview = (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    const kb = Math.max(1, Math.round(file.size / 1024));
    setPendingPasteMedia({
      items: [{ kind: 'image', url: objectUrl, fileName: file.name || `pasted-image-${Date.now()}.png` }],
      fileName: file.name || `pasted-image-${Date.now()}.png`,
      fileSize: kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`,
      caption: '',
      viewOnce: false,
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

  const showMediaNotice = (msg: string) => {
    setMediaNotice(msg);
    window.setTimeout(() => {
      setMediaNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const handleSendPendingImage = async () => {
    if (!pendingPasteMedia || pendingPasteMedia.items.length === 0) return;
    getReactAudioContext();
    const currentMode = readStoredMode();
    setSendMode(currentMode);

    const pendingSnapshot = pendingPasteMedia;
    setPendingPasteMedia(null);

    const hasVideos = pendingSnapshot.items.some((item) => item.kind === 'video');

    const runVideoBatch = async (
      items: (MediaItem & { rawFile?: File; meta?: ReactVideoMeta })[],
      startIndex: number,
      batchCaption: string,
      batchMode: 'text' | 'data',
      initialCumulativeBytes: number
    ) => {
      setPausedBatch(null);
      let cumulativeVideoBytes = initialCumulativeBytes;
      const total = items.length;
      const compressionJobs = new Map<number, Promise<Blob>>();
      const getCompressionJob = (idx: number, reportProgress: boolean): Promise<Blob> | null => {
        if (idx < startIndex || idx >= total) return null;
        const existing = compressionJobs.get(idx);
        if (existing) return existing;
        const entry = items[idx];
        if (entry.kind !== 'video' || !entry.rawFile || !entry.meta) return null;
        const label = `Sending ${idx + 1}/${total}...`;
        const job = compressReactVideoWithRetry(
          entry.rawFile,
          entry.meta,
          reportProgress
            ? (pct) => {
                setUploadStatus({
                  label: `${label} Compressing (720p)`,
                  pct: Math.round(pct * 0.7),
                });
              }
            : undefined,
          reportProgress
            ? (attempt) => {
                setUploadStatus({
                  label: `${label} Retrying compression (${attempt}/3)...`,
                  pct: 12,
                });
              }
            : undefined
        );
        compressionJobs.set(idx, job);
        return job;
      };

      for (let i = startIndex; i < total; i += 1) {
        const item = items[i];
        const stepLabel = `Sending ${i + 1}/${total}...`;

        if (item.kind === 'video' && item.rawFile && item.meta) {
          setUploadStatus({ label: `${stepLabel} Compressing (720p)`, pct: 10 });
          let compressedBlob: Blob;
          try {
            const job = getCompressionJob(i, true);
            compressedBlob = job ? await job : item.rawFile;
          } catch (err) {
            if (err instanceof Error && err.message === 'VIDEO_TOO_LONG_TRIM') {
              setUploadStatus(null);
              showMediaNotice('Video too long, trim?');
              return;
            }
            setPausedBatch({
              items,
              startIndex: i,
              caption: batchCaption,
              mode: batchMode,
              cumulativeVideoBytes,
            });
            setUploadStatus({
              label: `Stopped on ${i + 1}/${total} — Tap Resume`,
              pct: 45,
              isError: true,
            });
            showMediaNotice('Upload paused. Tap Resume to retry remaining segments.');
            return;
          }

          if (
            compressedBlob.size > MAX_SINGLE_VIDEO_BYTES ||
            cumulativeVideoBytes + compressedBlob.size > MAX_VIDEO_BATCH_TOTAL_BYTES
          ) {
            setUploadStatus(null);
            showMediaNotice('Video too long, trim?');
            return;
          }
          cumulativeVideoBytes += compressedBlob.size;

          for (let nextIdx = i + 1; nextIdx < total; nextIdx += 1) {
            if (items[nextIdx].kind === 'video') {
              getCompressionJob(nextIdx, false)?.catch(() => {});
              break;
            }
          }

          setUploadStatus({ label: stepLabel, pct: 95 });
          const finalUrl = compressedBlob !== item.rawFile
            ? URL.createObjectURL(compressedBlob)
            : item.url;
          const nowMs = Date.now();
          setMessages((prev) => [
            ...prev,
            {
              id: `msg-${nowMs}-${i}`,
              sender: 'me',
              text: i === 0 ? batchCaption : '',
              videoUrl: finalUrl,
              videoThumbUrl: item.thumbUrl,
              videoDuration: item.duration,
              mode: batchMode,
              timestamp: formatCurrentTime(),
              sentAtMs: nowMs,
              delivered: true,
              deliveredAtMs: nowMs + 700,
              read: false,
            },
          ]);
        } else {
          setUploadStatus({ label: stepLabel, pct: 80 });
          const nowMs = Date.now();
          setMessages((prev) => [
            ...prev,
            {
              id: `msg-${nowMs}-${i}`,
              sender: 'me',
              text: i === 0 ? batchCaption : '',
              imageUrl: item.url,
              mode: batchMode,
              timestamp: formatCurrentTime(),
              sentAtMs: nowMs,
              delivered: true,
              deliveredAtMs: nowMs + 700,
              read: false,
            },
          ]);
        }
      }
      setUploadStatus(null);
    };

    if (hasVideos) {
      await runVideoBatch(pendingSnapshot.items, 0, pendingSnapshot.caption.trim(), currentMode, 0);
      return;
    }

    const isSingleImage =
      pendingSnapshot.items.length === 1 && pendingSnapshot.items[0].kind === 'image';
    const nowMs = Date.now();

    if (isSingleImage) {
      const single = pendingSnapshot.items[0];
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${nowMs}`,
          sender: 'me',
          text: pendingSnapshot.caption.trim(),
          imageUrl: single.url,
          viewOnce: pendingSnapshot.viewOnce,
          viewOnceOpened: false,
          mode: currentMode,
          timestamp: formatCurrentTime(),
          sentAtMs: nowMs,
          delivered: true,
          deliveredAtMs: nowMs + 700,
          read: false,
        },
      ]);
    } else {
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${nowMs}`,
          sender: 'me',
          text: pendingSnapshot.caption.trim(),
          mediaItems: pendingSnapshot.items,
          mode: currentMode,
          timestamp: formatCurrentTime(),
          sentAtMs: nowMs,
          delivered: true,
          deliveredAtMs: nowMs + 700,
          read: false,
        },
      ]);
    }
  };

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>, kind: 'image' | 'file') => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    setAttachOpen(false);
    if (picked.length === 0) return;

    const currentMode = readStoredMode();
    setSendMode(currentMode);

    if (kind === 'image') {
      const mediaFiles = picked.filter(
        (f) => f.type.startsWith('image/') || f.type.startsWith('video/')
      );
      if (mediaFiles.length === 0) return;

      const validFiles: File[] = [];
      for (const f of mediaFiles) {
        if (f.type.startsWith('image/') && f.size > MAX_IMAGE_BYTES) {
          showMediaNotice(`${f.name} exceeds 20 MB image limit.`);
          continue;
        }
        if (f.type.startsWith('video/') && f.size > MAX_SINGLE_VIDEO_BYTES) {
          showMediaNotice('Video too long, trim?');
          return;
        }
        validFiles.push(f);
      }

      if (validFiles.length === 0) return;
      const totalBytes = validFiles.reduce((sum, f) => sum + f.size, 0);
      const items = await Promise.all(
        validFiles.map(async (f): Promise<MediaItem & { rawFile?: File; meta?: ReactVideoMeta }> => {
          const url = URL.createObjectURL(f);
          if (f.type.startsWith('video/')) {
            const meta = await extractReactVideoMeta(f);
            return {
              kind: 'video',
              url,
              thumbUrl: meta.thumbUrl,
              duration: meta.duration,
              fileName: f.name,
              rawFile: f,
              meta,
            };
          }
          return { kind: 'image', url, fileName: f.name, rawFile: f };
        })
      );

      if (items.length === 0) return;
      const kb = Math.max(1, Math.round(totalBytes / 1024));
      setPendingPasteMedia({
        items,
        fileName: items.length > 1 ? `${items.length} photos/videos` : items[0].fileName || 'Media',
        fileSize: kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`,
        caption: '',
        viewOnce: false,
      });
      return;
    }

    const file = picked[0];
    const nowMs = Date.now();
    setMessages((prev) => [
      ...prev,
      {
        id: `msg-${nowMs}`,
        sender: 'me',
        text: `Shared file: ${file.name}`,
        fileName: file.name,
        mode: currentMode,
        timestamp: formatCurrentTime(),
        sentAtMs: nowMs,
        delivered: true,
        deliveredAtMs: nowMs + 700,
        read: false,
      },
    ]);
  };

  const handleOpenViewOnce = (msg: ChatMessage) => {
    if (!msg.viewOnce || msg.viewOnceOpened) return;
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, viewOnceOpened: true } : m))
    );
    setViewOnceModal(msg);
  };

  const scrollToMessage = (id: string) => {
    const el = messageRefs.current[id];
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const toggleReaction = (messageId: string, emoji: string) => {
    const targetMsg = messages.find((m) => m.id === messageId);
    const isAdding = !targetMsg?.reactions?.[emoji]?.byMe;
    if (isAdding) {
      const key = `${messageId}::${emoji}`;
      setReactionPopCounts((prev) => ({ ...prev, [key]: (prev[key] || 0) + 1 }));
    }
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

  const handleBubblePointerDown = (e: React.PointerEvent<HTMLDivElement>, msg: ChatMessage) => {
    if (e.button === 2) return;
    if ((e.target as HTMLElement).closest('button')) return;
    clearLongPress();
    pressStartRef.current = { x: e.clientX, y: e.clientY };
    longPressTimerRef.current = window.setTimeout(() => {
      if (msg.sender === 'me') {
        setMessageInfoMsgId(msg.id);
      } else {
        setReactionPickerMsgId(msg.id);
      }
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
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="text-[16px] font-bold leading-[1.2] text-white truncate">Yaw</span>
              {pendingNewMessages > 0 && (
                <span
                  aria-label={`${pendingNewMessages} unread messages`}
                  className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold leading-[18px] text-center tabular-nums shrink-0 ${
                    sendMode === 'text' ? 'bg-[#25D366] text-[#07131A]' : 'bg-[#2A7FFF] text-white'
                  }`}
                >
                  {pendingNewMessages > 99 ? '99+' : pendingNewMessages}
                </span>
              )}
            </span>
            <span
              className={`text-[11.5px] leading-[1.2] truncate ${
                partnerTyping
                  ? sendMode === 'text'
                    ? 'text-[#25D366] font-semibold'
                    : 'text-[#3B9BFF] font-semibold'
                  : sendMode === 'text'
                  ? 'text-[#25D366]'
                  : 'text-[#3B9BFF]'
              }`}
            >
              {partnerTyping ? 'typing...' : 'Online'}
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

        {/* POOR NETWORK / PENDING SEND BANNER */}
        {(reconnectingFlash ||
          networkState !== 'online' ||
          messages.some((m) => m.deliveryStatus === 'pending' || m.deliveryStatus === 'failed')) && (
          <div
            role="status"
            aria-live="polite"
            className={`shrink-0 flex items-center justify-center gap-2 px-3.5 py-1.5 border-b text-[11.5px] font-semibold z-15 ${
              reconnectingFlash
                ? 'bg-emerald-950/90 border-emerald-500/35 text-emerald-200'
                : networkState === 'offline'
                ? 'bg-red-950/90 border-red-500/35 text-red-200'
                : 'bg-amber-950/90 border-amber-500/35 text-amber-100'
            }`}
          >
            {reconnectingFlash ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Back online — pending messages sent</span>
              </>
            ) : networkState === 'offline' ? (
              <>
                <WifiOff className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {(() => {
                    const unsent = messages.filter((m) => m.deliveryStatus === 'pending' || m.deliveryStatus === 'failed').length;
                    return unsent > 0
                      ? `No internet — ${unsent} message${unsent === 1 ? " hasn't" : "s haven't"} sent yet`
                      : "Offline — messages will send once you're back online";
                  })()}
                </span>
              </>
            ) : (
              <>
                <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                <span className="truncate">
                  {messages.some((m) => m.deliveryStatus === 'pending' || m.deliveryStatus === 'failed')
                    ? 'Poor network — your message has not been sent yet'
                    : 'Slow connection — sending may take a moment'}
                </span>
              </>
            )}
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
            const quotedBg = !isMe
              ? 'bg-[#1A5EC6]'
              : msg.mode === 'text'
              ? 'bg-[#004236]'
              : 'bg-[#0C3770]';
            const isOpenedViewOnce = Boolean(msg.viewOnce && msg.viewOnceOpened);
            const hasMediaGrid = Boolean(msg.mediaItems && msg.mediaItems.length > 0);
            const hasMediaAttachment = Boolean(
              msg.imageUrl || msg.videoUrl || msg.audioUrl || hasMediaGrid || msg.fileName || msg.viewOnce
            );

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
                  onPointerDown={(e) => handleBubblePointerDown(e, msg)}
                  onPointerMove={handleBubblePointerMove}
                  onPointerUp={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    if (isMe) {
                      setMessageInfoMsgId(msg.id);
                    } else {
                      setReactionPickerMsgId(msg.id);
                    }
                  }}
                  className={`relative w-fit max-w-[75%] ${
                    isOpenedViewOnce
                      ? 'px-[12px] py-[8px] rounded-[20px]'
                      : 'px-[8px] py-[6px] rounded-[18px]'
                  } text-[14px] leading-[1.35] break-words select-none transition-transform duration-150 ${bubbleColorClasses} ${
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

                  {isOpenedViewOnce ? (
                    <div className="inline-flex items-center gap-[7px] whitespace-nowrap">
                      <RotateCcw className="w-[15px] h-[15px] shrink-0 text-white/85" />
                      <span className="italic text-[13px] font-medium leading-none text-white">
                        Opened
                      </span>
                      <span className="inline-flex items-center gap-[3px] ml-[2px] leading-none whitespace-nowrap">
                        <span className="inline-flex items-center text-[10px] leading-none text-white/70 tabular-nums">
                          {msg.timestamp}
                        </span>
                        {isMe && <MessageStatusIcon msg={msg} onRetry={handleRetryMessage} />}
                      </span>
                    </div>
                  ) : (
                    <>
                      {msg.replyTo && (
                        <button
                          type="button"
                          onClick={() => scrollToMessage(msg.replyTo!.id)}
                          className={`w-full text-left px-[8px] py-[6px] mb-[5px] rounded-[8px] border-l-[3px] border-white/30 cursor-pointer ${quotedBg} ${
                            msg.replyTo.mediaType
                              ? 'flex items-center justify-between gap-2.5'
                              : 'flex flex-col gap-0.5'
                          }`}
                        >
                          {msg.replyTo.mediaType ? (
                            <>
                              <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                <span className="text-[13px] font-bold leading-tight text-white truncate">
                                  {msg.replyTo.senderName}
                                </span>
                                <span className="text-[12px] leading-tight text-white/80 truncate">
                                  {msg.replyTo.mediaType === 'video' ? '🎥 Video' : '🖼️ Photo'}
                                </span>
                              </div>
                              {msg.replyTo.thumbUrl && (
                                <img
                                  src={msg.replyTo.thumbUrl}
                                  alt="Replied media"
                                  className="w-[48px] h-[48px] rounded-[6px] object-cover shrink-0 bg-black/20"
                                />
                              )}
                            </>
                          ) : (
                            <>
                              <span className="text-[13px] font-bold leading-tight text-white truncate">
                                {msg.replyTo.senderName}
                              </span>
                              <span className="text-[12px] text-white/80 truncate">
                                {msg.replyTo.text}
                              </span>
                            </>
                          )}
                        </button>
                      )}

                      {msg.viewOnce ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenViewOnce(msg);
                          }}
                          className="w-[150px] min-h-[56px] rounded-[12px] bg-white/15 hover:bg-white/20 text-white flex items-center justify-center gap-2 text-[13.5px] font-semibold cursor-pointer mb-1 transition"
                        >
                          <Eye className="w-4 h-4" />
                          <span>View Once</span>
                        </button>
                      ) : hasMediaGrid ? (
                        <div className="grid grid-cols-2 gap-[2px] w-[236px] max-w-full rounded-[10px] overflow-hidden mb-1">
                          {msg.mediaItems!.slice(0, 4).map((item, cellIdx) => {
                            const total = msg.mediaItems!.length;
                            const overflowCount = Math.max(0, total - 4);
                            const isOverflowCell = cellIdx === 3 && overflowCount > 0;
                            const isThreeLast = total === 3 && cellIdx === 2;
                            const previewSrc = item.thumbUrl || item.url;
                            return (
                              <button
                                key={`${msg.id}-cell-${cellIdx}`}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setViewerState({
                                    message: msg,
                                    items: msg.mediaItems!,
                                    index: cellIdx,
                                  });
                                }}
                                aria-label={`Open media ${cellIdx + 1}`}
                                className={`relative p-0 border-0 rounded-[10px] overflow-hidden bg-black/30 cursor-pointer ${
                                  isThreeLast ? 'col-span-2 aspect-[2/1]' : 'aspect-square'
                                }`}
                              >
                                {item.kind === 'video' && !item.thumbUrl ? (
                                  <video
                                    src={item.url}
                                    muted
                                    playsInline
                                    preload="metadata"
                                    className={`w-full h-full object-cover ${
                                      isOverflowCell ? 'blur-[4px] brightness-75 scale-110' : ''
                                    }`}
                                  />
                                ) : (
                                  <img
                                    src={previewSrc}
                                    alt={item.fileName || `Media ${cellIdx + 1}`}
                                    className={`w-full h-full object-cover ${
                                      isOverflowCell ? 'blur-[4px] brightness-75 scale-110' : ''
                                    }`}
                                  />
                                )}
                                {item.kind === 'video' && !isOverflowCell && (
                                  <>
                                    <span className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full border-2 border-white bg-black/35 backdrop-blur-sm flex items-center justify-center text-white shadow-lg">
                                      <Play className="w-5 h-5 fill-current ml-0.5" />
                                    </span>
                                    <span className="pointer-events-none absolute left-1.5 bottom-1 text-[11px] font-semibold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
                                      {item.duration || '0:00'}
                                    </span>
                                  </>
                                )}
                                {isOverflowCell && (
                                  <span className="pointer-events-none absolute inset-0 bg-black/45 flex items-center justify-center text-[22px] font-bold text-white">
                                    +{overflowCount}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      ) : msg.videoUrl ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setViewerState({
                              message: msg,
                              items: [
                                {
                                  kind: 'video',
                                  url: msg.videoUrl!,
                                  thumbUrl: msg.videoThumbUrl,
                                  duration: msg.videoDuration,
                                  fileName: msg.text || 'aizerchat-video.mp4',
                                },
                              ],
                              index: 0,
                            });
                          }}
                          aria-label="Open attached video"
                          className="relative block w-[220px] max-w-full aspect-[4/3] p-0 border-0 bg-black/30 rounded-[10px] mb-1 overflow-hidden cursor-pointer"
                        >
                          {msg.videoThumbUrl ? (
                            <img
                              src={msg.videoThumbUrl}
                              alt="Shared video"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <video
                              src={msg.videoUrl}
                              muted
                              playsInline
                              preload="metadata"
                              className="w-full h-full object-cover"
                            />
                          )}
                          <span className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full border-2 border-white bg-black/35 backdrop-blur-sm flex items-center justify-center text-white shadow-lg">
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </span>
                          <span className="pointer-events-none absolute left-1.5 bottom-1 text-[11px] font-semibold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
                            {msg.videoDuration || '0:00'}
                          </span>
                        </button>
                      ) : msg.imageUrl ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setViewerState({
                              message: msg,
                              items: [
                                {
                                  kind: 'image',
                                  url: msg.imageUrl!,
                                  fileName: msg.text || 'aizerchat-image.png',
                                },
                              ],
                              index: 0,
                            });
                          }}
                          aria-label="Open attached image"
                          className="block p-0 border-0 bg-transparent rounded-[12px] mb-1 overflow-hidden cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                        >
                          <img
                            src={msg.imageUrl}
                            alt={msg.text || 'Shared photo'}
                            className="block max-w-[220px] w-full rounded-[12px] object-cover"
                          />
                        </button>
                      ) : null}

                      {msg.audioUrl && (() => {
                        const isPendingVoice = msg.deliveryStatus === 'pending';
                        const isPlayingThis = playingAudioMsgId === msg.id;
                        const isScrubbingThis = scrubbingMsgId === msg.id;
                        const progressPct = Math.max(0, Math.min(100, audioProgressMap[msg.id] ?? 0));
                        const dotBgClass =
                          msg.mode === 'text' ? 'bg-[#25D366]' : 'bg-[#0A84FF]';
                        const activeColorClass =
                          isMe && msg.mode === 'text'
                            ? 'bg-[#6EE7B7] shadow-[0_0_8px_rgba(110,231,183,0.65)]'
                            : 'bg-[#7DD3FC] shadow-[0_0_8px_rgba(125,211,252,0.65)]';
                        const durationText =
                          (audioProgressMap[msg.id] ?? 0) > 0 && (audioCurrentTimeMap[msg.id] ?? 0) > 0
                            ? formatVideoDuration(audioCurrentTimeMap[msg.id] ?? 0)
                            : msg.audioDuration || '0:00';

                        return (
                          <div className="flex items-center gap-2.5 min-w-[238px] sm:min-w-[258px] py-1 pr-0.5">
                            <div className="relative w-11 h-11 shrink-0">
                              <img
                                src="/images/profile.jpg"
                                alt={isMe ? 'You' : 'Contact'}
                                className="w-11 h-11 rounded-full object-cover border border-white/15"
                              />
                              <span
                                className={`absolute -right-0.5 -bottom-0.5 w-[18px] h-[18px] rounded-full flex items-center justify-center ring-2 ${
                                  isMe
                                    ? msg.mode === 'text'
                                      ? 'ring-[#005C4B]'
                                      : 'ring-[#134E9E]'
                                    : 'ring-[#1C2A32]'
                                } ${dotBgClass} text-white`}
                              >
                                <Mic className="w-2.5 h-2.5 stroke-[2.5]" />
                              </span>
                            </div>

                            {isPendingVoice ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setMessages((prev) => prev.filter((item) => item.id !== msg.id));
                                }}
                                aria-label="Cancel voice note upload"
                                title="Cancel voice note"
                                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 text-white flex items-center justify-center shrink-0 cursor-pointer transition"
                              >
                                <X className="w-4 h-4 stroke-[2.25]" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleVoicePlayback(msg);
                                }}
                                aria-label={isPlayingThis ? 'Pause voice note' : 'Play voice note'}
                                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 text-white flex items-center justify-center shrink-0 cursor-pointer transition"
                              >
                                {isPlayingThis ? (
                                  <Pause className="w-4 h-4 fill-current" />
                                ) : (
                                  <Play className="w-4 h-4 fill-current ml-0.5" />
                                )}
                              </button>
                            )}

                            <div className="flex-1 min-w-0 flex flex-col gap-1 pt-0.5">
                              {isPendingVoice ? (
                                <div className="relative h-6 flex items-center">
                                  <div className="relative w-full h-[3px] rounded-full bg-white/25 overflow-visible">
                                    <div className="h-full w-0 rounded-full bg-white/80" />
                                    <span
                                      className={`absolute top-1/2 -left-[1px] -translate-y-1/2 w-[11px] h-[11px] rounded-full shadow-[0_0_0_2px_rgba(0,0,0,0.22)] ${dotBgClass}`}
                                    />
                                  </div>
                                </div>
                              ) : (
                                <div
                                  role="slider"
                                  aria-label="Seek voice note"
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  aria-valuenow={Math.round(progressPct)}
                                  tabIndex={0}
                                  onPointerDown={(e) => {
                                    e.stopPropagation();
                                    setScrubbingMsgId(msg.id);
                                    try {
                                      e.currentTarget.setPointerCapture(e.pointerId);
                                    } catch {
                                      // Ignore capture errors
                                    }
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    if (rect.width > 0) {
                                      seekVoiceNote(msg, (e.clientX - rect.left) / rect.width);
                                    }
                                  }}
                                  onPointerMove={(e) => {
                                    if (scrubbingMsgId !== msg.id) return;
                                    e.stopPropagation();
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    if (rect.width > 0) {
                                      seekVoiceNote(msg, (e.clientX - rect.left) / rect.width);
                                    }
                                  }}
                                  onPointerUp={(e) => {
                                    if (scrubbingMsgId !== msg.id) return;
                                    setScrubbingMsgId(null);
                                    try {
                                      e.currentTarget.releasePointerCapture(e.pointerId);
                                    } catch {
                                      // Ignore release errors
                                    }
                                  }}
                                  onPointerCancel={() => setScrubbingMsgId(null)}
                                  className="relative flex-1 min-w-0 flex items-center gap-[2.5px] h-6 cursor-pointer touch-none select-none py-0.5"
                                >
                                  {VOICE_WAVEFORM_HEIGHTS.map((heightPx, barIdx) => {
                                    const barStart = (barIdx / VOICE_WAVEFORM_HEIGHTS.length) * 100;
                                    const barEnd = ((barIdx + 1) / VOICE_WAVEFORM_HEIGHTS.length) * 100;
                                    const isPlayed = progressPct >= barEnd;
                                    const isActiveBar =
                                      isPlayingThis && progressPct >= barStart && progressPct < barEnd;
                                    return (
                                      <span
                                        key={`${msg.id}-wave-${barIdx}`}
                                        ref={(el) => {
                                          if (!voiceBarRefs.current[msg.id]) {
                                            voiceBarRefs.current[msg.id] = [];
                                          }
                                          voiceBarRefs.current[msg.id][barIdx] = el;
                                        }}
                                        className={`flex-1 rounded-full origin-center pointer-events-none ${
                                          isScrubbingThis
                                            ? 'transition-colors duration-75'
                                            : isPlayingThis
                                            ? 'transition-colors duration-150 will-change-[height]'
                                            : 'transition-all duration-200'
                                        } ${
                                          isActiveBar
                                            ? activeColorClass
                                            : isPlayed
                                            ? 'bg-white shadow-[0_0_4px_rgba(255,255,255,0.45)]'
                                            : 'bg-white/30'
                                        }`}
                                        style={{ height: `${heightPx}px` }}
                                      />
                                    );
                                  })}
                                  <span
                                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-[10px] h-[10px] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.4)] pointer-events-none"
                                    style={{ left: `${progressPct}%` }}
                                  />
                                </div>
                              )}

                              <div className="flex items-center justify-between gap-2 text-[11px] leading-none text-white/80 tabular-nums">
                                <span className="inline-flex items-center gap-1.5 min-w-0">
                                  <span className="font-medium">
                                    {isPendingVoice
                                      ? msg.audioFileSize || msg.audioDuration || '0:00'
                                      : durationText}
                                  </span>
                                  {!isPendingVoice && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        const nextSpeed = setStoredVoiceSpeed(getNextVoiceSpeed(voiceSpeed));
                                        setVoiceSpeed(nextSpeed);
                                        showMediaNotice(`Voice speed: ${formatSpeedLabel(nextSpeed)}`);
                                      }}
                                      aria-label={`Playback speed ${formatSpeedLabel(voiceSpeed)}`}
                                      title="Change playback speed"
                                      className="px-1.5 py-[2px] rounded-full bg-white/20 hover:bg-white/30 active:scale-90 text-white text-[9.5px] font-bold leading-none cursor-pointer transition tabular-nums"
                                    >
                                      {formatSpeedLabel(voiceSpeed)}
                                    </button>
                                  )}
                                </span>
                                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                                  <span className="text-[10.5px] text-white/75">{msg.timestamp}</span>
                                  {isMe && isPendingVoice ? (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        showMediaNotice(
                                          'Not sent yet — no internet connection.'
                                        );
                                      }}
                                      title="Not sent yet — no internet connection"
                                      aria-label="Not sent yet due to no internet connection"
                                      className="inline-flex items-center text-white/90 hover:text-white cursor-pointer"
                                    >
                                      <Clock className="w-[12.5px] h-[12.5px]" />
                                    </button>
                                  ) : (
                                    isMe && <MessageStatusIcon msg={msg} onRetry={handleRetryMessage} />
                                  )}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      {msg.fileName && (
                        <div className="flex items-center gap-2 py-0.5">
                          <FileText className="w-4 h-4 shrink-0 text-white" />
                          <span className="text-[13px] font-medium truncate">{msg.fileName}</span>
                        </div>
                      )}

                      {hasMediaAttachment ? (
                        msg.text ? (
                          <div className="mt-0.5">
                            {msg.forwarded && (
                              <div className="flex items-center gap-1 text-[10.5px] italic text-white/70 mb-0.5">
                                <Forward className="w-3 h-3 shrink-0" />
                                <span>Forwarded</span>
                              </div>
                            )}
                            <span className="whitespace-pre-wrap">{msg.text}</span>
                            {msg.edited && (
                              <span className="ml-1 text-[10px] italic text-white/65">edited</span>
                            )}
                            <span className="inline-flex items-center gap-[3px] ml-[4px] align-middle leading-none whitespace-nowrap">
                              <span className="inline-flex items-center text-[10px] leading-none text-white/70 tabular-nums">
                                {msg.timestamp}
                              </span>
                              {isMe && <MessageStatusIcon msg={msg} onRetry={handleRetryMessage} />}
                            </span>
                          </div>
                        ) : msg.audioUrl ? null : (
                          <div className="mt-[2px] flex items-center justify-end gap-[3px] leading-none">
                            <span className="inline-flex items-center text-[10px] leading-none text-white/70 tabular-nums whitespace-nowrap">
                              {msg.timestamp}
                            </span>
                            {isMe && <MessageStatusIcon msg={msg} onRetry={handleRetryMessage} />}
                          </div>
                        )
                      ) : (
                        <div>
                          {msg.forwarded && (
                            <div className="flex items-center gap-1 text-[10.5px] italic text-white/70 mb-0.5">
                              <Forward className="w-3 h-3 shrink-0" />
                              <span>Forwarded</span>
                            </div>
                          )}
                          <span className="whitespace-pre-wrap">{msg.text}</span>
                          {msg.edited && (
                            <span className="ml-1 text-[10px] italic text-white/65">edited</span>
                          )}
                          <span className="inline-flex items-center gap-[3px] ml-[4px] align-middle leading-none whitespace-nowrap">
                            <span className="inline-flex items-center text-[10px] leading-none text-white/70 tabular-nums">
                              {msg.timestamp}
                            </span>
                            {isMe && <MessageStatusIcon msg={msg} onRetry={handleRetryMessage} />}
                          </span>
                        </div>
                      )}
                    </>
                  )}

                  {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {Object.entries(msg.reactions).map(([emoji, info]) => {
                        const popKey = reactionPopCounts[`${msg.id}::${emoji}`] || 0;
                        return (
                          <button
                            key={`${emoji}-${popKey}`}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleReaction(msg.id, emoji);
                            }}
                            className={`animate-reaction-pop inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[12px] leading-none border cursor-pointer transition hover:scale-105 active:scale-95 ${
                              info.byMe
                                ? 'bg-black/30 border-white/40 text-white'
                                : 'bg-black/20 border-white/20 text-white/95'
                            }`}
                          >
                            <span>{emoji}</span>
                            {info.count > 1 && <span className="text-[10px] tabular-nums">{info.count}</span>}
                          </button>
                        );
                      })}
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

        {/* POLISHED TYPING INDICATOR PILL */}
        {partnerTyping && (
          <div className="shrink-0 self-start mx-3.5 my-1.5 inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-[#141C23]/92 border border-white/10 shadow-[0_6px_18px_rgba(0,0,0,0.28)] text-[11.5px] font-medium text-slate-300 z-10">
            <span className={`w-1.5 h-1.5 rounded-full animate-bounce ${sendMode === 'text' ? 'bg-[#25D366]' : 'bg-[#3B9BFF]'}`} />
            <span className={`w-1.5 h-1.5 rounded-full animate-bounce [animation-delay:150ms] ${sendMode === 'text' ? 'bg-[#25D366]' : 'bg-[#3B9BFF]'}`} />
            <span className={`w-1.5 h-1.5 rounded-full animate-bounce [animation-delay:300ms] ${sendMode === 'text' ? 'bg-[#25D366]' : 'bg-[#3B9BFF]'}`} />
            <span className="ml-0.5 leading-none">Yaw is typing...</span>
          </div>
        )}

        {mediaNotice && (
          <div className="shrink-0 px-4 py-2 bg-[#141C23] border-t border-white/[0.09] text-center text-xs font-medium text-white">
            {mediaNotice}
          </div>
        )}

        {uploadStatus && (
          <div className={`shrink-0 px-3.5 py-2 bg-[#11191E] border-t flex flex-col gap-1.5 ${uploadStatus.isError ? 'border-amber-500/40' : 'border-white/[0.09]'}`}>
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-white">
              <span className="truncate">{uploadStatus.label}</span>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`tabular-nums ${uploadStatus.isError ? 'text-amber-400' : 'text-[#58A6FF]'}`}>{uploadStatus.pct}%</span>
                {pausedBatch && (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        getReactAudioContext();
                        const snapshot = pausedBatch;
                        if (!snapshot) return;
                        setPausedBatch(null);
                        let cumBytes = snapshot.cumulativeVideoBytes;
                        const total = snapshot.items.length;
                        for (let i = snapshot.startIndex; i < total; i += 1) {
                          const item = snapshot.items[i];
                          const stepLabel = `Sending ${i + 1}/${total}...`;
                          if (item.kind === 'video' && item.rawFile && item.meta) {
                            setUploadStatus({ label: `${stepLabel} Resuming...`, pct: 15 });
                            try {
                              const blob = await compressReactVideoWithRetry(
                                item.rawFile,
                                item.meta,
                                (pct) => setUploadStatus({ label: `${stepLabel} Compressing (720p)`, pct: Math.round(pct * 0.7) }),
                                (attempt) => setUploadStatus({ label: `${stepLabel} Retrying compression (${attempt}/3)...`, pct: 12 })
                              );
                              if (blob.size > MAX_SINGLE_VIDEO_BYTES || cumBytes + blob.size > MAX_VIDEO_BATCH_TOTAL_BYTES) {
                                setUploadStatus(null);
                                showMediaNotice('Video too long, trim?');
                                return;
                              }
                              cumBytes += blob.size;
                              const finalUrl = blob !== item.rawFile ? URL.createObjectURL(blob) : item.url;
                              const nowMs = Date.now();
                              setMessages((prev) => [
                                ...prev,
                                {
                                  id: `msg-${nowMs}-${i}`,
                                  sender: 'me',
                                  text: i === 0 ? snapshot.caption : '',
                                  videoUrl: finalUrl,
                                  videoThumbUrl: item.thumbUrl,
                                  videoDuration: item.duration,
                                  mode: snapshot.mode,
                                  timestamp: formatCurrentTime(),
                                  sentAtMs: nowMs,
                                  delivered: true,
                                  deliveredAtMs: nowMs + 700,
                                  read: false,
                                },
                              ]);
                            } catch {
                              setPausedBatch({ ...snapshot, startIndex: i, cumulativeVideoBytes: cumBytes });
                              setUploadStatus({ label: `Stopped on ${i + 1}/${total} — Tap Resume`, pct: 45, isError: true });
                              return;
                            }
                          } else {
                            const nowMs = Date.now();
                            setMessages((prev) => [
                              ...prev,
                              {
                                id: `msg-${nowMs}-${i}`,
                                sender: 'me',
                                text: i === 0 ? snapshot.caption : '',
                                imageUrl: item.url,
                                mode: snapshot.mode,
                                timestamp: formatCurrentTime(),
                                sentAtMs: nowMs,
                                delivered: true,
                                deliveredAtMs: nowMs + 700,
                                read: false,
                              },
                            ]);
                          }
                        }
                        setUploadStatus(null);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold text-white ${sendMode === 'text' ? 'bg-[#25D366]' : 'bg-[#2A7FFF]'}`}
                    >
                      Resume
                    </button>
                    <button
                      type="button"
                      aria-label="Dismiss failed upload"
                      onClick={() => {
                        setPausedBatch(null);
                        setUploadStatus(null);
                      }}
                      className="w-5 h-5 rounded-full bg-white/15 text-white/80 text-[10px] flex items-center justify-center"
                    >
                      ✕
                    </button>
                  </>
                )}
              </div>
            </div>
            <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-150 ${
                  uploadStatus.isError ? 'bg-amber-500' : sendMode === 'text' ? 'bg-[#25D366]' : 'bg-[#2A7FFF]'
                }`}
                style={{ width: `${uploadStatus.pct}%` }}
              />
            </div>
          </div>
        )}

        {/* REPLY PREVIEW BAR */}
        {replyingTo && (
          <div className="shrink-0 flex items-center justify-between gap-2.5 px-3 py-2 bg-[#11191E] border-t border-white/[0.09]">
            <div className="min-w-0 flex-1 flex flex-col gap-0.5 pl-2">
              <span className="text-[11px] font-bold text-[#2A7FFF]">
                Replying to {replyingTo.sender === 'me' ? 'You' : 'Yaw'}
              </span>
              <span className="text-[12px] text-[#8E9BA3] truncate">
                {replyingTo.text ||
                  replyingTo.fileName ||
                  (replyingTo.audioUrl
                    ? `Voice message (${replyingTo.audioDuration || '0:00'})`
                    : replyingTo.videoUrl
                    ? '🎥 Video'
                    : '🖼️ Media')}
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

        {/* VOICE RECORDING BAR (2-row WhatsApp-style panel matching reference video) */}
        {isRecording ? (
          <div className="shrink-0 px-3.5 pt-3 pb-3.5 bg-[#1C272E] border-t border-white/[0.08] flex flex-col gap-3 relative z-20">
            <div className="flex items-center gap-3 min-h-[28px]">
              <span className="text-[16px] font-medium text-white tabular-nums tracking-[0.01em] shrink-0 min-w-[44px]">
                {formatVideoDuration(recordingSeconds)}
              </span>
              <div
                aria-hidden="true"
                className="flex-1 min-w-0 h-[26px] flex items-center justify-end gap-[2.5px] overflow-hidden"
              >
                {recordingWaveBars.map((barHeight, idx) => (
                  <span
                    key={`rec-bar-${idx}`}
                    className={`w-[2.5px] shrink-0 rounded-full transition-[height] duration-75 ${
                      isRecordingPaused ? 'bg-white/40' : 'bg-white/95'
                    }`}
                    style={{ height: `${barHeight}px` }}
                  />
                ))}
              </div>
            </div>

            {isRecordingPaused && recPreviewReady && (
              <div className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-2xl bg-white/[0.07] border border-white/[0.1]">
                <button
                  type="button"
                  onClick={toggleRecPreviewPlayback}
                  aria-label={recPreviewPlaying ? 'Pause recording preview' : 'Preview recording'}
                  className={`w-7 h-7 rounded-full text-white flex items-center justify-center shrink-0 active:scale-90 transition cursor-pointer ${
                    sendMode === 'text' ? 'bg-[#25D366]' : 'bg-[#0A84FF]'
                  }`}
                >
                  {recPreviewPlaying ? (
                    <Pause className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  )}
                </button>
                <div
                  role="slider"
                  aria-label="Seek recording preview"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(recPreviewProgressPct)}
                  tabIndex={0}
                  onPointerDown={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    if (rect.width > 0) seekRecPreview((e.clientX - rect.left) / rect.width);
                  }}
                  className="relative flex-1 h-1 rounded-full bg-white/25 cursor-pointer touch-none"
                >
                  <div
                    className={`h-full rounded-full ${
                      sendMode === 'text' ? 'bg-[#6EE7B7]' : 'bg-[#7DD3FC]'
                    }`}
                    style={{ width: `${recPreviewProgressPct}%` }}
                  />
                  <span
                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-[10px] h-[10px] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.45)] pointer-events-none"
                    style={{ left: `${recPreviewProgressPct}%` }}
                  />
                </div>
                <span className="text-[11px] font-semibold text-white/85 tabular-nums min-w-[30px] text-right">
                  {formatVideoDuration(recPreviewTimeSec)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between px-0.5">
              <button
                type="button"
                onClick={discardVoiceRecording}
                aria-label="Discard voice recording"
                title="Discard"
                className="w-10 h-10 rounded-full text-white/75 hover:text-white hover:bg-white/[0.08] active:scale-90 flex items-center justify-center transition cursor-pointer"
              >
                <Trash2 className="w-[21px] h-[21px]" />
              </button>

              <button
                type="button"
                onClick={toggleRecordingPause}
                aria-label={isRecordingPaused ? 'Resume recording' : 'Pause recording'}
                title={isRecordingPaused ? 'Resume' : 'Pause'}
                className="w-10 h-10 rounded-full border-[1.75px] border-[#EF4444]/85 text-[#EF4444] hover:bg-[#EF4444]/15 active:scale-90 flex items-center justify-center transition cursor-pointer"
              >
                {isRecordingPaused ? (
                  <Mic className="w-[18px] h-[18px]" />
                ) : (
                  <Pause className="w-[17px] h-[17px] stroke-[2.25]" />
                )}
              </button>

              <button
                type="button"
                onClick={sendVoiceRecording}
                aria-label="Send voice note"
                title="Send voice note"
                className={`w-[46px] h-[46px] rounded-full text-white flex items-center justify-center active:scale-90 transition cursor-pointer ${
                  sendMode === 'text'
                    ? 'bg-[#25D366] shadow-[0_0_16px_rgba(37,211,102,0.4)]'
                    : 'bg-[#0A84FF] shadow-[0_0_16px_rgba(10,132,255,0.45)]'
                }`}
              >
                <SendHorizontal className="w-[20px] h-[20px]" />
              </button>
            </div>
          </div>
        ) : (
          /* INPUT BAR */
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
              accept="image/*,video/*"
              multiple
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
              placeholder="Message..."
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
                aria-label="Record voice message"
                className={`w-[44px] h-[44px] shrink-0 rounded-full text-white flex items-center justify-center active:scale-90 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  sendMode === 'text'
                    ? 'bg-[#005C4B] shadow-[0_0_16px_rgba(0,92,75,0.42)]'
                    : 'bg-[#134E9E] shadow-[0_0_16px_rgba(19,78,158,0.44)]'
                }`}
              >
                <Mic className="w-[19px] h-[19px]" />
              </button>
            )}
          </div>
        )}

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

        {/* IMAGE / VIDEO / MEDIA GROUP VIEWER MODAL */}
        {viewerState && viewerState.items[viewerState.index] && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Attached media preview"
            onClick={() => setViewerState(null)}
            className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex flex-col justify-between p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="m-0 text-sm font-semibold text-white truncate">
                  {viewerState.message.sender === 'me' ? 'You' : 'Yaw'}
                </p>
                <p className="m-0 text-[11px] text-white/60 tabular-nums">
                  {viewerState.items.length > 1
                    ? `${viewerState.index + 1} / ${viewerState.items.length} • ${viewerState.message.timestamp}`
                    : viewerState.message.timestamp}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={viewerState.items[viewerState.index].url}
                  download={viewerState.items[viewerState.index].fileName || 'aizerchat-media'}
                  aria-label="Download media"
                  className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition"
                >
                  <Download className="w-[18px] h-[18px]" />
                </a>
                <button
                  type="button"
                  onClick={() => setViewerState(null)}
                  aria-label="Close media modal"
                  className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="relative flex-1 min-h-0 flex items-center justify-center py-4">
              {viewerState.items.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous media"
                    onClick={(e) => {
                      e.stopPropagation();
                      setViewerState((prev) =>
                        prev
                          ? {
                              ...prev,
                              index: (prev.index - 1 + prev.items.length) % prev.items.length,
                            }
                          : null
                      );
                    }}
                    className="absolute left-2 w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer z-10"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next media"
                    onClick={(e) => {
                      e.stopPropagation();
                      setViewerState((prev) =>
                        prev ? { ...prev, index: (prev.index + 1) % prev.items.length } : null
                      );
                    }}
                    className="absolute right-2 w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer z-10"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
              {viewerState.items[viewerState.index].kind === 'video' ? (
                <video
                  key={viewerState.items[viewerState.index].url}
                  src={viewerState.items[viewerState.index].url}
                  poster={viewerState.items[viewerState.index].thumbUrl}
                  controls
                  autoPlay
                  playsInline
                  muted={false}
                  onLoadedMetadata={(e) => {
                    e.currentTarget.muted = false;
                    e.currentTarget.volume = 1;
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="max-w-full max-h-[80vh] rounded-2xl shadow-2xl"
                />
              ) : (
                <img
                  src={viewerState.items[viewerState.index].url}
                  alt={viewerState.message.text || 'Media preview'}
                  onClick={(e) => e.stopPropagation()}
                  className="max-w-full max-h-[80vh] object-contain rounded-2xl shadow-2xl"
                />
              )}
            </div>

            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-center gap-3 pb-2"
            >
              <button
                type="button"
                onClick={() => {
                  const target = viewerState.message;
                  setViewerState(null);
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

        {/* VIEW ONCE PROTECTED MODAL (WITH SCREENSHOT BLOCK) */}
        {viewOnceModal?.imageUrl && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="View Once media"
            onContextMenu={(e) => e.preventDefault()}
            onClick={() => setViewOnceModal(null)}
            className="fixed inset-0 z-50 bg-black/96 flex flex-col items-center justify-between p-4 select-none"
          >
            <div className="w-full flex justify-end">
              <button
                type="button"
                onClick={() => setViewOnceModal(null)}
                aria-label="Close View Once"
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative flex-1 min-h-0 w-full flex items-center justify-center"
            >
              <img
                src={viewOnceModal.imageUrl}
                alt="View Once"
                draggable={false}
                className={`max-w-full max-h-[80vh] object-contain rounded-2xl pointer-events-none transition ${
                  viewOncePrivacyBlur ? 'blur-2xl opacity-15' : ''
                }`}
              />
              {viewOncePrivacyBlur && (
                <div className="absolute inset-0 flex items-center justify-center text-white text-sm font-semibold">
                  Hidden for privacy — screenshots blocked
                </div>
              )}
            </div>
            <p className="m-0 pb-2 text-xs text-white/60">🔒 Screenshots blocked • View Once</p>
          </div>
        )}

        {/* PASTED / SELECTED MEDIA PREVIEW MODAL */}
        {pendingPasteMedia && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Send media"
            onClick={() => setPendingPasteMedia(null)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-[#11191E] border border-white/[0.1] p-4 shadow-2xl flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="m-0 text-sm font-semibold text-white truncate">
                    {pendingPasteMedia.fileName}
                  </p>
                  <p className="m-0 text-[11px] text-[#8E9BA3] tabular-nums">
                    {pendingPasteMedia.fileSize}
                  </p>
                  <p className="m-0 mt-1 text-[10.5px] text-slate-400 leading-snug">
                    Images: 20 MB • Videos: 35 MB (Firestore) / 200 MB with Cloud Storage
                  </p>
                  {!storageGuideDismissed &&
                    pendingPasteMedia.items.some(
                      (item) => item.kind === 'video' && (item.rawFile?.size ?? 0) > 35 * 1024 * 1024
                    ) && (
                      <div className="mt-1.5 flex items-start justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-amber-500/12 border border-amber-400/30 text-[10.5px] text-amber-200 leading-snug">
                        <span>
                          Large video (&gt;35 MB): enable{' '}
                          <strong className="text-white">Firebase Console → Build → Storage → Get started</strong>{' '}
                          for full 200 MB cloud uploads.
                        </span>
                        <button
                          type="button"
                          onClick={() => setStorageGuideDismissed(true)}
                          aria-label="Dismiss storage guide"
                          className="w-4 h-4 rounded-full bg-white/15 text-amber-100 text-[9px] shrink-0 flex items-center justify-center cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    )}
                </div>
                <button
                  type="button"
                  onClick={() => setPendingPasteMedia(null)}
                  aria-label="Cancel media"
                  className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {pendingPasteMedia.items.length > 1 ? (
                <div className="grid grid-cols-2 gap-1 w-full max-h-[45vh] overflow-hidden rounded-2xl bg-black/30 p-1">
                  {pendingPasteMedia.items.slice(0, 4).map((item, i) => {
                    const overflow = Math.max(0, pendingPasteMedia.items.length - 4);
                    const isOverflow = i === 3 && overflow > 0;
                    return (
                      <div key={i} className="relative aspect-square rounded-xl overflow-hidden">
                        <img
                          src={item.thumbUrl || item.url}
                          alt={item.fileName || 'Media'}
                          className={`w-full h-full object-cover ${
                            isOverflow ? 'blur-[4px] brightness-75' : ''
                          }`}
                        />
                        {item.kind === 'video' && !isOverflow && (
                          <span className="absolute left-1.5 bottom-1 text-[11px] font-semibold text-white drop-shadow">
                            {item.duration || '0:00'}
                          </span>
                        )}
                        {isOverflow && (
                          <span className="absolute inset-0 bg-black/45 flex items-center justify-center text-xl font-bold text-white">
                            +{overflow}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : pendingPasteMedia.items[0]?.kind === 'video' ? (
                <div className="w-full max-h-[50vh] rounded-2xl bg-black/30 overflow-hidden flex items-center justify-center">
                  <video
                    src={pendingPasteMedia.items[0].url}
                    poster={pendingPasteMedia.items[0].thumbUrl}
                    controls
                    playsInline
                    className="max-w-full max-h-[50vh]"
                  />
                </div>
              ) : (
                <div className="w-full max-h-[50vh] rounded-2xl bg-black/30 overflow-hidden flex items-center justify-center">
                  <img
                    src={pendingPasteMedia.items[0]?.url}
                    alt={pendingPasteMedia.fileName}
                    className="max-w-full max-h-[50vh] object-contain"
                  />
                </div>
              )}

              {pendingPasteMedia.items.length === 1 &&
                pendingPasteMedia.items[0]?.kind === 'image' && (
                  <label className="flex items-center gap-2 text-xs text-white/85 cursor-pointer select-none px-1">
                    <input
                      type="checkbox"
                      checked={pendingPasteMedia.viewOnce}
                      onChange={(e) =>
                        setPendingPasteMedia((prev) =>
                          prev ? { ...prev, viewOnce: e.target.checked } : null
                        )
                      }
                      className="accent-[#2A7FFF]"
                    />
                    <span>👁 View once</span>
                  </label>
                )}

              <input
                type="text"
                value={pendingPasteMedia.caption}
                onChange={(e) =>
                  setPendingPasteMedia((prev) =>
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
                  onClick={() => setPendingPasteMedia(null)}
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

        {/* MESSAGE INFO MODAL (OWN SENT MESSAGE LONG-PRESS) */}
        {messageInfoMsgId && (() => {
          const infoMsg = messages.find((m) => m.id === messageInfoMsgId);
          if (!infoMsg) return null;
          const readLabel = infoMsg.readAtMs
            ? formatExactDateTime(infoMsg.readAtMs)
            : infoMsg.read
            ? 'Read'
            : 'Not read yet';
          const deliveredLabel = infoMsg.deliveredAtMs
            ? formatExactDateTime(infoMsg.deliveredAtMs)
            : infoMsg.delivered
            ? 'Delivered'
            : 'Pending';
          const sentLabel = infoMsg.sentAtMs
            ? formatExactDateTime(infoMsg.sentAtMs)
            : infoMsg.timestamp;

          return (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Message Info"
              onClick={() => setMessageInfoMsgId(null)}
              className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm rounded-3xl bg-[#11191E] border border-white/[0.1] p-4 shadow-2xl flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[16px] font-bold text-white">Message Info</strong>
                  <button
                    type="button"
                    onClick={() => setMessageInfoMsgId(null)}
                    aria-label="Close message info"
                    className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div
                  className={`px-3 py-2.5 rounded-2xl text-white text-[13.5px] leading-snug flex flex-col gap-1 ${
                    infoMsg.mode === 'text' ? 'bg-[#005C4B]' : 'bg-[#134E9E]'
                  }`}
                >
                  <span>
                    {infoMsg.text ||
                      infoMsg.fileName ||
                      (infoMsg.audioUrl
                        ? `🎤 Voice message (${infoMsg.audioDuration || '0:00'})`
                        : infoMsg.videoUrl
                        ? '🎥 Video'
                        : '🖼️ Media')}
                  </span>
                  <span className="self-end text-[10.5px] text-white/70 tabular-nums">
                    {infoMsg.timestamp}
                  </span>
                </div>

                <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] divide-y divide-white/[0.07]">
                  <div className="flex items-center justify-between px-3.5 py-3 gap-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center ${
                          infoMsg.read ? 'bg-[#53BDEB]/15 text-[#53BDEB]' : 'bg-white/[0.08] text-white/70'
                        }`}
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[13.5px] font-semibold text-white">Read</span>
                    </div>
                    <span className="text-[12px] text-white/75 tabular-nums text-right">
                      {readLabel}
                    </span>
                  </div>

                  <div className="flex items-center justify-between px-3.5 py-3 gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-white/[0.08] text-white flex items-center justify-center">
                        <CheckCheck className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[13.5px] font-semibold text-white">Delivered</span>
                    </div>
                    <span className="text-[12px] text-white/75 tabular-nums text-right">
                      {deliveredLabel}
                    </span>
                  </div>

                  <div className="flex items-center justify-between px-3.5 py-3 gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-white/[0.08] text-white/75 flex items-center justify-center">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[13.5px] font-semibold text-white">Sent</span>
                    </div>
                    <span className="text-[12px] text-white/75 tabular-nums text-right">
                      {sentLabel}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1.5">
                  {REACTION_EMOJIS.map((emoji) => {
                    const isSelected = Boolean(infoMsg.reactions?.[emoji]?.byMe);
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          toggleReaction(infoMsg.id, emoji);
                          setMessageInfoMsgId(null);
                        }}
                        className={`flex-1 h-9 rounded-xl text-[17px] flex items-center justify-center cursor-pointer transition ${
                          isSelected ? 'bg-[#2A7FFF]/35' : 'bg-white/[0.06] hover:bg-white/[0.12]'
                        }`}
                      >
                        {emoji}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReplyingTo(infoMsg);
                      setMessageInfoMsgId(null);
                    }}
                    className="h-10 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition"
                  >
                    <Reply className="w-3.5 h-3.5" />
                    <span>Reply</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setForwardMsg(infoMsg);
                      setMessageInfoMsgId(null);
                    }}
                    className="h-10 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition"
                  >
                    <Forward className="w-3.5 h-3.5" />
                    <span>Forward</span>
                  </button>
                  {infoMsg.sender === 'me' && Boolean(infoMsg.text) && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMsgId(infoMsg.id);
                        setEditDraftText(infoMsg.text);
                        setMessageInfoMsgId(null);
                      }}
                      className="h-10 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  )}
                  {infoMsg.sender === 'me' && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteConfirmMsgId(infoMsg.id);
                        setMessageInfoMsgId(null);
                      }}
                      className="h-10 rounded-2xl bg-red-500/20 hover:bg-red-500/30 text-red-200 text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* EDIT MESSAGE MODAL */}
        {editingMsgId && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit message"
            onClick={() => setEditingMsgId(null)}
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-[#11191E] border border-white/[0.1] p-4 shadow-2xl flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <strong className="text-[16px] font-bold text-white">Edit message</strong>
                <button
                  type="button"
                  onClick={() => setEditingMsgId(null)}
                  aria-label="Close edit dialog"
                  className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <textarea
                value={editDraftText}
                onChange={(e) => setEditDraftText(e.target.value)}
                rows={3}
                autoFocus
                className="w-full rounded-2xl bg-[#0C1317] border border-white/[0.1] px-3.5 py-2.5 text-[14px] text-white outline-none focus:border-[#2A7FFF] resize-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingMsgId(null)}
                  className="h-9 px-4 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-white text-[13px] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const clean = editDraftText.trim();
                    if (!clean) return;
                    setMessages((prev) =>
                      prev.map((m) =>
                        m.id === editingMsgId
                          ? { ...m, text: clean, edited: true, editedAt: formatCurrentTime() }
                          : m
                      )
                    );
                    setEditingMsgId(null);
                    showMediaNotice('Message updated.');
                  }}
                  className={`h-9 px-4 rounded-full text-white text-[13px] font-semibold cursor-pointer ${
                    sendMode === 'text' ? 'bg-[#005C4B]' : 'bg-[#134E9E]'
                  }`}
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}

        {/* FORWARD MESSAGE MODAL */}
        {forwardMsg && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Forward message"
            onClick={() => setForwardMsg(null)}
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-[#11191E] border border-white/[0.1] p-4 shadow-2xl flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <strong className="text-[16px] font-bold text-white">Forward to</strong>
                <button
                  type="button"
                  onClick={() => setForwardMsg(null)}
                  aria-label="Close forward dialog"
                  className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-col gap-1.5">
                {FORWARD_TARGETS.map((target) => (
                  <button
                    key={target.id}
                    type="button"
                    onClick={() => {
                      const nowMs = Date.now();
                      const isOffline =
                        (typeof navigator !== 'undefined' && !navigator.onLine) ||
                        networkState === 'offline';
                      if (target.id === 'this-chat') {
                        const copy: ChatMessage = {
                          ...forwardMsg,
                          id: `msg-${nowMs}`,
                          sender: 'me',
                          mode: sendMode,
                          forwarded: true,
                          reactions: undefined,
                          timestamp: formatCurrentTime(),
                          sentAtMs: nowMs,
                          delivered: !isOffline,
                          deliveredAtMs: !isOffline ? nowMs + 500 : undefined,
                          read: false,
                          deliveryStatus: isOffline ? 'pending' : 'delivered',
                        };
                        setMessages((prev) => [...prev, copy]);
                      }
                      setForwardMsg(null);
                      showMediaNotice(`Forwarded to ${target.name}.`);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-between text-left cursor-pointer transition"
                  >
                    <div>
                      <div className="text-[14px] font-semibold text-white">{target.name}</div>
                      <div className="text-[11.5px] text-white/60">{target.subtitle}</div>
                    </div>
                    <Forward className="w-4 h-4 text-white/75" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* DELETE CONFIRM MODAL */}
        {deleteConfirmMsgId && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Delete message"
            onClick={() => setDeleteConfirmMsgId(null)}
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-[#11191E] border border-white/[0.1] p-4 shadow-2xl flex flex-col gap-3"
            >
              <strong className="text-[16px] font-bold text-white">Delete message?</strong>
              <p className="text-[13px] text-white/70 m-0">
                This removes the message from your conversation.
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmMsgId(null)}
                  className="h-9 px-4 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-white text-[13px] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMessages((prev) => prev.filter((m) => m.id !== deleteConfirmMsgId));
                    setDeleteConfirmMsgId(null);
                    showMediaNotice('Message deleted.');
                  }}
                  className="h-9 px-4 rounded-full bg-red-500/85 hover:bg-red-500 text-white text-[13px] font-semibold cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
