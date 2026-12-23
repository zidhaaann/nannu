export type MessageType = 'text' | 'image' | 'audio' | 'heart';

export interface EncryptedEnvelope {
  v: 1;
  iv: string; // Base64 96-bit IV
  ct: string; // Base64 AES-256-GCM ciphertext + auth tag
}

export interface MessagePayload {
  type: MessageType;
  text?: string;
  // For images/audio stored encrypted inside Supabase Storage (path reference)
  mediaPath?: string;
  mediaMime?: string;
  mediaWidth?: number;
  mediaHeight?: number;
  mediaDuration?: number;
  // Inline fallback for tiny encrypted thumbnails / preview mode
  mediaDataUrl?: string;
  caption?: string;
  // Reply reference (ID + decrypted snippet encrypted inside payload)
  replyTo?: {
    id: string;
    senderId: string;
    preview: string;
    type: MessageType;
  };
  edited?: boolean;
}

export interface DbMessageRow {
  id: string;
  sender_id: string;
  ciphertext: string; // JSON stringified EncryptedEnvelope
  reactions: Record<string, string>; // { [userId]: "❤️" }
  seen_by: string[];
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  payload: MessagePayload;
  decryptionError?: boolean;
  reactions: Record<string, string>;
  seenBy: string[];
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  pending?: boolean;
}

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  noteText: string | null;
  noteUpdatedAt: string | null;
  lastSeen: string | null;
}

export interface ProfilePayload {
  displayName?: string;
  bio?: string;
  noteText?: string | null;
}

export interface ThemeDefinition {
  id: string;
  name: string;
  description: string;
  swatch: string;
  ownBubbleStyle: string;
  ownBubbleText: string;
  accentColor: string;
  chatBgDark: string;
  chatBgLight: string;
}
