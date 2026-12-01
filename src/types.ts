/**
 * Tipe bersama untuk proyek Track 2 — Agent Payments (HSP MCP QA).
 *
 * PENTING: alamat kontrak token TIDAK PERNAH di-hardcode di repo ini.
 * Semua alamat token, decimals, dan payment_protocol (eip3009 / permit2)
 * berasal dari hasil tool `get_chain_config` saat runtime.
 */

/** Satu token yang didukung HSP QA, persis seperti dikembalikan get_chain_config. */
export interface ChainToken {
  /** Alamat kontrak token (dari get_chain_config — JANGAN di-hardcode). */
  address: string;
  /** Simbol, mis. "USDC". Simbol saja TIDAK cukup — alamat kontrak yang menentukan. */
  coin: string;
  decimals: number;
  /** "eip3009" | "permit2" (atau nilai lain yang dikembalikan server). */
  payment_protocol: string;
}

/** Hasil tool get_chain_config. */
export interface ChainConfig {
  /** Nama network, mis. "hashkey-testnet". */
  network: string;
  chain_id: number;
  /** Alamat kontrak (bila ada di respons) — opsional, tergantung respons server. */
  contract_address?: string;
  /** Simbol koin utama network. */
  coin?: string;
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
}

/** Hasil create_order dari HSP. */
export interface CreatedOrder {
  /** ID order dari HSP. */
  order_id: string;
  /** ID payment request — order hanya dianggap dibuat bila ini ada. */
  payment_request_id: string;
  /** URL pembayaran (bila dikembalikan server). */
  payment_url?: string;
  /** Respons mentah dari server, disimpan untuk debugging. */
  raw: unknown;
}

/** Status alur pembayaran HSP. */
export type PaymentFlowStatus =
  | "FLOW_CREATED"
  | "PAYMENT_SUBMITTED"
  | "VERIFYING"
  | "EXECUTING"
  | "SUCCESS"
  | "FAILED"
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
  /** Respons mentah dari server. */
  raw: unknown;
}

/** Payload yang harus ditandatangani wallet payer (chain-native).
 * Isi persisnya berasal dari HSP (prepare/finalize) — kode ini tidak
 * mengarang struktur signature; payload diteruskan apa adanya ke signer. */
export interface SigningPayload {
  /** Data yang harus ditandatangani (string/JSON dari HSP). */
  data: string;
  /** Jenis penandatanganan: eip712 | eip3009 | permit2 (dari HSP). */
  kind: string;
}
