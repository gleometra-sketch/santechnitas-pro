/**
 * VIENINTELĖ VIETA statybinių, santechnikos, elektros, šildymo, apdailos ir valymo medžiagų žodynui.
 * Naudojama balso atpažinimui (užuominos „Whisper“ / ElevenLabs) ir atpažinto teksto taisymui (correct.ts).
 * Naują žodį tiesiog pridėkite į atitinkamą sąrašą (vardininko linksnis, mažosiomis, kaip kalbama).
 * Santrumpas (PVC, PP-R, LED) rašykite taip, kaip jos rašomos tekste.
 */
export type VocabGroup = { id: string; label: string; terms: string[] };

export const VOCAB: VocabGroup[] = [
  {
    id: "santechnika",
    label: "Santechnika",
    terms: [
      "vamzdis", "vamzdžiai", "polipropileno vamzdis", "PP-R vamzdis", "varinis vamzdis", "plastikinis vamzdis",
      "metalo plastiko vamzdis", "PEX vamzdis", "PE vamzdis", "lanksti žarna", "žarnelė", "alkūnė", "trišakis",
      "mova", "perėjimo mova", "redukcija", "jungtis", "atvamzdis", "sriegis", "išorinis sriegis", "vidinis sriegis",
      "ventilis", "rutulinis ventilis", "kampinis ventilis", "atbulinis vožtuvas", "vožtuvas", "kranas",
      "maišytuvas", "termostatinis vožtuvas", "balansinis vožtuvas", "saugos vožtuvas", "oro nuleidimo vožtuvas",
      "filtras", "magnetinis filtras", "slėgio reguliatorius", "manometras", "vandens skaitiklis",
      "vandens šildytuvas", "boileris", "siurblys", "cirkuliacinis siurblys", "hidroforas", "plėtimosi indas",
      "kolektorius", "šilumos izoliacija", "izoliacinis vamzdis", "santechninė juosta", "pakulos",
      "santechninis siūlas", "sanitarinis silikonas", "tarpinė", "užmovinė veržlė", "vamzdžio laikiklis",
      "vamzdžio spaustukas", "dušo komplektas", "dušo kabina", "vonia", "klozetas", "unitazas",
      "nuleidimo mechanizmas", "praustuvas", "kriauklė", "sifonas", "plovimo mašinos sklendė", "plienas", "vandens filtras",
    ],
  },
  {
    id: "sildymas",
    label: "Šildymas ir vėdinimas",
    terms: [
      "katilas", "dujinis katilas", "kietojo kuro katilas", "granulinis katilas", "elektrinis katilas",
      "kondensacinis katilas", "radiatorius", "plokštelinis radiatorius", "radiatoriaus laikiklis",
      "radiatoriaus termostatas", "termostatinė galvutė", "grindų šildymas", "grindinio šildymo kolektorius",
      "šildymo kabelis", "šildymo kilimėlis", "kamino sistema", "dūmtraukis", "dūmtraukio vamzdis",
      "akumuliacinė talpa", "šilumokaitis", "šilumos siurblys", "oro kondicionierius", "rekuperatorius",
      "ventiliatorius", "ventiliacijos vamzdis", "ventiliacijos grotelės", "kambario termostatas",
    ],
  },
  {
    id: "kanalizacija",
    label: "Kanalizacija ir drenažas",
    terms: [
      "kanalizacijos vamzdis", "PVC vamzdis", "PVC alkūnė", "PVC trišakis", "PVC mova", "revizija",
      "kanalizacijos šulinys", "šulinio žiedas", "šulinio dangtis", "lietaus nuvedimas", "latakas", "lietvamzdis",
      "drenažinis vamzdis", "drenažas", "geotekstilė", "riebalų gaudyklė", "septikas", "valymo įrenginys",
      "nuotekų siurblys", "grindų trapas", "trapas",
    ],
  },
  {
    id: "elektra",
    label: "Elektra",
    terms: [
      "laidas", "kabelis", "NYM kabelis", "lizdas", "rozetė", "jungiklis", "instaliacinė dėžutė", "paskirstymo dėžė",
      "automatinis jungiklis", "automatas", "diferencialinis automatinis jungiklis", "saugiklis", "elektros skydas",
      "kontaktorius", "relė", "laikmatis", "apsauga nuo viršįtampių", "įžeminimo strypas", "įžeminimas",
      "gofruotas vamzdis", "kabelių kanalas", "kabelių sąvaržos", "gnybtas", "gnybtų juosta", "izoliacinė juosta",
      "termosutraukiamas vamzdelis", "šviestuvas", "lemputė", "LED lemputė", "prožektorius", "judesio jutiklis",
      "transformatorius", "ilgintuvas", "elektros skaitiklis", "elektros kabelis", "interneto kabelis",
    ],
  },
  {
    id: "statyba",
    label: "Statybinės medžiagos",
    terms: [
      "cementas", "smėlis", "žvyras", "skalda", "betonas", "skiedinys", "mūro skiedinys", "tinkas", "gipsas",
      "gruntas", "hidroizoliacija", "plyta", "blokelis", "armatūra", "armavimo tinklelis", "statybinė plėvelė",
      "garo izoliacija", "akmens vilna", "stiklo vilna", "putų polistirolas", "poliuretano putos", "montažinės putos",
      "gipskartonis", "gipso kartono plokštė", "OSB plokštė", "faneros lakštas", "mediena", "lenta", "sija",
      "brusas", "čerpės", "dengimo skarda", "stogo plėvelė", "stogo danga", "karkasas", "profilis", "kampinis profilis",
    ],
  },
  {
    id: "apdaila",
    label: "Apdaila",
    terms: [
      "dažai", "emulsiniai dažai", "lakas", "glaistas", "šlifavimo popierius", "dažymo juosta", "voliukas", "teptukas",
      "plytelės", "keraminės plytelės", "plytelių klijai", "siūlių glaistas", "sandariklis", "laminatas", "parketas",
      "grindjuostė", "tapetai", "tapetų klijai", "durys", "langas", "palangė", "apdailos juostelė", "pagrindas",
    ],
  },
  {
    id: "tvirtinimas",
    label: "Tvirtinimo detalės ir priemonės",
    terms: [
      "varžtas", "medvaržtis", "savisriegis varžtas", "kaištis", "plastikinis kaištis", "smeigė", "vinis", "veržlė",
      "poveržlė", "ankeris", "kronšteinas", "kampuotis", "laikiklis", "kabliukas", "sąvarža", "montažiniai klijai",
      "silikonas", "lipni juosta", "grąžtas", "pjovimo diskas", "šlifavimo diskas", "pjūklelis",
    ],
  },
  {
    id: "valymas",
    label: "Valymo priemonės",
    terms: [
      "valiklis", "universalus valiklis", "stiklų valiklis", "dezinfekcinė priemonė", "plovimo priemonė", "šluostė",
      "mikropluošto šluostė", "kibiras", "šluota", "grindų plovimo šluostė", "šepetys", "kempinė", "šiukšlių maišai",
      "pirštinės", "tualetinis popierius", "popieriniai rankšluosčiai", "skystas muilas", "kilimų valiklis",
    ],
  },
  {
    id: "vienetai",
    label: "Vienetai ir matai",
    terms: [
      "vienetas", "metras", "kilogramas", "litras", "kvadratinis metras", "kubinis metras", "komplektas", "pakuotė",
      "maišas", "ritinys", "dėžė", "lakštas", "paletė", "milimetras", "centimetras", "colis",
    ],
  },
];

const uniq = (a: string[]) => Array.from(new Set(a));

/** Visi žodžiai (be pasikartojimų). */
export const ALL_TERMS: string[] = uniq(VOCAB.flatMap((g) => g.terms));

/** Dažniausi žodžiai balso atpažinimo užuominai (trumpas sąrašas: „Whisper“ užuominos ilgis ribotas). */
export const PROMPT_CORE: string[] = [
  "vamzdis", "mova", "alkūnė", "trišakis", "rutulinis ventilis", "maišytuvas", "radiatorius", "termostatinis vožtuvas",
  "cirkuliacinis siurblys", "plėtimosi indas", "dujinis katilas", "kabelis", "rozetė", "jungiklis",
  "automatinis jungiklis", "cementas", "glaistas", "gipskartonis", "plytelių klijai", "medvaržtis", "kaištis",
  "montažinės putos", "šilumos izoliacija", "sanitarinis silikonas", "PVC", "PP-R", "milimetrai", "metrai", "vienetai",
];

/** Užuomina „Whisper“ (initial_prompt): natūralus sakinys su svarbiausiais žodžiais. */
export function promptText(): string {
  return `Statybos, santechnikos ir elektros darbų medžiagos: ${PROMPT_CORE.join(", ")}.`;
}

const FOLD: Record<string, string> = { ą: "a", č: "c", ę: "e", ė: "e", į: "i", š: "s", ų: "u", ū: "u", ž: "z" };
/** Mažosios raidės be lietuviškų diakritikų (ilgis nesikeičia). */
export const fold = (s: string) => s.toLowerCase().replace(/[ąčęėįšųūž]/g, (c) => FOLD[c] ?? c);

/** Siūlymai pagal įvestą pradžią ar dalį (automatiniam užbaigimui). */
export function suggestTerms(query: string, limit = 8): string[] {
  const q = fold(query.trim());
  if (q.length < 2) return [];
  const starts: string[] = [];
  const inside: string[] = [];
  for (const t of ALL_TERMS) {
    const f = fold(t);
    if (f.startsWith(q)) starts.push(t);
    else if (f.includes(q)) inside.push(t);
  }
  return [...starts, ...inside].slice(0, limit);
}
