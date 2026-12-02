/**
 * Merchant-agent: membuat order + Cart Mandate lewat HSP MCP QA.
 *
 * BENTUK LIVE (diperiksa 2 Des 2026 via `npm run mcp:tools` — lihat
 * docs/tools-live-schema.txt): create_order({merchant_name, pay_to,
 * cart_mandate}) — TIDAK ADA amount/currency/description di level atas.
 * cart_mandate.contents berisi id (order ID), cart_expiry (RFC3339),
 * dan payment_request dengan method_data (satu item per cara bayar) +
 * details (id -> payment_request_id, display_items, total). Server
 * menimpa contents.merchant_name dan menandatangani merchant_authorization
 * sendiri. details.id HARUS unik per merchant (dipakai jadi payment_request_id).
 * Aturan dari Agentic Payment Guide (wajib dipatuhi):
 * - merchant_name adalah nama pelaporan tim — HARUS sama persis di semua order.
 * - pay_to adalah alamat EVM penerima, 42 karakter diawali 0x.
 * - amount.currency HARUS "USD".
 * - JANGAN kirim merchant_authorization (server HSP yang membuatnya).
 * - Order hanya dianggap dibuat bila payment_request_id dihasilkan.
 * - Setelah create_order, panggil get_order dengan flow_id SEBELUM tanda tangan.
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

/** ID unik untuk order / payment request (unik per merchant). */
function uniqueId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 6)}`;
}

/** Validasi parameter order sebelum memanggil tool. Lempar error bila tidak valid. */
export function validateCreateOrderParams(params: CreateOrderParams): void {
  if (!params.merchant_name || !params.merchant_name.trim()) {
    throw new Error("merchant_name is empty — the team reporting name is required.");
  }
  if (!isValidEvmAddress(params.pay_to)) {
    throw new Error(
      `pay_to is invalid ("${params.pay_to}") — must be a 42-character EVM address (0x...).`,
    );
  }
  if (params.currency !== "USD") {
    throw new Error(
      `amount.currency must be "USD" (got "${params.currency}").`,
    );
  }
  const amount = Number(params.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error(`amount must be a positive number (got "${params.amount}").`);
  }
  if (!isValidEvmAddress(params.method_token.address)) {
    throw new Error(
      `method_token.address is invalid ("${params.method_token.address}") — token must come from live get_chain_config.`,
    );
  }
  if (!params.method_network) {
    throw new Error("method_network is empty — network must come from live get_chain_config.");
  }
  if (!params.method_token.coin) {
    throw new Error("method_token.coin is empty — token symbol must come from live get_chain_config.");
  }
}

/**
 * Bangun cart_mandate sesuai schema live create_order.
 * Satu method_data: token dari get_chain_config (network, chain_id,
 * contract_address, coin). Tanpa modifiers (tidak ada biaya tambahan).
 * details.id menjadi payment_request_id — HARUS unik per merchant.
 */
export function buildCartMandate(
  params: CreateOrderParams,
  orderId: string,
  paymentRequestId: string,
): Record<string, unknown> {
  const value = Number(params.amount).toFixed(2);
  const label =
    params.description ?? "HSK Hackathon Track 2 demo — agent-to-agent payment";
  const chainId =
    typeof params.method_token.chain_id === "number"
      ? params.method_token.chain_id
      : 133;
  const cartExpiry = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  return {
    contents: {
      id: orderId,
      merchant_name: params.merchant_name,
      user_cart_confirmation_required: true,
      cart_expiry: cartExpiry,
      payment_request: {
        method_data: [
          {
            supported_methods: "https://www.x402.org/",
            data: {
              x402Version: 2,
              network: params.method_network,
              chain_id: chainId,
              contract_address: params.method_token.address,
              pay_to: params.pay_to,
              coin: params.method_token.coin,
            },
          },
        ],
        details: {
          id: paymentRequestId,
          display_items: [
            {
              label,
              amount: { currency: "USD", value },
            },
          ],
          total: {
            label: "Total",
            amount: { currency: "USD", value },
          },
        },
      },
    },
  };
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

  const orderId = uniqueId("ORDER");
  const paymentRequestId = uniqueId("PAY");
  const cartMandate = buildCartMandate(params, orderId, paymentRequestId);

  const result = await client.callTool("create_order", {
    merchant_name: params.merchant_name,
    pay_to: params.pay_to,
    cart_mandate: cartMandate,
    // SENGAJA TIDAK ADA: merchant_authorization — dibuat oleh server HSP.
  });

  const record = asRecord(result);
  const flowId =
    asString(record?.flow_id) ?? asString(record?.flowId);
  // details.id menjadi payment_request_id — fallback ke ID yang dikirim.
  const returnedPaymentRequestId =
    asString(record?.payment_request_id) ??
    asString(record?.paymentRequestId) ??
    paymentRequestId;
  const returnedOrderId =
    asString(record?.order_id) ??
    asString(record?.orderId) ??
    asString(record?.id) ??
    orderId;
  const paymentUrl =
    asString(record?.payment_url) ?? asString(record?.paymentUrl);

  if (!flowId) {
    throw new Error(
      `create_order did not return flow_id (needed for get_order/prepare_payment). Raw response: ${JSON.stringify(result)}`,
    );
  }
  if (!returnedPaymentRequestId) {
    throw new Error(
      "Order NOT considered created: payment_request_id was not generated. " +
        `Raw response: ${JSON.stringify(result)}`,
    );
  }

  return {
    order_id: returnedOrderId,
    payment_request_id: returnedPaymentRequestId,
    flow_id: flowId,
    payment_url: paymentUrl,
    raw: result,
  };
}
