/**
 * Payer-agent: membayar order lewat HSP MCP QA.
 *
 * ALUR LIVE (diperiksa 2 Des 2026 via `npm run mcp:tools` — lihat
 * docs/tools-live-schema.txt):
 *   get_order({flow_id})
 *   -> prepare_payment({flow_id, payer, protocol})
 *   -> CEK SALDO (token_total_raw dari prepare_payment)
 *   -> [konfirmasi] TANDA TANGAN eip712 (manual, wallet payer)
 *   -> finalize_payment({signature, payment_payload, payment_mandate_contents, cart_hash})
 *   -> [konfirmasi] submit_payment({payment_mandate_json})
 *   -> query_payment({payment_request_id, expected_merchant_name})
 *      sampai payment-finalized / payment-safe / payment-failed.
 *
 * prepare_payment mengunci quote Gateway (5 menit, quote_expires_at) dan
 * mengembalikan eip712 + token_total_raw. JANGAN rakit x402 JSON sendiri,
 * JANGAN hitung hash sendiri — semua diteruskan apa adanya ke server.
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
import { PAYER_BALANCE_RPC_URL } from "./config.js";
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

/** Status terminal: pembayaran dikonfirmasi (final / safe depth). */
const SUCCESS_STATUSES: PaymentFlowStatus[] = [
  "payment-finalized",
  "payment-safe",
];

/** Status terminal: pembayaran gagal. */
const FAILURE_STATUSES: PaymentFlowStatus[] = ["payment-failed"];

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
  if (!PAYER_BALANCE_RPC_URL) {
    return { checked: false };
  }
  const provider = new ethers.JsonRpcProvider(PAYER_BALANCE_RPC_URL);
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
export function parsePreparedPayment(
  result: unknown,
  fallbackToken: ChainToken,
  fallbackProtocol: string,
): PreparedPayment {
  const record = asRecord(result);
  const tokenTotalRaw = asString(
    pick(record, "token_total_raw", "tokenTotalRaw", "total_raw", "totalRaw"),
  );
  const paymentPayload = pick(record, "payment_payload", "paymentPayload");
  const paymentPayloadRecord = asRecord(paymentPayload);
  const accepted = asRecord(
    paymentPayloadRecord ? paymentPayloadRecord.accepted : null,
  );
  // Alamat token: dari payment_payload.accepted.asset (x402 v2), fallback ke level atas.
  const tokenAddress =
    asString(accepted ? accepted.asset : undefined) ??
    asString(
      pick(record, "token_address", "tokenAddress", "contract_address", "contractAddress"),
    ) ??
    fallbackToken.address;
  const coin =
    asString(pick(record, "coin", "symbol")) ?? fallbackToken.coin;
  const decimalsRaw = pick(record, "decimals");
  const decimals =
    typeof decimalsRaw === "number"
      ? decimalsRaw
      : Number(asString(decimalsRaw) ?? NaN);
  const paymentProtocol =
    asString(pick(record, "payment_protocol", "paymentProtocol")) ??
    fallbackProtocol;
  const eip712 = pick(record, "eip712");
  const cartHash = asString(pick(record, "cart_hash", "cartHash"));
  const quoteExpiresAt = asString(
    pick(record, "quote_expires_at", "quoteExpiresAt"),
  );
  const paymentMandateContents = pick(
    record,
    "payment_mandate_contents",
    "paymentMandateContents",
  );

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
  if (eip712 === undefined || eip712 === null) {
    throw new Error(
      `prepare_payment tidak mengembalikan eip712 (data yang harus ditandatangani). Respons: ${JSON.stringify(result)}`,
    );
  }
  if (!cartHash) {
    throw new Error(
      `prepare_payment tidak mengembalikan cart_hash. Respons: ${JSON.stringify(result)}`,
    );
  }
  if (paymentPayload === undefined || paymentPayload === null) {
    throw new Error(
      `prepare_payment tidak mengembalikan payment_payload. Respons: ${JSON.stringify(result)}`,
    );
  }
  if (paymentMandateContents === undefined || paymentMandateContents === null) {
    throw new Error(
      `prepare_payment tidak mengembalikan payment_mandate_contents. Respons: ${JSON.stringify(result)}`,
    );
  }
  return {
    token_total_raw: tokenTotalRaw,
    token_address: tokenAddress,
    decimals: Number.isFinite(decimals) ? decimals : fallbackToken.decimals,
    coin,
    payment_protocol: paymentProtocol,
    eip712,
    cart_hash: cartHash,
    quote_expires_at: quoteExpiresAt,
    payment_payload: paymentPayload,
    payment_mandate_contents: paymentMandateContents,
    raw: result,
  };
}

/** Parse hasil finalize_payment menjadi payment_mandate_json (string JSON lengkap). */
export function parsePaymentMandateJson(result: unknown): string {
  if (typeof result === "string" && result.trim().length > 0) {
    return result;
  }
  const record = asRecord(result);
  const value = pick(record, "payment_mandate_json", "paymentMandateJson");
  if (typeof value === "string" && value.trim().length > 0) {
    return value;
  }
  if (value !== undefined && value !== null) {
    return JSON.stringify(value);
  }
  throw new Error(
    `finalize_payment tidak mengembalikan payment_mandate_json. Respons: ${JSON.stringify(result)}`,
  );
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

export interface PayOrderInput {
  /** flow_id dari create_order. */
  flowId: string;
  /** payment_request_id dari create_order. */
  paymentRequestId: string;
  /** Nama pelaporan tim (HARUS sama persis dengan create_order). */
  merchantName: string;
  /** Token yang dipakai order (dari get_chain_config live). */
  token: ChainToken;
  /** Protocol token: "eip3009" | "permit2" (dari get_chain_config live). */
  protocol: string;
}

export interface PayOrderOptions {
  /** Jumlah maksimum percobaan query_payment (default 72 x 5 detik = 6 menit). */
  maxPollAttempts?: number;
  /** Jeda antar query_payment dalam milidetik (default 5000). */
  pollIntervalMs?: number;
}

/**
 * Jalankan pembayaran untuk satu order.
 *
 * Urutan: get_order -> prepare_payment -> cek saldo -> [konfirmasi]
 * tanda tangan eip712 manual -> finalize_payment -> [konfirmasi]
 * submit_payment -> query_payment sampai final.
 *
 * Melempar error (dan TIDAK mengirim apa pun) bila:
 * - saldo tidak mencukupi, atau
 * - pengguna menolak salah satu konfirmasi.
 */
export async function payOrder(
  client: HspMcpClient,
  order: PayOrderInput,
  signer: PayerSigner,
  options: PayOrderOptions = {},
): Promise<PaymentFlow> {
  const maxPollAttempts = options.maxPollAttempts ?? 72;
  const pollIntervalMs = options.pollIntervalMs ?? 5000;
  const payerAddress = await signer.getAddress();

  // 1. Ambil info order (wajib dipanggil sebelum tanda tangan).
  console.log(`[payer] get_order flow_id=${order.flowId} ...`);
  const orderInfo = await client.callTool("get_order", {
    flow_id: order.flowId,
  });
  console.log(`[payer] get_order: ${JSON.stringify(orderInfo).slice(0, 500)}`);

  // 2. Siapkan pembayaran — dari sinilah total + token + eip712 resmi diketahui.
  console.log("[payer] prepare_payment ...");
  const prepared = parsePreparedPayment(
    await client.callTool("prepare_payment", {
      flow_id: order.flowId,
      payer: payerAddress,
      protocol: order.protocol,
    }),
    order.token,
    order.protocol,
  );
  console.log(
    `[payer] total yang harus dibayar: ${prepared.token_total_raw} ` +
      `(raw units) token ${prepared.coin || "?"} ${prepared.token_address} ` +
      `(decimals ${prepared.decimals}, ${prepared.payment_protocol || "protocol?"})`,
  );
  if (prepared.quote_expires_at) {
    console.log(`[payer] lock quote sampai: ${prepared.quote_expires_at}`);
  }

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
      "[payer] PAYER_BALANCE_RPC_URL tidak diisi — saldo tidak bisa dicek on-chain.",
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
    "Lanjut ke tanda tangan eip712 di wallet payer?",
  );
  if (!confirmSign) {
    throw new Error("Dibatalkan pengguna sebelum tanda tangan — tidak ada yang dikirim.");
  }

  // 5. Tanda tangan MANUAL eip712 dari prepare_payment di wallet payer.
  const eip712Data =
    typeof prepared.eip712 === "string"
      ? prepared.eip712
      : JSON.stringify(prepared.eip712);
  const signingPayload: SigningPayload = { data: eip712Data, kind: "eip712" };
  const signature = await signer.signPayload(signingPayload);
  console.log("[payer] signature diterima (tidak ditampilkan / tidak disimpan).");

  // 6. Finalize — ubah signature jadi PaymentMandate yang bisa disubmit.
  console.log("[payer] finalize_payment ...");
  const paymentMandateJson = parsePaymentMandateJson(
    await client.callTool("finalize_payment", {
      signature,
      payment_payload: prepared.payment_payload,
      payment_mandate_contents: prepared.payment_mandate_contents,
      cart_hash: prepared.cart_hash,
    }),
  );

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
    payment_mandate_json: paymentMandateJson,
  });
  console.log(`[payer] submit_payment: ${JSON.stringify(submitResult).slice(0, 500)}`);

  // 9. Poll status sampai payment-finalized / payment-safe / payment-failed.
  console.log(
    `[payer] menunggu hasil via query_payment (maks ${maxPollAttempts}x ${pollIntervalMs}ms)...`,
  );
  for (let attempt = 1; attempt <= maxPollAttempts; attempt++) {
    const flow = parsePaymentFlow(
      await client.callTool("query_payment", {
        payment_request_id: order.paymentRequestId,
        expected_merchant_name: order.merchantName,
      }),
      order.paymentRequestId,
    );
    console.log(`[payer] query_payment #${attempt}: ${flow.status}`);
    if (SUCCESS_STATUSES.includes(flow.status)) {
      return flow;
    }
    if (FAILURE_STATUSES.includes(flow.status)) {
      return flow;
    }
    if (attempt < maxPollAttempts) await sleep(pollIntervalMs);
  }
  throw new Error(
    `Status pembayaran tidak mencapai payment-finalized/payment-safe/payment-failed setelah ${maxPollAttempts} percobaan. ` +
      "Cek manual via query_payment dengan payment_request_id yang sama.",
  );
}
