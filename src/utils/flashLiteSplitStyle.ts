import { sanitizeTranscriptText } from "./nonVideoTextFilter.ts";
import {
  formatDefaultKhmerSpeakerLabel,
  inferSpeakerGenderFromLabel,
  isGenericDefaultSpeakerLabel,
  normalizeSpeakerAgeGroup,
  type SpeakerAgeGroup,
} from "./speakerBridge.ts";

export interface RawFlashLitePhraseItem {
  s?: number;
  e?: number;
  txt?: string;
  zh?: string;
  originalText?: string;
  km?: string;
  khmerText?: string;
  n?: string;
  g?: string;
  a?: string;
  speakerId?: string;
  speakerLabel?: string;
  gender?: string;
  ageGroup?: string;
}

export interface NormalizedFlashLitePhrase {
  startSec: number;
  endSec: number;
  originalText: string;
  khmerText?: string;
  speakerId?: string;
  speakerLabel?: string;
  gender?: "male" | "female" | "unknown";
  ageGroup?: SpeakerAgeGroup;
}

export interface NormalizedFlashLiteSpeakerItem {
  speakerId: string;
  speakerLabel: string;
  gender: "male" | "female" | "unknown";
  ageGroup: SpeakerAgeGroup;
  startSec: number;
  endSec: number;
  text: string;
  khmerTranslation?: string;
}

export interface FlashLiteDialogueTurn {
  speakerLabel?: string;
  originalText: string;
  translatedText?: string;
}

export interface FlashLitePromptOptions {
  clipDurSec?: number;
  translateToKhmer: boolean;
  withSpeakers: boolean;
  sourceLangRule: string;
  glossaryTerms?: string[];
  previousContext?: string;
  previousTranslationContext?: string;
  recentDialogueTurns?: FlashLiteDialogueTurn[];
  conversationalFlow?: boolean;
  existingSpeakers?: Array<{
    speakerId?: string;
    speakerLabel?: string;
    gender?: string;
    ageGroup?: string;
  }>;
  isVideoInput?: boolean;
}

export function buildFlashLiteListenSplitPrompt(opts: FlashLitePromptOptions): {
  promptText: string;
  systemInstruction: string;
} {
  const clipBound =
    typeof opts.clipDurSec === "number" && Number.isFinite(opts.clipDurSec) && opts.clipDurSec > 0
      ? `Clip ${opts.clipDurSec.toFixed(2)}s (0..${opts.clipDurSec.toFixed(2)}s). `
      : "";

  const glossaryHint =
    opts.glossaryTerms && opts.glossaryTerms.length > 0
      ? ` Known names/terms (use only when heard in audio): ${opts.glossaryTerms.join(", ")}.`
      : "";

  const recentTurns = Array.isArray(opts.recentDialogueTurns)
    ? opts.recentDialogueTurns.filter((t) => t && (t.originalText || t.translatedText)).slice(-4)
    : [];

  const turnsBlock =
    recentTurns.length > 0
      ? ` Recent dialogue turns for conversational continuity ONLY (do not re-emit unless spoken again): ${recentTurns
          .map((t) =>
            t.translatedText
              ? `${t.speakerLabel ? `[${t.speakerLabel}] ` : ""}"${t.originalText}" => "${t.translatedText}"`
              : `${t.speakerLabel ? `[${t.speakerLabel}] ` : ""}"${t.originalText}"`
          )
          .join(" | ")}.`
      : "";

  const prevKmHint =
    !turnsBlock && opts.previousTranslationContext?.trim()
      ? ` Prior Khmer translation tail (match tone & pronouns): "${opts.previousTranslationContext.trim()}".`
      : "";

  const contextHint =
    turnsBlock ||
    (opts.previousContext?.trim()
      ? ` Prior context for continuity only (do not repeat unless spoken in this clip): "${opts.previousContext.trim()}"`
      : "");

  const conversationalEnabled = opts.conversationalFlow !== false;
  const conversationalRule =
    opts.translateToKhmer && conversationalEnabled
      ? "CONVERSATIONAL PHRASE CONTINUITY: Translate every sequential phrase `km` as natural, connected spoken Cambodian dialogue matching real human conversation. Keep pronouns, kinship/honorifics (បង/អូន, ខ្ញុំ/អ្នក, គាត់/ពួកគេ, លោក/អ្នកស្រី, ប៉ា/ម៉ាក់), emotional register, and implied context (questions, answers, follow-ups, unfinished clauses) strictly consistent from prior turns and from phrase i-1 to phrase i."
      : "";

  const mediaDesc = opts.isVideoInput ? "video clip" : "audio recording";

  const antiHallucinationRule =
    'STRICT RULE: Transcribe ONLY clearly audible human speech from the audio track. NEVER invent or hallucinate intro/middle/outro phrases ("Thank you for watching", "Subscribe", "谢谢观看", "下集更精彩", "សូមអរគុណសម្រាប់ការទស្សនា"), NEVER transcribe on-screen titles/watermarks/credits, and NEVER output [Music], (Silence), (SFX), or music-only descriptions. Omit silent or instrumental regions and return [] if there is no spoken dialogue.';

  if (opts.withSpeakers) {
    const existingHint =
      opts.existingSpeakers && opts.existingSpeakers.length > 0
        ? `Reuse speaker names/genders/ages when the same voice returns: ${opts.existingSpeakers
            .slice(0, 12)
            .map(
              (s) =>
                `${s.speakerLabel || s.speakerId || "S?"}(${s.gender || "unknown"}${
                  s.ageGroup ? `, ${s.ageGroup}` : ""
                })`
            )
            .join(", ")}.`
        : 'Use consistent age- & gender-specific Khmer speaker names like "តួអង្គប្រុស ១", "តួអង្គស្រី ១", "លោកតា ១", "លោកយាយ ១", "ក្មេងប្រុស ១", "ក្មេងស្រី ១", "យុវជន ១", "យុវតី ១" whenever the same voice speaks again.';

    const keysDesc = opts.translateToKhmer
      ? 's(startSec), e(endSec), n(Khmer speakerName), g("f"|"m"), txt(100% verbatim original spoken phrase), a("child"|"teen"|"adult"|"senior"), km(concise natural spoken Khmer Unicode translation, NEVER Thai script)'
      : 's(startSec), e(endSec), n(Khmer speakerName), g("f"|"m"), txt(100% verbatim original spoken phrase in native script), a("child"|"teen"|"adult"|"senior")';

    const speakerClassifierRule =
      'VOICE GENDER & AGE ANALYSIS: Listen carefully to vocal pitch, vocal-tract resonance, raspiness/tremor, speech cadence, AND spoken forms of address/kinship. Classify g="f"|"m" and a="child"|"teen"|"adult"|"senior": use "child" for young children (<12y, bright high timbre), "teen" for adolescents (~12-18y), "senior" for elderly men/women (raspy/gravelly/quavering or weathered slow cadence — never confuse an elderly woman with an adult man, or a young boy with an adult woman), and "adult" otherwise.';

    const onePhraseRule =
      "STRICT 1-PHRASE = 1-CHARACTER RULE: Every JSON item MUST belong to ONLY ONE speaker speaking a single sentence or natural clause (~1.0–5.5s). NEVER merge two speakers, overlapping replies, or multi-sentence turns across speakers into a single item — emit a new item immediately whenever speech pauses, a sentence ends, or another voice speaks.";

    const promptText = `${clipBound}Listen directly to this ${mediaDesc} using single-pass Gemini 3.5 Flash Lite phrase splitting. Split every spoken phrase tightly by natural pauses/clauses (~1.2–5.5s each), keep STRICTLY 1 phrase = 1 character, and NEVER merge different speakers or two turns into one item. Accurately identify each speaker's gender and age group (male/female, child/teen/adult/senior). Return JSON array with keys ${keysDesc}. Omit silent/music-only regions and return [] if no speech is audible.${glossaryHint}${contextHint}${prevKmHint}`;

    const systemInstruction = [
      "Lightning-fast single-pass speech listener, tight phrase splitter, and speaker diarizer (Gemini 3.5 Flash Lite style).",
      antiHallucinationRule,
      opts.sourceLangRule,
      onePhraseRule,
      speakerClassifierRule,
      existingHint,
      conversationalRule,
      opts.translateToKhmer
        ? 'Keys: s=startSec, e=endSec, n=Khmer speakerName, g="f"|"m", a="child"|"teen"|"adult"|"senior", txt=100% verbatim native-script original speech (keep every spoken word/particle), km=concise natural spoken Cambodian Khmer Unicode (U+1780–U+17FF, strictly NEVER Thai script).'
        : 'Keys: s=startSec, e=endSec, n=Khmer speakerName, g="f"|"m", a="child"|"teen"|"adult"|"senior", txt=100% verbatim native-script original speech without skipping or paraphrasing.',
    ]
      .filter(Boolean)
      .join("\n");

    return { promptText, systemInstruction };
  }

  const keysDesc = opts.translateToKhmer
    ? "s(startSec), e(endSec), txt(100% verbatim original spoken phrase), km(concise natural spoken Khmer Unicode translation, NEVER Thai script)"
    : "s(startSec), e(endSec), txt(100% verbatim original spoken phrase in native script)";

  const promptText = `${clipBound}Listen directly to this ${mediaDesc} using single-pass Gemini 3.5 Flash Lite phrase splitting. Split every spoken phrase/clause tightly at every sentence break and natural pause (~1.0–5.5s each, chronological from 0). Never skip words, never combine speaker turns, and never merge long paragraphs into one cue. Return JSON array with keys ${keysDesc}. Omit silent/music-only regions and return [] if no speech is audible.${glossaryHint}${contextHint}${prevKmHint}`;

  const systemInstruction = [
    "Lightning-fast single-pass speech listener & tight phrase splitter (Gemini 3.5 Flash Lite style).",
    antiHallucinationRule,
    opts.sourceLangRule,
    conversationalRule,
    opts.translateToKhmer
      ? "Keys: s=startSec, e=endSec, txt=100% verbatim native-script original speech, km=concise natural spoken Cambodian Khmer Unicode (U+1780–U+17FF, strictly NEVER Thai script)."
      : "Keys: s=startSec, e=endSec, txt=100% verbatim native-script original speech (including proper punctuation).",
  ]
    .filter(Boolean)
    .join("\n");

  return { promptText, systemInstruction };
}

export function parseFlashLiteGender(raw?: string, labelHint?: string): "male" | "female" | "unknown" {
  const g = String(raw || "").trim().toLowerCase();
  if (g === "m" || g === "male" || g.includes("ប្រុស")) return "male";
  if (g === "f" || g === "female" || g.includes("ស្រី")) return "female";
  return inferSpeakerGenderFromLabel(labelHint);
}

export function parseFlashLiteAgeGroup(
  raw?: string,
  labelHint?: string
): SpeakerAgeGroup {
  return normalizeSpeakerAgeGroup(raw, labelHint);
}

function roundTwo(val: number): number {
  return Math.round(val * 100) / 100;
}

export function normalizeFlashLitePhrases(
  rawItems: RawFlashLitePhraseItem[],
  opts: {
    clipDurSec?: number;
    translateToKhmer?: boolean;
    detectedLanguage?: string;
  } = {}
): NormalizedFlashLitePhrase[] {
  if (!Array.isArray(rawItems) || rawItems.length === 0) return [];
  const maxDur =
    typeof opts.clipDurSec === "number" && Number.isFinite(opts.clipDurSec) && opts.clipDurSec > 0
      ? opts.clipDurSec
      : undefined;

  const out: NormalizedFlashLitePhrase[] = [];
  let prevEnd = 0;

  for (const item of rawItems) {
    if (!item) continue;
    const orig = sanitizeTranscriptText(
      String(item.txt ?? item.originalText ?? item.zh ?? "")
    );
    if (!orig) continue;

    let startSec = Number.isFinite(Number(item.s)) ? Math.max(0, Number(item.s)) : prevEnd;
    if (startSec < prevEnd && prevEnd - startSec < 0.25) {
      startSec = prevEnd;
    }
    if (maxDur !== undefined) {
      startSec = Math.min(startSec, Math.max(0, maxDur - 0.35));
    }

    const estDur = Math.max(1.1, Math.min(5.5, orig.length / 13));
    let endSec = Number.isFinite(Number(item.e))
      ? Math.max(startSec + 0.35, Number(item.e))
      : startSec + estDur;
    if (maxDur !== undefined) {
      endSec = Math.min(maxDur, Math.max(startSec + 0.35, endSec));
    }

    const rawKm = sanitizeTranscriptText(String(item.km ?? item.khmerText ?? ""));
    const khmerText = opts.translateToKhmer
      ? rawKm
      : opts.detectedLanguage === "km"
      ? orig
      : "";

    const rawSpeakerLabel = String(item.n ?? item.speakerLabel ?? "").trim();
    const rawSpeakerId = String(item.speakerId ?? "").trim();
    const hasGenderHint = Boolean(item.g || item.gender);
    const parsedGender =
      hasGenderHint || rawSpeakerLabel
        ? parseFlashLiteGender(item.g ?? item.gender, rawSpeakerLabel)
        : undefined;
    const hasAgeHint = Boolean(item.a || item.ageGroup);
    const parsedAge = hasAgeHint
      ? parseFlashLiteAgeGroup(item.a ?? item.ageGroup, rawSpeakerLabel)
      : undefined;

    prevEnd = endSec;
    out.push({
      startSec: roundTwo(startSec),
      endSec: roundTwo(endSec),
      originalText: orig,
      ...(khmerText ? { khmerText } : {}),
      ...(rawSpeakerId ? { speakerId: rawSpeakerId } : {}),
      ...(rawSpeakerLabel ? { speakerLabel: rawSpeakerLabel } : {}),
      ...(parsedGender && parsedGender !== "unknown" ? { gender: parsedGender } : {}),
      ...(parsedAge ? { ageGroup: parsedAge } : {}),
    });
  }

  return out.sort((a, b) => a.startSec - b.startSec);
}

const KH_DIGITS = ["១", "២", "៣", "៤", "៥", "៦", "៧", "៨"];

export interface ExistingSpeakerDescriptor {
  speakerId?: string;
  speakerLabel?: string;
  gender?: string;
  ageGroup?: string;
}

export interface ReconciledSpeakerMeta {
  speakerId: string;
  speakerLabel: string;
  gender: "male" | "female" | "unknown";
  ageGroup: SpeakerAgeGroup;
}

export function normalizeFlashLiteSpeakerSegments(
  rawItems: RawFlashLitePhraseItem[],
  opts: {
    clipDurSec?: number;
    baseOffsetSec?: number;
    translateToKhmer?: boolean;
    existingSpeakers?: ExistingSpeakerDescriptor[];
  } = {}
): NormalizedFlashLiteSpeakerItem[] {
  if (!Array.isArray(rawItems) || rawItems.length === 0) return [];
  const maxDur =
    typeof opts.clipDurSec === "number" && Number.isFinite(opts.clipDurSec) && opts.clipDurSec > 0
      ? opts.clipDurSec
      : undefined;
  const baseOffset =
    typeof opts.baseOffsetSec === "number" && Number.isFinite(opts.baseOffsetSec)
      ? Math.max(0, opts.baseOffsetSec)
      : 0;

  const speakerStats = new Map<
    string,
    {
      rawId: string;
      maleVotes: number;
      femaleVotes: number;
      ageVotes: Record<SpeakerAgeGroup, number>;
      label: string;
    }
  >();

  for (let i = 0; i < rawItems.length; i++) {
    const item = rawItems[i];
    if (!item) continue;
    const cleanTxt = sanitizeTranscriptText(
      String(item.txt ?? item.originalText ?? item.zh ?? "")
    );
    if (!cleanTxt) continue;
    const rawLabel = String(item.n ?? item.speakerLabel ?? "").trim();
    const rawId = String(item.speakerId ?? "").trim();
    const key = rawId || rawLabel || `S${i + 1}`;
    const rec = speakerStats.get(key) || {
      rawId,
      maleVotes: 0,
      femaleVotes: 0,
      ageVotes: { child: 0, teen: 0, adult: 0, senior: 0 },
      label: rawLabel,
    };
    const g = parseFlashLiteGender(item.g ?? item.gender, rawLabel);
    if (g === "male") rec.maleVotes += 1;
    else if (g === "female") rec.femaleVotes += 1;
    const a = parseFlashLiteAgeGroup(item.a ?? item.ageGroup, rawLabel);
    rec.ageVotes[a] += item.a || item.ageGroup ? 2 : 1;
    if (!rec.label && rawLabel) rec.label = rawLabel;
    speakerStats.set(key, rec);
  }

  const reconciler = createSpeakerReconciler(opts.existingSpeakers);
  const resolvedMeta = new Map<string, ReconciledSpeakerMeta>();

  for (const [key, rec] of speakerStats.entries()) {
    const gender: "male" | "female" | "unknown" =
      rec.maleVotes > rec.femaleVotes
        ? "male"
        : rec.femaleVotes > rec.maleVotes
        ? "female"
        : inferSpeakerGenderFromLabel(rec.label);

    const ageOrder: SpeakerAgeGroup[] = ["senior", "child", "teen", "adult"];
    let ageGroup: SpeakerAgeGroup = "adult";
    let bestScore = -1;
    for (const candidate of ageOrder) {
      if (rec.ageVotes[candidate] > bestScore) {
        bestScore = rec.ageVotes[candidate];
        ageGroup = candidate;
      }
    }
    if (ageGroup === "adult" && rec.label) {
      ageGroup = normalizeSpeakerAgeGroup(undefined, rec.label);
    }

    resolvedMeta.set(
      key,
      reconciler.resolve({
        rawId: rec.rawId,
        rawLabel: rec.label,
        gender,
        ageGroup,
      })
    );
  }

  const out: NormalizedFlashLiteSpeakerItem[] = [];
  let prevEnd = 0;

  for (let i = 0; i < rawItems.length; i++) {
    const item = rawItems[i];
    if (!item) continue;
    const text = sanitizeTranscriptText(
      String(item.txt ?? item.originalText ?? item.zh ?? "")
    );
    if (!text) continue;

    const rawLabel = String(item.n ?? item.speakerLabel ?? "").trim();
    const rawId = String(item.speakerId ?? "").trim();
    const key = rawId || rawLabel || `S${i + 1}`;
    const meta = resolvedMeta.get(key) || {
      speakerId: `S${i + 1}`,
      speakerLabel: `តួអង្គ ${KH_DIGITS[i] || i + 1}`,
      gender: parseFlashLiteGender(item.g ?? item.gender, rawLabel),
      ageGroup: parseFlashLiteAgeGroup(item.a ?? item.ageGroup, rawLabel),
    };

    let localStart = Number.isFinite(Number(item.s)) ? Math.max(0, Number(item.s)) : prevEnd;
    if (localStart < prevEnd && prevEnd - localStart < 0.25) {
      localStart = prevEnd;
    }
    if (maxDur !== undefined) {
      localStart = Math.min(localStart, Math.max(0, maxDur - 0.35));
    }
    const estDur = Math.max(1.1, Math.min(5.5, text.length / 13));
    let localEnd = Number.isFinite(Number(item.e))
      ? Math.max(localStart + 0.35, Number(item.e))
      : localStart + estDur;
    if (maxDur !== undefined) {
      localEnd = Math.min(maxDur, Math.max(localStart + 0.35, localEnd));
    }
    prevEnd = localEnd;

    const kmTr = opts.translateToKhmer
      ? sanitizeTranscriptText(String(item.km ?? item.khmerText ?? ""))
      : "";

    out.push({
      speakerId: meta.speakerId,
      speakerLabel: meta.speakerLabel,
      gender: meta.gender,
      ageGroup: meta.ageGroup,
      startSec: roundTwo(baseOffset + localStart),
      endSec: roundTwo(baseOffset + localEnd),
      text,
      ...(kmTr ? { khmerTranslation: kmTr } : {}),
    });
  }

  return out.sort((a, b) => a.startSec - b.startSec);
}

/**
 * Reconciles per-chunk speaker labels/IDs against previously established speakers
 * so multi-chunk processing never resets "S1" onto a different character or duplicates voices.
 */
export function createSpeakerReconciler(existingSpeakers?: ExistingSpeakerDescriptor[]) {
  const normalizedExisting: Array<{
    speakerId: string;
    speakerLabel: string;
    normLabel: string;
    gender: "male" | "female" | "unknown";
    ageGroup: SpeakerAgeGroup;
  }> = [];

  const reservedExistingIds = new Set<string>();
  const allocatedIds = new Set<string>();
  const roleCounter = new Map<string, number>();
  let maxExistingNum = 0;

  if (Array.isArray(existingSpeakers)) {
    for (const ex of existingSpeakers) {
      if (!ex) continue;
      const speakerId = String(ex.speakerId || "").trim();
      const speakerLabel = String(ex.speakerLabel || "").trim();
      if (!speakerId && !speakerLabel) continue;
      const g = parseFlashLiteGender(ex.gender, speakerLabel);
      const a = parseFlashLiteAgeGroup(ex.ageGroup, speakerLabel);
      const idUpper = speakerId ? speakerId.toUpperCase() : "";
      if (idUpper) {
        reservedExistingIds.add(idUpper);
        const m = /^S(\d+)$/i.exec(idUpper);
        if (m) maxExistingNum = Math.max(maxExistingNum, Number(m[1]));
      }
      const rk = `${g}:${a}`;
      roleCounter.set(rk, (roleCounter.get(rk) || 0) + 1);
      normalizedExisting.push({
        speakerId,
        speakerLabel,
        normLabel: speakerLabel.toLowerCase(),
        gender: g,
        ageGroup: a,
      });
    }
  }

  let seqNum = 1;
  const allocateNextId = (preferredId?: string): string => {
    const cleanPref = String(preferredId || "").trim();
    const prefUpper = cleanPref.toUpperCase();
    if (
      cleanPref &&
      /^S\d+$/i.test(cleanPref) &&
      !reservedExistingIds.has(prefUpper) &&
      !allocatedIds.has(prefUpper)
    ) {
      allocatedIds.add(prefUpper);
      const m = /^S(\d+)$/i.exec(prefUpper);
      if (m) maxExistingNum = Math.max(maxExistingNum, Number(m[1]));
      return prefUpper;
    }
    while (
      allocatedIds.has(`S${seqNum}`) ||
      reservedExistingIds.has(`S${seqNum}`)
    ) {
      seqNum++;
    }
    const assigned = `S${seqNum}`;
    allocatedIds.add(assigned);
    seqNum++;
    return assigned;
  };

  const gendersCompatible = (
    a: "male" | "female" | "unknown",
    b: "male" | "female" | "unknown"
  ) => a === "unknown" || b === "unknown" || a === b;

  return {
    resolve(input: {
      rawId?: string;
      rawLabel?: string;
      gender: "male" | "female" | "unknown";
      ageGroup: SpeakerAgeGroup;
    }): ReconciledSpeakerMeta {
      const cleanId = String(input.rawId || "").trim();
      const cleanLabel = String(input.rawLabel || "").trim();
      const normLabel = cleanLabel.toLowerCase();
      let gender = input.gender;
      let ageGroup = input.ageGroup;

      // 1. Match existing speaker by exact label + compatible gender
      if (normLabel) {
        const labelMatch = normalizedExisting.find(
          (ex) =>
            ex.normLabel === normLabel &&
            gendersCompatible(gender, ex.gender) &&
            (!ex.speakerId || !allocatedIds.has(ex.speakerId.toUpperCase()))
        );
        if (labelMatch) {
          const finalId = labelMatch.speakerId
            ? labelMatch.speakerId
            : allocateNextId(cleanId);
          allocatedIds.add(finalId.toUpperCase());
          if (gender === "unknown" && labelMatch.gender !== "unknown") {
            gender = labelMatch.gender;
          }
          if (ageGroup === "adult" && labelMatch.ageGroup !== "adult") {
            ageGroup = labelMatch.ageGroup;
          }
          return {
            speakerId: finalId,
            speakerLabel: labelMatch.speakerLabel || cleanLabel,
            gender,
            ageGroup,
          };
        }
      }

      // 2. Match existing speaker by explicit speakerId ONLY if gender & custom labels don't conflict
      if (cleanId) {
        const idUpper = cleanId.toUpperCase();
        const idMatch = normalizedExisting.find(
          (ex) => ex.speakerId && ex.speakerId.toUpperCase() === idUpper
        );
        if (
          idMatch &&
          !allocatedIds.has(idUpper) &&
          gendersCompatible(gender, idMatch.gender) &&
          (!normLabel ||
            !idMatch.normLabel ||
            normLabel === idMatch.normLabel ||
            isGenericDefaultSpeakerLabel(cleanLabel))
        ) {
          allocatedIds.add(idUpper);
          if (gender === "unknown" && idMatch.gender !== "unknown") {
            gender = idMatch.gender;
          }
          if (ageGroup === "adult" && idMatch.ageGroup !== "adult") {
            ageGroup = idMatch.ageGroup;
          }
          return {
            speakerId: idMatch.speakerId,
            speakerLabel:
              idMatch.speakerLabel &&
              (!cleanLabel || isGenericDefaultSpeakerLabel(cleanLabel))
                ? idMatch.speakerLabel
                : cleanLabel || idMatch.speakerLabel,
            gender,
            ageGroup,
          };
        }
      }

      // 3. Allocate a new non-colliding ID and clean label
      const speakerId = allocateNextId(cleanId);
      let label = cleanLabel;
      const needsDefaultLabel =
        !label ||
        /^(?:speaker|spk|s)\s*\d*$/i.test(label) ||
        (isGenericDefaultSpeakerLabel(label) && ageGroup !== "adult");

      // Avoid reusing a generic label already owned by a conflicting existing speaker
      const collidesWithExistingLabel =
        Boolean(normLabel) &&
        isGenericDefaultSpeakerLabel(label) &&
        normalizedExisting.some((ex) => ex.normLabel === normLabel);

      if (needsDefaultLabel || collidesWithExistingLabel) {
        const roleKey = `${gender}:${ageGroup}`;
        const nextCount = (roleCounter.get(roleKey) || 0) + 1;
        roleCounter.set(roleKey, nextCount);
        label = formatDefaultKhmerSpeakerLabel(gender, ageGroup, nextCount);
      }

      return {
        speakerId,
        speakerLabel: label,
        gender,
        ageGroup,
      };
    },
  };
}

function segmentKhmerOrWordUnits(text: string): string[] {
  const clean = text.trim();
  if (!clean) return [];
  // Split first on clause/punctuation or whitespace when present
  const clauseTokens = clean
    .replace(/([។៕。！？.!?，、；;៖：—–]+)/g, "$1\n")
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (clauseTokens.length > 1) return clauseTokens;

  if (/\s+/.test(clean)) {
    const ws = clean.split(/\s+/).filter(Boolean);
    if (ws.length > 1) return ws;
  }

  if (/[\u1780-\u17FF]/.test(clean)) {
    try {
      const IntlAny = Intl as unknown as {
        Segmenter?: new (
          locale?: string,
          opts?: { granularity: "word" | "grapheme" }
        ) => { segment: (input: string) => Iterable<{ segment: string }> };
      };
      if (IntlAny.Segmenter) {
        const words = Array.from(
          new IntlAny.Segmenter("km", { granularity: "word" }).segment(clean),
          (s) => s.segment.trim()
        ).filter(Boolean);
        if (words.length > 1) return words;
        const graphemes = Array.from(
          new IntlAny.Segmenter("km", { granularity: "grapheme" }).segment(clean),
          (s) => s.segment
        ).filter((g) => g.trim().length > 0);
        if (graphemes.length > 1) return graphemes;
      }
    } catch {
      // fall through
    }
  }
  return Array.from(clean).filter((c) => c.trim().length > 0);
}

/**
 * Distributes a phrase's Khmer translation across sub-split original phrases proportionally
 * without leaving leading phrases empty when the translation came back as fewer sentences/clauses.
 */
export function distributeSubSplitTranslations(
  subOrigTexts: string[],
  fullTranslation: string,
  subKmCandidates?: string[]
): string[] {
  const cleanFull = sanitizeTranscriptText(fullTranslation || "");
  if (subOrigTexts.length === 0) return [];
  if (subOrigTexts.length === 1) return [cleanFull];
  if (!cleanFull) return subOrigTexts.map(() => "");

  const candidates = (
    subKmCandidates && subKmCandidates.length > 0
      ? subKmCandidates
      : [cleanFull]
  )
    .map((s) => s.trim())
    .filter(Boolean);

  if (candidates.length === subOrigTexts.length) {
    return candidates;
  }

  let units = candidates;
  if (units.length < subOrigTexts.length) {
    const expanded: string[] = [];
    for (const c of candidates) {
      expanded.push(...segmentKhmerOrWordUnits(c));
    }
    units = expanded;
  }

  if (units.length <= 1 || units.length < subOrigTexts.length) {
    // Too short to divide meaningfully: keep on phrase 0 without fabricating duplicates
    return subOrigTexts.map((_, idx) => (idx === 0 ? cleanFull : ""));
  }

  const totalOrig = Math.max(
    1,
    subOrigTexts.reduce((s, t) => s + Math.max(1, t.length), 0)
  );
  const totalKm = Math.max(
    1,
    units.reduce((s, u) => s + Math.max(1, u.length), 0)
  );
  const origStops: number[] = [];
  let origCum = 0;
  for (const orig of subOrigTexts) {
    origCum += Math.max(1, orig.length) / totalOrig;
    origStops.push(origCum);
  }

  const buckets: string[][] = Array.from({ length: subOrigTexts.length }, () => []);
  let kmCum = 0;
  let bucketIdx = 0;
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    const midFrac = (kmCum + Math.max(1, u.length) * 0.5) / totalKm;
    while (
      bucketIdx < subOrigTexts.length - 1 &&
      midFrac > origStops[bucketIdx] &&
      units.length - i > subOrigTexts.length - 1 - bucketIdx
    ) {
      bucketIdx++;
    }
    buckets[bucketIdx].push(u);
    kmCum += Math.max(1, u.length);
  }

  for (let b = 0; b < buckets.length; b++) {
    if (buckets[b].length === 0) {
      const donor = buckets.findIndex((arr) => arr.length > 1);
      if (donor >= 0) {
        const moved = donor < b ? buckets[donor].pop() : buckets[donor].shift();
        if (moved) buckets[b].push(moved);
      }
    }
  }

  const hasKhmerWordsWithoutSpaces =
    /[\u1780-\u17FF]/.test(cleanFull) && !/\s/.test(cleanFull);
  const unitJoiner = hasKhmerWordsWithoutSpaces ? "" : " ";

  return buckets.map((arr) => arr.join(unitJoiner).replace(/\s+/g, " ").trim());
}

