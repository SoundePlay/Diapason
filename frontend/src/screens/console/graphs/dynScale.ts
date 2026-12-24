import { clamp } from "../format";

export const DYN_MIN = -60;
export const dynFrac = (d: number) => clamp((d - DYN_MIN) / -DYN_MIN, 0, 1);
