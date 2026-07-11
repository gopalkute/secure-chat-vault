// KeyFileGenerator.js — generates a downloadable .txt key file when a new encryption group is created
// This file IS the only recovery mechanism. Server stores nothing about the key.

import { exportKeyBase64 } from '../../utils/crypto';

export async function generateKeyFile({ groupName, userId, userName, key, keySalt, keyFingerprint, version = 1 }) {
  const keyB64    = await exportKeyBase64(key);
  const createdAt = new Date().toISOString();

  const content = `
================================================================================
  CHATVAULT ENCRYPTION KEY FILE
  ⚠  KEEP THIS FILE SECRET AND SAFE — DO NOT SHARE IT ⚠
================================================================================

GROUP NAME   : ${groupName}
CONTACT      : ${userName || 'Unknown'}
VERSION      : v${version}
CREATED      : ${createdAt}
FINGERPRINT  : ${keyFingerprint}
KEY SALT     : ${keySalt}

--------------------------------------------------------------------------------
  RAW ENCRYPTION KEY (Base64 — AES-256-GCM)
--------------------------------------------------------------------------------

${keyB64}

--------------------------------------------------------------------------------
  WHAT IS THIS FILE?
--------------------------------------------------------------------------------

This file contains the AES-256 encryption key for the encryption group
"${groupName}". All chats and vault files in this group are encrypted with
this key using AES-256-GCM — the same algorithm used by banks and governments.

ChatVault follows a zero-knowledge architecture: the server NEVER stores
this key. Only you have it. This file is your only recovery option if you
forget your password.

--------------------------------------------------------------------------------
  WHEN DO YOU NEED THIS FILE?
--------------------------------------------------------------------------------

1. FORGOTTEN PASSWORD
   If you forget the password you set for "${groupName}", you can use
   this key file as an alternative to decrypt your content.

2. KEY ROTATION / PASSWORD CHANGE
   When changing the group password, you can enter either:
   - Your current password, OR
   - The raw key from this file (paste the Base64 string above)
   Then set your new password. All content will be re-encrypted.

3. VIEWING CHATS / VAULT FILES
   When opening encrypted content, the app will ask for your password.
   If you have forgotten it, paste the raw key from this file instead.

--------------------------------------------------------------------------------
  HOW TO USE THIS FILE
--------------------------------------------------------------------------------

Option A — Password (normal use):
  Enter the password you set when creating "${groupName}"

Option B — Raw key from this file (recovery):
  1. Open this file
  2. Copy the Base64 string between the dashed lines above
  3. Paste it into the "Password or key file" field in ChatVault
  4. Click Decrypt / Proceed

--------------------------------------------------------------------------------
  HOW TO KEEP THIS FILE SAFE
--------------------------------------------------------------------------------

✓  Save to a password manager (Bitwarden, 1Password, KeePass)
✓  Store on an encrypted USB drive
✓  Print and keep in a physically secure location
✓  Save to an encrypted cloud storage (not plain Google Drive / Dropbox)

✗  Do NOT share via WhatsApp, email, or SMS
✗  Do NOT store unencrypted on a shared computer
✗  Do NOT take a screenshot and save to an unencrypted gallery

--------------------------------------------------------------------------------
  FINGERPRINT VERIFICATION
--------------------------------------------------------------------------------

Fingerprint: ${keyFingerprint}

The fingerprint is a SHA-256 hash of the raw key. ChatVault shows this
fingerprint in the Encryption Groups page so you can verify you are using
the correct key file without revealing the key itself.

================================================================================
  ChatVault v1.1 — Zero-knowledge secure archive
  Generated: ${createdAt}
================================================================================
`.trim();

  const blob     = new Blob([content], { type: 'text/plain' });
  const url      = URL.createObjectURL(blob);
  const safeName = groupName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
  const a        = document.createElement('a');
  a.href         = url;
  a.download     = `chatvault_key_${safeName}_v${version}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return keyB64;
}
