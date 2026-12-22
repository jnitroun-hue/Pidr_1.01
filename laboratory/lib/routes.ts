export const steel = "Сталь после пескоструйной обработки";
export const bright = "Никель с блескообразующими добавками";
export const tin = "Олово-висмут";
export const anod = "Анодирование";
export const black = "Чёрный краситель";
export const dichromate = "Дихромат калия (калий двухромовокислый)";
export const finishes: Record<string, string[]> = {
  Никелирование: [steel, bright, steel + " + " + bright],
  [anod]: [black, dichromate, black + " + " + dichromate],
};
export const bases: Record<string, string[]> = {
  Никелирование: ["Сталь"],
  [tin]: ["Медь", "Латунь", "Никель"],
  [anod]: ["Алюминий", "Д16Т"],
};
