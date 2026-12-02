/**
 * Konfigurasi proyek Track 2 — Agent Payments (HSP MCP QA).
 *
 * Sumber nilai:
 * - MCP endpoint + server key: Agentic Payment Guide (DoraHacks), rev 2026-10-30.
 * - Chain ID HSK 133 (testnet) / 177 (mainnet): dokumentasi HSP.
 * - Merchant name, pay_to, payer: dari .env (BUKAN rahasia — alamat publik).
 *
 * TIDAK ADA alamat kontrak token di file ini. Alamat token SELALU diambil
 * dari tool `get_chain_config` saat runtime (lihat src/mcp-client.ts).
 * TIDAK ADA private key / seed / secret di file ini.
 */

import * as fs from "node:fs";
import * as path from "node:path";

/**
 * Muat file .env (bila ada) ke process.env — implementasi minimal tanpa
 * dependensi, supaya `npm run demo` langsung membaca konfigurasi lokal.
 * Nilai yang sudah ada di environment TIDAK ditimpa. Baris komentar (#)
 * dan baris kosong dilewati. Nilai boleh memakai tanda kutip.
 */
function loadEnvFile(): void {
  const envPath = path.resolve(process.cwd(), ".env");
  let content: string;
  try {
    content = fs.readFileSync(envPath, "utf-8");
  } catch {
    return; // Tidak ada .env — pakai default / environment saja.
  }
  for (const rawLine of content.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadEnvFile();

export const HSP_MCP_URL =
  process.env.HSP_MCP_URL ?? "https://mcp-qa.hashkeymerchant.com/";

export const HSP_MCP_SERVER_KEY =
  process.env.HSP_MCP_SERVER_KEY ?? "hsp-agentic-payment";

export const HSP_HEALTH_URL = new URL("/health", HSP_MCP_URL).toString();

/** Chain ID HSK Chain testnet (dokumentasi HSP). */
export const HSK_TESTNET_CHAIN_ID = Number(
  process.env.HSK_CHAIN_ID_TESTNET ?? 133,
);

/** Chain ID HSK Chain mainnet (dokumentasi HSP). */
export const HSK_MAINNET_CHAIN_ID = Number(
  process.env.HSK_CHAIN_ID_MAINNET ?? 177,
);

/** Nama pelaporan tim — HARUS sama persis di semua order (aturan create_order). */
export const MERCHANT_NAME = process.env.MERCHANT_NAME ?? "kadocay";

/** Alamat EVM penerima pembayaran (42 karakter, awalan 0x). */
export const PAY_TO_ADDRESS = process.env.PAY_TO_ADDRESS ?? "";

/** Alamat EVM wallet payer (hanya identitas — penandatanganan manual di wallet). */
export const PAYER_ADDRESS = process.env.PAYER_ADDRESS ?? "";

/** URL RPC publik HSK Chain testnet (opsional — untuk cek saldo payer). */
export const HSK_TESTNET_RPC_URL = process.env.HSK_TESTNET_RPC_URL ?? "";

/** Network demo (dari get_chain_config live). Default hashkey-testnet;
 *  untuk Sepolia isi DEMO_NETWORK_NAME=sepolia + DEMO_CHAIN_ID=11155111.
 *  Alasan: USDC testnet HSK tidak ada faucet-nya; jalur resmi HSP adalah
 *  USDC Sepolia via faucet Circle (grup Telegram, 2 Des 2026). */
export const DEMO_NETWORK_NAME = process.env.DEMO_NETWORK_NAME ?? "hashkey-testnet";
export const DEMO_CHAIN_ID = Number(process.env.DEMO_CHAIN_ID ?? 133);
export const DEMO_TOKEN_SYMBOL = process.env.DEMO_TOKEN_SYMBOL ?? "USDC";

/** URL RPC untuk cek saldo token payer on-chain (opsional).
 *  Default: HSK_TESTNET_RPC_URL; untuk Sepolia isi PAYER_BALANCE_RPC_URL. */
export const PAYER_BALANCE_RPC_URL =
  process.env.PAYER_BALANCE_RPC_URL ?? HSK_TESTNET_RPC_URL ?? "";

/** Jumlah demo dalam USD (amount.currency HARUS "USD"). */
export const DEMO_AMOUNT_USD = process.env.DEMO_AMOUNT_USD ?? "1";

/** IP yang sudah di-allowlist HSP (VPS 85.190.110.42, row 51 sheet, dicek ✅ 2 Des 2026 19:20 WIB). */
export const ALLOWLISTED_IPS = ["85.190.110.42"] as const;

/** IP yang diminta allowlist-nya ke HSP (via grup Telegram, 29 Nov 2026 21:54 WIB; pindah ke VPS 1 Des 2026). */
export const ALLOWLISTED_IP = "85.190.110.42";

/** Apakah allowlist sudah dikonfirmasi HSP (diisi manual setelah ada konfirmasi). */
export const ALLOWLIST_CONFIRMED =
  process.env.ALLOWLIST_CONFIRMED === "true";

/** Validasi alamat EVM: 42 karakter, awalan 0x, heksadesimal. */
export function isValidEvmAddress(address: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(address);
}

/** Validasi konfigurasi sebelum mode live berjalan. Mengembalikan daftar masalah. */
export function validateLiveConfig(): string[] {
  const problems: string[] = [];
  if (!MERCHANT_NAME.trim()) {
    problems.push("MERCHANT_NAME is empty — set it in .env (team reporting name).");
  }
  if (!isValidEvmAddress(PAY_TO_ADDRESS)) {
    problems.push(
      "PAY_TO_ADDRESS is invalid — set a 42-character EVM address (0x...) in .env.",
    );
  }
  if (!isValidEvmAddress(PAYER_ADDRESS)) {
    problems.push(
      "PAYER_ADDRESS is invalid — set the payer wallet's EVM address in .env.",
    );
  }
  if (!ALLOWLIST_CONFIRMED) {
    problems.push(
      "ALLOWLIST_CONFIRMED is not 'true' — the HSP allowlist is not confirmed. " +
        "Do not run live mode before HSP confirms IP 85.190.110.42.",
    );
  }
  return problems;
}
