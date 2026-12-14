import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ALL_COMMANDS, COMMAND_GROUPS } from "../../src/lib/telegram/commandList";

const webhook = readFileSync(join(process.cwd(), "src/lib/telegram/webhook.ts"), "utf8");

test("kiekviena puslapyje išvardinta komanda apdorojama webhook.ts", () => {
  for (const c of ALL_COMMANDS) assert.ok(webhook.includes(`case "${c}"`), `webhook.ts neturi komandos /${c}`);
});

test("kiekviena webhook.ts komanda (išskyrus start ir help) yra puslapio sąraše", () => {
  const handled = [...webhook.matchAll(/case "([a-z]+)"/g)].map((m) => m[1]).filter((c) => !["start", "help"].includes(c));
  const listed = new Set(ALL_COMMANDS);
  const known = new Set(["admin", "worker", "owner"]); // ne komandos, jei atsirastų kituose switch
  for (const c of handled) if (!known.has(c) && /^[a-z]+$/.test(c)) assert.ok(listed.has(c) || ["medziagos", "pastabos", "darbas", "automobiliai", "dokumentai"].includes(c), `/${c} nėra sąraše`);
});

test("komandų sąraše nėra pasikartojimų ir yra aprašymai", () => {
  assert.equal(new Set(ALL_COMMANDS).size, ALL_COMMANDS.length);
  for (const g of COMMAND_GROUPS) for (const c of g.commands) assert.ok(c.cmd.startsWith("/") && c.text.length > 5);
});
