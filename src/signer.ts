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
      rl.question(`${question} (ketik "YA" untuk lanjut): `, resolve);
    });
    const normalized = answer.trim().toLowerCase();
    return normalized === "ya" || normalized === "y";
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
    console.log("=== TANDA TANGAN MANUAL (wallet payer) ===");
    console.log(`Jenis penandatanganan: ${payload.kind}`);
    console.log("Payload yang harus ditandatangani (salin persis ke wallet):");
    console.log("---");
    console.log(payload.data);
    console.log("---");
    console.log(
      "Buka wallet payer (mis. OKX Agentic Wallet), tanda tangani payload di atas,",
    );
    console.log("lalu tempel signature (hex, awalan 0x) di bawah ini.");
    const signature = (await askInput("Signature (0x...): ")).trim();
    if (!/^0x[0-9a-fA-F]+$/.test(signature)) {
      throw new Error(
        "Signature tidak valid — harus hex diawali 0x. Pembayaran DIBATALKAN, tidak ada yang dikirim.",
      );
    }
    if (signature.length !== 132) {
      console.log(
        `PERINGATAN: panjang signature ${signature.length} karakter (standar ECDSA 132). ` +
          `Lanjutkan hanya bila jenis signature ini memang yang diminta HSP (mis. EIP-3009/Permit2).`,
      );
      const ok = await askConfirm("Lanjutkan dengan signature ini?");
      if (!ok) {
        throw new Error("Dibatalkan pengguna — pembayaran tidak dikirim.");
      }
    }
    return signature;
  }
}
