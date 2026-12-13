import assert from "node:assert/strict";
import test from "node:test";
import {
  canRunCharacterLaneTranslation,
  canRunCollectiveDubbing,
  cueNeedsCharacterTranslation,
  cueNeedsCharacterVoiceWork,
  getDubbingTranslationMode,
  shouldAutoRunCharacterLanesOnModeToggle,
} from "./translationMode.ts";

test("Master Khmer ON enables collective dubbing and disables character-lane translation", () => {
  assert.equal(getDubbingTranslationMode(true), "master_khmer");
  assert.equal(canRunCollectiveDubbing(true), true);
  assert.equal(canRunCharacterLaneTranslation(true), false);
});

test("Master Khmer OFF disables collective dubbing and enables character-lane translation", () => {
  assert.equal(getDubbingTranslationMode(false), "character_lanes");
  assert.equal(canRunCollectiveDubbing(false), false);
  assert.equal(canRunCharacterLaneTranslation(false), true);
});

test("cueNeedsCharacterTranslation detects missing or untranslated CJK text", () => {
  assert.equal(
    cueNeedsCharacterTranslation({ chineseText: "你好", khmerText: "" }),
    true
  );
  assert.equal(
    cueNeedsCharacterTranslation({ chineseText: "你好", khmerText: "你好" }),
    true
  );
  assert.equal(
    cueNeedsCharacterTranslation({ chineseText: "你好", khmerText: "សួស្តី" }),
    false
  );
  assert.equal(
    cueNeedsCharacterTranslation({ chineseText: "", khmerText: "" }),
    false
  );
});

test("shouldAutoRunCharacterLanesOnModeToggle only triggers when turning Master Khmer OFF with pending cues", () => {
  const sig = (c: { khmerText: string }) => `sig:${c.khmerText}`;
  const pendingCues = [
    {
      chineseText: "你好",
      khmerText: "",
      dubAudioUrl: undefined,
      lastSynthKey: undefined,
    },
  ];
  const readyCues = [
    {
      chineseText: "你好",
      khmerText: "សួស្តី",
      dubAudioUrl: "blob:ready",
      lastSynthKey: "sig:សួស្តី",
    },
  ];

  // Turning Master Khmer ON -> NEVER auto-runs character lanes
  assert.equal(
    shouldAutoRunCharacterLanesOnModeToggle(true, pendingCues, sig),
    false
  );
  // Turning Master Khmer OFF with pending cues -> auto-runs character lanes
  assert.equal(
    shouldAutoRunCharacterLanesOnModeToggle(false, pendingCues, sig),
    true
  );
  // Turning Master Khmer OFF when all cues already translated & dubbed -> no duplicate auto-run
  assert.equal(
    shouldAutoRunCharacterLanesOnModeToggle(false, readyCues, sig),
    false
  );
  assert.equal(cueNeedsCharacterVoiceWork(readyCues[0], sig), false);
});
