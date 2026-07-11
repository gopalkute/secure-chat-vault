// ChatVault WebCrypto Engine - AES-256-GCM
// All encryption/decryption happens here in the browser. No keys ever leave this file to the server.

const ALGO = 'AES-GCM';
const KEY_LENGTH = 256;

// Derive a CryptoKey from a passphrase using PBKDF2
export async function deriveKey(passphrase, salt) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: enc.encode(salt || 'chatvault-salt-v1'), iterations: 310000, hash: 'SHA-256' },
    keyMaterial,
    { name: ALGO, length: KEY_LENGTH },
    true,
    ['encrypt', 'decrypt']
  );
}

// Generate a random AES-256-GCM key
export async function generateKey() {
  return crypto.subtle.generateKey({ name: ALGO, length: KEY_LENGTH }, true, ['encrypt', 'decrypt']);
}

// Export CryptoKey to raw bytes (base64)
export async function exportKeyBase64(key) {
  const raw = await crypto.subtle.exportKey('raw', key);
  return btoa(String.fromCharCode(...new Uint8Array(raw)));
}

// Import from base64
export async function importKeyBase64(b64) {
  const raw = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  return crypto.subtle.importKey('raw', raw, { name: ALGO }, true, ['encrypt', 'decrypt']);
}

// SHA-256 fingerprint of a CryptoKey
export async function keyFingerprint(key) {
  const raw = await crypto.subtle.exportKey('raw', key);
  const hash = await crypto.subtle.digest('SHA-256', raw);
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
}

// Encrypt any string → { encryptedData, iv, authTag }
export async function encryptText(plaintext, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = new TextEncoder();
  const ciphertext = await crypto.subtle.encrypt({ name: ALGO, iv }, key, enc.encode(plaintext));
  // GCM appends 16-byte auth tag at end of ciphertext
  const ctArray = new Uint8Array(ciphertext);
  const ct = ctArray.slice(0, -16);
  const tag = ctArray.slice(-16);
  return {
    encryptedData: btoa(String.fromCharCode(...ct)),
    iv: btoa(String.fromCharCode(...iv)),
    authTag: btoa(String.fromCharCode(...tag)),
  };
}

// Decrypt
export async function decryptText(encryptedData, iv, authTag, key) {
  const ct = Uint8Array.from(atob(encryptedData), c => c.charCodeAt(0));
  const tag = Uint8Array.from(atob(authTag), c => c.charCodeAt(0));
  const ivBytes = Uint8Array.from(atob(iv), c => c.charCodeAt(0));
  const combined = new Uint8Array(ct.length + tag.length);
  combined.set(ct); combined.set(tag, ct.length);
  const plain = await crypto.subtle.decrypt({ name: ALGO, iv: ivBytes }, key, combined);
  return new TextDecoder().decode(plain);
}

// Encrypt a File or ArrayBuffer
export async function encryptFile(fileBuffer, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: ALGO, iv }, key, fileBuffer);
  const ctArray = new Uint8Array(ciphertext);
  const ct = ctArray.slice(0, -16);
  const tag = ctArray.slice(-16);
  return {
    encryptedBuffer: ct.buffer,
    encryptedBase64: btoa(String.fromCharCode(...ct)),
    iv: btoa(String.fromCharCode(...iv)),
    authTag: btoa(String.fromCharCode(...tag)),
  };
}

// Decrypt file back to ArrayBuffer
export async function decryptFile(encryptedBase64, iv, authTag, key) {
  const ct = Uint8Array.from(atob(encryptedBase64), c => c.charCodeAt(0));
  const tag = Uint8Array.from(atob(authTag), c => c.charCodeAt(0));
  const ivBytes = Uint8Array.from(atob(iv), c => c.charCodeAt(0));
  const combined = new Uint8Array(ct.length + tag.length);
  combined.set(ct); combined.set(tag, ct.length);
  return crypto.subtle.decrypt({ name: ALGO, iv: ivBytes }, key, combined);
}

// Encrypt key backup with master passphrase (for optional backup)
export async function encryptKeyBackup(keyBase64, masterPassphrase) {
  const masterKey = await deriveKey(masterPassphrase, 'chatvault-backup-salt');
  const result = await encryptText(keyBase64, masterKey);
  return result;
}

export async function decryptKeyBackup(encryptedData, iv, authTag, masterPassphrase) {
  const masterKey = await deriveKey(masterPassphrase, 'chatvault-backup-salt');
  return decryptText(encryptedData, iv, authTag, masterKey);
}

// --- Password-based encryption groups ---
// A "group" is identified by a random keySalt (non-secret, stored server-side).
// The AES key is derived from the admin's chosen password + that salt via PBKDF2.
// The server only ever sees the SHA-256 fingerprint of the derived key, never the password or key itself.

export function generateSalt() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function deriveGroupKey(password, keySalt) {
  return deriveKey(password, keySalt);
}

// Returns { key, fingerprint, valid } - valid is true if fingerprint matches expectedFingerprint (or no expectedFingerprint given)
export async function verifyGroupPassword(password, keySalt, expectedFingerprint = null) {
  const key = await deriveGroupKey(password, keySalt);
  const fingerprint = await keyFingerprint(key);
  const valid = expectedFingerprint ? fingerprint === expectedFingerprint : true;
  return { key, fingerprint, valid };
}
