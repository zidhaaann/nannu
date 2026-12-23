import React, { useEffect, useRef, useState } from 'react';
import {
  Heart,
  Image as ImageIcon,
  Mic,
  Send,
  Smile,
  Square,
  X,
} from 'lucide-react';
import type { ChatMessage, ThemeDefinition, UserProfile } from '../lib/types';

const EMOJI_LIST = [
  '❤️', '😘', '🥰', '😍', '🥺', '😂', '😭', '😊',
  '🤗', '✨', '🌸', '🌹', '🫶', '💕', '💖', '🔥',
  '🙈', '😴', '🤍', '🎉', '☕', '🌙', '⭐', '👍',
];

interface MessageComposerProps {
  replyingTo: ChatMessage | null;
  editingMessage: ChatMessage | null;
  partner: UserProfile | null;
  currentUserId: string;
  theme: ThemeDefinition;
  disabled?: boolean;
  onCancelContext: () => void;
  onSendText: (text: string) => Promise<void>;
  onSendHeart: () => Promise<void>;
  onSendImage: (file: File, caption: string) => Promise<void>;
  onSendAudio: (blob: Blob, durationSec: number) => Promise<void>;
  onTyping: () => void;
}

export const MessageComposer: React.FC<MessageComposerProps> = ({
  replyingTo,
  editingMessage,
  partner,
  currentUserId,
  theme,
  disabled = false,
  onCancelContext,
  onSendText,
  onSendHeart,
  onSendImage,
  onSendAudio,
  onTyping,
}) => {
  const [text, setText] = useState('');
  const [showEmojis, setShowEmojis] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{ file: File; previewUrl: string } | null>(null);
  const [sending, setSending] = useState(false);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (editingMessage?.payload.text) {
      setText(editingMessage.payload.text);
      textareaRef.current?.focus();
    }
  }, [editingMessage]);

  useEffect(() => {
    if (replyingTo) {
      textareaRef.current?.focus();
    }
  }, [replyingTo]);

  useEffect(() => {
    return () => {
      if (selectedImage) URL.revokeObjectURL(selectedImage.previewUrl);
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
    };
  }, [selectedImage]);

  const resizeTextarea = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  };

  const handleSubmit = async () => {
    if (disabled || sending) return;
    setShowEmojis(false);

    if (selectedImage) {
      setSending(true);
      try {
        await onSendImage(selectedImage.file, text.trim());
        URL.revokeObjectURL(selectedImage.previewUrl);
        setSelectedImage(null);
        setText('');
        if (textareaRef.current) textareaRef.current.style.height = 'auto';
      } finally {
        setSending(false);
      }
      return;
    }

    const trimmed = text.trim();
    if (!trimmed) {
      await onSendHeart();
      return;
    }

    setSending(true);
    try {
      setText('');
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
      await onSendText(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (text.trim() || selectedImage) {
        void handleSubmit();
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    if (selectedImage) URL.revokeObjectURL(selectedImage.previewUrl);
    setSelectedImage({ file, previewUrl: URL.createObjectURL(file) });
    textareaRef.current?.focus();
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      recordStartRef.current = Date.now();
      setRecordSeconds(0);
      setRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds(Math.floor((Date.now() - recordStartRef.current) / 1000));
      }, 250);
    } catch {
      setRecording(false);
    }
  };

  const stopRecording = async (send: boolean) => {
    const recorder = mediaRecorderRef.current;
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    const elapsed = Math.max(1, (Date.now() - recordStartRef.current) / 1000);
    setRecording(false);
    setRecordSeconds(0);

    if (!recorder || recorder.state === 'inactive') return;

    await new Promise<void>((resolve) => {
      recorder.addEventListener('stop', () => resolve(), { once: true });
      recorder.stop();
    });

    if (send && chunksRef.current.length > 0) {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
      setSending(true);
      try {
        await onSendAudio(blob, elapsed);
      } finally {
        setSending(false);
      }
    }
    chunksRef.current = [];
  };

  const hasContent = text.trim().length > 0 || Boolean(selectedImage);

  return (
    <div className="relative px-3 sm:px-4 pt-2 safe-bottom bg-white/90 dark:bg-black/90 backdrop-blur-md border-t border-neutral-100 dark:border-neutral-900">
      {/* Emoji picker popover */}
      {showEmojis && (
        <div className="absolute bottom-full left-3 sm:left-4 mb-2 p-2.5 rounded-2xl bg-white dark:bg-[#1c1c1e] border border-neutral-200 dark:border-neutral-800 shadow-2xl grid grid-cols-8 gap-1 animate-pop-in z-30">
          {EMOJI_LIST.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => {
                setText((t) => t + emoji);
                textareaRef.current?.focus();
              }}
              className="w-8 h-8 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center text-lg transition active:scale-90"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* Reply / Edit bar */}
      {(replyingTo || editingMessage) && (
        <div className="mb-2 px-3.5 py-2 rounded-2xl bg-neutral-100 dark:bg-[#1a1a1a] flex items-center justify-between gap-3 animate-pop-in">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-200">
              {editingMessage
                ? 'Editing message'
                : `Replying to ${
                    replyingTo?.senderId === currentUserId
                      ? 'yourself'
                      : partner?.displayName || 'partner'
                  }`}
            </div>
            <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
              {editingMessage
                ? editingMessage.payload.text
                : replyingTo?.payload.type === 'image'
                  ? '📷 Photo'
                  : replyingTo?.payload.type === 'audio'
                    ? '🎤 Voice note'
                    : replyingTo?.payload.type === 'heart'
                      ? '❤️'
                      : replyingTo?.payload.text}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onCancelContext();
              if (editingMessage) setText('');
            }}
            className="p-1 rounded-full hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-500"
            aria-label="Cancel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Pending photo preview */}
      {selectedImage && (
        <div className="mb-2 flex items-center gap-3 p-2 rounded-2xl bg-neutral-100 dark:bg-[#1a1a1a] animate-pop-in">
          <img
            src={selectedImage.previewUrl}
            alt="Preview"
            className="w-14 h-14 object-cover rounded-xl"
          />
          <div className="flex-1 min-w-0 text-xs text-neutral-500 dark:text-neutral-400">
            <div className="font-medium text-neutral-800 dark:text-neutral-200">
              Photo ready to encrypt
            </div>
            <div className="truncate">Add a caption below or tap Send</div>
          </div>
          <button
            type="button"
            onClick={() => {
              URL.revokeObjectURL(selectedImage.previewUrl);
              setSelectedImage(null);
            }}
            className="p-1.5 rounded-full hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-500"
            aria-label="Remove photo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main pill composer (IG style) */}
      <div className="flex items-end gap-2 px-2 py-1.5 rounded-[26px] border border-neutral-300 dark:border-neutral-700/90 bg-white dark:bg-black focus-within:border-neutral-400 dark:focus-within:border-neutral-500 transition">
        {recording ? (
          <div className="flex-1 flex items-center justify-between px-3 py-1.5">
            <div className="flex items-center gap-2.5 text-sm font-medium text-rose-500">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
              <span>Recording {Math.floor(recordSeconds / 60)}:{(recordSeconds % 60).toString().padStart(2, '0')}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void stopRecording(false)}
                className="px-3 py-1 rounded-full text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void stopRecording(true)}
                className="px-3 py-1.5 rounded-full ig-send-gradient text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Square className="w-3 h-3 fill-current" />
                Send
              </button>
            </div>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setShowEmojis((v) => !v)}
              className="p-2 rounded-full text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition shrink-0"
              aria-label="Emoji"
            >
              <Smile className="w-5 h-5" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              disabled={disabled}
              onChange={(e) => {
                setText(e.target.value);
                resizeTextarea(e.target);
                onTyping();
              }}
              onKeyDown={handleKeyDown}
              placeholder={selectedImage ? 'Add a caption...' : 'Message...'}
              className="flex-1 max-h-[120px] py-2 bg-transparent text-[14.5px] leading-snug text-neutral-900 dark:text-white placeholder:text-neutral-400 resize-none focus:outline-none"
            />

            {!hasContent && !editingMessage ? (
              <div className="flex items-center gap-0.5 shrink-0 pr-0.5">
                <button
                  type="button"
                  onClick={() => void startRecording()}
                  className="p-2 rounded-full text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                  aria-label="Record voice note"
                >
                  <Mic className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 rounded-full text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                  aria-label="Attach photo"
                >
                  <ImageIcon className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => void onSendHeart()}
                  className="p-2 rounded-full text-neutral-700 dark:text-rose-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition active:scale-90"
                  aria-label="Send heart"
                >
                  <Heart className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={sending}
                onClick={() => void handleSubmit()}
                className="px-3.5 py-2 rounded-full text-sm font-semibold transition active:scale-95 shrink-0 flex items-center gap-1"
                style={{ color: theme.accentColor }}
                aria-label="Send message"
              >
                {sending ? (
                  <span className="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>{editingMessage ? 'Save' : 'Send'}</span>
                    <Send className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
          </>
        )}
      </div>
    </div>
  );
};
