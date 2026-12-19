import { tourMedia } from "@/lib/boks/onboarding/tour-media";
import { records } from "./voice-excerpts";

// Keep the three voices from the excerpts at the centre of the opening group.
export const authors = [
  ...records,
  {
    name: "Ксения Аксёнова",
    handle: "aksenova",
    face: tourMedia("aksenova.webp"),
  },
  {
    name: "Юлия Малыгина",
    handle: "malygina",
    face: tourMedia("malygina.webp"),
  },
  {
    name: "Ксения Август",
    handle: "avgust",
    face: tourMedia("avgust.webp"),
  },
  {
    name: "Никита Гофман",
    handle: "gofman",
    face: tourMedia("gofman.webp"),
  },
  {
    name: "Дарья Мальо-Субботина",
    handle: "malyo_subbotina",
    face: tourMedia("malyo-subbotina.webp"),
  },
  {
    name: "Евгений Демидов",
    handle: "demidov",
    face: tourMedia("demidov.webp"),
  },
  { name: "Екатерина Кудакова", handle: "kudakova", face: tourMedia("kudakova.webp") },
  { name: "Константин Комаров", handle: "komarov", face: tourMedia("komarov.webp") },
  { name: "Константин Хабазня", handle: "khabaznya", face: tourMedia("khabaznya.webp") },
  { name: "Сергей Кубрин", handle: "kubrin", face: tourMedia("kubrin.webp") },
] as const;

// One step follows the nearest neighbours in the portrait layout. Every
// portrait visits the foreground once before the first one returns.
const route = [0, 1, 8, 6, 4, 12, 10, 9, 11, 3, 5, 7, 2];
export const nextPlace = route.map((_, i) => route[(route.indexOf(i) + 1) % route.length]);
