/**
 * Daftar tool HSP MCP QA — perintah cek EKSPLISIT.
 *
 * Menghubungkan ke server MCP, mencetak nama + deskripsi + inputSchema tiap tool,
 * lalu memeriksa semua tool yang dibutuhkan alur demo tersedia
 * (termasuk finalize_payment — wajib ada sebelum langkah sign/send).
 *
 * Jalankan HANYA setelah HSP mengonfirmasi allowlist.
 * Penggunaan: npm run mcp:tools
 */

import { HspMcpClient, REQUIRED_TOOLS } from "./mcp-client.js";

async function main(): Promise<void> {
  const client = new HspMcpClient();
  console.log("Connecting to HSP MCP QA (explicit command)...");

  try {
    await client.connect();
    const details = await client.listToolDetails();
    console.log(`Tools available (${details.length}):`);
    for (const tool of details) {
      console.log(`\n  - ${tool.name}`);
      if (tool.description) console.log(`    ${tool.description}`);
      console.log(
        `    inputSchema: ${JSON.stringify(tool.inputSchema, null, 2).replace(/\n/g, "\n    ")}`,
      );
    }

    console.log("\nRequired-tools check:");
    try {
      await client.requireTools();
      console.log(
        `  OK — all required tools are available: ${REQUIRED_TOOLS.join(", ")}`,
      );
    } catch (error) {
      console.log(`  FAILED — ${String(error)}`);
      process.exitCode = 1;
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
