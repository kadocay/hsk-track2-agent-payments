/**
 * Penandatanganan wallet payer.
 *
 * ATURAN KERAS:
 * - Repo ini TIDAK PERNAH membuat wallet dan TIDAK PERNAH menyimpan private key / seed.
 * - Penandatanganan dilakukan MANUAL oleh tim di wallet mereka sendiri
 *   (contoh dari panduan: OKX Agentic Wallet).
 * - `ManualSigner` hanya menampilkan payload yang harus ditandatangani dan
 *   membaca signature yang ditempel pengguna. Signature TIDAK disimpan ke file.
 * - Tidak ada langkah sign/send yang berjalan tanpa persetujuan eksplisit pengguna
 *   (prompt konfirmasi CLI — lihat src/demo.ts dan src/payer-agent.ts).
 */

import * as readline from "node:readline";
import type { SigningPayload } from "./types.js";

export interface PayerSigner {
  /** Alamat EVM wallet payer (identitas saja). */
  getAddress(): Promise<string>;
  /**
   * Minta pengguna menandatangani payload di wallet mereka dan mengembalikan
   * signature (hex 0x...). Implementasi ini TIDAK menandatangani sendiri.
   */
  signPayload(payload: SigningPayload): Promise<string>;
}

/** Prompt ya/tidak di terminal. Mengembalikan true hanya bila jawaban "ya"/"y". */
export async function askConfirm(question: string): Promise<boolean> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    const answer = await new Promise<string>((resolve) => {
      rl.question(`${question} (type "YES" to continue): `, resolve);
    });
    const normalized = answer.trim().toLowerCase();
    return normalized === "yes" || normalized === "y";
  } finally {
    rl.close();
  }
}

/** Baca satu baris teks dari terminal (untuk menempel signature). */
export async function askInput(prompt: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    return await new Promise<string>((resolve) => {
      rl.question(prompt, resolve);
    });
  } finally {
    rl.close();
  }
}

/**
 * Signer manual: pengguna menandatangani di wallet mereka sendiri
 * (mis. OKX Agentic Wallet) lalu menempel signature ke terminal.
 */
export class ManualSigner implements PayerSigner {
  constructor(private readonly address: string) {}

  async getAddress(): Promise<string> {
    return this.address;
  }

  async signPayload(payload: SigningPayload): Promise<string> {
    console.log("");
    console.log("=== MANUAL SIGNING (payer wallet) ===");
    console.log(`Signing type: ${payload.kind}`);
    console.log("Payload to sign (copy exactly into your wallet):");
    console.log("---");
    console.log(payload.data);
    console.log("---");
    console.log(
      "Open the payer wallet (e.g. OKX Agentic Wallet) and sign the payload above,",
    );
    console.log("then paste the signature (hex, 0x-prefixed) below.");
    const signature = (await askInput("Signature (0x...): ")).trim();
    if (!/^0x[0-9a-fA-F]+$/.test(signature)) {
      throw new Error(
        "Invalid signature — must be 0x-prefixed hex. Payment CANCELLED, nothing was sent.",
      );
    }
    if (signature.length !== 132) {
      console.log(
        `WARNING: signature length is ${signature.length} characters (ECDSA standard is 132). ` +
          `Continue only if this signature type is really what HSP asked for (e.g. EIP-3009/Permit2).`,
      );
      const ok = await askConfirm("Continue with this signature?");
      if (!ok) {
        throw new Error("Cancelled by user — payment not sent.");
      }
    }
    return signature;
  }
}
