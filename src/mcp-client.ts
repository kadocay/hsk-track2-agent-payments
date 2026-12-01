/**
 * Klien MCP untuk HSP QA (Streamable HTTP).
 *
 * PENTING — ATURAN KONEKSI:
 * - Modul ini TIDAK pernah konek otomatis saat di-import.
 * - Koneksi hanya terjadi bila `connect()` dipanggil secara eksplisit oleh
 *   perintah CLI (npm run mcp:tools / npm run demo tanpa --dry-run).
 * - Selama allowlist HSP belum dikonfirmasi, JANGAN panggil connect().
 *   Gunakan dulu `npm run check:allowlist` dan tunggu konfirmasi HSP.
 *
 * Autentikasi dikelola pusat oleh server HSP (Agentic Payment Guide):
 * peserta TIDAK mengonfigurasi App Key / App Secret.
 */

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { HSP_MCP_SERVER_KEY, HSP_MCP_URL } from "./config.js";

/** Tool yang dipakai alur demo — semuanya HARUS tersedia sebelum
 *  langkah sign/send dimulai (aturan dari Agentic Payment Guide). */
export const REQUIRED_TOOLS = [
  "get_chain_config",
  "create_order",
  "get_order",
  "prepare_payment",
  "finalize_payment",
  "submit_payment",
  "query_payment",
] as const;

export type ToolName = (typeof REQUIRED_TOOLS)[number];

/** Hasil pemanggilan tool: JSON yang berhasil di-parse, atau teks mentah. */
export type ToolResult = unknown;

/** Ambil teks dari blok content hasil callTool MCP. */
function extractText(result: unknown): string {
  if (result && typeof result === "object" && "content" in result) {
    const content = (result as { content?: unknown }).content;
    if (Array.isArray(content)) {
      return content
        .map((block) => {
          if (block && typeof block === "object" && "text" in block) {
            return String((block as { text: unknown }).text);
          }
          return JSON.stringify(block);
        })
        .join("\n");
    }
  }
  return typeof result === "string" ? result : JSON.stringify(result);
}

/** Parse teks hasil tool menjadi JSON bila memungkinkan; bila gagal, kembalikan teks. */
function parseToolText(text: string): ToolResult {
  const trimmed = text.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return trimmed;
  }
}

export class HspMcpClient {
  private client: Client | null = null;
  private connected = false;

  /** Koneksi eksplisit ke server MCP HSP QA. Panggil HANYA dari perintah CLI. */
  async connect(url: string = HSP_MCP_URL): Promise<void> {
    if (this.connected) return;
    const transport = new StreamableHTTPClientTransport(new URL(url));
    this.client = new Client(
      { name: HSP_MCP_SERVER_KEY, version: "0.1.0" },
      { capabilities: {} },
    );
    await this.client.connect(transport);
    this.connected = true;
  }

  /** Putuskan koneksi. Selalu dipanggil di akhir perintah CLI (finally). */
  async close(): Promise<void> {
    if (this.client) {
      await this.client.close();
    }
    this.client = null;
    this.connected = false;
  }

  isConnected(): boolean {
    return this.connected;
  }

  private requireConnected(): Client {
    if (!this.client || !this.connected) {
      throw new Error(
        "MCP belum terhubung. Panggil connect() dulu dari perintah CLI yang eksplisit.",
      );
    }
    return this.client;
  }

  /** Daftar nama tool yang disediakan server saat ini. */
  async listTools(): Promise<string[]> {
    const client = this.requireConnected();
    const result = await client.listTools();
    return result.tools.map((tool) => tool.name);
  }

  /** Daftar lengkap tool beserta deskripsi + inputSchema (untuk verifikasi
   *  bentuk argumen sebelum menyesuaikan merchant-agent.ts / payer-agent.ts). */
  async listToolDetails(): Promise<
    Array<{ name: string; description?: string; inputSchema: unknown }>
  > {
    const client = this.requireConnected();
    const result = await client.listTools();
    return result.tools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    }));
  }

  /** Pastikan semua tool yang dibutuhkan alur tersedia. Lempar error bila ada yang hilang. */
  async requireTools(): Promise<void> {
    const available = await this.listTools();
    const missing = REQUIRED_TOOLS.filter((name) => !available.includes(name));
    if (missing.length > 0) {
      throw new Error(
        `Tool HSP tidak lengkap — hilang: ${missing.join(", ")}. ` +
          `Tersedia: ${available.join(", ") || "(tidak ada)"}. ` +
          `Jangan lanjut ke langkah sign/send sebelum semua tool tersedia.`,
      );
    }
  }

  /** Panggil satu tool HSP dan kembalikan hasilnya (JSON bila bisa di-parse). */
  async callTool(name: ToolName, args: Record<string, unknown>): Promise<ToolResult> {
    const client = this.requireConnected();
    const result = await client.callTool({ name, arguments: args });
    if (
      result &&
      typeof result === "object" &&
      "isError" in result &&
      result.isError
    ) {
      throw new Error(`Tool ${name} mengembalikan error: ${extractText(result)}`);
    }
    return parseToolText(extractText(result));
  }
}
