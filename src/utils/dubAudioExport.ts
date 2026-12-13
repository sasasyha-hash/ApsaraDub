import type { DramaCue } from "../types/drama";

export type DubAudioExportFormat = "wav" | "mp3";

export interface MasterDubSegmentPayload {
  startSec: number;
  endSec: number;
  audioBase64: string;
  playbackRate: number;
}

export function buildMasterDubExportSegments(
  cues: DramaCue[]
): MasterDubSegmentPayload[] {
  return [...cues]
    .filter((c) => typeof c.dubAudioBase64 === "string" && c.dubAudioBase64.trim().length > 0)
    .sort((a, b) => a.startSec - b.startSec)
    .map((c) => {
      const cueDur = Math.max(0.4, c.endSec - c.startSec);
      const rate =
        c.fitToCue && c.dubDurationSec
          ? Math.min(1.42, Math.max(0.92, c.dubDurationSec / cueDur))
          : 1.0;
      return {
        startSec: c.startSec,
        endSec: c.endSec,
        audioBase64: c.dubAudioBase64!.trim(),
        playbackRate: Number(rate.toFixed(3)),
      };
    });
}

export function sanitizeAudioBaseName(mediaName?: string | null): string {
  if (!mediaName || !mediaName.trim()) {
    return "apsaradub-khmer-dub";
  }
  const withoutExt = mediaName.trim().replace(/\.[^/.]+$/, "");
  const cleaned = withoutExt
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "apsaradub-khmer-dub";
}

export function buildDubbedAudioFilename(
  mediaName: string | null | undefined,
  format: DubAudioExportFormat,
  singleCue?: { cueNumber: number; speakerName?: string }
): string {
  const base = sanitizeAudioBaseName(mediaName);
  if (singleCue) {
    const safeSpeaker = singleCue.speakerName
      ? `-${singleCue.speakerName.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "")}`
      : "";
    return `${base}-cue-${String(singleCue.cueNumber).padStart(2, "0")}${
      safeSpeaker && safeSpeaker !== "-" ? safeSpeaker : ""
    }.${format}`;
  }
  return format === "wav"
    ? `${base}-khmer-dub-48khz.wav`
    : `${base}-khmer-dub.mp3`;
}

export function base64AudioToBlob(
  base64OrDataUrl: string,
  fallbackMime = "audio/wav"
): Blob {
  let mime = fallbackMime;
  let cleanB64 = base64OrDataUrl.trim();
  const dataUrlMatch = /^data:([^;]+);base64,(.*)$/i.exec(cleanB64);
  if (dataUrlMatch) {
    mime = dataUrlMatch[1] || fallbackMime;
    cleanB64 = dataUrlMatch[2];
  }
  const binary = atob(cleanB64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  // Auto-detect MP3 header if fallback was audio/wav
  if (
    bytes.length >= 4 &&
    ((bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) ||
      (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0))
  ) {
    mime = "audio/mpeg";
  }
  return new Blob([bytes.buffer], { type: mime });
}
