# Telegram pranešimai administratoriams

Botas siunčia **tik įmonės administratoriams** (savininkui ir administratoriams) pranešimus iš programos.
Darbuotojai botui neprijungiami.

## Kokie pranešimai veikia dabar

| Kategorija | Kada ateina |
|---|---|
| `medziagos` | Darbuotojas išsiunčia medžiagų poreikį |
| `pastabos` | Darbuotojas parašo pastabą biurui |
| `darbas` | Darbuotojas pradeda, baigia darbą arba pakeičia objektą |
| `automobiliai` | Automobilio terminai (TA, kelių mokestis, draudimas) ir tepalų keitimas |
| `dokumentai` | Sąmata ar sutartis išsiųsta (kitam administratoriui), klientas patvirtino, atmetė arba dokumentas atšauktas |

Paties veiksmo autorius pranešimo negauna (jei administratorius pats pradeda darbą, jam nerašoma).
Kiekvienas administratorius gali išjungti kategorijas botui parašęs `/isjungti darbas`.

Dokumentų pranešimai (`dokumentai`) siunčiami per pranešimų eilę (`document_status`, žr. `DOKUMENTAI.md`); jų reikia nustatyti Supabase webhook (`PRANESIMAI.md`). Rankinio `daily_digest`, `work_reminder`, `hours_missing`, `weekly_hours` siuntimo kodo dar nėra, todėl nustatymuose jie nerodomi.

**Planai ir limitai:** Telegram prieinamas Pro ir Verslui planuose. Pro turi 300 žinučių per mėnesį (viena žinutė vienam administratoriui); pasiekus 80 % sustoja darbo pradžios / pabaigos žinutės, pasiekus 100 % visos. Programos varpelis veikia visada. Žr. `SAMATOS-IR-PLANAI.md`.
Naują kategoriją pridėkite į `src/lib/telegram/core.ts`, o žinutę siųskite per `notifyAdmins(...)` arba per pranešimų eilę (`docs/PRANESIMAI.md`).

## Diegimas (vieną kartą)

### 1. Duomenų bazė
Supabase → SQL Editor: paleiskite `supabase/migrations/0014_telegram.sql`.

### 2. Slaptieji kintamieji
Sugalvokite ilgą atsitiktinę eilutę (tik `A-Z a-z 0-9 _ -`) kaip `TELEGRAM_WEBHOOK_SECRET`.
Programa veikia Cloudflare, todėl slaptuosius kintamuosius įrašykite taip:

```bash
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY   # jei dar neįrašytas
```

`TELEGRAM_BOT_USERNAME` (be @) nėra slaptas, jį galite įrašyti į `wrangler.jsonc` → `"vars"` arba Cloudflare skydelyje.
Vietoje (`npm run dev`) naudokite `.env.local` pagal `.env.example`.

Po pakeitimų: `npm run deploy` (pirma sukompiliuoja programą, tada įkelia į Cloudflare). Jei diegiate per Cloudflare Git integraciją, skiltyje Settings → Build nurodykite Build command `npm run cf:build` ir Deploy command `npx wrangler deploy`; kitaip bus įkeliamas senas `.open-next` aplankas.

### 3. Webhook'o užregistravimas
Telegram turi žinoti jūsų adresą. Vykdykite (pakeiskite trys reikšmės):

```bash
curl -sS "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook" \
  -d "url=https://<JUSU-DOMENAS>/api/telegram/webhook" \
  -d "secret_token=<TELEGRAM_WEBHOOK_SECRET>" \
  -d 'allowed_updates=["message","callback_query"]'
```

Atsakymas turi būti `{"ok":true,...}`. Būseną galima pažiūrėti: `https://api.telegram.org/bot<TOKEN>/getWebhookInfo`
(laukas `last_error_message` parodo, jei Telegram nepasiekia adreso).

### 4. Prijungimas programoje
Prisijunkite kaip administratorius → **Valdymas → Telegram → Prijungti Telegram** → atsidariusiame Telegram paspauskite **Start**.
Nuoroda vienkartinė ir galioja 15 minučių.

## Botas
Komandos: `/pranesimai`, `/isjungti <kategorija>`, `/ijungti <kategorija>`, `/atsijungti`, `/pagalba`.
Botas atsako tik privačiuose pokalbiuose (grupėse nieko neprijungia).

## Saugumas
- Webhook priima tik užklausas su teisinga `X-Telegram-Bot-Api-Secret-Token` antrašte.
- Prijungimo kodai vienkartiniai, galioja 15 min., duomenų bazėje saugoma tik jų SHA-256 maiša.
- Vaidmuo tikrinamas ir prijungiant, ir kiekvieną kartą siunčiant: nebe administratorius pranešimų negauna.
- `telegram_links` ir `telegram_link_tokens` keičia tik serveris (`service_role`); naršyklė mato tik savo prijungimą.
- Jei vartotojas užblokuoja botą, prijungimas automatiškai pašalinamas.
- Žinutėse naudotojų įvestas tekstas apsaugotas nuo HTML interpretavimo.

## Du siuntimo keliai (abu tik administratoriams)
- **Tiesioginis:** `src/lib/telegram/notify.ts` (`notifyAdmins`), kviečiamas iš `src/lib/work/actions.ts`: medžiagos, pastabos, darbo pradžia ir pabaiga.
- **Per pranešimų eilę:** automobilių terminai ir kiti įvykiai eina per `notification_outbox` → `notify()` → Telegram adapteris
  (`src/lib/notifications/adapters/telegram.ts`). Jis siunčia tik tiems, kas prijungti lentelėje `telegram_links`, ir vaidmuo tikrinamas kiekvieną kartą.

Telegram prijungimas yra vienas (`telegram_links`, skiltis Valdymas → Telegram). Darbuotojai Telegram neprijungiami.

## Senasis Python botas
Atskiras `bot.py` (kuris buvo sukurtas pirmame pokalbyje) šiai programai nebereikalingas: webhook veikia pačioje programoje.

## Vadovo komandos

Veikia tik pokalbiams, prijungtiems įmonės savininko ar administratoriaus (teisės tikrinamos kiekvieną kartą). Jei pokalbis prijungtas prie kelių įmonių, atsakoma po žinutę kiekvienai. Komandos nenaudoja plano Telegram žinučių limito.

| Komanda | Ką rodo |
|---|---|
| `/siandien` | kas dirba dabar (su pertraukomis), šiandienos darbai, laukiančios sąmatos/sutartys, neįsigytos medžiagos, automobilių terminai |
| `/samatos` | laukia kliento atsakymo (kiek dienų), patvirtintos/atmestos per 30 d., galiojimas, juodraščiai |
| `/sutartys` | tas pats sutartims (laukia parašo, pasirašytos) |
| `/medziagos` | kas nupirkta nebuvo, pagal objektą, kas prašė ir prieš kiek dienų |
| `/islaidos [YYYY-MM]` | automobilių išlaidos mėnesiui ir metams, pagal kategoriją ir automobilį, paskutiniai įrašai |

### Komandų meniu (vieną kartą)

Kad Telegram rodytų komandų sąrašą paspaudus „/“, vieną kartą iškvieskite (pakeiskite `<TOKEN>`):

```
curl -X POST "https://api.telegram.org/bot<TOKEN>/setMyCommands" -H "Content-Type: application/json" -d '{"commands":[{"command":"siandien","description":"Kas vyksta šiandien"},{"command":"samatos","description":"Sąmatų būklė"},{"command":"sutartys","description":"Sutarčių būklė"},{"command":"medziagos","description":"Ką reikia nupirkti"},{"command":"islaidos","description":"Automobilių išlaidos"},{"command":"pranesimai","description":"Pranešimų nustatymai"},{"command":"pagalba","description":"Komandų sąrašas"}]}'
```

PowerShell: `Invoke-RestMethod -Method Post -Uri "https://api.telegram.org/bot<TOKEN>/setMyCommands" -ContentType "application/json" -Body '<tas pats JSON>'`.

### Mygtukai

`/medziagos` žinutės apačioje rodo mygtukus „✅ kiekis pavadinimas“ (pirmoms 8 eilutėms). Paspaudus medžiaga pažymima nupirkta, o mygtukas dingsta. Jei webhook'ą registravote anksčiau, **perregistruokite jį** su `allowed_updates=["message","callback_query"]` (žr. 3 skyrių), kitaip Telegram mygtukų paspaudimų nesiųs.

## Automobiliai per Telegram

Tik savininkui / administratoriui. Rida, išlaidos ir terminai įrašomi tiesiai į programos duomenis.

| Komanda | Veiksmas |
|---|---|
| `/auto` | automobilių sąrašas su šviesoforu (🔴 pasibaigę, 🟠 netrukus, 🟢 gerai) ir mygtukais |
| `/auto ABC123` | automobilio kortelė: rida, TA, kelių mokestis, draudimas, kasko, tepalai, išlaidos, paskutiniai įrašai |
| `/auto ABC123 kasko NR-123` | kasko poliso numeris (`draudimas` – draudimo polisas) |
| `/km ABC123 154300` | atnaujinti ridą (negali būti mažesnė už esamą) |
| `/remontas ABC123 85 Stabdžių kaladėlės` | įrašyti išlaidą (kaina eurais ir aprašas) |
| `/ta ABC123 2027-05-14` | techninės apžiūros data |
| `/tepalai ABC123` | tepalai pakeisti ties dabartine rida |
| `/atsaukti` | nutraukti pradėtą įvedimą |

Kortelės mygtukai: 🛣 Rida · 🔧 Remontas / išlaida (pasirenkama kategorija, tada rašoma `85 Aprašas`) · 🛢 Tepalai pakeisti · 📅 Terminai (+6 mėn., +1 / +2 metai arba įvesti datą) · 📜 Istorija. Po remonto, tepalų ar datos pakeitimo rodomas mygtukas „↩️ Atšaukti“. Ridos atšaukti negalima (rodmuo negali mažėti).

Dialogas (pvz. po „🛣 Rida“ botas laukia skaičiaus) galioja 10 min. Reikia migracijos `0029_telegram_pending.sql`.

## Sąmatos ir sutartys per Telegram

Tik savininkui / administratoriui. Reikia migracijos `0030_telegram_documents.sql`.

| Komanda | Veiksmas |
|---|---|
| `/samata` | sąmatų sąrašas (išsiųstos, laukiančios kliento, pirmos), paspaudus – kortelė |
| `/sutartis` | tas pats sutartims |
| `/samatos`, `/sutartys` | santrauka su mygtuku „Atidaryti sąrašą“ |

Kortelės mygtukai: **📤 Išsiųsti** (juodraštį paverčia išsiųstu ir sukuria nuorodą klientui; galioja tos pačios patikros kaip programoje, pvz. sąmatoje turi būti eilučių) · **📱 SMS klientui** (atidaro telefono žinučių programą su paruoštu tekstu ir kliento numeriu) · **💬 WhatsApp** · **🔗 Rodyti nuorodą** · **❌ Atšaukti** (su patvirtinimu).

SMS mygtukas: Telegram URL mygtukai priima tik `https`, todėl jis veda į puslapį `/sms`, kuris iškart atidaro žinučių programą (`sms:`). Nuoroda pasirašoma HMAC (`TELEGRAM_WEBHOOK_SECRET`), todėl niekas negali sukurti savo tekstu nuorodos jūsų domene. Mygtukas veikia telefone; kompiuteryje Telegram atidarys puslapį, bet SMS išsiųsti negalės. Jei kliento telefono nėra, žinučių programa atsidaro be gavėjo.
