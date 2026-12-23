import assert from 'node:assert/strict';
import {
  computeKeyFingerprint,
  createKeyVerifier,
  decryptBytes,
  decryptJson,
  deriveEncryptionKey,
  encryptBytes,
  encryptJson,
  generateStrongSecretKey,
  verifyKeyWithToken,
} from '../src/lib/crypto.ts';

async function main() {
  const secret = generateStrongSecretKey();
  console.log('Generated sample strong key format:', secret.replace(/[a-z0-9]/gi, '*'));

  const keyA = await deriveEncryptionKey(secret, 'nannu-room');
  const keyB = await deriveEncryptionKey(secret, 'nannu-room');
  const wrongKey = await deriveEncryptionKey('wrong-secret-key-999', 'nannu-room');

  const fpA = await computeKeyFingerprint(keyA);
  const fpB = await computeKeyFingerprint(keyB);
  const fpWrong = await computeKeyFingerprint(wrongKey);

  assert.equal(fpA, fpB, 'Same key must produce identical fingerprint');
  assert.notEqual(fpA, fpWrong, 'Different key must produce different fingerprint');

  // Text/JSON message round-trip
  const message = {
    type: 'text',
    text: 'Hai Nannu ❤️ This message is strictly end-to-end encrypted!',
    replyTo: { id: 'abc', senderId: 'u1', type: 'text', preview: 'Hey' },
  };
  const encrypted = await encryptJson(keyA, message);
  assert.ok(!encrypted.includes('Hai Nannu'), 'Ciphertext must never leak plaintext');

  const decrypted = await decryptJson(keyB, encrypted);
  assert.deepEqual(decrypted, message, 'Decrypted message must match original');

  // Wrong key MUST fail decryption
  let wrongFailed = false;
  try {
    await decryptJson(wrongKey, encrypted);
  } catch {
    wrongFailed = true;
  }
  assert.equal(wrongFailed, true, 'Wrong key must fail AES-GCM decryption');

  // Verifier token check
  const token = await createKeyVerifier(keyA);
  assert.equal(await verifyKeyWithToken(keyB, token), true);
  assert.equal(await verifyKeyWithToken(wrongKey, token), false);

  // Binary media round-trip (photo/voice note bytes)
  const rawBytes = new Uint8Array([1, 2, 3, 4, 5, 99, 255, 0, 42]);
  const encryptedBlob = await encryptBytes(keyA, rawBytes.buffer);
  const decryptedBlob = await decryptBytes(keyB, await encryptedBlob.arrayBuffer(), 'image/webp');
  const outBytes = new Uint8Array(await decryptedBlob.arrayBuffer());
  assert.deepEqual(Array.from(outBytes), Array.from(rawBytes), 'Binary media must round-trip cleanly');

  console.log('ALL E2EE CRYPTO CHECKS PASSED! Fingerprint:', fpA);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
