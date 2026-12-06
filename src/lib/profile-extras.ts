/** Pronouns a member can show on the profile ("" hides them). */
export const PRONOUNS = ["ela/dela", "ele/dele", "elu/delu", "ela/elu", "ele/elu", "qualquer pronome", "pergunte"] as const;

/** A profile shows at most this many flags. */
export const MAX_FLAGS = 3;

type Stripe = readonly [color: string, weight?: number];

/** Pride flags are drawn as stripes, so they look the same on every device. */
export const PRIDE_FLAGS: { id: string; label: string; stripes: readonly Stripe[]; hoistTriangle?: string }[] = [
  { id: "pride:arco-iris", label: "Arco-íris (LGBTQIA+)", stripes: [["#E40303"], ["#FF8C00"], ["#FFED00"], ["#008026"], ["#004DFF"], ["#750787"]] },
  { id: "pride:trans", label: "Trans", stripes: [["#5BCEFA"], ["#F5A9B8"], ["#FFFFFF"], ["#F5A9B8"], ["#5BCEFA"]] },
  { id: "pride:bi", label: "Bissexual", stripes: [["#D60270", 2], ["#9B4F96", 1], ["#0038A8", 2]] },
  { id: "pride:pan", label: "Pansexual", stripes: [["#FF218C"], ["#FFD800"], ["#21B1FF"]] },
  { id: "pride:lesbica", label: "Lésbica", stripes: [["#D52D00"], ["#FF9A56"], ["#FFFFFF"], ["#D362A4"], ["#A30262"]] },
  { id: "pride:gay", label: "Gay", stripes: [["#078D70"], ["#98E8C1"], ["#FFFFFF"], ["#7BADE2"], ["#3D1A78"]] },
  { id: "pride:nao-binario", label: "Não-binário", stripes: [["#FCF434"], ["#FFFFFF"], ["#9C59D1"], ["#2C2C2C"]] },
  { id: "pride:genero-fluido", label: "Gênero-fluido", stripes: [["#FF75A2"], ["#FFFFFF"], ["#BE18D6"], ["#000000"], ["#333EBD"]] },
  { id: "pride:queer", label: "Queer", stripes: [["#B57EDC"], ["#FFFFFF"], ["#4A8123"]] },
  { id: "pride:assexual", label: "Assexual", stripes: [["#000000"], ["#A3A3A3"], ["#FFFFFF"], ["#800080"]] },
  {
    id: "pride:demissexual",
    label: "Demissexual",
    stripes: [["#FFFFFF", 5], ["#6E0070", 2], ["#D2D2D2", 5]],
    hoistTriangle: "#000000",
  },
  { id: "pride:arromantico", label: "Arromântico", stripes: [["#3DA542"], ["#A7D379"], ["#FFFFFF"], ["#A9A9A9"], ["#000000"]] },
  { id: "pride:agenero", label: "Agênero", stripes: [["#000000"], ["#B9B9B9"], ["#FFFFFF"], ["#B8F483"], ["#FFFFFF"], ["#B9B9B9"], ["#000000"]] },
];

const COUNTRY_CODES =
  "AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW".split(
    " ",
  );

const isCountry = (id: string) => COUNTRY_CODES.includes(id);

/** The 26 Brazilian states and the Federal District. */
export const BR_STATES: { id: string; label: string }[] = [
  ["AC", "Acre"], ["AL", "Alagoas"], ["AP", "Amapá"], ["AM", "Amazonas"], ["BA", "Bahia"], ["CE", "Ceará"],
  ["DF", "Distrito Federal"], ["ES", "Espírito Santo"], ["GO", "Goiás"], ["MA", "Maranhão"], ["MT", "Mato Grosso"],
  ["MS", "Mato Grosso do Sul"], ["MG", "Minas Gerais"], ["PA", "Pará"], ["PB", "Paraíba"], ["PR", "Paraná"],
  ["PE", "Pernambuco"], ["PI", "Piauí"], ["RJ", "Rio de Janeiro"], ["RN", "Rio Grande do Norte"],
  ["RS", "Rio Grande do Sul"], ["RO", "Rondônia"], ["RR", "Roraima"], ["SC", "Santa Catarina"], ["SP", "São Paulo"],
  ["SE", "Sergipe"], ["TO", "Tocantins"],
].map(([uf, label]) => ({ id: `BR-${uf}`, label: label! }));

const stateOf = (id: string) => BR_STATES.find((s) => s.id === id);
// Pinned copy of the state flag pictures, so they never change under us.
const STATE_FLAGS = "https://cdn.jsdelivr.net/gh/bgeneto/bandeiras-br@64ae44061fc7ba65e101b8c7e51352e6b4cffe62/imagens";

function countryName(code: string): string {
  try {
    return new Intl.DisplayNames(["pt-BR"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Every country, sorted by its name in Portuguese. */
export function countries(): { id: string; label: string }[] {
  return COUNTRY_CODES.map((id) => ({ id, label: countryName(id) })).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}

/** Only flags the site knows how to draw are ever shown. */
export const isKnownFlag = (id: string) => isCountry(id) || !!stateOf(id) || PRIDE_FLAGS.some((f) => f.id === id);

export const flagLabel = (id: string) =>
  PRIDE_FLAGS.find((f) => f.id === id)?.label ?? stateOf(id)?.label ?? countryName(id);

/** Picture address of a country or Brazilian state flag. */
export function flagImageUrl(id: string): string | null {
  if (stateOf(id)) return `${STATE_FLAGS}/${id.slice(3)}.png`;
  return isCountry(id) ? `https://flagcdn.com/${id.toLowerCase()}.svg` : null;
}

/** CSS background that paints the stripes of a pride flag. */
export function prideBackground(id: string): string | null {
  const flag = PRIDE_FLAGS.find((f) => f.id === id);
  if (!flag) return null;
  const total = flag.stripes.reduce((sum, [, w]) => sum + (w ?? 1), 0);
  let at = 0;
  const stops = flag.stripes.map(([color, w]) => {
    const from = (at / total) * 100;
    at += w ?? 1;
    return `${color} ${from.toFixed(2)}% ${((at / total) * 100).toFixed(2)}%`;
  });
  const base = `linear-gradient(to bottom, ${stops.join(", ")})`;
  if (!flag.hoistTriangle) return base;
  // A triangle on the hoist side, drawn as two half-height diagonal layers.
  const c = flag.hoistTriangle;
  return [
    `linear-gradient(to bottom left, transparent 50%, ${c} 50%) 0 0 / 40% 50% no-repeat`,
    `linear-gradient(to top left, transparent 50%, ${c} 50%) 0 100% / 40% 50% no-repeat`,
    base,
  ].join(", ");
}

/** The list after clicking a flag: it leaves if it was there, enters only while there is room. */
export function toggleFlag(flags: readonly string[], id: string): string[] {
  if (flags.includes(id)) return flags.filter((f) => f !== id);
  if (flags.length >= MAX_FLAGS || !isKnownFlag(id)) return [...flags];
  return [...flags, id];
}
