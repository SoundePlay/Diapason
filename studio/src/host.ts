import { isIP } from "node:net";

export function trustedHost(host = "") {
  const name = host.replace(/:\d+$/, "").replace(/^\[|\]$/g, "");
  return name === "localhost" || isIP(name) > 0;
}
