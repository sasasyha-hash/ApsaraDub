import type { DramaCue } from "../types/drama";

export type DubbingTranslationMode = "master_khmer" | "character_lanes";

export function getDubbingTranslationMode(
  allowKhmerTranslation: boolean
): DubbingTranslationMode {
  return allowKhmerTranslation ? "master_khmer" : "character_lanes";
}

export function canRunCollectiveDubbing(allowKhmerTranslation: boolean): boolean {
  return Boolean(allowKhmerTranslation);
}

export function canRunCharacterLaneTranslation(
  allowKhmerTranslation: boolean
): boolean {
  return !allowKhmerTranslation;
}

export function cueNeedsCharacterTranslation(
  cue: Pick<DramaCue, "chineseText" | "khmerText">
): boolean {
  const ch = (cue.chineseText || "").trim();
  if (!ch) return false;
  const km = (cue.khmerText || "").trim();
  if (!km) return true;
  return km === ch && /[\u4e00-\u9fff]/.test(ch);
}

export function cueNeedsCharacterVoiceWork<
  T extends Pick<
    DramaCue,
    "chineseText" | "khmerText" | "dubAudioUrl" | "lastSynthKey"
  >
>(cue: T, buildSynthSignature: (c: T) => string): boolean {
  if (cueNeedsCharacterTranslation(cue)) return true;
  const speakText = (cue.khmerText || cue.chineseText || "").trim();
  if (!speakText) return false;
  return !cue.dubAudioUrl || cue.lastSynthKey !== buildSynthSignature(cue);
}

export function shouldAutoRunCharacterLanesOnModeToggle<
  T extends Pick<
    DramaCue,
    "chineseText" | "khmerText" | "dubAudioUrl" | "lastSynthKey"
  >
>(
  nextAllowKhmerTranslation: boolean,
  cues: T[],
  buildSynthSignature: (c: T) => string
): boolean {
  if (nextAllowKhmerTranslation) return false;
  return cues.some((c) => cueNeedsCharacterVoiceWork(c, buildSynthSignature));
}
