import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Heart,
  Lock,
  MoreHorizontal,
  Reply,
  Smile,
  Trash2,
} from 'lucide-react';
import type { ChatMessage, ThemeDefinition, UserProfile } from '../lib/types';
import { Avatar } from './Avatar';
import { VoiceNotePlayer } from './VoiceNotePlayer';

const QUICK_REACTIONS = ['❤️', '😂', '😮', '😢', '🙏', '👍'];

interface MessageBubbleProps {
  message: ChatMessage;
  isOwn: boolean;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  showSeen: boolean;
  partner: UserProfile | null;
  currentUserId: string;
  theme: ThemeDefinition;
  decryptedMediaUrl?: string;
  highlight?: boolean;
  onReply: (message: ChatMessage) => void;
  onReact: (message: ChatMessage, emoji: string) => void;
  onEdit: (message: ChatMessage) => void;
  onUnsend: (message: ChatMessage) => void;
  onOpenImage: (url: string, caption?: string) => void;
  onJumpToReply: (messageId: string) => void;
}

function formatClock(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  isOwn,
  isFirstInGroup,
  isLastInGroup,
  showSeen,
  partner,
  currentUserId,
  theme,
  decryptedMediaUrl,
  highlight = false,
  onReply,
  onReact,
  onEdit,
  onUnsend,
  onOpenImage,
  onJumpToReply,
}) => {
  const [showActions, setShowActions] = useState(false);
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [heartBurst, setHeartBurst] = useState(false);
  const [copied, setCopied] = useState(false);
  const lastTapRef = useRef<number>(0);

  const reactionEntries = Object.entries(message.reactions || {}).filter(([, r]) => Boolean(r));
  const myReaction = message.reactions?.[currentUserId];

  const handleDoubleTap = () => {
    if (message.deletedAt || message.decryptionError) return;
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      if (myReaction !== '❤️') {
        onReact(message, '❤️');
      }
      setHeartBurst(true);
      window.setTimeout(() => setHeartBurst(false), 750);
    }
    lastTapRef.current = now;
  };

  const handleCopy = async () => {
    if (!message.payload.text) return;
    try {
      await navigator.clipboard.writeText(message.payload.text);
      setCopied(true);
      window.setTimeout(() => {
        setCopied(false);
        setShowMenu(false);
      }, 900);
    } catch {
      setShowMenu(false);
    }
  };

  // Authentic IG pill corner radius grouping
  const bubbleRadius = isOwn
    ? `${isFirstInGroup ? 'rounded-tr-[22px]' : 'rounded-tr-[6px]'} ${
        isLastInGroup ? 'rounded-br-[22px]' : 'rounded-br-[6px]'
      } rounded-l-[22px]`
    : `${isFirstInGroup ? 'rounded-tl-[22px]' : 'rounded-tl-[6px]'} ${
        isLastInGroup ? 'rounded-bl-[22px]' : 'rounded-bl-[6px]'
      } rounded-r-[22px]`;

  if (message.deletedAt) {
    return (
      <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'} my-0.5`}>
        <div className="px-4 py-2 rounded-full border border-dashed border-neutral-300 dark:border-neutral-700 text-xs italic text-neutral-400">
          {isOwn ? 'You unsent a message' : `${partner?.displayName || 'Partner'} unsent a message`}
        </div>
      </div>
    );
  }

  const mediaUrl = decryptedMediaUrl ?? message.payload.mediaDataUrl;
  const isHeartOnly = message.payload.type === 'heart';
  const isImage = message.payload.type === 'image';
  const isAudio = message.payload.type === 'audio';

  return (
    <div
      id={`msg-${message.id}`}
      className={`group flex flex-col ${isOwn ? 'items-end' : 'items-start'} ${
        isFirstInGroup ? 'mt-2.5' : 'mt-[3px]'
      } transition-colors duration-500 rounded-2xl ${
        highlight ? 'bg-pink-500/15 py-1 px-1 -mx-1' : ''
      }`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => {
        setShowActions(false);
        setShowReactionPicker(false);
        setShowMenu(false);
      }}
    >
      {/* Reply quote preview above bubble */}
      {message.payload.replyTo && (
        <button
          type="button"
          onClick={() => onJumpToReply(message.payload.replyTo!.id)}
          className={`flex flex-col mb-1 max-w-[70%] text-left ${
            isOwn ? 'items-end mr-1' : 'items-start ml-9'
          }`}
        >
          <span className="text-[10px] text-neutral-500 dark:text-neutral-400 mb-0.5">
            {isOwn
              ? message.payload.replyTo.senderId === currentUserId
                ? 'You replied to yourself'
                : `You replied to ${partner?.displayName || 'partner'}`
              : message.payload.replyTo.senderId === currentUserId
                ? `${partner?.displayName || 'Partner'} replied to you`
                : 'Replied to themselves'}
          </span>
          <div className="px-3 py-1.5 rounded-2xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500 dark:text-neutral-400 truncate max-w-full">
            {message.payload.replyTo.type === 'image'
              ? '📷 Photo'
              : message.payload.replyTo.type === 'audio'
                ? '🎤 Voice note'
                : message.payload.replyTo.type === 'heart'
                  ? '❤️'
                  : message.payload.replyTo.preview}
          </div>
        </button>
      )}

      <div
        className={`flex items-end gap-2 max-w-[85%] sm:max-w-[72%] ${
          isOwn ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        {/* Partner avatar aligned with last message of group */}
        {!isOwn && (
          <div className="w-7 shrink-0 flex justify-center">
            {isLastInGroup && (
              <Avatar
                name={partner?.displayName || 'N'}
                src={partner?.avatarUrl}
                size="sm"
                className="!w-7 !h-7"
              />
            )}
          </div>
        )}

        {/* Bubble container */}
        <div
          className="relative cursor-pointer select-none"
          onClick={handleDoubleTap}
        >
          {message.decryptionError ? (
            <div className={`px-3.5 py-2.5 ${bubbleRadius} bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-xs flex items-center gap-2`}>
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Encrypted with a different key</span>
            </div>
          ) : isHeartOnly ? (
            <div className="text-5xl leading-none py-1 px-1 select-none drop-shadow-sm hover:scale-105 transition-transform">
              ❤️
            </div>
          ) : isImage ? (
            <div
              className={`overflow-hidden ${bubbleRadius} border border-neutral-200 dark:border-neutral-800 ${
                message.pending ? 'opacity-65' : ''
              }`}
              style={
                message.payload.caption
                  ? {
                      background: isOwn ? theme.ownBubbleStyle : undefined,
                      color: isOwn ? theme.ownBubbleText : undefined,
                    }
                  : undefined
              }
            >
              {mediaUrl ? (
                <img
                  src={mediaUrl}
                  alt={message.payload.caption || 'Encrypted photo'}
                  className="max-w-[260px] sm:max-w-[300px] max-h-[340px] object-cover block cursor-zoom-in"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenImage(mediaUrl, message.payload.caption);
                  }}
                />
              ) : (
                <div className="w-[220px] h-[160px] bg-neutral-200 dark:bg-neutral-900 animate-pulse flex items-center justify-center text-xs text-neutral-500">
                  Decrypting photo...
                </div>
              )}
              {message.payload.caption && (
                <div
                  className={`px-3.5 py-2 text-[14.5px] leading-snug select-text-msg ${
                    isOwn ? '' : 'bg-neutral-100 dark:bg-[#262626] text-neutral-900 dark:text-white'
                  }`}
                >
                  {message.payload.caption}
                </div>
              )}
            </div>
          ) : isAudio ? (
            <div
              className={`px-3.5 py-2.5 ${bubbleRadius} ${
                isOwn ? '' : 'bg-neutral-100 dark:bg-[#262626] text-neutral-900 dark:text-white'
              } ${message.pending ? 'opacity-65' : ''}`}
              style={
                isOwn
                  ? { background: theme.ownBubbleStyle, color: theme.ownBubbleText }
                  : undefined
              }
            >
              {mediaUrl ? (
                <VoiceNotePlayer
                  src={mediaUrl}
                  durationHint={message.payload.mediaDuration}
                  isOwn={isOwn}
                />
              ) : (
                <div className="min-w-[180px] text-xs opacity-80 py-1">
                  Decrypting voice note...
                </div>
              )}
            </div>
          ) : (
            <div
              className={`px-4 py-2.5 ${bubbleRadius} text-[14.5px] leading-[1.38] break-words whitespace-pre-wrap select-text-msg ${
                isOwn
                  ? 'shadow-sm'
                  : 'bg-neutral-100 dark:bg-[#262626] text-neutral-900 dark:text-neutral-100'
              } ${message.pending ? 'opacity-65' : ''}`}
              style={
                isOwn
                  ? { background: theme.ownBubbleStyle, color: theme.ownBubbleText }
                  : undefined
              }
            >
              {message.payload.text}
              {message.payload.edited && (
                <span className="ml-1.5 text-[10px] opacity-70 italic">(edited)</span>
              )}
            </div>
          )}

          {/* Double-tap heart burst overlay */}
          {heartBurst && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <Heart className="w-12 h-12 text-rose-500 fill-rose-500 animate-heart-burst drop-shadow-lg" />
            </div>
          )}

          {/* Reaction pill floating at bottom corner like IG */}
          {reactionEntries.length > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (myReaction) {
                  onReact(message, myReaction);
                } else {
                  setShowReactionPicker((v) => !v);
                }
              }}
              className={`absolute -bottom-2.5 ${
                isOwn ? 'right-2' : 'left-2'
              } flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white dark:bg-[#1f1f1f] border border-neutral-200 dark:border-neutral-700 shadow-sm text-xs z-10 hover:scale-105 transition`}
              title="Tap to toggle your reaction"
            >
              {reactionEntries.map(([uid, emoji]) => (
                <span key={uid} className="leading-none">
                  {emoji}
                </span>
              ))}
            </button>
          )}
        </div>

        {/* Hover action toolbar (desktop) */}
        {!message.decryptionError && (
          <div
            className={`relative hidden sm:flex items-center gap-0.5 transition-opacity ${
              showActions || showReactionPicker || showMenu ? 'opacity-100' : 'opacity-0 pointer-events-none'
            } ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}
          >
            <button
              type="button"
              onClick={() => {
                setShowMenu(false);
                setShowReactionPicker((v) => !v);
              }}
              className="p-1.5 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400 transition"
              title="React"
            >
              <Smile className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onReply(message)}
              className="p-1.5 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400 transition"
              title="Reply"
            >
              <Reply className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowReactionPicker(false);
                setShowMenu((v) => !v);
              }}
              className="p-1.5 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400 transition"
              title="More"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {showReactionPicker && (
              <div
                className={`absolute bottom-9 ${
                  isOwn ? 'right-0' : 'left-0'
                } z-30 flex items-center gap-1 px-2 py-1.5 rounded-full bg-white dark:bg-[#222] border border-neutral-200 dark:border-neutral-700 shadow-xl animate-pop-in`}
              >
                {QUICK_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      onReact(message, emoji);
                      setShowReactionPicker(false);
                    }}
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-lg hover:scale-125 transition ${
                      myReaction === emoji ? 'bg-pink-500/20' : ''
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}

            {showMenu && (
              <div
                className={`absolute bottom-9 ${
                  isOwn ? 'right-0' : 'left-0'
                } z-30 min-w-[140px] py-1.5 rounded-2xl bg-white dark:bg-[#222] border border-neutral-200 dark:border-neutral-700 shadow-xl animate-pop-in text-xs`}
              >
                <div className="px-3 py-1 text-[10px] text-neutral-400 border-b border-neutral-100 dark:border-neutral-800 mb-1">
                  {formatClock(message.createdAt)}
                </div>
                {message.payload.type === 'text' && message.payload.text && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="w-full px-3 py-2 flex items-center gap-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-100 text-left"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
                {isOwn && message.payload.type === 'text' && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      onEdit(message);
                    }}
                    className="w-full px-3 py-2 flex items-center gap-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-100 text-left"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                )}
                {isOwn && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      onUnsend(message);
                    }}
                    className="w-full px-3 py-2 flex items-center gap-2 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-500 text-left"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Unsend</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Extra spacing if reaction pill is shown */}
      {reactionEntries.length > 0 && <div className="h-2.5" />}

      {/* Tiny Seen indicator & time under last own message */}
      {isOwn && showSeen && (
        <div className="mt-1 mr-1 flex items-center gap-1 text-[10.5px] text-neutral-500 dark:text-neutral-400">
          <span>Seen</span>
          <Avatar
            name={partner?.displayName || 'N'}
            src={partner?.avatarUrl}
            size="xs"
          />
        </div>
      )}
    </div>
  );
};
