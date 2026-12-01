/**
 * Merchant-agent: membuat order + Cart Mandate lewat HSP MCP QA.
 *
 * Aturan dari Agentic Payment Guide (wajib dipatuhi):
 * - merchant_name adalah nama pelaporan tim — HARUS sama persis di semua order.
 * - pay_to adalah alamat EVM penerima, 42 karakter diawali 0x.
 * - amount.currency HARUS "USD".
 * - JANGAN kirim merchant_authorization (server HSP yang membuatnya).
 * - Order hanya dianggap dibuat bila payment_request_id dihasilkan.
 *
 * CATATAN SKELETON: bentuk argumen tool create_order di bawah mengikuti
 * panduan. Bila schema tool live berbeda, jalankan dulu `npm run mcp:tools`
 * (mencetak inputSchema tiap tool) lalu sesuaikan SATU tempat ini saja.
 */

import type { HspMcpClient } from "./mcp-client.js";
import { isValidEvmAddress } from "./config.js";
import type { CreatedOrder, CreateOrderParams } from "./types.js";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/** Validasi parameter order sebelum memanggil tool. Lempar error bila tidak valid. */
export function validateCreateOrderParams(params: CreateOrderParams): void {
  if (!params.merchant_name || !params.merchant_name.trim()) {
    throw new Error("merchant_name kosong — nama pelaporan tim wajib diisi.");
  }
  if (!isValidEvmAddress(params.pay_to)) {
    throw new Error(
      `pay_to tidak valid ("${params.pay_to}") — harus alamat EVM 42 karakter (0x...).`,
    );
  }
  if (params.currency !== "USD") {
    throw new Error(
      `amount.currency harus "USD" (diterima "${params.currency}").`,
    );
  }
  const amount = Number(params.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error(`amount harus angka positif (diterima "${params.amount}").`);
  }
}

/**
 * Buat order via tool create_order.
 * TIDAK PERNAH mengirim merchant_authorization.
 */
export async function createOrder(
  client: HspMcpClient,
  params: CreateOrderParams,
): Promise<CreatedOrder> {
  validateCreateOrderParams(params);

  const result = await client.callTool("create_order", {
    merchant_name: params.merchant_name,
    pay_to: params.pay_to,
    amount: params.amount,
    currency: params.currency,
    ...(params.description ? { description: params.description } : {}),
    // SENGAJA TIDAK ADA: merchant_authorization — dibuat oleh server HSP.
  });

  const record = asRecord(result);
  const orderId =
    asString(record?.order_id) ??
    asString(record?.orderId) ??
    asString(record?.id);
  const paymentRequestId =
    asString(record?.payment_request_id) ??
    asString(record?.paymentRequestId);
  const paymentUrl =
    asString(record?.payment_url) ?? asString(record?.paymentUrl);

  if (!orderId) {
    throw new Error(
      `create_order tidak mengembalikan order_id. Respons mentah: ${JSON.stringify(result)}`,
    );
  }
  if (!paymentRequestId) {
    throw new Error(
      "Order TIDAK dianggap dibuat: payment_request_id tidak dihasilkan. " +
        `Respons mentah: ${JSON.stringify(result)}`,
    );
  }

  return { order_id: orderId, payment_request_id: paymentRequestId, payment_url: paymentUrl, raw: result };
}
