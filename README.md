# ChatVault v1.1

Zero-knowledge, end-to-end encrypted vault for WhatsApp chats and personal files.

## What changed in this build

- **Password-based encryption** — instead of raw key strings, you set a memorable password per group (like a zip file password). The AES-256 key is derived from it using PBKDF2.
- **Dark / light mode** — full system, toggleable via the sidebar switch or mobile header.
- **Import chat wizard** — step-by-step with user selection first, then file upload. Supports .txt and .zip (with media).
- **Sender detection** — auto-detects which messages are yours (right side, like WhatsApp) vs the other person (left).
- **Selective message delete** — tap Select in the chat view, pick messages, delete. All remaining messages are re-encrypted.
- **Users page** — action menu rendered via portal so it's never clipped, even on the last row.
- **Vault multi-select** — select multiple files and delete them with a single OTP.
- **Vault preview fix** — images, video, audio, and PDFs preview in-browser after decryption.
- **Key management** — "Rotate" renamed to "Change password". Shows a change-password modal that re-encrypts all content in-browser.
- **Share links** — copy button returns the actual link; delete button permanently removes the record.
- **Settings** — change password directly (no logout required); change username.

## Quick start

### Backend

```bash
cd backend
cp .env.example .env
# Edit .env — set MONGO_URI at minimum
npm install
npm run dev        # OTP codes print to console in development
```

### Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev        # http://localhost:5173
```

## First-time setup

1. **Register** at `/register`
2. Go to **Users** and create a contact (e.g. "Gopal Kute")
3. Go to **Chats → Import chat**, select that user, then upload a WhatsApp `.txt` or `.zip` file
4. Set a password for the encryption group (like setting a password on a zip file)
5. To view the chat: open it, enter the same password → decrypts in browser
6. **SecureVault**: upload any file with the same password flow

## How encryption works

| What you do | What happens |
|---|---|
| Set a password | PBKDF2 (310,000 iterations, SHA-256) derives an AES-256 key |
| Import/upload | AES-256-GCM encrypts content in browser; only ciphertext + IV + fingerprint go to server |
| View chat/file | You enter the password → same derivation → AES-GCM decrypts in browser |
| Change password | Browser re-derives old key, decrypts all content, derives new key, re-encrypts, uploads |

The server stores: key fingerprint (SHA-256 of key), keySalt (public, non-secret), ciphertext, IV, auth tag.
The server **never** sees: your password, the derived key, or any plaintext.

## Environment variables

```
# backend/.env
MONGO_URI=mongodb://localhost:27017/chatvault
JWT_ACCESS_SECRET=change_me_256bit
JWT_REFRESH_SECRET=change_me_256bit
MASTER_BACKUP_KEY=change_me_256bit
SMTP_HOST=smtp.gmail.com
SMTP_USER=your@gmail.com
SMTP_PASS=your_app_password
FRONTEND_URL=http://localhost:5173
NODE_ENV=development     # OTPs print to console, no SMTP needed

# frontend/.env
VITE_API_URL=http://localhost:5000/api
```

## Tech stack

- **Frontend**: React 18, Vite, Tailwind CSS v3 (dark mode class strategy), React Router v6, Axios, JSZip, Lucide icons
- **Backend**: Node.js, Express, MongoDB/Mongoose, JWT (access 15m + refresh 7d), bcrypt (cost 12), Nodemailer
- **Encryption**: AES-256-GCM via WebCrypto (`window.crypto.subtle`), PBKDF2 SHA-256 (310,000 iterations), SHA-256 fingerprints
