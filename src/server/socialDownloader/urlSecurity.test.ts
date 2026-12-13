import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isPrivateOrReservedIp,
  validateExternalUrlSyntax,
  assertSafeExternalUrl,
  clampByteRange,
  sanitizeAudioBitrate,
  sanitizeDownloadFormat,
  sanitizeQualityOption,
  setBoundedCache,
  hasTrustedHostnameSuffix,
  isTrustedYouTubeUrl,
  extractTrustedYouTubeVideoId,
  unwrapProxyMediaUrl,
  extractSingleQueryParam,
  sanitizeCurlHeaderValue,
  toSafeHttpUrl,
  resolveSafeExternalRedirectUrl,
  sanitizeExportTier,
  stripAudioBase64DataUriPrefix,
  sanitizeSsstikFurl,
  normalizeSupportedLanguage,
  normalizeVoiceCloneLanguage,
  resolveContainedFilePath,
} from './urlSecurity.ts';

test('isPrivateOrReservedIp blocks loopback, metadata, RFC1988/RFC1918, and IPv6-mapped internal IPs', () => {
  const blocked = [
    '127.0.0.1',
    '127.0.1.1',
    '169.254.169.254',
    '10.0.0.1',
    '172.16.0.1',
    '172.31.255.254',
    '192.168.1.1',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '255.255.255.255',
    '::1',
    '::',
    'fe80::1',
    'fc00::1',
    'fd12:3456::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '::ffff:169.254.169.254',
    '::ffff:a9fe:a9fe',
  ];

  for (const ip of blocked) {
    assert.equal(isPrivateOrReservedIp(ip), true, `Expected ${ip} to be blocked`);
  }

  const allowed = ['8.8.8.8', '1.1.1.1', '142.250.190.46', '2606:4700:4700::1111'];
  for (const ip of allowed) {
    assert.equal(isPrivateOrReservedIp(ip), false, `Expected ${ip} to be allowed`);
  }
});

test('validateExternalUrlSyntax blocks local hostnames, non-HTTP protocols, credentials, and obfuscated IPs', () => {
  const badUrls = [
    'file:///etc/passwd',
    'gopher://127.0.0.1:6379/_INFO',
    'javascript:alert(1)',
    'http://localhost:3000/api/health',
    'http://127.0.0.1:3000/',
    'http://169.254.169.254/latest/meta-data/',
    'http://[::1]:3000/',
    'http://[::ffff:127.0.0.1]/',
    'http://2130706433/', // decimal loopback
    'http://0x7f.0x0.0x0.0x1/', // hex loopback
    'http://metadata.google.internal/computeMetadata/v1/',
    'https://sub.internal/secret',
    'https://user:pass@www.tiktok.com/video/123',
  ];

  for (const bad of badUrls) {
    assert.throws(() => validateExternalUrlSyntax(bad), `Expected ${bad} to throw`);
  }

  const parsed = validateExternalUrlSyntax('https://www.tiktok.com/@stardustdrama_mx/video/7683292586500492565');
  assert.equal(parsed.hostname, 'www.tiktok.com');
});

test('assertSafeExternalUrl prevents DNS rebinding to internal IPs', async () => {
  await assert.rejects(
    () =>
      assertSafeExternalUrl('https://evil.rebind.example/media.mp4', async () => [
        { address: '169.254.169.254', family: 4 },
      ]),
    /prohibited internal IP/i
  );

  await assert.rejects(
    () =>
      assertSafeExternalUrl('https://dual.rebind.example/media.mp4', async () => [
        { address: '93.184.216.34', family: 4 },
        { address: '10.0.0.5', family: 4 },
      ]),
    /prohibited internal IP/i
  );

  const ok = await assertSafeExternalUrl('https://p16-sign-sg.tiktokcdn.com/video.mp4', async () => [
    { address: '23.45.67.89', family: 4 },
  ]);
  assert.equal(ok.hostname, 'p16-sign-sg.tiktokcdn.com');
});

test('clampByteRange enforces valid range boundaries without negative lengths', () => {
  assert.deepEqual(clampByteRange('bytes=0-99', 1000), {
    valid: true,
    start: 0,
    end: 99,
    chunkLength: 100,
  });

  // Clamps end exceeding totalLength
  assert.deepEqual(clampByteRange('bytes=500-99999', 1000), {
    valid: true,
    start: 500,
    end: 999,
    chunkLength: 500,
  });

  // Suffix range
  assert.deepEqual(clampByteRange('bytes=-100', 1000), {
    valid: true,
    start: 900,
    end: 999,
    chunkLength: 100,
  });

  // Out-of-bounds / inverted ranges
  assert.deepEqual(clampByteRange('bytes=1500-2000', 1000), { valid: false });
  assert.deepEqual(clampByteRange('bytes=500-100', 1000), { valid: false });
  assert.deepEqual(clampByteRange('bytes=-', 1000), { valid: false });
});

test('sanitize helpers restrict audio bitrate, download format, and quality values', () => {
  assert.equal(sanitizeAudioBitrate('192k'), '192k');
  assert.equal(sanitizeAudioBitrate('999k -i /etc/passwd'), '320k');
  assert.equal(sanitizeDownloadFormat('MP3'), 'mp3');
  assert.equal(sanitizeDownloadFormat('exe'), 'mp4');
  assert.equal(sanitizeQualityOption('4K'), '4k');
  assert.equal(sanitizeQualityOption('../../etc'), '1080p');
});

test('setBoundedCache evicts oldest entry when full', () => {
  const cache = new Map<string, number>();
  setBoundedCache(cache, 'a', 1, 2);
  setBoundedCache(cache, 'b', 2, 2);
  setBoundedCache(cache, 'c', 3, 2);
  assert.equal(cache.has('a'), false);
  assert.equal(cache.get('b'), 2);
  assert.equal(cache.get('c'), 3);
});

test('hasTrustedHostnameSuffix and isTrustedYouTubeUrl reject lookalike and query-spoofed URLs', () => {
  assert.equal(hasTrustedHostnameSuffix('https://www.youtube.com/watch?v=dQw4w9WgXcQ', ['youtube.com']), true);
  assert.equal(hasTrustedHostnameSuffix('https://m.youtube.com/shorts/bZlG2jzSxAw', ['youtube.com']), true);
  assert.equal(hasTrustedHostnameSuffix('https://evil-youtube.com/watch?v=dQw4w9WgXcQ', ['youtube.com']), false);
  assert.equal(hasTrustedHostnameSuffix('http://127.0.0.1/?youtube.com', ['youtube.com']), false);

  assert.equal(isTrustedYouTubeUrl('https://youtu.be/bZlG2jzSxAw'), true);
  assert.equal(isTrustedYouTubeUrl('https://www.youtube-nocookie.com/embed/bZlG2jzSxAw'), true);
  assert.equal(isTrustedYouTubeUrl('https://youtube.com.attacker.tld/watch?v=bZlG2jzSxAw'), false);
  assert.equal(isTrustedYouTubeUrl('javascript:youtube.com'), false);
});

test('extractTrustedYouTubeVideoId extracts 11-char IDs only from trusted hosts', () => {
  assert.equal(extractTrustedYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractTrustedYouTubeVideoId('https://www.youtube.com/shorts/bZlG2jzSxAw'), 'bZlG2jzSxAw');
  assert.equal(extractTrustedYouTubeVideoId('https://youtu.be/bZlG2jzSxAw?si=abc'), 'bZlG2jzSxAw');
  assert.equal(extractTrustedYouTubeVideoId('https://evil-youtube.com/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(extractTrustedYouTubeVideoId('http://127.0.0.1:3000/shorts/bZlG2jzSxAw'), null);
});

test('unwrapProxyMediaUrl cleanly extracts nested /api/proxy-media target URLs', () => {
  assert.equal(
    unwrapProxyMediaUrl('/api/proxy-media?url=https%3A%2F%2Fcdn.example.com%2Fvideo.mp4'),
    'https://cdn.example.com/video.mp4'
  );
  assert.equal(
    unwrapProxyMediaUrl('https://localhost:3000/api/proxy-media?url=http%3A%2F%2F127.0.0.1%3A3000%2Fsecret'),
    'http://127.0.0.1:3000/secret'
  );
  assert.equal(unwrapProxyMediaUrl('https://www.tiktok.com/@a/video/1'), 'https://www.tiktok.com/@a/video/1');
});

test('extractSingleQueryParam, sanitizeCurlHeaderValue, and toSafeHttpUrl prevent array coercion, header CRLF, and XSS links', () => {
  assert.equal(extractSingleQueryParam(['first', 'second']), 'first');
  assert.equal(extractSingleQueryParam('single'), 'single');
  assert.equal(extractSingleQueryParam(undefined), '');

  assert.equal(sanitizeCurlHeaderValue('https://tiktok.com/\r\nX-Injected: bad\0'), 'https://tiktok.com/ X-Injected: bad');

  assert.equal(toSafeHttpUrl('https://www.tiktok.com/@demo/video/123'), 'https://www.tiktok.com/@demo/video/123');
  assert.equal(toSafeHttpUrl('javascript:alert(document.cookie)'), null);
  assert.equal(toSafeHttpUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(toSafeHttpUrl('vbscript:msgbox(1)'), null);
});

test('resolveSafeExternalRedirectUrl blocks multi-hop redirects targeting internal metadata or loopback hosts', async () => {
  const publicLookup = async () => [{ address: '93.184.216.34', family: 4 }];

  // Hop 1: public host redirects to metadata endpoint -> must reject
  await assert.rejects(
    () =>
      resolveSafeExternalRedirectUrl('https://public.example.com/start.jpg', {
        lookupFn: publicLookup,
        fetchImpl: async () => ({
          status: 302,
          headers: new Headers({ location: 'http://169.254.169.254/latest/meta-data/' }),
        }),
      }),
    /private or reserved IP/i
  );

  // Hop 1 -> relative hop -> Hop 2 -> loopback -> must reject
  let callCount = 0;
  await assert.rejects(
    () =>
      resolveSafeExternalRedirectUrl('https://public.example.com/step1.jpg', {
        lookupFn: publicLookup,
        fetchImpl: async () => {
          callCount += 1;
          if (callCount === 1) {
            return {
              status: 301,
              headers: new Headers({ location: '/step2.jpg' }),
            };
          }
          return {
            status: 307,
            headers: new Headers({ location: 'http://127.0.0.1:3000/internal' }),
          };
        },
      }),
    /private or reserved IP/i
  );

  // Clean public multi-hop redirect succeeds and returns final safe URL
  let safeHopCount = 0;
  const ok = await resolveSafeExternalRedirectUrl('https://cdn1.example.com/cover.jpg', {
    lookupFn: publicLookup,
    fetchImpl: async () => {
      safeHopCount += 1;
      if (safeHopCount === 1) {
        return {
          status: 302,
          headers: new Headers({ location: 'https://cdn2.example.com/final-cover.jpg' }),
        };
      }
      return {
        status: 200,
        headers: new Headers(),
      };
    },
  });
  assert.equal(ok.hopped, true);
  assert.equal(ok.finalUrl.toString(), 'https://cdn2.example.com/final-cover.jpg');
});

test('sanitizeExportTier restricts export tier values and blocks header injection payloads', () => {
  assert.equal(sanitizeExportTier('8K'), '8k');
  assert.equal(sanitizeExportTier(['4k', 'fhd']), '4k');
  assert.equal(sanitizeExportTier('fhd"\r\nX-Injected: 1'), 'fhd');
  assert.equal(sanitizeExportTier('../../etc/passwd'), 'fhd');
  assert.equal(sanitizeExportTier(undefined), 'fhd');
});

test('stripAudioBase64DataUriPrefix normalizes data-URI and raw base64 audio strings', () => {
  assert.equal(
    stripAudioBase64DataUriPrefix('  data:audio/wav;base64,UklGRg==  '),
    'UklGRg=='
  );
  assert.equal(
    stripAudioBase64DataUriPrefix('data:audio/webm;codecs=opus;base64,GkXfoQ=='),
    'GkXfoQ=='
  );
  assert.equal(stripAudioBase64DataUriPrefix('UklGRg=='), 'UklGRg==');
  assert.equal(stripAudioBase64DataUriPrefix(123), '');
});

test('sanitizeSsstikFurl validates alphanumeric external path tokens', () => {
  assert.equal(sanitizeSsstikFurl('abc123_XYZ-9'), 'abc123_XYZ-9');
  assert.equal(sanitizeSsstikFurl('../../etc/passwd'), 'abc');
  assert.equal(sanitizeSsstikFurl('https://evil.example/steal'), 'abc');
  assert.equal(sanitizeSsstikFurl(''), 'abc');
});

test('normalizeSupportedLanguage restricts target translation locales to allowlisted codes', () => {
  assert.equal(normalizeSupportedLanguage('ZH'), 'zh');
  assert.equal(normalizeSupportedLanguage(['en', 'km']), 'en');
  assert.equal(normalizeSupportedLanguage('<script>alert(1)</script>'), 'km');
  assert.equal(normalizeSupportedLanguage(null), 'km');
});

test('resolveContainedFilePath enforces strict directory containment', () => {
  assert.equal(
    resolveContainedFilePath('/tmp/vendor/voxcpm2', 'scripts/khmer_tts.py'),
    '/tmp/vendor/voxcpm2/scripts/khmer_tts.py'
  );
  assert.equal(resolveContainedFilePath('/tmp/vendor/voxcpm2', '../package.json'), null);
  assert.equal(resolveContainedFilePath('/tmp/vendor/voxcpm2', '/etc/passwd'), null);
  assert.equal(resolveContainedFilePath('/tmp/vendor/voxcpm2', 'scripts/\0bad.py'), null);
});

test('normalizeVoiceCloneLanguage validates supported voice clone languages and rejects untrusted strings', () => {
  assert.equal(normalizeVoiceCloneLanguage('Khmer'), 'Khmer');
  assert.equal(normalizeVoiceCloneLanguage(' km '), 'Khmer');
  assert.equal(normalizeVoiceCloneLanguage('EN'), 'English');
  assert.equal(normalizeVoiceCloneLanguage('English'), 'English');
  assert.equal(normalizeVoiceCloneLanguage(['Chinese', 'English']), 'Chinese');
  assert.equal(normalizeVoiceCloneLanguage('zh'), 'Chinese');
  assert.equal(normalizeVoiceCloneLanguage('<script>alert(1)</script>'), null);
  assert.equal(normalizeVoiceCloneLanguage('French'), null);
  assert.equal(normalizeVoiceCloneLanguage(null), null);
});



