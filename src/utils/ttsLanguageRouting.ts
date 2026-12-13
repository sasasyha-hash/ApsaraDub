export interface TtsLanguageRoute {
  langCode: string;
  edgeVoiceId: string;
  gttsLang: string;
}

export function detectTtsLanguageCode(text: string, preferredLang?: string | null): string {
  const pref = String(preferredLang || "").trim().toLowerCase();
  if (pref && pref !== "auto") {
    if (pref.startsWith("zh")) return "zh";
    if (pref.startsWith("en")) return "en";
    if (pref.startsWith("km")) return "km";
    if (pref.startsWith("th")) return "th";
    if (pref.startsWith("vi")) return "vi";
    if (pref.startsWith("ko")) return "ko";
    if (pref.startsWith("ja")) return "ja";
    if (pref.startsWith("fr")) return "fr";
    return pref.split("-")[0];
  }

  if (/[\u1780-\u17D2\u17E0-\u17E9]/.test(text)) return "km";
  if (/[\u0E00-\u0E7F]/.test(text)) return "th";
  if (/[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/.test(text)) return "ko";
  if (/[\u3040-\u309F\u30A0-\u30FF]/.test(text)) return "ja";
  if (/[\u4E00-\u9FFF]/.test(text)) return "zh";
  if (/[ăâđêôơưĂÂĐÊÔƠƯàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/.test(text)) {
    return "vi";
  }
  if (/[A-Za-z]/.test(text)) return "en";
  return "km";
}

export function resolveEdgeAndGttsLanguage(
  text: string,
  preferredLang?: string | null,
  gender = "female"
): TtsLanguageRoute {
  const isMale = gender === "male";
  const lang = detectTtsLanguageCode(text, preferredLang);

  switch (lang) {
    case "zh":
      return {
        langCode: "zh",
        edgeVoiceId: isMale ? "zh-CN-YunxiNeural" : "zh-CN-XiaoxiaoNeural",
        gttsLang: "zh-CN",
      };
    case "th":
      return {
        langCode: "th",
        edgeVoiceId: isMale ? "th-TH-NiwatNeural" : "th-TH-PremwadeeNeural",
        gttsLang: "th",
      };
    case "vi":
      return {
        langCode: "vi",
        edgeVoiceId: isMale ? "vi-VN-NamMinhNeural" : "vi-VN-HoaiMyNeural",
        gttsLang: "vi",
      };
    case "ko":
      return {
        langCode: "ko",
        edgeVoiceId: isMale ? "ko-KR-InJoonNeural" : "ko-KR-SunHiNeural",
        gttsLang: "ko",
      };
    case "ja":
      return {
        langCode: "ja",
        edgeVoiceId: isMale ? "ja-JP-KeitaNeural" : "ja-JP-NanamiNeural",
        gttsLang: "ja",
      };
    case "fr":
      return {
        langCode: "fr",
        edgeVoiceId: isMale ? "fr-FR-HenriNeural" : "fr-FR-DeniseNeural",
        gttsLang: "fr",
      };
    case "en":
      return {
        langCode: "en",
        edgeVoiceId: isMale ? "en-US-GuyNeural" : "en-US-JennyNeural",
        gttsLang: "en",
      };
    case "km":
    default:
      return {
        langCode: "km",
        edgeVoiceId: isMale ? "km-KH-PisethNeural" : "km-KH-SreymomNeural",
        gttsLang: "km",
      };
  }
}
