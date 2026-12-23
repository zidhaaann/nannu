import type { EncryptedEnvelope } from './types';

/**
 * End-to-End Encryption Module (Web Crypto API)
 *
 * - Algorithm: AES-256-GCM (authenticated encryption, tamper-proof)
 * - Key derivation: PBKDF2-SHA256 with 310,000 iterations (OWASP recommended)
 * - Fresh random 96-bit IV for every single message, note, image, and voice note
 * - The secret passphrase never leaves the browser and is never sent to Supabase.
 */

const PBKDF2_ITERATIONS = 310_000;
const APP_SALT_DOMAIN = 'nannu-private-space::e2ee::v1';
const VERIFIER_PLAINTEXT = 'NANNU_KEY_VERIFIED_V1';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function deriveEncryptionKey(passphrase: string, roomSalt: string): Promise<CryptoKey> {
  const normalized = passphrase.trim();
  if (normalized.length < 6) {
    throw new Error('Secret key must be at least 6 characters.');
  }

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(normalized),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  const salt = encoder.encode(`${APP_SALT_DOMAIN}::${roomSalt.trim().toLowerCase()}`);

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

/**
 * Generates a short human-verifiable safety code (like Signal/WhatsApp)
 * so both people can confirm they are using the exact same E2EE key.
 */
export async function computeKeyFingerprint(key: CryptoKey): Promise<string> {
  const raw = await crypto.subtle.exportKey('raw', key);
  const digest = await crypto.subtle.digest('SHA-256', raw);
  const bytes = new Uint8Array(digest);
  const hex = Array.from(bytes.slice(0, 10))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join('');
  return hex.match(/.{1,4}/g)?.join(' · ') ?? hex;
}

export async function encryptJson<T>(key: CryptoKey, value: T): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = encoder.encode(JSON.stringify(value));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);

  const envelope: EncryptedEnvelope = {
    v: 1,
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(encrypted)),
  };

  return JSON.stringify(envelope);
}

export async function decryptJson<T>(key: CryptoKey, envelopeString: string): Promise<T> {
  const envelope = JSON.parse(envelopeString) as EncryptedEnvelope;
  if (!envelope || envelope.v !== 1 || !envelope.iv || !envelope.ct) {
    throw new Error('Invalid encrypted envelope');
  }

  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ct);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ciphertext as BufferSource
  );
  return JSON.parse(decoder.decode(decrypted)) as T;
}

/**
 * Encrypts binary data (image or voice note) into a single binary blob:
 * [12 bytes IV] + [AES-GCM ciphertext + 16-byte auth tag]
 */
export async function encryptBytes(key: CryptoKey, data: ArrayBuffer): Promise<Blob> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data);
  const combined = new Uint8Array(iv.length + encrypted.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(encrypted), iv.length);
  return new Blob([combined], { type: 'application/octet-stream' });
}

export async function decryptBytes(key: CryptoKey, data: ArrayBuffer, mimeType: string): Promise<Blob> {
  const bytes = new Uint8Array(data);
  if (bytes.length <= 28) {
    throw new Error('Corrupted encrypted media payload');
  }
  const iv = bytes.slice(0, 12);
  const ciphertext = bytes.slice(12);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ciphertext as BufferSource
  );
  return new Blob([decrypted], { type: mimeType });
}

export async function createKeyVerifier(key: CryptoKey): Promise<string> {
  return encryptJson(key, { check: VERIFIER_PLAINTEXT });
}

export async function verifyKeyWithToken(key: CryptoKey, verifierToken: string): Promise<boolean> {
  try {
    const res = await decryptJson<{ check: string }>(key, verifierToken);
    return res.check === VERIFIER_PLAINTEXT;
  } catch {
    return false;
  }
}

export function generateStrongSecretKey(): string {
  const words = [
    'rose', 'moon', 'star', 'rain', 'dawn', 'glow', 'soft', 'mist',
    'love', 'blue', 'calm', 'wish', 'song', 'warm', 'pure', 'gold',
    'sky', 'wave', 'iris', 'plum', 'fern', 'silk', 'dusk', 'halo',
  ];
  const randomValues = new Uint32Array(5);
  crypto.getRandomValues(randomValues);
  const picked = Array.from(randomValues.slice(0, 4)).map((v) => words[v % words.length]);
  const num = (randomValues[4] % 900) + 100;
  return `${picked.join('-')}-${num}`;
}

/**
 * Compresses an image client-side before encryption so uploads stay fast & free-tier friendly.
 */
export async function compressImageFile(file: File, maxDimension = 1280, quality = 0.82): Promise<{
  buffer: ArrayBuffer;
  mimeType: string;
  width: number;
  height: number;
}> {
  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read image'));
      el.src = imgUrl;
    });

    let { width, height } = img;
    if (width > maxDimension || height > maxDimension) {
      if (width >= height) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      } else {
        width = Math.round((width * maxDimension) / height);
        height = maxDimension;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas not supported');
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Image compression failed'))),
        'image/webp',
        quality
      );
    });

    return {
      buffer: await blob.arrayBuffer(),
      mimeType: blob.type || 'image/webp',
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read blob'));
    reader.readAsDataURL(blob);
  });
}
