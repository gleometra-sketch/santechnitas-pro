import { test } from "node:test";
import assert from "node:assert/strict";
import { fallbackLang, micErrorText } from "../../src/lib/mic";

test("micErrorText: kiekvienas klaidos kodas turi aiškų paaiškinimą, aborted – tuščią", () => {
  for (const c of ["not-allowed", "service-not-allowed", "no-speech", "audio-capture", "network", "language-not-supported", "no-result", "busy", "start-failed"]) {
    assert.ok(micErrorText(c).length > 20, c);
  }
  assert.equal(micErrorText("aborted"), "");
  assert.match(micErrorText("kažkas-nauja"), /Nepavyko įrašyti balso/);
  assert.match(micErrorText(undefined), /Nepavyko įrašyti balso/);
});

test("micErrorText: ‘no-result’ nurodo diktavimo ir Siri nustatymus", () => {
  assert.match(micErrorText("no-result"), /diktavimą/);
  assert.match(micErrorText("no-result"), /Siri/);
});

test("fallbackLang: bando įrenginio kalbą tik jei ji kita nei jau bandyta", () => {
  assert.equal(fallbackLang("lt-LT", "en-US"), "en-US");
  assert.equal(fallbackLang("lt-LT", "lt-LT"), null);
  assert.equal(fallbackLang("lt-LT", "LT-lt"), null);
  assert.equal(fallbackLang("lt-LT", ""), null);
  assert.equal(fallbackLang("lt-LT", undefined), null);
});
