/**
 * Strict URL sanitization helper for client & server href/navigation targets.
 * Rejects dangerous schemes such as javascript:, data:, vbscript:, file:, etc.
 */
export function toSafeHttpUrl(
  rawUrl: unknown,
  options: { allowRelativeApi?: boolean } = {}
): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 4096) return null;
  if (/[\x00-\x1f\x7f]/.test(trimmed)) return null;

  if (options.allowRelativeApi) {
    // Allow internal root-relative /api/... paths only (never //protocol-relative)
    if (trimmed.startsWith('/api/') && !trimmed.startsWith('//')) {
      return trimmed;
    }
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
