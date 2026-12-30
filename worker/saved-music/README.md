# Saved Music — Google Drive backend

Saved Music stores the original audio files in a private folder in the user's dedicated Google Drive account. The existing SullyOS proxy Worker handles OAuth, authorization, metadata, upload sessions, import, streaming and sharing.

## Required one-time setup

1. Create a Cloudflare D1 database for Saved Music and put its ID in \`worker/wrangler.proxy.toml\` under \`SAVED_MUSIC_DB\`.
2. Apply the migration: \`wrangler d1 migrations apply sully-saved-music --remote --config worker/wrangler.proxy.toml\`.
3. In Google Cloud Console, enable Google Drive API and create an OAuth Web Client.
4. Add \`https://proxy.friedsully.com/saved-music/auth/callback\` as an authorized redirect URI.
5. Set Worker secrets: \`GOOGLE_CLIENT_ID\`, \`GOOGLE_CLIENT_SECRET\`, \`GOOGLE_REDIRECT_URI\` and \`SAVED_MUSIC_ENCRYPTION_KEY\` (64 hexadecimal characters / 32 random bytes).
6. Set \`OWNER_EMAIL\` to the dedicated Google account and \`APP_ORIGIN\` to the SullyOS origin.
7. Set the frontend \`VITE_SAVED_MUSIC_WORKER_URL\` only if using a Worker URL other than the existing configured proxy.

The first OAuth connection is restricted to \`OWNER_EMAIL\`. Refresh tokens are encrypted with AES-GCM in D1. The browser receives only a random, revocable session token. Google Drive files remain private; the app creates a private \`SullyOS Saved Music\` folder and never grants Drive-wide public permissions.

## Upload and playback

The Worker creates Google Drive resumable upload sessions. The client uploads file bytes directly to that session URL; the Worker validates Drive metadata and audio signatures before adding the song to the library. The application quota is 10 GiB and includes pending upload reservations.

Playback streams from Drive through the Worker and forwards HTTP Range requests. Share links are random, stored as SHA-256 hashes, can expire or be revoked, and expose only the selected song or playlist.

## Import URL

Only direct HTTPS audio URLs are accepted, without redirects, with an explicit supported audio content type and a maximum import size of 100 MiB. No DRM, paywall or service-protection bypass is attempted.
