/**
 * Tipe bersama untuk proyek Track 2 — Agent Payments (HSP MCP QA).
 *
 * Bentuk-bentuk di sini mengikuti respons LIVE server MCP QA (diperiksa
 * 2 Des 2026 via `npm run mcp:tools` — lihat docs/tools-live-schema.txt).
 *
 * PENTING: alamat kontrak token TIDAK PERNAH di-hardcode di repo ini.
 * Semua alamat token, decimals, dan payment_protocol (eip3009 / permit2)
 * berasal dari hasil tool `get_chain_config` saat runtime.
 */

/** Satu network yang didukung HSP QA. */
export interface ChainNetwork {
  /** Nama network, mis. "hashkey-testnet" (dipakai untuk mencocokkan method_data). */
  name: string;
  chain_id: number;
  display_name?: string;
  is_testnet?: boolean;
  [key: string]: unknown;
}

/** Satu token yang didukung HSP QA, persis seperti dikembalikan get_chain_config. */
export interface ChainToken {
  /** Alamat kontrak token (dari get_chain_config — JANGAN di-hardcode). */
  address: string;
  /** Chain tempat token ini hidup (mis. 133 untuk hashkey-testnet). */
  chain_id?: number;
  /** Simbol, mis. "USDC". Simbol saja TIDAK cukup — alamat kontrak yang menentukan. */
  coin: string;
  symbol?: string;
  name?: string;
  decimals: number;
  /** "eip3009" | "permit2" (atau nilai lain yang dikembalikan server). */
  payment_protocol: string;
  /** Spender Permit2 untuk token ini (bila payment_protocol = permit2). */
  permit2_spender?: string;
  [key: string]: unknown;
}

/** Hasil tool get_chain_config (bentuk LIVE: {networks, tokens}). */
export interface ChainConfig {
  networks: ChainNetwork[];
  tokens: ChainToken[];
  /** Field tambahan apa pun yang dikembalikan server — disimpan apa adanya. */
  [key: string]: unknown;
}

/** Parameter pembuatan order (merchant-agent). */
export interface CreateOrderParams {
  /** Nama pelaporan tim — HARUS sama persis di semua order. */
  merchant_name: string;
  /** Alamat EVM penerima, 42 karakter diawali 0x. */
  pay_to: string;
  /** Nilai dalam USD — HARUS "USD" (aturan create_order). */
  amount: string;
  currency: "USD";
  /** Deskripsi bebas untuk order (opsional). */
  description?: string;
  /** Token + network untuk method_data cart_mandate (dari get_chain_config live). */
  method_token: ChainToken;
  method_network: string;
}

/** Hasil create_order dari HSP. */
export interface CreatedOrder {
  /** ID order dari HSP. */
  order_id: string;
  /** ID payment request — order hanya dianggap dibuat bila ini ada. */
  payment_request_id: string;
  /** flow_id — dipakai get_order / prepare_payment / query_payment. */
  flow_id: string;
  /** URL pembayaran (bila dikembalikan server). */
  payment_url?: string;
  /** Respons mentah dari server, disimpan untuk debugging. */
  raw: unknown;
}

/** Status alur pembayaran HSP (nilai LIVE dari query_payment). */
export type PaymentFlowStatus =
  | "payment-required"
  | "payment-submitted"
  | "payment-verified"
  | "payment-processing"
  | "payment-timeout"
  | "payment-included"
  | "payment-safe"
  | "payment-finalized"
  | "payment-failed"
  | string;

/** Hasil query_payment / status flow. */
export interface PaymentFlow {
  payment_id?: string;
  payment_request_id: string;
  status: PaymentFlowStatus;
  /** Respons mentah dari server. */
  raw: unknown;
}

/** Hasil prepare_payment — berisi total yang harus dibayar payer. */
export interface PreparedPayment {
  /** Total mentah (raw units) yang harus dibayar, sesuai decimals token. */
  token_total_raw: string;
  /** Alamat kontrak token yang harus dipakai payer. */
  token_address: string;
  decimals: number;
  coin: string;
  payment_protocol: string;
  /** EIP-712 typed data yang harus ditandatangani wallet payer. */
  eip712: unknown;
  /** cart_hash untuk finalize_payment. */
  cart_hash: string;
  /** Batas waktu lock quote (5 menit dari prepare_payment). */
  quote_expires_at?: string;
  /** payment_payload (x402 v2 JSON) untuk finalize_payment — JANGAN diubah. */
  payment_payload: unknown;
  /** payment_mandate_contents untuk finalize_payment — JANGAN diubah. */
  payment_mandate_contents: unknown;
  /** Respons mentah dari server. */
  raw: unknown;
}

/** Payload yang harus ditandatangani wallet payer (chain-native).
 * Isi persisnya berasal dari HSP (prepare_payment.eip712) — kode ini tidak
 * mengarang struktur signature; payload diteruskan apa adanya ke signer. */
export interface SigningPayload {
  /** Data yang harus ditandatangani (string/JSON dari HSP). */
  data: string;
  /** Jenis penandatanganan: eip712 | eip3009 | permit2 (dari HSP). */
  kind: string;
}
