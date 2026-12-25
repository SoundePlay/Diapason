import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { inWork } from "./files";

const file = () => inWork("claude.json");

export function readKey(): string | null {
  try {
    return (JSON.parse(readFileSync(file(), "utf8")) as { key: string }).key;
  } catch {
    return null;
  }
}

export const saveKey = (key: string) => writeFileSync(file(), JSON.stringify({ key }), { mode: 0o600 });

export const forgetKey = () => rmSync(file(), { force: true });
