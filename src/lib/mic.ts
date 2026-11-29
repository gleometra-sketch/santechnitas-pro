// Balso įvedimo pagalbinės funkcijos (be React, kad būtų galima testuoti).

/** Aiškus klaidos paaiškinimas pagal naršyklės klaidos kodą. Tuščias tekstas = nieko nerodyti. */
export function micErrorText(code?: string): string {
  switch (code) {
    case "not-allowed":
      return "Mikrofonas neleidžiamas. Telefono ar naršyklės nustatymuose leiskite mikrofoną šiai programai ir bandykite dar kartą.";
    case "service-not-allowed":
      return "Šiame telefone naršyklės balso atpažinimas lietuvių kalbai nepasiekiamas. Rašykite tekstu arba bandykite dar kartą.";
    case "transcribe-failed":
      return "Nepavyko atpažinti įrašo. Patikrinkite ryšį ir bandykite dar kartą arba rašykite tekstu.";
    case "no-speech":
      return "Nieko neišgirdau. Bandykite dar kartą ir kalbėkite arčiau mikrofono.";
    case "audio-capture":
      return "Mikrofono nepavyko panaudoti (nerastas arba jį naudoja kita programa).";
    case "network":
      return "Nėra interneto ryšio balso atpažinimui. Rašykite tekstu arba bandykite vėliau.";
    case "language-not-supported":
      return "Šis įrenginys nepalaiko lietuviško balso atpažinimo. Rašykite tekstu arba pridėkite lietuvišką klaviatūrą (Nustatymai → Bendrieji → Klaviatūra).";
    case "no-result":
      return "Balso atpažinimas nepateikė teksto. iPhone ar Mac: patikrinkite, ar įjungtas diktavimas (Nustatymai → Bendrieji → Klaviatūra → Įjungti diktavimą) ir Siri. Galite rašyti tekstu.";
    case "busy":
      return "Mikrofonas dar užimtas. Palaukite sekundę ir bandykite dar kartą.";
    case "start-failed":
      return "Nepavyko paleisti balso įvedimo. Atnaujinkite puslapį ir bandykite dar kartą.";
    case "aborted":
      return "";
    default:
      return "Nepavyko įrašyti balso. Patikrinkite mikrofono leidimą arba rašykite tekstu.";
  }
}

/** Jei lietuvių kalba nepalaikoma, bandome įrenginio kalbą (jei ji kita). Kitaip grąžina null. */
export function fallbackLang(tried: string, deviceLang: string | undefined | null): string | null {
  const d = (deviceLang ?? "").trim();
  if (!d || d.toLowerCase() === tried.toLowerCase()) return null;
  return d;
}
