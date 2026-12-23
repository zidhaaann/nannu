import React, { useState } from 'react';
import {
  Lock,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import type { ChatMessage, UserProfile } from '../lib/types';
import { Avatar } from './Avatar';

interface SidebarProps {
  appName: string;
  me: UserProfile;
  partner: UserProfile | null;
  partnerOnline: boolean;
  lastMessage: ChatMessage | null;
  unreadCount: number;
  darkMode: boolean;
  isPreview: boolean;
  onToggleTheme: () => void;
  onSelectChat: () => void;
  onSaveNote: (text: string) => Promise<void>;
  onLockNow: () => void;
}

function formatShortTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'now';
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const d = Math.floor(hr / 24);
  return `${d}d`;
}

export const Sidebar: React.FC<SidebarProps> = ({
  appName,
  me,
  partner,
  partnerOnline,
  lastMessage,
  unreadCount,
  darkMode,
  isPreview,
  onToggleTheme,
  onSelectChat,
  onSaveNote,
  onLockNow,
}) => {
  const [filter, setFilter] = useState('');
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(me.noteText ?? '');

  const previewText = (() => {
    if (!lastMessage) return 'Tap to start your private chat';
    if (lastMessage.deletedAt) return 'Message unsent';
    if (lastMessage.decryptionError) return '🔒 Encrypted message';
    const prefix = lastMessage.senderId === me.id ? 'You: ' : '';
    switch (lastMessage.payload.type) {
      case 'heart':
        return `${prefix}❤️`;
      case 'image':
        return `${prefix}Sent a photo`;
      case 'audio':
        return `${prefix}Sent a voice message`;
      default:
        return `${prefix}${lastMessage.payload.text ?? ''}`;
    }
  })();

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveNote(noteDraft.trim().slice(0, 60));
    setEditingNote(false);
  };

  return (
    <aside className="flex flex-col h-full w-full md:w-[340px] lg:w-[370px] border-r border-neutral-200 dark:border-neutral-800/80 bg-white dark:bg-black shrink-0">
      {/* Top header */}
      <div className="px-5 pt-5 pb-3 flex items-center justify-between safe-top">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-[22px] font-bold tracking-tight text-neutral-900 dark:text-white truncate">
            {appName}
          </h1>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-semibold shrink-0">
            <ShieldCheck className="w-3 h-3" />
            {isPreview ? 'Demo' : 'E2EE'}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-900 text-neutral-700 dark:text-neutral-200 transition"
            title={darkMode ? 'Light mode' : 'Dark mode'}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onLockNow}
            className="p-2 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-900 text-neutral-700 dark:text-neutral-200 transition"
            title="Lock chat now"
          >
            <Lock className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Search bar (IG DM style) */}
      <div className="px-4 pb-3">
        <div className="relative">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search"
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-neutral-100 dark:bg-[#1a1a1a] text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Instagram-style Notes Row */}
      <div className="px-4 pt-3 pb-4 flex items-end gap-5 overflow-x-auto border-b border-neutral-100 dark:border-neutral-900">
        {/* My Note */}
        <button
          type="button"
          onClick={() => {
            setNoteDraft(me.noteText ?? '');
            setEditingNote(true);
          }}
          className="relative flex flex-col items-center gap-1.5 group shrink-0"
        >
          <div className="relative -mb-3 z-10 px-3 py-1.5 rounded-2xl bg-neutral-100 dark:bg-[#262626] border border-neutral-200 dark:border-neutral-700 text-[11px] text-neutral-600 dark:text-neutral-300 max-w-[100px] truncate shadow-sm group-hover:scale-105 transition">
            {me.noteText || 'Leave a note...'}
          </div>
          <div className="relative">
            <Avatar name={me.displayName} src={me.avatarUrl} size="lg" />
            <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-black flex items-center justify-center border-2 border-white dark:border-black">
              <Plus className="w-3 h-3" strokeWidth={3} />
            </span>
          </div>
          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">Your note</span>
        </button>

        {/* Partner's Note */}
        {partner && (
          <button
            type="button"
            onClick={onSelectChat}
            className="relative flex flex-col items-center gap-1.5 group shrink-0"
          >
            {partner.noteText && (
              <div className="relative -mb-3 z-10 px-3 py-1.5 rounded-2xl bg-white dark:bg-[#262626] border border-neutral-200 dark:border-neutral-700 text-[11px] text-neutral-800 dark:text-neutral-100 max-w-[120px] truncate shadow-md">
                {partner.noteText}
              </div>
            )}
            <Avatar
              name={partner.displayName}
              src={partner.avatarUrl}
              size="lg"
              ring={Boolean(partner.noteText)}
              online={partnerOnline}
            />
            <span className="text-[11px] text-neutral-700 dark:text-neutral-300 font-medium truncate max-w-[74px]">
              {partner.displayName}
            </span>
          </button>
        )}
      </div>

      {/* Messages header */}
      <div className="px-5 pt-4 pb-2 flex items-center justify-between">
        <span className="text-sm font-bold text-neutral-900 dark:text-white">Messages</span>
        <span className="text-[11px] text-neutral-400">Only you two</span>
      </div>

      {/* Single Private Conversation Row */}
      <div className="flex-1 overflow-y-auto chat-scroll px-2">
        {partner && (!filter || partner.displayName.toLowerCase().includes(filter.toLowerCase())) ? (
          <button
            type="button"
            onClick={onSelectChat}
            className="w-full px-3 py-2.5 rounded-2xl flex items-center gap-3.5 bg-neutral-100/80 dark:bg-[#161616] hover:bg-neutral-100 dark:hover:bg-[#1f1f1f] transition text-left"
          >
            <Avatar
              name={partner.displayName}
              src={partner.avatarUrl}
              size="lg"
              ring={unreadCount > 0}
              online={partnerOnline}
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14.5px] font-semibold text-neutral-900 dark:text-white truncate">
                  {partner.displayName}
                </span>
                {lastMessage && (
                  <span className="text-[11px] text-neutral-400 shrink-0">
                    {formatShortTime(lastMessage.createdAt)}
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <p
                  className={`text-[13px] truncate ${
                    unreadCount > 0
                      ? 'font-semibold text-neutral-900 dark:text-white'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  {previewText}
                </p>
                {unreadCount > 0 && (
                  <span className="w-2.5 h-2.5 rounded-full bg-ig-blue shrink-0" />
                )}
              </div>
            </div>
          </button>
        ) : (
          <div className="px-4 py-10 text-center text-xs text-neutral-400">
            Waiting for your partner to join this private space...
          </div>
        )}
      </div>

      {/* Bottom privacy footer */}
      <div className="p-4 border-t border-neutral-100 dark:border-neutral-900 flex items-center justify-center gap-1.5 text-[11px] text-neutral-400 safe-bottom">
        <Lock className="w-3 h-3 text-emerald-500" />
        <span>Strictly private · Zero public access</span>
      </div>

      {/* Edit Note Modal */}
      {editingNote && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingNote(false)}
        >
          <form
            onSubmit={handleNoteSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[320px] rounded-3xl bg-white dark:bg-[#1c1c1e] border border-neutral-200 dark:border-neutral-800 p-5 shadow-2xl animate-pop-in"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-neutral-900 dark:text-white">
                Share an encrypted note
              </h2>
              <button
                type="button"
                onClick={() => setEditingNote(false)}
                className="p-1 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              maxLength={60}
              autoFocus
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Thinking of you..."
              className="w-full px-4 py-3 rounded-2xl bg-neutral-100 dark:bg-[#2a2a2d] text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-pink-500/40"
            />
            <div className="mt-2 flex items-center justify-between text-[11px] text-neutral-400">
              <span>Encrypted before saving</span>
              <span>{noteDraft.length}/60</span>
            </div>
            <div className="mt-4 flex gap-2">
              {me.noteText && (
                <button
                  type="button"
                  onClick={async () => {
                    await onSaveNote('');
                    setEditingNote(false);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-semibold text-neutral-600 dark:text-neutral-300"
                >
                  Clear
                </button>
              )}
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl ig-send-gradient text-xs font-semibold text-white"
              >
                Share note
              </button>
            </div>
          </form>
        </div>
      )}
    </aside>
  );
};
