import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_TERMS, fold, promptText, suggestTerms } from "../../src/lib/vocab/materials";
import { correctTranscript } from "../../src/lib/vocab/correct";

test("žodynas: nėra pasikartojimų, yra pagrindinių žodžių", () => {
  assert.equal(new Set(ALL_TERMS).size, ALL_TERMS.length);
  for (const t of ["vamzdis", "radiatorius", "gipskartonis", "rozetė"]) assert.ok(ALL_TERMS.includes(t), t);
});

test("fold: pašalina lietuviškus diakritikus, ilgis nesikeičia", () => {
  assert.equal(fold("Vožtuvas ĄČĘĖĮŠŲŪŽ"), "voztuvas aceeisuuz");
});

test("promptText: trumpas ir turi svarbiausius žodžius", () => {
  assert.ok(promptText().length < 700);
  assert.match(promptText(), /vamzdis/);
});

test("suggestTerms: pradžia ir dalis", () => {
  assert.ok(suggestTerms("radia").includes("radiatorius"));
  assert.deepEqual(suggestTerms("a"), []);
});

test("correctTranscript: taiso vienos raidės klaidą, palieka linksnį", () => {
  assert.equal(correctTranscript("reikia radiaturius"), "reikia radiatorius");
  assert.equal(correctTranscript("trys vamsdžiai"), "trys vamzdžiai");
});

test("correctTranscript: teisingų žodžių ir kitų linksnių nekeičia", () => {
  const s = "Reikia 5 radiatorių, vamzdžio ir kabelį klientui";
  assert.equal(correctTranscript(s), s);
});

test("correctTranscript: santrumpos", () => {
  assert.equal(correctTranscript("pe ve ce alkūnė"), "PVC alkūnė");
  assert.equal(correctTranscript("pe pe er vamzdis"), "PP-R vamzdis");
});

test("correctTranscript: nepakeičia nesusijusių žodžių, panašių į žodyno žodžius", () => {
  const s = "valymas dažai atsives rytoj, vairuotojas ir darbuotojas laukia";
  assert.equal(correctTranscript(s), s);
});

test("correctTranscript: priebalsių kaita (kaištis – kaiščiai) netaisoma", () => {
  assert.equal(correctTranscript("du kaiščiai ir trys vamzdžiai"), "du kaiščiai ir trys vamzdžiai");
});
