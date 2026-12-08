#!/usr/bin/env node
// headersHelper for the "cavalry" MCP server in .mcp.json.
//
// Cavalry runs its own MCP server on localhost:6768. It knows a client by a
// 256-bit secret sent in X-Cavalry-MCP-Fingerprint. This prints the same
// headers Canva's Claude Desktop bridge sends, using the same secret file
// (~/.cavalry-mcp/fingerprint-claude-code), so Claude Code can talk to Cavalry
// directly with no Desktop extension to switch on.
//
// Cavalry still asks once per launch to allow the connection. That approval
// is Cavalry's own security check and can't be skipped from here.
import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const dir = join(homedir(), ".cavalry-mcp");
const file = join(dir, "fingerprint-claude-code");

let token = "";
try {
  token = readFileSync(file, "utf8").trim();
} catch {}

if (!/^[0-9a-f]{64}$/.test(token)) {
  token = randomBytes(32).toString("hex");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  writeFileSync(file, token, { mode: 0o600 });
}

process.stdout.write(
  JSON.stringify({
    "X-Cavalry-MCP-Fingerprint": token,
    "X-Cavalry-MCP-Client-Name": "claude-code",
    "X-Cavalry-MCP-Client-Version": "1.0.0",
  }),
);
