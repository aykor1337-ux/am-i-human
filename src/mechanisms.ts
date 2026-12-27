// All coordinates are physical, independent of the reading direction.
import chapter from "../story/chapter1.json" with { type: "json" };
const clock = chapter.puzzles["grandfather-clock"];
export const skyline = clock.sky;
// The two stitched knots share a height. Only the reflection flips the rows.
export const reflection = skyline.map(row => 2 - (row < 0 ? skyline[0] : row));
export const emptyChart = () => skyline.map(() => -1);
export const matches = (values: readonly number[], target: readonly number[]) =>
  values.length === target.length && target.every((v, i) => values[i] === v);

export function validPositions(value: unknown, count: number, min: number, max: number): value is number[] {
  return Array.isArray(value) && value.length === count &&
    value.every(n => Number.isInteger(n) && n >= min && n <= max);
}

export const hour = (value: number) => ((value - 1) % 12 + 12) % 12 + 1;
const [day, month] = clock.date;
// The follower points to the month. The witness faces it across the dial.
export const alignment = [day, month, hour(month + 6)];
export const code = String(day) + month;
