# Spotify integration for SullyOS

Spotify is an optional music provider inside the Music app. It runs alongside the existing NetEase and local-library features; it does not replace their playback queue or credentials.

## OAuth configuration

- Spotify app: `SullyOS`
- Client ID: public application identifier embedded in `apps/music/SpotifyConnectPage.tsx`
- Redirect URI: `https://sully-os-delta-ten.vercel.app/`
- OAuth flow: Authorization Code with PKCE (S256)
- Client Secret: not used. Never add it to frontend code, mobile bundles, GitHub, or Vercel's public environment variables.

The Redirect URI in Spotify Developer Dashboard must exactly match the URI above, including the trailing slash. The Vercel root route is rewritten to the SPA entry point by `vercel.json`; the app detects Spotify's `code`/`state` callback query and opens the Spotify connection screen.

## Features

- Connect/disconnect a Spotify account.
- Read the current user's profile, playlists, and saved tracks.
- Search tracks, albums, artists, and playlists.
- Open playlist and album track listings.
- Read current playback state, list Spotify Connect devices, transfer playback, and send play/pause/next/previous commands.

This integration controls playback on a Spotify Connect device. It does not stream Spotify audio inside SullyOS or bypass Spotify's client.

## Requirements and limitations

- Spotify Development Mode requires the app owner to have Spotify Premium.
- Development Mode apps are restricted to the owner and up to five additional users on the app's User Management allowlist.
- Spotify playback-control endpoints require a Premium account and an available Spotify Connect device. Open Spotify on the target phone, computer, or speaker first.
- Spotify may restrict API endpoints or quotas for Development Mode apps. A 403 response can indicate account, allowlist, or endpoint-access restrictions.

## Token handling

The browser uses PKCE and stores the access/refresh token pair in the current browser's local storage so the user can stay connected between visits. OAuth state and the PKCE verifier are short-lived and kept in session storage. Disconnect removes the stored token pair.

No Spotify password or Client Secret is requested or stored by SullyOS.
