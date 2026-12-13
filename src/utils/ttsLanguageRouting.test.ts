import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  detectTtsLanguageCode,
  resolveEdgeAndGttsLanguage,
} from "./ttsLanguageRouting.ts";

describe("ttsLanguageRouting", () => {
  it("detects script languages cleanly when preferredLang is auto", () => {
    assert.equal(detectTtsLanguageCode("សួស្តីអ្នកទាំងអស់គ្នា", "auto"), "km");
    assert.equal(detectTtsLanguageCode("你终于回来了", "auto"), "zh");
    assert.equal(detectTtsLanguageCode("สวัสดีครับ", "auto"), "th");
    assert.equal(detectTtsLanguageCode("Xin chào bạn", "auto"), "vi");
    assert.equal(detectTtsLanguageCode("안녕하세요", "auto"), "ko");
    assert.equal(detectTtsLanguageCode("おはようございます", "auto"), "ja");
    assert.equal(detectTtsLanguageCode("Hello world", "auto"), "en");
  });

  it("respects explicit preferredLang overrides", () => {
    assert.equal(detectTtsLanguageCode("Bonjour tout le monde", "fr"), "fr");
    assert.equal(detectTtsLanguageCode("Hello", "zh-CN"), "zh");
  });

  it("maps Edge neural voices and gTTS codes by language and gender", () => {
    const zhMale = resolveEdgeAndGttsLanguage("你好", "zh", "male");
    assert.equal(zhMale.edgeVoiceId, "zh-CN-YunxiNeural");
    assert.equal(zhMale.gttsLang, "zh-CN");

    const kmFemale = resolveEdgeAndGttsLanguage("សួស្តី", "km", "female");
    assert.equal(kmFemale.edgeVoiceId, "km-KH-SreymomNeural");
    assert.equal(kmFemale.gttsLang, "km");

    const thFemale = resolveEdgeAndGttsLanguage("สวัสดี", "auto", "female");
    assert.equal(thFemale.edgeVoiceId, "th-TH-PremwadeeNeural");
    assert.equal(thFemale.gttsLang, "th");
  });
});
