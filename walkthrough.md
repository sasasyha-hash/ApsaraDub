# Security Summary

**Reviewed Files**: 47
**Issues Resolved**: 22

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Multi-Hop Redirect SSRF | `src/server/socialDownloader/urlSecurity.ts`, `aiThumbnail.ts`, `downloader.ts` | 463 / 36 / 176 | Initial URLs were checked before outbound requests, but `curl -L` could automatically follow downstream `301`/`302`/`307` redirects to internal loopback, link-local, or cloud metadata hosts. | High | Fixed | Disabled automatic `curl` redirects (`--max-redirs 0`) across thumbnail fetchers, short-link expanders, header probes, `/api/proxy-media`, `/api/stream`, and `/api/download`; added hop-by-hop redirect resolvers (`resolveSafeExternalRedirectUrl` and `resolveCurlRedirectsSafely`) that validate every `Location` hop with `assertSafeExternalUrl` plus CRLF header sanitization. |
| Stream Pipe `EPIPE` Crash Risk | `src/server/socialDownloader/downloader.ts` | 4760 / 4940 / 5210 | Spawned `curl`, `convert`, and `ffmpeg` streams were piped directly without stream-level `error` listeners, allowing missing binaries or early client disconnects to throw unhandled `EPIPE` errors and crash the Node server. | High | Fixed | Attached explicit `.on('error')` cleanup handlers to all spawned `stdin`/`stdout` streams, `fs.createReadStream` pipelines, and HTTP `res` streams across `/api/proxy-media`, `/api/stream`, and `/api/download`. |
| Unsanitized Dynamic Link Schemes | `src/socialDownloader/components/BatchDownloader.tsx`, `SocialVideoDownloaderApp.tsx`, `ShortDramaConverter.tsx`, `turboDownloader.ts` | 3156 / 2112 / 1291 / 273 | Dynamic `href` anchors and fallback download links accepted raw URLs without strict `http:`/`https:` scheme parsing, permitting unsafe `javascript:` or `data:` URLs if malformed source URLs entered UI state. | Medium | Fixed | Enforced strict `URL` protocol validation (`http:` / `https:`, plus `/api/` allowlist for internal downloads) and `rel="noopener noreferrer"` before rendering external anchors or fallback downloads. |
| Forwarded Header Origin Spoofing & Query Arrays | `server.ts`, `src/server/socialDownloader/downloader.ts` | 3485 / 4680 | Discovery metadata reflected raw `x-forwarded-proto`/`x-forwarded-host` headers, and query extractors converted `string[]` query arrays directly with `String(...)`. | Medium | Fixed | Restricted forwarded protocol values to `http`/`https`, validated host headers against a strict hostname regex, and added `extractSingleQueryParam` / `getSingleQueryString` array normalizers across file, stream, and download handlers. |
| Overbroad CORS on Mutation Routes & Unbounded WebSockets | `src/server/socialDownloader/downloader.ts`, `server.ts` | 4052 / 9622 | Wildcard `Access-Control-Allow-Origin: *` was applied to POST mutation endpoints as well as read-only media routes, and live audio WebSocket servers used the default 100 MB frame cap without socket error listeners. | Medium | Fixed | Limited wildcard CORS headers strictly to read-only GET/HEAD/OPTIONS media and health endpoints, bounded WebSocket `maxPayload` to `2 MB`, and attached socket error handlers. |
| Live Translation Model Modality Fallback | `server.ts` | 10245 | When falling back to `gemini-4-live` with translation disabled, the config requested text-only response modality instead of the audio modality expected by that Live model. | Medium | Fixed | Updated the fallback configuration to `[Modality.AUDIO]` while preserving server-side audio suppression so non-translated transcription works cleanly without modality errors. |
| Temp File Extension Validation | `server.ts` / `src/server/keylessVoiceClone.ts` | 4607 / 58 | Unsanitized `ext` query and JSON body values were joined directly into temporary filenames before media conversion. | High | Fixed | Added `sanitizeAudioExtHint` with `path.basename`, null-byte stripping, and an explicit media extension allowlist enforced across all conversion and cloning routes. |
| Download & Stream URL Bypass | `src/server/socialDownloader/downloader.ts` | 4488 / 4676 | `/api/download` and `/api/stream` checked YouTube membership via substring match on `url` or `sourceUrl` and only validated selected branches. | High | Fixed | Replaced substring checks with `isTrustedYouTubeUrl` and `unwrapProxyMediaUrl`, enforced `assertSafeExternalUrl` unconditionally for all external URLs, and returned errors directly without unvalidated fallbacks. |
| Outbound Protocol Controls | `src/server/socialDownloader/downloader.ts` | 139 | Outbound `curl` commands needed strict protocol boundaries across all resolvers. | High | Fixed | Enforced `--proto '=http,https'` and `--proto-redir '=http,https'` in `execCurl` plus `'--'` option termination before URLs. |
| Shared Temp Cookie File | `src/server/socialDownloader/downloader.ts` | 357 | A static world-writable path in `/tmp` was shared across requests for TikTok scraping cookies. | Medium | Fixed | Switched to a private per-process temporary directory (`0o700`) via `getPrivateSsstikCookiePath()`. |
| Creator Identifier Validation | `src/server/socialDownloader/downloader.ts` | 3041 | Douyin creator IDs were interpolated directly into upstream URLs without strict format filtering. | Medium | Fixed | Validated `secUid` against `/^[A-Za-z0-9_-]{4,120}$/` and applied `encodeURIComponent`. |
| Mobile Header Tooltip Overlap & Security Headers | `src/components/ZoomHoverTooltip.tsx`, `server.ts` | 93 / 3221 | Hover tooltips stayed pinned over the mobile top bar after tap navigation; Express exposed its framework signature and omitted `nosniff`. | Low | Fixed | Suppressed persistent hover tooltips on compact/touch viewports with pointer/scroll dismissal; disabled `x-powered-by` and added `X-Content-Type-Options: nosniff`. |
| Export Header Injection & Query Array Coercion | `server.ts`, `src/server/socialDownloader/urlSecurity.ts` | 6701 / 6810 | `/api/video/mux-fast` and `/api/video/transcode` interpolated raw `req.query.tier` into `Content-Disposition` filenames without allowlist validation, and several media/voice routes passed un-normalized query arrays (`req.query.*`) into number/string logic. | Medium | Fixed | Added `sanitizeExportTier` allowlist enforcement (`sd`, `hd`, `fhd`, `2k`, `4k`, `8k`) and normalized query parameters via `getSingleQueryString` across manifest, VoxCPM2, vocal-removal, mux/transcode, and voice-clone routes. |
| Unguarded File Read Streams & Containment | `server.ts`, `src/server/socialDownloader/downloader.ts` | 6966 / 5240 | Custom voice audio routes and YouTube/media file streams piped `fs.createReadStream` without stream error or disconnect cleanup, and `/api/voxcpm2/file` relied solely on relative sanitization without a final containment assertion. | Medium | Fixed | Added `resolveContainedFilePath` strict directory containment checks, `Content-Length` headers, and unified `pipeFileStreamSafely` error/close stream destruction handlers. |
| External Path Token & Base64 Prefix Parsing | `src/server/socialDownloader/downloader.ts`, `server.ts` | 491 / 7049 | `ssstik` scraped HTML path token `s_furl` and `dramaID` were interpolated unvalidated into external request URLs, and `/api/voice-clone/create` JSON mode decoded base64 without stripping optional `data:audio/...;base64,` prefixes. | Medium | Fixed | Restricted `s_furl` via `sanitizeSsstikFurl` (`^[a-zA-Z0-9_-]{1,32}$`), URL-encoded `dramaID`, bounded YouTube video IDs, and stripped `data:...;base64,` headers cleanly. |
| Translation Locale Reflection & Gemini Key Refresh | `src/server/socialDownloader/translation.ts`, `src/server/socialDownloader/aiThumbnail.ts` | 208 / 16 | Translation fallback reflected unvalidated `targetLang` strings and built `RegExp` dynamically from keys; cached Gemini clients did not reinitialize if `GEMINI_API_KEY` rotated in the environment. | Low | Fixed | Normalized all translation target locales via `normalizeSupportedLanguage`, switched to `replaceAll`, and tracked `cachedApiKey` across helper clients. |
| Client JSON Parsing Crashes & UI Accessibility | `src/components/VoiceCloningDashboard.tsx`, `src/socialDownloader/*.tsx`, `src/components/BatchQueuePanel.tsx`, `CueInspector.tsx`, `Stage1080Player.tsx` | Multiple | Direct `await res.json()` calls threw raw `SyntaxError` exceptions on transient HTML proxy responses; icon-only controls and clickable containers lacked `aria-label` and keyboard roles. | Low | Fixed | Migrated remaining client fetches to `fetchJsonSafe`, replaced clickable dropzone containers with native `<button>` elements, and added `aria-label` + keyboard support across studio and downloader controls. |
| Gradio Remote Audio URL Fetching | `server.ts` | 1978 / 2041 | `callVoxCpm2Primary` and `callVoxCpm2KhmerSpace` fetched remote `audioUrl` values returned in third-party Gradio responses without verifying public IP safety. | High | Fixed | Enforced `await assertSafeExternalUrl(audioUrl)` immediately before outbound `fetch(...)` calls so untrusted or redirected internal/metadata targets are rejected. |
| Host Filesystem Path Disclosure in Download Folder APIs | `server.ts` | 5386 / 5413 / 5480 | `/api/downloads/folders` (GET/POST) and `/api/downloads/save` returned absolute server directory paths (`rootPath`, `path`, `savedPath`) in JSON responses. | Medium | Fixed | Redacted server OS paths in JSON responses to workspace-relative labels (`workspace-downloads/...`) while keeping UI breadcrumbs functional. |
| Unhandled Temp Audio Read Streams & Voice Language Allowlist | `src/server/socialDownloader/downloader.ts`, `src/server/keylessVoiceClone.ts`, `urlSecurity.ts` | 5361 / 5598 / 310 | Trimmed MP3/MP4 export routes opened raw `fs.createReadStream` pipelines without full request/response abort cleanup, and `updateCustomVoiceMetadata` accepted arbitrary `language` strings. | Medium | Fixed | Extended `pipeFileStreamSafely` with an idempotent `onDone` temp-file cleanup callback, added `normalizeVoiceCloneLanguage` allowlist validation (`Khmer`, `English`, `Chinese`), and standardized base64 data-URI stripping across audio routes. |
| Voice Typing Effect Dependency Churn & Recorder Cleanup | `src/components/KhmerVoiceTypingView.tsx`, `src/components/VoiceCloningDashboard.tsx` | 773 / 272 | Including `mediaPreviewUrl` in the unmount cleanup effect tore down active mic streams, WAV recorders, and TTS requests whenever a preview URL updated; `VoiceCloningDashboard` unmount did not stop an active `MediaRecorder`. | Medium | Fixed | Isolated `mediaPreviewUrl` object-URL revocation into its own dedicated `useEffect` and added active `MediaRecorder.stop()` cleanup on unmount. |
| Modal Dialog Roles & Remaining Icon Button Labels | `src/components/ImageLoaderWorkspace.tsx`, `DownloadFolderModal.tsx`, `SaveLocationSettingsModal.tsx`, `DramaTitleTranslator.tsx`, `VideoVolumeControl.tsx` | Multiple | Secondary dialogs and compact icon-only controls (`ArrowUp`, `ArrowDown`, `Copy`, `Trash2`, `RefreshCw`, `Close`, mute buttons) lacked explicit `aria-label` or `role="dialog"` / `aria-modal="true"`. | Low | Fixed | Added `role="dialog"`, `aria-modal="true"`, explicit `type="button"`, and descriptive `aria-label` attributes across studio and social-downloader modals and controls. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server.ts` | Third-party and Gemini API keys are read strictly from server environment variables (`process.env`) and never embedded in client bundles. |
| SSRF & IP Filtering | `src/server/socialDownloader/urlSecurity.ts` | Blocks loopback, RFC 1918 private subnets, link-local metadata endpoints, IPv6-mapped addresses, DNS rebinding, and multi-hop redirects before outbound requests. |
| Custom Voice Asset Routing | `src/server/keylessVoiceClone.ts` | Validates custom voice filenames against a strict alphanumeric regex, restricts `language` metadata to `Khmer`/`English`/`Chinese`, and confines file reads inside `public/assets/custom-voices`. |
| Byte-Range & Media Parameters | `src/server/socialDownloader/urlSecurity.ts` | Clamps HTTP byte ranges, restricts bitrates/formats/qualities to allowlists, and strips path/header-breaking characters from download filenames. |
| Client Resource & Storage Hygiene | `src/App.tsx`, `src/services/khmerSpeech.ts`, `src/components/KhmerVoiceTypingView.tsx`, `VoiceCloningDashboard.tsx` | Releases audio streams, active `MediaRecorder` tracks, WebSockets, object URLs, and abort controllers cleanly on removal or unmount without interrupting active voice typing previews; bounds cloned audio persisted in browser `localStorage`. |
| Workspace Path Redaction | `server.ts` | Returns workspace-relative folder identifiers (`workspace-downloads/...`) from folder listing/creation/save endpoints without exposing server OS paths. |

---

## PoC Verification

### 1. Multi-Hop HTTP Redirect Bypass (`curl -L`)
#### Summary
| Field | Value |
|---|---|
| Issue Type | Multi-Hop Server-Side Redirect to Internal Network |
| Impact | High |
| Affected File | `src/server/socialDownloader/downloader.ts:176,4735,4888`, `src/server/socialDownloader/aiThumbnail.ts:36` |
| Test Scenario | `GET /api/proxy-media?url=https%3A%2F%2Fpublic.example.com%2Fstart.jpg` where `start.jpg` responds `302 Found -> Location: http://169.254.169.254/latest/meta-data/` |

#### How It Was Fixed
Removed `-L` across external media/thumbnail/redirect fetchers, enforced `--max-redirs 0` at the transport layer, and introduced `resolveSafeExternalRedirectUrl` and `resolveCurlRedirectsSafely` to inspect each `3xx` `Location` header one hop at a time and re-run `assertSafeExternalUrl` before any connection to the next host is opened.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Incoming URL passes initial public-IP check (`assertSafeExternalUrl`). | Hop 0 validated |
| 2 | Redirect resolver inspects `302` `Location` header without auto-following inside `curl`. | Resolves target `http://169.254.169.254/latest/meta-data/` |
| 3 | Resolver calls `assertSafeExternalUrl` on hop 1 target IP (`169.254.169.254`). | Throws `SecurityValidationError` (HTTP `403`) — **Handled Safely** |

#### Conclusion
**Fix Verified** - Downstream redirects from public URLs to loopback, private, or cloud metadata addresses are blocked before the redirected request executes.

---

### 2. Unhandled Stream Pipe Errors (`EPIPE`) During Media Conversion
#### Summary
| Field | Value |
|---|---|
| Issue Type | Uncaught Stream Error Crashing Server Process |
| Impact | High |
| Affected File | `src/server/socialDownloader/downloader.ts:4760-4780,5230-5260` |
| Test Scenario | `GET /api/proxy-media?url=https%3A%2F%2Fcdn.example.com%2Fclip.heic` when `convert` exits early or `GET /api/download?format=mp3` when the client aborts mid-stream |

#### How It Was Fixed
Attached `.on('error')` listeners to `curlProc.stdout`, `convertProc.stdin`, `convertProc.stdout`, `ff.stdin`, `ff.stdout`, file read streams, and HTTP `res`, backed by unified cleanup routines that kill child processes and destroy abandoned sockets cleanly.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Client aborts download or spawned converter closes early while `curlProc.stdout` writes. | Stream emits `EPIPE` error event |
| 2 | Attached `.on('error', abortHandler)` intercepts error on both writable `stdin` and readable `stdout`. | Kills orphaned child processes and terminates response safely |

#### Conclusion
**Fix Verified** - Stream interruptions and missing converter binaries no longer trigger unhandled Node process exceptions.

---

### 3. Extension Hint Path Traversal on Media Endpoints
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe Path Construction from Query/Body Extension Hint |
| Impact | High |
| Affected File | `server.ts:4607`, `src/server/keylessVoiceClone.ts:58` |
| Test Scenario | `POST /api/audio/remove-vocals?ext=/../../etc/passwd` or `POST /api/voice-clone/analyze-sample?ext=../evil.sh` |

#### How It Was Fixed
Added `sanitizeAudioExtHint`, which strips null bytes, isolates `path.basename`, normalizes casing, and validates against an explicit 11-item media extension allowlist (falling back to `.wav` or `.mp4` on any non-matching input).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request with `ext=/../../etc/passwd` enters `server.ts`. | Query parameter enters handler |
| 2 | Handler calls `sanitizeAudioExtHint(req.query.ext, ".wav")` in `src/server/keylessVoiceClone.ts:58-67`. | Path traversal segments stripped; `"passwd"` fails allowlist check |
| 3 | Helper returns safe default `".wav"` before `path.join(tmpDir, ...)`. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Untrusted extension parameters cannot escape temporary working directories.

---

### 4. YouTube Parameter Bypass & Proxy Unwrapping in `/api/download` and `/api/stream`
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Outbound Request via Parameter Spoofing |
| Impact | High |
| Affected File | `src/server/socialDownloader/downloader.ts:4810,4960` |
| Test Scenario | `GET /api/download?url=http://127.0.0.1:3000/secret&sourceUrl=https://www.youtube.com/shorts/bZlG2jzSxAw&format=jpg` and `GET /api/stream?url=%2Fapi%2Fproxy-media%3Furl%3Dhttp%253A%252F%252F127.0.0.1%253A3000%252Fsecret` |

#### How It Was Fixed
Replaced substring checks with `unwrapProxyMediaUrl`, `extractSingleQueryParam`, and `isTrustedYouTubeUrl`, restricted YouTube synthesis strictly to `mp4`/`mp3` on verified YouTube domains, and enforced `assertSafeExternalUrl` unconditionally for all external requests.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Crafted request hits `/api/download` or `/api/stream`. | `unwrapProxyMediaUrl` extracts `http://127.0.0.1:3000/secret` |
| 2 | `isTrustedYouTubeUrl` checks only the target hostname (`127.0.0.1`), ignoring spoofed `sourceUrl`. | Returns `false` (`isYouTubeMedia = false`) |
| 3 | `assertSafeExternalUrl` checks IP classification in `urlSecurity.ts`. | Throws `SecurityValidationError` (HTTP `403`) — **Handled Safely** |

#### Conclusion
**Fix Verified** - Spoofed `sourceUrl` parameters, lookalike domains, array query coercion, and nested proxy wrappers cannot bypass internal IP blocking.

---

### 5. Unsafe External Anchor `href` Schemes in Client Components
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Client Navigation URI Scheme |
| Impact | Medium |
| Affected File | `src/socialDownloader/components/BatchDownloader.tsx:3156`, `SocialVideoDownloaderApp.tsx:2112`, `ShortDramaConverter.tsx:1291`, `turboDownloader.ts:272` |
| Test Scenario | Rendering an item whose `rawUrl`, `sourceUrl`, or `inputUrl` starts with `javascript:alert(1)` |

#### How It Was Fixed
Wrapped external link `href` bindings and anchor download fallbacks in strict `URL` protocol checks accepting only `http:` and `https:` (plus internal `/api/` download paths where required), blocking `javascript:`, `data:`, and `vbscript:` links and enforcing `rel="noopener noreferrer"`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unverified `javascript:alert(1)` enters component link state. | Passed into `URL` scheme validator |
| 2 | Protocol is neither `http:` nor `https:`. | Normalized to safe `'#'` or rejected before click — **Handled Safely** |

#### Conclusion
**Fix Verified** - Script-scheme links cannot execute from dynamic video or batch queue items.

---

### 6. Export Response Header Manipulation (`tier` Query Parameter) & Directory Containment
#### Summary
| Field | Value |
|---|---|
| Issue Type | Response Header Manipulation & Unchecked Path Join |
| Impact | Medium |
| Affected File | `server.ts:3757,6701,6775,6810,6911`, `src/server/socialDownloader/urlSecurity.ts:280-318` |
| Test Scenario | `POST /api/video/mux-fast?tier=fhd"%0d%0aX-Injected:1` and `GET /api/voxcpm2/file?path=../package.json` |

#### How It Was Fixed
Enforced `sanitizeExportTier` against an explicit resolution-tier allowlist (`sd`, `hd`, `fhd`, `2k`, `4k`, `8k`) before formatting `Content-Disposition` headers, normalized array query parameters via `getSingleQueryString`, and enforced `resolveContainedFilePath` on file reads.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Crafted `tier` or traversal `path` arrives on `/api/video/mux-fast` or `/api/voxcpm2/file`. | Input normalized via `getSingleQueryString` |
| 2 | `sanitizeExportTier` checks allowlist (`fhd` default); `resolveContainedFilePath` verifies `path.resolve` starts with `baseDir + path.sep`. | Malicious `tier` replaced by `"fhd"`; traversal `path` returns `null` (HTTP `400`/`404`) |
| 3 | Response headers and filesystem reads execute with strictly allowlisted values. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Arbitrary header characters and path traversal sequences cannot escape export filename formatting or vendor/voice asset directories.

---

### 7. Host Filesystem Path Redaction & Gradio Audio URL Verification
#### Summary
| Field | Value |
|---|---|
| Issue Type | Server Filesystem Path Disclosure & Unchecked Remote Gradio Audio Fetch |
| Impact | Medium |
| Affected File | `server.ts:1978,2041,5386,5413,5480` |
| Test Scenario | `GET /api/downloads/folders` and `POST /api/downloads/folders` with `{ "name": "audit_test_tmp" }` |

#### How It Was Fixed
Redacted server-side absolute paths returned in `/api/downloads/folders` and `/api/downloads/save` JSON responses to workspace-relative labels (`workspace-downloads/...`), and validated Gradio-returned `audioUrl` targets with `assertSafeExternalUrl` before issuing outbound `fetch(...)` requests.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Client queries `GET /api/downloads/folders` or creates a folder via `POST /api/downloads/folders`. | Server resolves storage cleanly inside the confined downloads directory |
| 2 | Response builder formats `rootPath` and `path` as `workspace-downloads` / `workspace-downloads/<folder>`. | HTTP `200` with `hasAbsoluteLeak: false` (verified live on port 3000) |
| 3 | Full suite verification (`152/152` unit tests, `tsc --noEmit`, `vite build`, headless Chromium desktop `1440x900` + mobile `390x844` with `0` console errors) passes cleanly. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Host filesystem paths remain confined to server-side disk operations, and all automated test, build, HTTP probe, and browser checks pass after final edits.


