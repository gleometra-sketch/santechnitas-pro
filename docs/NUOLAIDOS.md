# Nuolaidų kodai

Klientas prieš apmokėdamas abonementą gali įvesti nuolaidos kodą (pvz. rastą socialiniame tinkle). Kodus kuriate **Paddle**, programa juos patikrina ir perduoda į apmokėjimą.

## Kaip tai veikia

1. **Valdymas → Abonementas** (ir ekrane „Bandymas baigėsi“) po darbuotojų skaičiaus yra „Turite nuolaidos kodą?“. Kodas įvedamas, paspaudžiama **Pritaikyti**.
2. Serveris randa kodą Paddle (`GET /discounts?code=...`) ir patikrina: ar galioja, ar nepasibaigė, ar neviršytas panaudojimo limitas, ar tinka pasirinktam planui ir laikotarpiui, ar įjungtas apmokėjimui (`enabled_for_checkout`).
3. Parodoma nuolaida (pvz. „−20 %, taikoma pirmam apmokėjimui“) ir **orientacinė** suma be PVM. Pakeitus planą, laikotarpį ar vietas, suma perskaičiuojama.
4. Paspaudus **Apmokėti**, serveris iš naujo patikrina kodą ir sukuria Paddle transakciją su `discount_id`. Galutinę sumą (su PVM) parodo Paddle apmokėjimo langas. Be kodo galima mokėti kaip įprasta.
5. Kodą galima nurodyti ir **nuoroda**: `https://jūsų-adresas/?kodas=LAUKAS20` (taip pat `code=`, `promo=`, `nuolaida=`). Kodas išsaugomas naršyklėje 30 dienų, o apmokėjimo metu jau įvestas ir patikrintas (nuoroda gali vesti į bet kurį puslapį, pvz. kainų ar registracijos).

Nuolaida taikoma **tik naujai prenumeratai**. Keičiant esamos prenumeratos planą kodo įvesti negalima.

## Kaip sukurti kodą Paddle

Paddle → **Catalog → Discounts → New discount**:
- **Type ir amount:** procentai (pvz. 20 %), fiksuota suma (pvz. 5 €) arba suma už vietą (darbuotoją).
- **Discount code:** raidės ir skaičiai, iki 32 simbolių, pvz. `LAUKAS20` (didžiosios raidės nesvarbios).
- **Enabled for checkout:** turi būti **įjungta**, kitaip kodas neveiks.
- **Applies to:** visoms kainoms arba tik pasirinktoms (pvz. tik Pro metinei).
- **Recurring:** tik pirmam apmokėjimui, pirmiems N apmokėjimų arba visiems.
- **Expiry date** ir **Usage limit:** galiojimo pabaiga ir kiek kartų galima panaudoti.
- Jei kodą norite naudoti tik vienai socialinei kampanijai, sukurkite atskirą kodą kiekvienai.

Paddle API raktui turi būti suteikta **nuolaidų skaitymo teisė (discount.read)**, kitaip patikra grąžins „API raktas neturi teisių“ (Paddle → Developer tools → Authentication → raktas → Permissions).

## Testavimas (sandbox)

1. Sukurkite bandomąjį kodą sandbox aplinkoje (įjungta „enabled for checkout“).
2. Atidarykite `/valdymas/abonementas?kodas=TESTAS10` bandomoje įmonėje su pasibaigusiu bandymu: kodas turi būti jau įvestas ir pritaikytas.
3. Paspauskite Apmokėti ir patikrinkite, kad Paddle lange sumažinta kaina.
4. Išbandykite kodą pasibaigusiu galiojimu, pasiektu limitu ir kitam planui (turi parodyti aiškią klaidą).

## Žinomi apribojimai

- Suma su nuolaida programoje yra **orientacinė** (be PVM); galutinę skaičiuoja Paddle.
- Panaudoto kodo skaičiavimą ir limitus tvarko Paddle, programa jų neprasuka.
- Nuolaida nesaugoma `payments` lentelėje; ją matote Paddle skydelyje.
