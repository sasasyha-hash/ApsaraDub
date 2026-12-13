import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  base64AudioToBlob,
  buildDubbedAudioFilename,
  buildMasterDubExportSegments,
  sanitizeAudioBaseName,
} from "./dubAudioExport.ts";
import type { DramaCue } from "../types/drama.ts";

function makeCue(overrides: Partial<DramaCue> = {}): DramaCue {
  return {
    id: "c1",
    startSec: 1.0,
    endSec: 3.0,
    speakerId: "spk_1",
    speakerName: "Speaker 1",
    chineseText: "你好",
    khmerText: "សួស្តី",
    voiceId: "40",
    emotion: "natural",
    breathLevel: "natural",
    preset: "storyteller",
    fitToCue: true,
    ...overrides,
  };
}

describe("dubAudioExport helpers", () => {
  it("builds sorted timeline segments with clamped playbackRate", () => {
    const cues: DramaCue[] = [
      makeCue({
        id: "c2",
        startSec: 5.0,
        endSec: 7.0,
        dubAudioBase64: " UklGRg== ",
        dubDurationSec: 4.0, // 4 / 2 = 2.0 -> clamped to 1.42
        fitToCue: true,
      }),
      makeCue({
        id: "c_empty",
        startSec: 0.5,
        endSec: 1.2,
        dubAudioBase64: "",
      }),
      makeCue({
        id: "c1",
        startSec: 1.0,
        endSec: 3.0,
        dubAudioBase64: "AAAA",
        dubDurationSec: 1.0, // 1 / 2 = 0.5 -> clamped to 0.92
        fitToCue: true,
      }),
    ];

    const segs = buildMasterDubExportSegments(cues);
    assert.equal(segs.length, 2);
    assert.equal(segs[0].startSec, 1.0);
    assert.equal(segs[0].playbackRate, 0.92);
    assert.equal(segs[1].startSec, 5.0);
    assert.equal(segs[1].audioBase64, "UklGRg==");
    assert.equal(segs[1].playbackRate, 1.42);
  });

  it("uses 1.0 playbackRate when fitToCue is false", () => {
    const segs = buildMasterDubExportSegments([
      makeCue({ dubAudioBase64: "UklGRg==", dubDurationSec: 4.0, fitToCue: false }),
    ]);
    assert.equal(segs[0].playbackRate, 1.0);
  });

  it("sanitizes filenames cleanly for master wav/mp3 and single cues", () => {
    assert.equal(sanitizeAudioBaseName("Episode 01 (HD).mp4"), "Episode-01-HD");
    assert.equal(sanitizeAudioBaseName(null), "apsaradub-khmer-dub");

    assert.equal(
      buildDubbedAudioFilename("Drama Ep05.mp4", "wav"),
      "Drama-Ep05-khmer-dub-48khz.wav"
    );
    assert.equal(
      buildDubbedAudioFilename("Drama Ep05.mp4", "mp3"),
      "Drama-Ep05-khmer-dub.mp3"
    );
    assert.equal(
      buildDubbedAudioFilename("Drama Ep05.mp4", "wav", {
        cueNumber: 3,
        speakerName: "Sokha",
      }),
      "Drama-Ep05-cue-03-Sokha.wav"
    );
  });

  it("decodes base64 and data URL audio strings to Blob with detected MIME", async () => {
    const wavBlob = base64AudioToBlob("data:audio/wav;base64,UklGRg==");
    assert.equal(wavBlob.type, "audio/wav");
    assert.equal(wavBlob.size, 4);

    // ID3 header "ID3\x04"
    const mp3Blob = base64AudioToBlob("SUQzBA==");
    assert.equal(mp3Blob.type, "audio/mpeg");
    assert.equal(mp3Blob.size, 4);
  });
});
