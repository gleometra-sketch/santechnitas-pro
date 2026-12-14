/**
 * Boto komandų sąrašas, rodomas puslapyje Valdymas → Telegram. Testas (tests/unit/telegramCommands.test.ts)
 * tikrina, kad kiekviena čia išvardinta komanda tikrai apdorojama webhook.ts, kad sąrašas nepasentų.
 */
export type CommandGroup = { title: string; note?: string; commands: { cmd: string; text: string }[] };

export const COMMAND_GROUPS: CommandGroup[] = [
  {
    title: "Vadovui: apžvalga",
    note: "Tik savininkui ir administratoriui.",
    commands: [
      { cmd: "/siandien", text: "kas dirba dabar, šiandienos darbai, laukiančios sąmatos ir sutartys, automobilių terminai" },
      { cmd: "/samatos", text: "sąmatų santrauka: laukia kliento, patvirtintos, atmestos" },
      { cmd: "/sutartys", text: "sutarčių santrauka" },
      { cmd: "/medziagos", text: "ką reikia nupirkti, su mygtuku „✅ nupirkta“" },
      { cmd: "/islaidos", text: "automobilių išlaidos mėnesiui ir metams (pvz. /islaidos 2026-11)" },
    ],
  },
  {
    title: "Sąmatos ir sutartys",
    note: "Tik savininkui ir administratoriui.",
    commands: [
      { cmd: "/samata", text: "sąmatų sąrašas: išsiųsti klientui (SMS, WhatsApp, nuoroda), atšaukti" },
      { cmd: "/sutartis", text: "tas pats sutartims" },
    ],
  },
  {
    title: "Automobiliai",
    note: "Tik savininkui ir administratoriui.",
    commands: [
      { cmd: "/auto", text: "automobilių sąrašas ir kortelės: rida, remontas, tepalai, terminai, istorija" },
      { cmd: "/km", text: "atnaujinti ridą: /km ABC123 154300" },
      { cmd: "/remontas", text: "įrašyti išlaidą: /remontas ABC123 85 Stabdžių kaladėlės" },
      { cmd: "/ta", text: "techninės apžiūros data: /ta ABC123 2027-05-14" },
      { cmd: "/tepalai", text: "tepalai pakeisti dabar: /tepalai ABC123" },
      { cmd: "/atsaukti", text: "nutraukti pradėtą įvedimą" },
    ],
  },
  {
    title: "Pranešimai ir paskyra",
    commands: [
      { cmd: "/pranesimai", text: "parodo, kurias kategorijas gaunate" },
      { cmd: "/isjungti", text: "nebegauti kategorijos: /isjungti automobiliai" },
      { cmd: "/ijungti", text: "vėl gauti kategoriją: /ijungti automobiliai" },
      { cmd: "/pagalba", text: "komandų sąrašas Telegram'e" },
      { cmd: "/atsijungti", text: "atjungti šį pokalbį" },
    ],
  },
];

export const ALL_COMMANDS = COMMAND_GROUPS.flatMap((g) => g.commands.map((c) => c.cmd.slice(1)));
