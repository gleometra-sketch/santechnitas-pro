import { test } from "node:test";
import assert from "node:assert/strict";
import { CANONICAL_URL, siteUrl } from "../../src/lib/site";

test("siteUrl: SITE_URL turi pirmenybę ir be / gale", () => {
  assert.equal(siteUrl({ SITE_URL: "https://www.darboritmas.lt/", NEXT_PUBLIC_APP_URL: "https://darboritmas.gleometra.workers.dev" }), "https://www.darboritmas.lt");
});
test("siteUrl: naudoja NEXT_PUBLIC_APP_URL, kai SITE_URL nėra", () => {
  assert.equal(siteUrl({ NEXT_PUBLIC_APP_URL: "https://pavyzdys.lt/" }), "https://pavyzdys.lt");
});
test("siteUrl: localhost ir šiukšlės praleidžiami", () => {
  assert.equal(siteUrl({ SITE_URL: "http://localhost:3000", NEXT_PUBLIC_APP_URL: "http://192.168.1.5:3000" }), CANONICAL_URL);
  assert.equal(siteUrl({ SITE_URL: "ne adresas", NEXT_PUBLIC_APP_URL: "ftp://x.lt" }), CANONICAL_URL);
  assert.equal(siteUrl({}), "https://www.darboritmas.lt");
});
