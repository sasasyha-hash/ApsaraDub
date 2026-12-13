import test from "node:test";
import assert from "node:assert/strict";
import {
  buildContextWindowPayload,
  buildStoryContextSummaryBlock,
  buildTranslationSystemInstruction,
  condenseTranslationPreserveMeaning,
  polishKhmerDramaPhrasing,
} from "./conciseTranslation";

test("buildTranslationSystemInstruction embeds concise + preserve-meaning directives when concise", () => {
  const enPrompt = buildTranslationSystemInstruction({
    targetLangCode: "en",
    targetLangDesc: "natural expressive English",
    isKhmerTarget: false,
    genreGuide: "Palace genre",
    toneStyle: "concise",
  });
  assert.match(enPrompt, /CONCISE FAITHFUL MODE/);
  assert.match(enPrompt, /100% of the ORIGINAL MEANING/);
  assert.match(enPrompt, /"tr"/);

  const kmPrompt = buildTranslationSystemInstruction({
    targetLangCode: "km",
    targetLangDesc: "Khmer",
    isKhmerTarget: true,
    genreGuide: "Palace genre",
    toneStyle: "concise",
  });
  assert.match(kmPrompt, /CONCISE FAITHFUL MODE/);
  assert.match(kmPrompt, /"km"/);
  assert.match(kmPrompt, /STORYLINE & NATURAL KHMER DUBBING RULES/);

  const naturalPrompt = buildTranslationSystemInstruction({
    targetLangCode: "en",
    targetLangDesc: "English",
    isKhmerTarget: false,
    genreGuide: "Palace genre",
    toneStyle: "natural",
  });
  assert.doesNotMatch(naturalPrompt, /CONCISE FAITHFUL MODE/);
});

test("buildTranslationSystemInstruction injects storyContext plot and character honorifics", () => {
  const prompt = buildTranslationSystemInstruction({
    targetLangCode: "km",
    targetLangDesc: "Khmer",
    isKhmerTarget: true,
    genreGuide: "Palace genre",
    storyContext: {
      mediaTitle: "ព្រះនាងអាថ៌កំបាំង ភាគ ១",
      plotSummary: "ព្រះនាងលួចគេចពីរាជវាំងជាមួយអង្គរក្ស។",
      characters: [
        { name: "ព្រះនាង", role: "តួឯកស្រី", honorifics: "ម្ចាស់ក្សត្រី / ខ្ញុំ" },
      ],
    },
  });
  assert.match(prompt, /STORYLINE CONTEXT/);
  assert.match(prompt, /ព្រះនាងលួចគេចពីរាជវាំង/);
  assert.match(prompt, /ម្ចាស់ក្សត្រី \/ ខ្ញុំ/);
});

test("buildContextWindowPayload captures surrounding lines from other characters", () => {
  const all = [
    { id: "1", text: "A" },
    { id: "2", text: "B" },
    { id: "3", text: "C" },
    { id: "4", text: "D" },
    { id: "5", text: "E" },
  ];
  const win = buildContextWindowPayload(all, ["3"], 2);
  assert.deepEqual(win.precedingLines.map((x) => x.id), ["1", "2"]);
  assert.deepEqual(win.targetLines.map((x) => x.id), ["3"]);
  assert.deepEqual(win.followingLines.map((x) => x.id), ["4", "5"]);
});

test("polishKhmerDramaPhrasing cleans literal drama calques and Thai leakage", () => {
  assert.equal(polishKhmerDramaPhrasing("កុំធ្វើចលនា สวัสดี!"), "កុំរើ!");
  assert.equal(
    polishKhmerDramaPhrasing("តើអ្នកកំពុងនិយាយអំពីអ្វី?"),
    "អ្នកនិយាយពីរឿងអីហ្នឹង?"
  );
});

test("buildStoryContextSummaryBlock returns empty when no context provided", () => {
  assert.equal(buildStoryContextSummaryBlock(null), "");
  assert.equal(buildStoryContextSummaryBlock({}), "");
});

test("condenseTranslationPreserveMeaning shortens verbose wrappers without losing meaning", () => {
  assert.equal(
    condenseTranslationPreserveMeaning(
      "In order to protect you, I am not afraid at this moment in time.",
      "en"
    ),
    "To protect you, I am not afraid now."
  );
  assert.equal(
    condenseTranslationPreserveMeaning(
      "Due to the fact that she is able to go, we must stay.",
      "en"
    ),
    "Because she can go, we must stay."
  );
  assert.equal(
    condenseTranslationPreserveMeaning(
      "ដោយសារតែមូលហេតុថា នៅក្នុងពេលបច្ចុប្បន្ននេះ ខ្ញុំមិនអាចថយបានទេ។",
      "km"
    ),
    "ដោយសារ ឥឡូវនេះ ខ្ញុំមិនអាចថយបានទេ។"
  );
  // Leaves negations, questions, and short lines untouched
  assert.equal(
    condenseTranslationPreserveMeaning("Why are you still here?", "en"),
    "Why are you still here?"
  );
});
