# XuperTV web adaptation for MediaChafa

This directory contains a browser-first adaptation inspired by the XuperTV / Super TV PC Edition project.

- Original project: https://github.com/Jeremy200045/XuperTV-webOS-Desktop
- Reference release: v2.6.1
- Runs inside the MediaChafa page; it does not bundle the original Windows executable.
- Users load an M3U/M3U8 playlist they are authorized to use.
- Playlist text and provider URLs stay in memory in the current page; they are not sent to MediaChafa APIs or persisted to the MediaChafa account.
- Browser playback is constrained by codec support, provider CORS rules, browser policies and stream format.

## Current web scope

- Import a local M3U/M3U8 text playlist.
- Fetch an HTTP(S) M3U/M3U8 URL directly from the browser when the provider permits CORS.
- Search, category filtering, session-only favorites and a browser video player.
- HLS through hls.js or native HLS when available; DASH through Shaka Player; direct browser-supported media files.
- Lightweight UI mode reduces decorative effects, hides channel artwork and caps rendered list items.

## Not ported from the desktop application

Electron main-process APIs, local Node.js services, FFmpeg remux/transcoding, DLNA discovery/casting, local file-system management, desktop GPU flags, Windows no-GPU launch flags, Xtream API flows and desktop-only plugins are not available in this first browser adaptation. Lightweight mode is a browser UI/player-buffer profile, not a system-wide GPU or hardware-acceleration switch.

## Content responsibility

No channels, provider credentials, streams or third-party catalog sources are bundled. Use only playlists and streams you are authorized to access. Playback may fail when a provider blocks cross-origin requests or uses unsupported codecs/DRM.

The original project's MIT license text is preserved in LICENSE-MIT.txt. Third-party libraries are loaded from their respective CDNs at runtime and remain subject to their own licenses.


## Personal MP4Upload / UPnShare embeds

- The Explore view includes a local library for user-supplied MP4Upload and UPnShare embed-player URLs.
- Entries stay in the browser's local storage; they are not uploaded to MediaChafa.
- The player opens the provider's original embed in an iframe and preserves its controls and notices.
- MP4Upload entries must use the provider's embed URL. Direct file hotlinking and source extraction are not used.
- Add only videos you own or have permission to display. This is not a public index of MP4Upload or UPnShare files and it does not scrape third-party catalogs.
