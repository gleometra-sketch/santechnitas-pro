import { test } from "node:test";
import assert from "node:assert/strict";
import { normPhone, signSms, smsHref, smsPageHtml, smsRedirectUrl, verifySms } from "../../src/lib/telegram/sms";
import { cancelConfirm, docCardKeyboard, docCardText, docListView, orderDocs, type DocFull } from "../../src/lib/telegram/docsView";

const NOW = new Date("2026-12-13T10:00:00Z");
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const doc = (o: Partial<DocFull> = {}): DocFull => ({
  id: id(1), kind: "estimate", number: "S-1", title: "Vonios remontas <b>", status: "sent", client: "Jonas <J>", phone: "+37061234567", total: 1210,
  sentAt: "2026-12-08T08:00:00Z", respondedAt: null, validUntil: null, createdAt: "2026-12-08T07:00:00Z", token: "t".repeat(32), ...o,
});

test("normPhone: lietuviški formatai", () => {
  assert.equal(normPhone("8 612 34567"), "+37061234567");
  assert.equal(normPhone("861234567"), "+37061234567");
  assert.equal(normPhone("61234567"), "+37061234567");
  assert.equal(normPhone("+370 612 34567"), "+37061234567");
  assert.equal(normPhone("0037061234567"), "+37061234567");
  assert.equal(normPhone("37061234567"), "+37061234567");
  assert.equal(normPhone("123"), "");
  assert.equal(normPhone(null), "");
  assert.equal(normPhone("abc"), "");
});

test("sms parašas: tinka tik tam pačiam gavėjui ir tekstui", async () => {
  const sig = await signSms("secret", "+37061234567", "Sveiki");
  assert.equal(await verifySms("secret", "+37061234567", "Sveiki", sig), true);
  assert.equal(await verifySms("secret", "+37061234567", "Sveiki!", sig), false);
  assert.equal(await verifySms("secret", "+37069999999", "Sveiki", sig), false);
  assert.equal(await verifySms("kitas", "+37061234567", "Sveiki", sig), false);
  assert.equal(await verifySms("", "+37061234567", "Sveiki", ""), false);
});

test("smsRedirectUrl ir puslapis", async () => {
  const u = new URL(await smsRedirectUrl("https://www.darboritmas.lt", "s", "+37061234567", "Labas & <b> ž"));
  assert.equal(u.origin + u.pathname, "https://www.darboritmas.lt/sms");
  assert.equal(u.searchParams.get("t"), "Labas & <b> ž");
  assert.equal(await verifySms("s", u.searchParams.get("to")!, u.searchParams.get("t")!, u.searchParams.get("s")!), true);
  const html = smsPageHtml("+37061234567", `Tekstas </script><script>alert(1)</script> "x"`);
  assert.ok(!html.includes("</script><script>alert"));
  assert.match(html, /&lt;\/script&gt;/);
  assert.match(smsHref("+370", "a b"), /^sms:\+370\?&body=a%20b$/);
});

test("sąrašas: išsiųstos pirmos, riba, HTML ištrintas", () => {
  const rows = [doc({ id: id(2), status: "approved", number: "S-2" }), doc({ id: id(3), status: "draft", number: "" }), doc()];
  assert.deepEqual(orderDocs(rows).map((d) => d.status), ["sent", "draft", "approved"]);
  const v = docListView("estimate", rows, NOW);
  assert.match(v.text, /Jonas &lt;J&gt;/);
  assert.match(v.text, /laukia kliento, 5 d\./);
  assert.equal(v.markup!.inline_keyboard.length, 3);
  const many = Array.from({ length: 25 }, (_, i) => doc({ id: id(10 + i) }));
  assert.equal(docListView("contract", many, NOW).markup!.inline_keyboard.length, 10);
  assert.match(docListView("contract", [], NOW).text, /Dar nėra/);
});

test("kortelė: mygtukai pagal būseną ir ribos", () => {
  const flat = (d: DocFull, links = { sms: "https://x.lt/sms?a=1", whatsapp: "https://wa.me/1" }) => docCardKeyboard(d, links).inline_keyboard.flat();
  const sent = flat(doc());
  assert.ok(sent.some((b) => "url" in b && b.text.includes("SMS")));
  assert.ok(sent.some((b) => "callback_data" in b && b.callback_data === `qx:${id(1)}`));
  const draft = flat(doc({ status: "draft" }));
  assert.ok(draft.some((b) => "callback_data" in b && b.callback_data === `qs:${id(1)}`));
  assert.ok(!draft.some((b) => "url" in b));
  const done = flat(doc({ status: "approved" }));
  assert.ok(!done.some((b) => "callback_data" in b && b.callback_data.startsWith("qx:")));
  for (const b of [...sent, ...draft, ...done]) {
    assert.ok(b.text.length > 0 && b.text.length <= 64);
    if ("callback_data" in b) assert.ok(Buffer.byteLength(b.callback_data) <= 64);
  }
  const txt = docCardText(doc(), NOW, "https://www.darboritmas.lt/d/abc");
  assert.match(txt, /Vonios remontas &lt;b&gt;/);
  assert.match(txt, /<code>https:\/\/www\.darboritmas\.lt\/d\/abc<\/code>/);
  assert.match(txt, /prieš 5 d\./);
  assert.match(cancelConfirm(doc()).text, /Atšaukti sąmatą/);
});
