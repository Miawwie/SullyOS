# Saved Music — Google Drive backend

Saved Music stores original audio files in a private folder in the user's dedicated Google Drive account. The existing SullyOS proxy Worker handles OAuth, authorization, metadata, upload sessions, import, streaming and sharing.

## Infrastructure status

- Cloudflare D1 database **sully-saved-music** has been created in APAC.
- Migrations 0001 (schema), 0002 (artwork quota) and 0003 (Recently Deleted) have been applied.
- Its database ID is already configured in worker/wrangler.proxy.toml.
- The Worker has not been deployed by this change.

## Required one-time setup before deployment

1. In Google Cloud Console, enable Google Drive API and create an OAuth Web Client.
2. Add https://proxy.friedsully.com/saved-music/auth/callback as an authorized redirect URI.
3. Set Worker secrets: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, SAVED_MUSIC_ENCRYPTION_KEY (64 hexadecimal characters / 32 random bytes), and SAVED_MUSIC_STREAM_SECRET (at least 32 random characters).
4. Set OWNER_EMAIL to the dedicated Google account and APP_ORIGIN to the exact SullyOS app origin.
5. Set GOOGLE_REDIRECT_URI to the callback URL above. Set frontend VITE_SAVED_MUSIC_WORKER_URL only if the existing proxy URL is not used.

The first OAuth connection is restricted to OWNER_EMAIL. Refresh tokens are encrypted with AES-GCM in D1. The browser receives only a random, revocable session token. Google Drive files remain private; the app creates a private SullyOS Saved Music folder and never grants Drive-wide public permissions.

## Upload and playback

The Worker creates Google Drive resumable upload sessions. The browser uploads file bytes directly to that session URL; the Worker validates Drive metadata and audio signatures before adding the song to the library. The application quota is 10 GiB and includes pending upload reservations and artwork.

Playback uses an HMAC-signed stream ticket and forwards HTTP Range requests to Drive. Share links are random, stored as SHA-256 hashes, can expire or be revoked, and expose only the selected song or playlist.

## Import URL

Only direct HTTPS audio URLs are accepted, without redirects, with an explicit supported audio content type and a maximum import size of 100 MiB. No DRM, paywall or service-protection bypass is attempted.
