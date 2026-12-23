import React, { useState } from 'react';
import {
  Check,
  Clock,
  Image as ImageIcon,
  Lock,
  LogOut,
  Palette,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { CHAT_THEMES } from '../lib/themes';
import type { ChatMessage, UserProfile } from '../lib/types';
import { Avatar } from './Avatar';

interface InfoDrawerProps {
  me: UserProfile;
  partner: UserProfile | null;
  partnerOnline: boolean;
  themeId: string;
  fingerprint: string;
  autoLockMinutes: number;
  mediaMessages: ChatMessage[];
  mediaUrls: Record<string, string>;
  onSelectTheme: (id: string) => void;
  onChangeAutoLock: (minutes: number) => void;
  onUpdateProfile: (displayName: string, bio: string) => Promise<void>;
  onOpenImage: (url: string, caption?: string) => void;
  onLockNow: () => void;
  onSignOut: () => void;
  onClose: () => void;
}

const LOCK_OPTIONS = [
  { label: '1 min', value: 1 },
  { label: '5 min', value: 5 },
  { label: '15 min', value: 15 },
  { label: 'Off', value: 0 },
];

export const InfoDrawer: React.FC<InfoDrawerProps> = ({
  me,
  partner,
  partnerOnline,
  themeId,
  fingerprint,
  autoLockMinutes,
  mediaMessages,
  mediaUrls,
  onSelectTheme,
  onChangeAutoLock,
  onUpdateProfile,
  onOpenImage,
  onLockNow,
  onSignOut,
  onClose,
}) => {
  const [nameDraft, setNameDraft] = useState(me.displayName);
  const [bioDraft, setBioDraft] = useState(me.bio);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  const imageMessages = mediaMessages.filter(
    (m) => m.payload.type === 'image' && !m.deletedAt && !m.decryptionError
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameDraft.trim()) return;
    setSavingProfile(true);
    try {
      await onUpdateProfile(nameDraft.trim(), bioDraft.trim());
      setSavedFlag(true);
      window.setTimeout(() => setSavedFlag(false), 1800);
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 z-40 w-full max-w-[340px] bg-white dark:bg-[#0a0a0a] border-l border-neutral-200 dark:border-neutral-800 shadow-2xl flex flex-col animate-pop-in">
      <div className="px-5 py-4 border-b border-neutral-100 dark:border-neutral-900 flex items-center justify-between safe-top">
        <h2 className="text-base font-bold text-neutral-900 dark:text-white">Details & Privacy</h2>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500"
          aria-label="Close details"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto chat-scroll p-5 space-y-6">
        {/* Partner summary */}
        {partner && (
          <div className="flex flex-col items-center text-center pb-4 border-b border-neutral-100 dark:border-neutral-900">
            <Avatar
              name={partner.displayName}
              src={partner.avatarUrl}
              size="xl"
              ring
              online={partnerOnline}
            />
            <h3 className="mt-3 text-lg font-bold text-neutral-900 dark:text-white">
              {partner.displayName}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {partnerOnline ? 'Active now' : partner.bio || 'Private chat'}
            </p>
          </div>
        )}

        {/* Chat Theme Picker */}
        <section>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-3">
            <Palette className="w-3.5 h-3.5" />
            <span>Chat Theme</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {CHAT_THEMES.map((t) => {
              const active = t.id === themeId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTheme(t.id)}
                  className={`flex items-center gap-2.5 p-2.5 rounded-2xl border text-left transition ${
                    active
                      ? 'border-pink-500 bg-pink-500/5'
                      : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                  }`}
                >
                  <span
                    className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center"
                    style={{ background: t.swatch }}
                  >
                    {active && <Check className="w-3.5 h-3.5 text-white" />}
                  </span>
                  <span className="text-xs font-medium text-neutral-800 dark:text-neutral-200 truncate">
                    {t.name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* E2EE Verification Fingerprint */}
        <section className="p-3.5 rounded-2xl bg-emerald-500/5 border border-emerald-500/20">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-1.5">
            <ShieldCheck className="w-4 h-4" />
            <span>End-to-End Encryption</span>
          </div>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
            Compare this safety code with your partner to verify you share the exact same key:
          </p>
          <div className="mt-2 px-3 py-2 rounded-xl bg-white dark:bg-black/60 font-mono text-[11px] text-center tracking-wider text-neutral-800 dark:text-neutral-200 border border-neutral-200/70 dark:border-neutral-800">
            {fingerprint || '—'}
          </div>
        </section>

        {/* Auto-lock timer */}
        <section>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-2.5">
            <Clock className="w-3.5 h-3.5" />
            <span>Auto-lock after inactivity</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {LOCK_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChangeAutoLock(opt.value)}
                className={`py-2 rounded-xl text-xs font-medium transition ${
                  autoLockMinutes === opt.value
                    ? 'bg-neutral-900 dark:bg-white text-white dark:text-black'
                    : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Shared Media */}
        <section>
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-400">
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Shared Photos ({imageMessages.length})</span>
            </div>
          </div>
          {imageMessages.length === 0 ? (
            <p className="text-xs text-neutral-400 py-2">No photos shared yet.</p>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {imageMessages.slice(-9).reverse().map((m) => {
                const url = mediaUrls[m.id] ?? m.payload.mediaDataUrl;
                return url ? (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onOpenImage(url, m.payload.caption)}
                    className="aspect-square rounded-xl overflow-hidden bg-neutral-100 dark:bg-neutral-900 hover:opacity-90 transition"
                  >
                    <img src={url} alt="" className="w-full h-full object-cover" />
                  </button>
                ) : (
                  <div
                    key={m.id}
                    className="aspect-square rounded-xl bg-neutral-100 dark:bg-neutral-900 animate-pulse"
                  />
                );
              })}
            </div>
          )}
        </section>

        {/* My Profile Edit */}
        <section>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-2.5">
            <User className="w-3.5 h-3.5" />
            <span>Your Profile</span>
          </div>
          <form onSubmit={handleSaveProfile} className="space-y-2.5">
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="Display name"
              className="w-full px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-[#1a1a1a] text-sm text-neutral-900 dark:text-white focus:outline-none"
            />
            <input
              type="text"
              value={bioDraft}
              onChange={(e) => setBioDraft(e.target.value)}
              placeholder="Short bio / mood"
              className="w-full px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-[#1a1a1a] text-sm text-neutral-900 dark:text-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingProfile}
              className="w-full py-2 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-black text-xs font-semibold hover:opacity-90 transition"
            >
              {savedFlag ? 'Saved!' : savingProfile ? 'Saving...' : 'Save profile'}
            </button>
          </form>
        </section>

        {/* Actions */}
        <section className="space-y-2 pt-2 border-t border-neutral-100 dark:border-neutral-900 safe-bottom">
          <button
            type="button"
            onClick={onLockNow}
            className="w-full py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-neutral-200 dark:hover:bg-neutral-800 transition"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Lock encryption key</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full py-2.5 rounded-xl bg-red-500/10 text-red-500 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-red-500/15 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </section>
      </div>
    </div>
  );
};
