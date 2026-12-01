/**
 * Payer-agent: membayar order lewat HSP MCP QA.
 *
 * ALUR (Agentic Payment Guide):
 *   get_order -> prepare_payment -> CEK SALDO -> finalize_payment
 *   -> TANDA TANGAN (manual, wallet payer) -> submit_payment
 *   -> query_payment sampai SUCCESS / FAILED.
 *
 * ATURAN KEAMANAN (tidak bisa ditawar):
 * 1. JANGAN tanda tangan bila saldo payer < token_total_raw (dari prepare_payment).
 *    Saldo dicek on-chain bila HSK_TESTNET_RPC_URL diisi; bila tidak diisi,
 *    saldo HARUS dikonfirmasi manual lewat prompt CLI.
 * 2. SEMUA langkah sign/send HARUS mendapat persetujuan eksplisit pengguna
 *    (prompt "YA") — tanpa itu, fungsi ini berhenti dan TIDAK mengirim apa pun.
 * 3. Token yang dibayar HARUS token pada alamat kontrak persis dari prepare_payment.
 *    Token lain dengan simbol sama tidak boleh dipakai.
 * 4. Kode ini TIDAK PERNAH membuat wallet dan TIDAK PERNAH memegang private key.
 *    Penandatanganan dilakukan pengguna di wallet mereka (lihat src/signer.ts).
 */

import { ethers } from "ethers";
import type { HspMcpClient } from "./mcp-client.js";
import { HSK_TESTNET_RPC_URL } from "./config.js";
import { askConfirm, type PayerSigner } from "./signer.js";
import type {
  ChainToken,
  PaymentFlow,
  PaymentFlowStatus,
  PreparedPayment,
  SigningPayload,
} from "./types.js";

const ERC20_ABI = [
  "function balanceOf(address account) view returns (uint256)",
];

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | undefined {
  if (typeof value === "string" && value.length > 0) return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Ambil nilai dari record dengan beberapa kemungkinan nama key. */
function pick(record: Record<string, unknown> | null, ...keys: string[]): unknown {
  if (!record) return undefined;
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) return record[key];
  }
  return undefined;
}

/**
 * Cek saldo token payer on-chain (bila RPC dikonfigurasi).
 * Mengembalikan { checked: true, sufficient: boolean, balanceRaw: string }
 * atau { checked: false } bila RPC tidak dikonfigurasi (cek manual dibutuhkan).
 */
export async function checkPayerBalance(
  payerAddress: string,
  token: ChainToken,
  requiredRaw: string,
): Promise<{ checked: boolean; sufficient?: boolean; balanceRaw?: string }> {
  if (!HSK_TESTNET_RPC_URL) {
    return { checked: false };
  }
  const provider = new ethers.JsonRpcProvider(HSK_TESTNET_RPC_URL);
  const contract = new ethers.Contract(token.address, ERC20_ABI, provider);
  const balanceOf = contract.getFunction("balanceOf");
  const balance: bigint = await balanceOf(payerAddress);
  const required = BigInt(requiredRaw);
  return {
    checked: true,
    sufficient: balance >= required,
    balanceRaw: balance.toString(),
  };
}

/** Parse hasil prepare_payment menjadi PreparedPayment. */
export function parsePreparedPayment(result: unknown): PreparedPayment {
  const record = asRecord(result);
  const tokenTotalRaw = asString(
    pick(record, "token_total_raw", "tokenTotalRaw", "total_raw", "totalRaw"),
  );
  const tokenAddress = asString(
    pick(record, "token_address", "tokenAddress", "contract_address", "contractAddress"),
  );
  const coin = asString(pick(record, "coin", "symbol")) ?? "";
  const decimalsRaw = pick(record, "decimals");
  const decimals =
    typeof decimalsRaw === "number"
      ? decimalsRaw
      : Number(asString(decimalsRaw) ?? NaN);
  const paymentProtocol =
    asString(pick(record, "payment_protocol", "paymentProtocol")) ?? "";

  if (!tokenTotalRaw || !/^\d+$/.test(tokenTotalRaw)) {
    throw new Error(
      `prepare_payment tidak mengembalikan token_total_raw yang valid. Respons: ${JSON.stringify(result)}`,
    );
  }
  if (!tokenAddress || !/^0x[0-9a-fA-F]{40}$/.test(tokenAddress)) {
    throw new Error(
      `prepare_payment tidak mengembalikan alamat token yang valid. Respons: ${JSON.stringify(result)}`,
    );
  }
  return {
    token_total_raw: tokenTotalRaw,
    token_address: tokenAddress,
    decimals: Number.isFinite(decimals) ? decimals : 0,
    coin,
    payment_protocol: paymentProtocol,
    raw: result,
  };
}

/** Parse hasil finalize_payment menjadi payload yang harus ditandatangani. */
export function parseSigningPayload(
  result: unknown,
  fallbackKind: string,
): SigningPayload {
  const record = asRecord(result);
  const data =
    asString(pick(record, "data", "payload", "message", "to_sign", "toSign")) ??
    JSON.stringify(result);
  const kind =
    asString(pick(record, "kind", "type", "protocol", "payment_protocol")) ??
    fallbackKind ??
    "unknown";
  return { data, kind };
}

/** Parse hasil query_payment menjadi PaymentFlow. */
export function parsePaymentFlow(
  result: unknown,
  paymentRequestId: string,
): PaymentFlow {
  const record = asRecord(result);
  const status = (asString(
    pick(record, "status", "flow_status", "flowStatus"),
  ) ?? "UNKNOWN") as PaymentFlowStatus;
  const paymentId = asString(pick(record, "payment_id", "paymentId"));
  return { payment_id: paymentId, payment_request_id: paymentRequestId, status, raw: result };
}

export interface PayOrderOptions {
  /** Jumlah maksimum percobaan query_payment (default 24 x 5 detik = 2 menit). */
  maxPollAttempts?: number;
  /** Jeda antar query_payment dalam milidetik (default 5000). */
  pollIntervalMs?: number;
}

/**
 * Jalankan pembayaran untuk satu order.
 *
 * Urutan: get_order -> prepare_payment -> cek saldo -> [konfirmasi]
 * -> finalize_payment -> [konfirmasi] tanda tangan manual
 * -> [konfirmasi] submit_payment -> query_payment sampai final.
 *
 * Melempar error (dan TIDAK mengirim apa pun) bila:
 * - saldo tidak mencukupi, atau
 * - pengguna menolak salah satu konfirmasi.
 */
export async function payOrder(
  client: HspMcpClient,
  orderId: string,
  paymentRequestId: string,
  signer: PayerSigner,
  options: PayOrderOptions = {},
): Promise<PaymentFlow> {
  const maxPollAttempts = options.maxPollAttempts ?? 24;
  const pollIntervalMs = options.pollIntervalMs ?? 5000;
  const payerAddress = await signer.getAddress();

  // 1. Ambil info order.
  console.log(`[payer] get_order ${orderId} ...`);
  await client.callTool("get_order", {
    order_id: orderId,
    payment_request_id: paymentRequestId,
  });

  // 2. Siapkan pembayaran — dari sinilah total + token resmi diketahui.
  console.log("[payer] prepare_payment ...");
  const prepared = parsePreparedPayment(
    await client.callTool("prepare_payment", {
      order_id: orderId,
      payment_request_id: paymentRequestId,
    }),
  );
  console.log(
    `[payer] total yang harus dibayar: ${prepared.token_total_raw} ` +
      `(raw units) token ${prepared.coin || "?"} ${prepared.token_address} ` +
      `(decimals ${prepared.decimals}, ${prepared.payment_protocol || "protocol?"})`,
  );

  // 3. CEK SALDO — jangan tanda tangan bila kurang.
  const token: ChainToken = {
    address: prepared.token_address,
    coin: prepared.coin,
    decimals: prepared.decimals,
    payment_protocol: prepared.payment_protocol,
  };
  const balance = await checkPayerBalance(
    payerAddress,
    token,
    prepared.token_total_raw,
  );
  if (balance.checked) {
    console.log(
      `[payer] saldo payer on-chain: ${balance.balanceRaw} (butuh ${prepared.token_total_raw})`,
    );
    if (!balance.sufficient) {
      throw new Error(
        "SALDO TIDAK MENCUKUPI — pembayaran DIBATALKAN sebelum tanda tangan. " +
          "Minta tim mendanai wallet payer secara manual, lalu jalankan lagi.",
      );
    }
  } else {
    console.log(
      "[payer] HSK_TESTNET_RPC_URL tidak diisi — saldo tidak bisa dicek on-chain.",
    );
    const ok = await askConfirm(
      `Apakah wallet payer ${payerAddress} BENAR-BENAR memegang ` +
        `>= ${prepared.token_total_raw} (raw units) token ${prepared.token_address}?`,
    );
    if (!ok) {
      throw new Error(
        "Saldo tidak dikonfirmasi — pembayaran DIBATALKAN sebelum tanda tangan.",
      );
    }
  }

  // 4. Konfirmasi eksplisit SEBELUM tanda tangan.
  const confirmSign = await askConfirm(
    "Lanjut ke finalize + tanda tangan di wallet payer?",
  );
  if (!confirmSign) {
    throw new Error("Dibatalkan pengguna sebelum tanda tangan — tidak ada yang dikirim.");
  }

  // 5. Finalize — dapatkan payload yang harus ditandatangani.
  console.log("[payer] finalize_payment ...");
  const signingPayload = parseSigningPayload(
    await client.callTool("finalize_payment", {
      order_id: orderId,
      payment_request_id: paymentRequestId,
    }),
    prepared.payment_protocol,
  );

  // 6. Tanda tangan MANUAL di wallet payer (tidak ada key di repo ini).
  const signature = await signer.signPayload(signingPayload);
  console.log("[payer] signature diterima (tidak ditampilkan / tidak disimpan).");

  // 7. Konfirmasi eksplisit SEBELUM pengiriman on-chain.
  const confirmSend = await askConfirm(
    "Kirim pembayaran ini ke HSP Gateway (submit_payment)?",
  );
  if (!confirmSend) {
    throw new Error("Dibatalkan pengguna sebelum submit — signature dibuang, tidak ada yang dikirim.");
  }

  // 8. Submit pembayaran.
  console.log("[payer] submit_payment ...");
  const submitResult = await client.callTool("submit_payment", {
    order_id: orderId,
    payment_request_id: paymentRequestId,
    signature,
  });
  const submitRecord = asRecord(submitResult);
  const paymentId = asString(
    pick(submitRecord, "payment_id", "paymentId"),
  );

  // 9. Poll status sampai SUCCESS / FAILED.
  console.log(
    `[payer] menunggu hasil via query_payment (maks ${maxPollAttempts}x ${pollIntervalMs}ms)...`,
  );
  for (let attempt = 1; attempt <= maxPollAttempts; attempt++) {
    const flow = parsePaymentFlow(
      await client.callTool("query_payment", {
        order_id: orderId,
        payment_request_id: paymentRequestId,
        ...(paymentId ? { payment_id: paymentId } : {}),
      }),
      paymentRequestId,
    );
    console.log(`[payer] query_payment #${attempt}: ${flow.status}`);
    if (flow.status === "SUCCESS" || flow.status === "FAILED") {
      return flow;
    }
    if (attempt < maxPollAttempts) await sleep(pollIntervalMs);
  }
  throw new Error(
    `Status pembayaran tidak mencapai SUCCESS/FAILED setelah ${maxPollAttempts} percobaan. ` +
      "Cek manual via query_payment dengan payment_request_id yang sama.",
  );
}
