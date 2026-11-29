# Automobiliai

Automobilių modulis: kortelė, terminai (techninė apžiūra, kelių mokestis, draudimas), kilometražas, tepalų likutis, priskyrimo istorija ir priminimai.

## Diegimas
1. Supabase SQL Editor paleiskite `supabase/migrations/0015_cars.sql` (po 0014). Pirmiausia išbandykite testiniame projekte.
2. Nukopijuokite failus į tuos pačius kelius projekte. Pakeisti esami failai: `src/app/(app)/kalendorius/page.tsx`, `src/components/admin/AdminTabs.tsx`, `src/lib/notifications/events.ts`, `src/middleware.ts`.
3. Kasdienis priminimų darbas: kartą per dieną (pvz. 07:00) iškvieskite `POST /api/cars/reminders` su antraštė `Authorization: Bearer <CRON_SECRET>`. Maršrutas sukuria priminimus ir iškart išsiunčia pranešimų eilę.

## Kur rasti programoje
- **Apatinis meniu → „Automobiliai“**: administratorius mato visus automobilius ir nuorodą „Tvarkyti automobilius“; vairuotojas mato savo automobilį, terminus ir įveda kilometražą. Vairuotojui punktas atsiranda, kai jam priskirtas automobilis.
- **Valdymas → Automobiliai**: pridėti, redaguoti, priskirti vairuotoją, pažymėti neaktyviu, ištrinti.
- Jei vietoje sąrašo matote raudoną pranešimą apie neparuoštą modulį, Supabase SQL Editor paleiskite `0015_cars.sql`.

## Taisyklės
- Administratorius (owner/admin) mato ir tvarko visus automobilius; vairuotojas mato tik savo ir įveda kilometražą.
- Rodmuo negali būti mažesnis nei ankstesnis (tikrina duomenų bazė).
- Pakeitus vairuotoją arba vėl aktyvavus automobilį, reikalingas naujas rodmuo.
- „Neaktyvus“: kilometražo ir tepalų priminimai sustabdomi, o terminų (TA, kelių mokestis, draudimas) lieka; vairuotojo priskyrimas nesikeičia.
- Terminų priminimai siunčiami vairuotojui ir administratoriams likus 30, 14, 7 d. ir kai pasibaigia; kilometražo – vairuotojui kas 7/14/21 d.; tepalų – vairuotojui ir administratoriams.

## Kasko ir remonto istorija (migracija 0026)

- **Kasko:** automobilio formoje laukas „Kasko iki“. Kortelėje atskiras būsenos blokas, priminimai (30, 14, 7 d. ir po termino) kaip TA, kelių mokesčiui ir draudimui (`car_reminders_run`).
- **Remonto žurnalas:** lentelė `car_repairs` (data, km, kas taisyta, servisas, kaina €, pastabos). Valdymas → Automobiliai: kiekvienoje kortelėje skiltis „Remontas ir išlaidos“ su sumomis „šiais metais“, „iš viso“ ir pagal metus; viršuje visų automobilių suma.
- Teisės: įrašus kuria, keičia ir trina tik administratorius; vairuotojas duomenų bazėje gali skaityti savo automobilio įrašus.
- Prieš diegiant kodą paleiskite `supabase/migrations/0026_car_kasko_repairs.sql`, nes kodas jau prašo stulpelio `kasko_until`.
