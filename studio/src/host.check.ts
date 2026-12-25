import assert from "node:assert/strict";
import { trustedHost } from "./host";

for (const host of ["localhost:8080", "127.0.0.1:8080", "192.168.1.20:8080", "[::1]:8080"]) assert.equal(trustedHost(host), true, host);
for (const host of ["evil.example:8080", "localhost.evil.example", "", undefined]) assert.equal(trustedHost(host), false, String(host));
console.log("host.check ok");
