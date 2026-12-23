import { defineMessages } from "@/lib/i18n/messages";

/**
 * The looks of a визитка (designer's kit Boks-Author-Card v152, 2026-12-23):
 * twenty-six cards, in the gallery's order. Only the id is stored
 * (`author_spaces.card_design`); the database accepts the same list
 * (`boks_card_designs()`, compared in `designs.test.ts`). The artwork's crop
 * is in `app/card-print.css`; everything the words need is here, because the
 * page and the link picture (`card-image.tsx`) print from the same numbers.
 *
 * Percentages are of the card's width (x) or height (y); sizes are percent of
 * the card's width (cqi).
 */
export type CardDesign = {
  id: string;
  /** The words stay between these heights, %. */
  bounds: readonly [top: number, bottom: number];
  /** The card's own colour, under the artwork while it loads. */
  stock: string;
  ink: string;
  /** Left edge %, width %, centre of the name and role %, largest name size. */
  block: readonly [left: number, width: number, centre: number, size: number];
  /** Where the address goes: left %, width %, centre %. Without it no address is printed. */
  url?: readonly [left: number, width: number, centre: number];
  /** The name's centre when the address does not fit. */
  solo?: number;
  center?: boolean;
  /** Prefer the whole name on one line. */
  wide?: boolean;
  /** The first of two lines is set in light italic. */
  italic?: boolean;
  role?: { ink?: string; size?: number; gap?: number; italic?: boolean; tracking?: number };
  addressInk?: string;
};

const quietItalic = { italic: true, size: 3.55, gap: 1.38 } as const;
const bookItalic = { italic: true, size: 3.55, gap: 1.35 } as const;

export const cardDesigns: readonly CardDesign[] = [
  { id: "classic", bounds: [8, 92], stock: "#fcf8ef", ink: "#292628", block: [6.55, 70, 36.45, 11.9], url: [6.55, 68, 85.7], solo: 39, role: { ink: "#564f46", size: 3.4, gap: 2.15 }, addressInk: "#514a42" },
  { id: "dance", bounds: [9, 83], stock: "#f6e4bf", ink: "#461823", center: true, block: [50, 44, 38, 8.4], url: [51, 42, 71.6], solo: 46, role: { ink: "#8c321b", size: 3.43 }, addressInk: "#55272a" },
  { id: "demon", bounds: [8, 66], stock: "#e2aba2", ink: "#251831", block: [6.45, 39.7, 36.3, 8.55], role: { ink: "#24192b", ...quietItalic, size: 3.62 } },
  { id: "wolf", bounds: [12, 73], stock: "#08130f", ink: "#fff2d8", block: [6.6, 39, 43, 8.6], role: { ink: "#f6dbb2" } },
  { id: "queen", bounds: [10, 88], stock: "#29252b", ink: "#fff2e4", block: [6.4, 41, 47.7, 8.95], role: { ink: "#edd0b1", italic: true, size: 3.62 } },
  { id: "blossom", bounds: [19, 73], stock: "#69b5bc", ink: "#072b36", center: true, wide: true, block: [20, 67, 46, 8], role: { italic: true, size: 3.7, gap: 1.28 } },
  { id: "swans", bounds: [32, 76], stock: "#abcdde", ink: "#112c48", center: true, wide: true, block: [7, 86, 53.3, 8.4], role: { ink: "#1b3554", ...quietItalic } },
  { id: "feather", bounds: [10, 88], stock: "#fffdf5", ink: "#151313", block: [7, 41.5, 40.2, 9.2], url: [7, 40, 77.7], solo: 48, role: { ink: "#262221", size: 3.06, tracking: 0.045 }, addressInk: "#4e4340" },
  { id: "sleep", bounds: [6, 44], stock: "#153342", ink: "#fff2d7", wide: true, block: [6.3, 70, 25.5, 7.95], role: { ink: "#ecd8af" } },
  { id: "carpet", bounds: [40.5, 77], stock: "#dbccc4", ink: "#302525", block: [5.6, 37.1, 58, 7.6], role: { ink: "#402d31", ...quietItalic } },
  { id: "red", bounds: [20, 52], stock: "#244571", ink: "#fff8e8", center: true, wide: true, block: [6, 88, 36.5, 9.25], role: { ink: "#fff8e8", size: 3.35, gap: 1.65, tracking: 0.01 } },
  { id: "pan", bounds: [25, 87], stock: "#1e1a21", ink: "#fbe7c5", center: true, block: [48.5, 47.5, 54, 8.8], role: { ink: "#e7c895", ...quietItalic } },
  { id: "letter", bounds: [9, 71], stock: "#dedbcb", ink: "#20334a", block: [6.35, 41, 38, 8.65], url: [6.35, 41, 64.5], solo: 42, role: { ink: "#393835" }, addressInk: "#22314a" },
  { id: "marine", bounds: [25, 69], stock: "#032759", ink: "#ecf7ff", italic: true, block: [5.7, 34, 47, 7.95], role: { ink: "#b5dcff" } },
  { id: "sirin", bounds: [17, 77], stock: "#271905", ink: "#fff1ce", center: true, block: [31.5, 37, 47.5, 8.25], role: { ink: "#f4d096", italic: true, size: 3.55 } },
  { id: "europa", bounds: [14, 75], stock: "#9abbd8", ink: "#1e2c44", center: true, block: [55.5, 39, 43, 8.2], role: { ink: "#172e4a" } },
  { id: "chase", bounds: [7, 52], stock: "#101928", ink: "#fff2cd", block: [6.2, 48, 29.7, 8.05], role: { ink: "#ffe3aa", italic: true, size: 3.55, gap: 1.3 } },
  { id: "buyan", bounds: [9, 88], stock: "#f8edd9", ink: "#252536", center: true, block: [39, 45.6, 41, 8.55], url: [40, 43.6, 77.5], solo: 49.5, role: { ink: "#953120", size: 3.4, gap: 1.85 }, addressInk: "#39313b" },
  { id: "guests", bounds: [29, 78], stock: "#243c76", ink: "#fff6dd", center: true, block: [46.5, 45, 53, 8.3], role: { ink: "#ffedcf" } },
  { id: "nocturne", bounds: [25, 73], stock: "#080a09", ink: "#f6f5de", center: true, wide: true, block: [7, 86, 47, 8.25], role: { ink: "#dae6c6" } },
  { id: "pastel", bounds: [11, 90], stock: "#112b32", ink: "#fff3de", block: [54, 40, 39.8, 8.7], url: [54, 40, 75.8], solo: 49, role: { ink: "#d0e8e7" }, addressInk: "#d0e8e7" },
  { id: "pond", bounds: [11, 54], stock: "#c6ceb2", ink: "#122e30", block: [7, 42, 33.3, 8.35], role: { ink: "#253333", ...bookItalic } },
  { id: "stride", bounds: [11, 68], stock: "#f5cfca", ink: "#431f33", center: true, block: [48, 47, 42, 8.65], role: { ink: "#522d3e", ...bookItalic } },
  { id: "foxes", bounds: [16, 74], stock: "#1e3032", ink: "#f8e3bf", block: [6.7, 35.5, 37.5, 8.55], url: [6.7, 37, 66], solo: 44, role: { ink: "#e8ceab" }, addressInk: "#e8ceab" },
  { id: "north", bounds: [13, 78], stock: "#101d48", ink: "#fff3dc", center: true, italic: true, block: [41, 52, 40, 9.15], url: [41, 52, 69], solo: 46.5, role: { ink: "#d0d7ec" }, addressInk: "#d0d7ec" },
  { id: "paris", bounds: [15, 66], stock: "#ead3b0", ink: "#32251c", block: [7.5, 52.5, 42, 8.55], role: { ink: "#49362c", ...bookItalic } },
];

export const defaultCardDesign = cardDesigns[0];

/** The design of this id, or null when there is no such one. */
export const knownCardDesign = (id: unknown): CardDesign | null => cardDesigns.find((design) => design.id === id) ?? null;

/** The design to draw: an unknown or withdrawn id is the classic card. */
export const cardDesignOf = (id: unknown): CardDesign => knownCardDesign(id) ?? defaultCardDesign;

/** The six the cabinet shows: the gallery's first, with the author's choice always among them. */
export function cabinetCardDesigns(selected: CardDesign): readonly CardDesign[] {
  const first = cardDesigns.slice(0, 6);
  return first.includes(selected) ? first : [selected, ...first.slice(0, 5)];
}

/** The next or previous design, round the gallery. */
export const neighbourDesign = (design: CardDesign, step: number) =>
  cardDesigns[(cardDesigns.indexOf(design) + step + cardDesigns.length) % cardDesigns.length];

/** The pictures a design is drawn from, artwork first. */
export function designPictures(design: CardDesign, small: boolean): string[] {
  const art = (id: string) => `/card/art/${small ? "thumbs/" : ""}${id}.webp`;
  if (design.id === "demon") return [art("demon"), art("sunset")];
  if (design.id === "buyan") return [art("buyan"), "/card/art/buyan-paper.webp"];
  return [art(design.id)];
}

export const cardDesignNames = defineMessages<Record<string, string>>(
  {
    classic: "Classic", queen: "The Swan Princess", blossom: "Almond Blossom", swans: "In the Blue Expanse", feather: "The Peacock Skirt",
    sleep: "The Sleeping Gypsy", carpet: "The Flying Carpet", red: "Red Cavalry", pan: "Pan", letter: "The Letter", marine: "Cyanotype",
    sirin: "Sirin and Alkonost", europa: "The Abduction of Europa", dance: "Dance of Fire", chase: "The Bronze Horseman", demon: "Demon",
    buyan: "Buyan Island", guests: "Guests from Overseas", nocturne: "Moonlit Night", wolf: "The Grey Wolf", pastel: "In the Wings",
    pond: "Frog March", stride: "The Walking Hut", north: "North", foxes: "Foxfires", paris: "Above Paris",
  },
  {
    ru: {
      classic: "Классическая", queen: "Царевна-Лебедь", blossom: "Цветущий миндаль", swans: "В голубом просторе", feather: "Павлинья юбка",
      sleep: "Спящая цыганка", carpet: "Ковёр-самолёт", red: "Красная конница", pan: "Пан", letter: "Письмо", marine: "Цианотипия",
      sirin: "Сирин и Алконост", europa: "Похищение Европы", dance: "Огненный танец", chase: "Медный всадник", demon: "Демон",
      buyan: "Остров Буян", guests: "Заморские гости", nocturne: "Лунная ночь", wolf: "Серый Волк", pastel: "Перед выходом",
      pond: "Лягушачий марш", stride: "На курьих ножках", north: "Север", foxes: "Лисьи огни", paris: "Над Парижем",
    },
  }
);
