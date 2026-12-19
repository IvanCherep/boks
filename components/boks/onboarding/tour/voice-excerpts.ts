import { tourMedia } from "@/lib/boks/onboarding/tour-media";

// The celesta and the camera start together. The readings
// enter after the pickup, so all cues include the same offset.
const pickup = 1.75;
export const passageSeconds = 23.75 + pickup;
export const records = [
  {
    name: "Дмитрий Воденников",
    title: "Снегурочка",
    start: 0,
    change: pickup + 4.65,
    handle: "vodennikov",
    face: tourMedia("vodennikov.webp"),
    image: tourMedia("snow.jpg"),
    slug: "snegurochka-vodennikov",
  },
  {
    name: "Алексей Прохоров",
    title: "деревня",
    start: 557 / 60 + pickup,
    change: pickup + 13.23,
    handle: "prokhorov",
    face: tourMedia("prokhorov.webp"),
    image: tourMedia("river.jpg"),
    slug: "derevnya-prokhorov",
  },
  {
    name: "Роман Сорокин",
    title: "Человек не только планетарен…",
    start: 1036 / 60 + pickup,
    change: pickup + 20.42,
    handle: "sorokin",
    face: tourMedia("sorokin.webp"),
    image: tourMedia("sky.jpg"),
    slug: "chelovek-ne-tolko-planetaren-sorokin",
  },
];
export function at(seconds: number) {
  return seconds < records[1].start ? 0 : seconds < records[2].start ? 1 : 2;
}
