import { Fields, num } from "./core";
export const formulas = [
  "S = abNk / 10⁴",
  "S = πN(dL + kd²/4) / 10⁴",
  "j = I / S",
  "I = jS",
  "h = 100 M I t η / (z F ρ S)",
  "t = h z F ρ S / (100 M I η)",
];
export const inputs = [
  "a b N k",
  "d L N k",
  "I S",
  "j S",
  "M I t efficiency z rho S",
  "h z rho S M I efficiency",
];
export const quantities: Fields = {
  a: "Длина, мм",
  b: "Ширина, мм",
  N: "Количество деталей",
  k: "Сторон или торцов",
  d: "Диаметр, мм",
  L: "Длина, мм",
  I: "Ток, А",
  S: "Площадь, дм²",
  j: "Плотность тока, А/дм²",
  M: "Молярная масса, г/моль",
  t: "Время, с",
  efficiency: "Выход по току, %",
  z: "Электронов на ион",
  rho: "Плотность, г/см³",
  h: "Толщина, мкм",
};
export function calc(i: number, d: Fields) {
  const values: Record<string, number> = {};
  for (const key of inputs[i].split(" ")) {
    const x = num(d[key]);
    if (
      !Number.isFinite(x) ||
      (x <= 0 && !(key === "k" && i === 1 && x === 0)) ||
      (["k", "N", "z"].includes(key) && !Number.isSafeInteger(x)) ||
      (key === "k" && x > 2) ||
      (key === "efficiency" && x > 100)
    )
      return "";
    values[key] = x;
  }
  const { a, b, N, k, L, I, S, j, M, t, efficiency, z, rho, h } = values,
    F = 96485.33212,
    eta = efficiency / 100;
  const v = [
    (a * b * N * k) / 1e4,
    (Math.PI * N * (values.d * L + (k * values.d ** 2) / 4)) / 1e4,
    I / S,
    j * S,
    (100 * M * I * t * eta) / (z * F * rho * S),
    (h * z * F * rho * S) / (100 * M * I * eta),
  ][i];
  return Number.isFinite(v) && v > 0
    ? v.toLocaleString("ru", { maximumSignificantDigits: 6 }) +
        " " +
        ["дм²", "дм²", "А/дм²", "А", "мкм", "с"][i]
    : "";
}
