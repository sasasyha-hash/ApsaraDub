export type TranslationToneStyle = "concise" | "natural";

export interface StoryCharacterHint {
  name: string;
  role?: string;
  relationship?: string;
  honorifics?: string;
}

export interface StoryContextInput {
  mediaTitle?: string;
  plotSummary?: string;
  toneAnalysis?: string;
  extraNotes?: string;
  characters?: StoryCharacterHint[];
}

export interface ContextDialogueLine {
  id: string;
  speakerName?: string;
  speakerGender?: string;
  speakerAgeGroup?: string;
  emotion?: string;
  startSec?: number;
  endSec?: number;
  chineseText: string;
  existingKhmerText?: string;
}

export function buildStoryContextSummaryBlock(
  storyContext?: StoryContextInput | null
): string {
  if (!storyContext) return "";
  const lines: string[] = [];
  const title = String(storyContext.mediaTitle || "").trim();
  const plot = String(storyContext.plotSummary || "").trim();
  const tone = String(storyContext.toneAnalysis || "").trim();
  const notes = String(storyContext.extraNotes || "").trim();
  const chars = Array.isArray(storyContext.characters)
    ? storyContext.characters.filter((c) => c && String(c.name || "").trim())
    : [];

  if (title) lines.push(`- Episode/Title: ${title}`);
  if (plot) lines.push(`- Plot Summary: ${plot}`);
  if (tone) lines.push(`- Scene Tone & Register: ${tone}`);
  if (notes) lines.push(`- Director / Story Notes: ${notes}`);
  if (chars.length > 0) {
    const formattedChars = chars
      .slice(0, 16)
      .map((c) => {
        const parts = [String(c.name).trim()];
        if (c.role) parts.push(`role=${c.role.trim()}`);
        if (c.relationship) parts.push(`rel=${c.relationship.trim()}`);
        if (c.honorifics) parts.push(`honorifics=${c.honorifics.trim()}`);
        return parts.join(" | ");
      })
      .join("; ");
    lines.push(`- Character Honorifics & Relationships: ${formattedChars}`);
  }

  if (lines.length === 0) return "";
  return `STORYLINE CONTEXT (MUST ALIGN EVERY LINE TO THIS PLOT & CHARACTER HIERARCHY):\n${lines.join(
    "\n"
  )}`;
}

/**
 * Selects surrounding lines (preceding & following) around a target subset of IDs
 * so single-cue or single-character-lane translation still sees what other characters
 * said immediately before and after in the storyline.
 */
export function buildContextWindowPayload<T extends { id: string }>(
  allLines: T[],
  targetIds: Iterable<string>,
  neighborRadius = 4
): {
  targetLines: T[];
  precedingLines: T[];
  followingLines: T[];
} {
  const idSet = new Set(targetIds);
  const targetIndices: number[] = [];
  const targetLines: T[] = [];

  for (let i = 0; i < allLines.length; i++) {
    if (idSet.has(allLines[i].id)) {
      targetIndices.push(i);
      targetLines.push(allLines[i]);
    }
  }

  if (targetIndices.length === 0) {
    return { targetLines: [], precedingLines: [], followingLines: [] };
  }

  const firstIdx = targetIndices[0];
  const lastIdx = targetIndices[targetIndices.length - 1];

  const precedingLines = allLines
    .slice(Math.max(0, firstIdx - neighborRadius), firstIdx)
    .filter((l) => !idSet.has(l.id));

  const followingLines = allLines
    .slice(lastIdx + 1, Math.min(allLines.length, lastIdx + 1 + neighborRadius))
    .filter((l) => !idSet.has(l.id));

  return { targetLines, precedingLines, followingLines };
}

export function buildTranslationSystemInstruction(params: {
  targetLangCode: string;
  targetLangDesc: string;
  isKhmerTarget: boolean;
  genreGuide: string;
  toneStyle?: string;
  storyContext?: StoryContextInput | null;
}): string {
  const {
    targetLangDesc,
    isKhmerTarget,
    genreGuide,
    toneStyle = "natural",
    storyContext,
  } = params;

  const isConcise = toneStyle === "concise";
  const toneGuide = isConcise
    ? [
        "CONCISE FAITHFUL MODE (MANDATORY): Translate each line as SHORT, DIRECT, and COMPACT as natural speech allows (~35-50% shorter than wordy prose) while preserving 100% of the ORIGINAL MEANING (អត្ថន័យដើមនៅដដែល).",
        "STRICT MEANING RULES: Keep every core fact, subject/object, condition, negation, question, tense, and emotional intent intact. NEVER add extra filler words, flowery padding, or explanations, and NEVER drop essential meaning or split one cue into multiple bloated sentences.",
        'CONCISE EXAMPLE: "末将不敢忘却边关誓言，只求公主此生安好。" -> EN: "I keep my frontier oath—I only wish you safe." (short, exact meaning, zero padding).',
      ].join("\n")
    : "Make the dialogue expressive, natural, and deeply dramatic for Cambodian voice-acting.";

  const storyBlock = buildStoryContextSummaryBlock(storyContext);

  if (isKhmerTarget) {
    return [
      "Elite Chinese-to-Khmer TV drama literary adapter & voice-dubbing scriptwriter (អ្នកសម្រាយអត្ថបទរឿងភាគចិនជាភាសាខ្មែរ).",
      genreGuide,
      storyBlock,
      toneGuide,
      [
        "STORYLINE & NATURAL KHMER DUBBING RULES (CRITICAL):",
        "1. READ HOLISTICALLY FIRST: Before translating line 1, read the entire dialogue sequence (plus any precedingLines / followingLines / STORYLINE CONTEXT) so you understand who is speaking to whom, the plot conflict, sarcasm, hidden intent, and emotional arc.",
        "2. NO LITERAL WORD-FOR-WORD CALQUES (ហាមបកប្រែតាមព្យញ្ជនៈឆៅៗ): Translate idioms, metaphors, threats, and conversational Chinese into natural spoken Cambodian drama Khmer (សំនួននិយាយខ្មែរពិតៗ ដូចតួអង្គកំពុងសន្ទនាគ្នា) — NEVER robotic machine-translation phrasing.",
        "   - Examples of natural drama Khmer: '你什么意思？' -> 'អ្នកចង់មានន័យថាម៉េច?' / 'ឯងចង់និយាយស្អី?'; '怎么可能！' -> 'មិនអាចទៅរួចទេ!'; '你给我等着！' -> 'ឯងចាំមើលចុះ!'; '误会了' -> 'យល់ច្រឡំហើយ'; '住手！' -> 'ឈប់ភ្លាម!'; '别动！' -> 'កុំរើ!'; '走吧' -> 'តោះទៅ!'; '对不起' -> 'សុំទោស' or 'ទូលបង្គំខុសហើយ' (by rank).",
        "3. RESOLVE PRONOUNS & KEEP HONORIFICS 100% CONSISTENT: Chinese often drops subjects/objects ('谁？', '别管', '为什么？'). Infer the exact speaker/listener relationship from context and keep Khmer pronouns/titles consistent across ALL lines (e.g., ព្រះអង្គ/ទូលបង្គំ, ម្ចាស់ក្សត្រី/ខ្ញុំម្ចាស់, លោកគ្រូ/សិស្សប្អូន, បង/អូន, លោកប្រធាន/ខ្ញុំ, ឯង/គាត់).",
        "4. MATCH TIMING & PURE KHMER SCRIPT: Keep 'km' crisp enough to speak smoothly within the cue duration. Output ONLY pure Cambodian Khmer Unicode (U+1780–U+17FF) in 'km' — NEVER Thai characters (U+0E00–U+0E7F) and NEVER leftover Chinese characters.",
      ].join("\n"),
      'Preserve each "id", translate "chineseText" into story-aligned spoken Khmer ("km"), infer/keep "n" (Khmer speakerName), "g" ("f"|"m"), "a" ("child"|"teen"|"adult"|"senior"), and "m" (natural|happy_laugh|sad_tearful|crying_sobbing|angry_intense|surprised_gasp|whisper_secret|empathetic_comfort).',
    ]
      .filter(Boolean)
      .join("\n\n");
  }

  return [
    `Elite TV drama dialogue translator into ${targetLangDesc}.`,
    genreGuide,
    storyBlock,
    toneGuide,
    "Read the entire sequence holistically first so pronouns, relationships, tone, and plot continuity stay consistent across all lines.",
    `Preserve each "id", translate "chineseText" accurately into ${targetLangDesc} inside "tr", keep/infer "n" (speakerName), "g" ("f"|"m"), "a" ("child"|"teen"|"adult"|"senior"), and "m" (natural|happy_laugh|sad_tearful|crying_sobbing|angry_intense|surprised_gasp|whisper_secret|empathetic_comfort).`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

function preserveInitialCase(match: string, replacement: string): string {
  if (!match) return replacement;
  const first = match.charAt(0);
  if (first >= "A" && first <= "Z") {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

const ENGLISH_VERBOSE_PATTERNS: Array<[RegExp, string]> = [
  [/\bin order to\b/gi, "to"],
  [/\bfor the purpose of\b/gi, "for"],
  [/\bdue to the fact that\b/gi, "because"],
  [/\bin spite of the fact that\b/gi, "although"],
  [/\bat this moment in time\b/gi, "now"],
  [/\bat the present time\b/gi, "now"],
  [/\bis able to\b/gi, "can"],
  [/\bare able to\b/gi, "can"],
  [/\bwas able to\b/gi, "could"],
  [/\bwere able to\b/gi, "could"],
  [/\bit is necessary to\b/gi, "must"],
  [/\bhas the ability to\b/gi, "can"],
  [/\bhave the ability to\b/gi, "can"],
];

const KHMER_VERBOSE_PATTERNS: Array<[RegExp, string]> = [
  [/នៅក្នុងពេលបច្ចុប្បន្ននេះ/g, "ឥឡូវនេះ"],
  [/នាពេលបច្ចុប្បន្ននេះ/g, "ឥឡូវនេះ"],
  [/ដោយសារតែមូលហេតុថា/g, "ដោយសារ"],
  [/ក្នុងគោលបំណងដើម្បី/g, "ដើម្បី"],
  [/ដើម្បីធ្វើការ/g, "ដើម្បី"],
  [/ប្រសិនបើមាននរណាម្នាក់/g, "បើមានអ្នកណា"],
  [/ទោះបីជាយ៉ាងណាក៏ដោយ/g, "ទោះយ៉ាងណា"],
];

const KHMER_LITERAL_DRAMA_CALQUES: Array<[RegExp, string]> = [
  [/កុំធ្វើចលនា/g, "កុំរើ"],
  [/តើអ្នកកំពុងនិយាយអំពីអ្វី/g, "អ្នកនិយាយពីរឿងអីហ្នឹង"],
  [/តើមានរឿងអ្វីកើតឡើងនៅទីនេះ/g, "មានរឿងអីហ្នឹង"],
  [/ខ្ញុំនឹងអោយអ្នកមើល/g, "ចាំមើលចុះ"],
  [/វាមិនអាចទៅរួចទេ/g, "មិនអាចទៅរួចទេ"],
  [/ខ្ញុំសង្ឃឹមថាអ្នកនឹង/g, "សង្ឃឹមថាអ្នក"],
  [/អរគុណច្រើនណាស់សម្រាប់ការ/g, "អរគុណសម្រាប់ការ"],
];

/**
 * Cleans stiff literal Chinese-to-Khmer translation calques and normalizes Khmer punctuation.
 */
export function polishKhmerDramaPhrasing(text: string): string {
  let out = String(text || "")
    .replace(/[\u0E00-\u0E7F]+/g, "")
    .replace(/[，、]/g, ", ")
    .replace(/[。]/g, "។ ")
    .replace(/[！]/g, "!")
    .replace(/[？]/g, "?")
    .replace(/[：]/g, "៖ ")
    .replace(/\s+/g, " ")
    .trim();
  if (!out) return "";

  for (const [pattern, replacement] of KHMER_LITERAL_DRAMA_CALQUES) {
    out = out.replace(pattern, replacement);
  }

  return out
    .replace(/\s+([។ៗ៖,.;:!?])/g, "$1")
    .replace(/([។!?])([^\s\n។!?])/g, "$1 $2")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Conservatively tightens redundant filler phrases (especially from literal keyless
 * translation) without stripping names, negations, questions, or core meaning.
 */
export function condenseTranslationPreserveMeaning(
  text: string,
  targetLang = "km"
): string {
  let out = String(text || "")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .trim();
  if (!out) return "";

  const lang = targetLang.trim().toLowerCase();
  if (lang === "en") {
    for (const [pattern, replacement] of ENGLISH_VERBOSE_PATTERNS) {
      out = out.replace(pattern, (m) => preserveInitialCase(m, replacement));
    }
  } else if (lang === "km" || lang === "khmer") {
    for (const [pattern, replacement] of KHMER_VERBOSE_PATTERNS) {
      out = out.replace(pattern, replacement);
    }
    out = polishKhmerDramaPhrasing(out);
  }

  return out
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .trim();
}
