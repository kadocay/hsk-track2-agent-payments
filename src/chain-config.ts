/**
 * Ambil get_chain_config dari HSP MCP QA dan simpan ke docs/chain-config-qa.json.
 *
 * Data ini adalah SATU-SATUNYA sumber alamat token yang sah (aturan proyek:
 * alamat token TIDAK PERNAH di-hardcode). Jalankan HANYA setelah koneksi MCP
 * berhasil (lihat `npm run mcp:tools`).
 *
 * Penggunaan: npm run mcp:chain-config
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { HspMcpClient } from "./mcp-client.js";

async function main(): Promise<void> {
  const client = new HspMcpClient();
  console.log("Connecting to HSP MCP QA (explicit command)...");

  try {
    await client.connect();
    const config = await client.callTool("get_chain_config", {});
    console.log("get_chain_config (raw):");
    console.log(JSON.stringify(config, null, 2));

    const outPath = path.resolve(process.cwd(), "docs", "chain-config-qa.json");
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(
      outPath,
      JSON.stringify(
        { fetched_at_utc: new Date().toISOString(), config },
        null,
        2,
      ) + "\n",
      "utf-8",
    );
    console.log(`\nSaved to ${outPath}`);

    const record =
      config !== null && typeof config === "object" && !Array.isArray(config)
        ? (config as Record<string, unknown>)
        : null;
    const tokens = Array.isArray(record?.tokens) ? record.tokens : [];
    console.log(`\nTokens (${tokens.length}):`);
    for (const token of tokens) {
      const t = token as Record<string, unknown>;
      console.log(
        `  - ${String(t.coin ?? "?")} ${String(t.address ?? "?")} ` +
          `(decimals ${String(t.decimals ?? "?")}, ${String(t.payment_protocol ?? "?")})`,
      );
    }
  } finally {
    await client.close();
    console.log("MCP connection closed.");
  }
}

main().catch((error: unknown) => {
  console.error(`FAILED: ${String(error)}`);
  process.exit(1);
});
