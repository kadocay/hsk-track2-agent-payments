/**
 * CLI demo end-to-end Track 2 — merchant-agent -> payer-agent via HSP MCP QA.
 *
 * DUA MODE:
 * - `npm run demo:dry` (atau --dry-run): SIMULASI lengkap tanpa koneksi jaringan
 *   apa pun — tidak konek MCP, tidak ada transaksi. Aman dijalankan kapan saja.
 * - Mode live (tanpa --dry-run): HANYA jalan bila SEMUA syarat terpenuhi:
 *   1. Flag --confirm diberikan di CLI, DAN
 *   2. Allowlist HSP sudah dikonfirmasi (ALLOWLIST_CONFIRMED=true di .env
 *      ATAU flag --allowlist-confirmed), DAN
 *   3. Konfigurasi live valid (MERCHANT_NAME, PAY_TO_ADDRESS, PAYER_ADDRESS).
 *   Langkah sign/send di dalam payer-agent tetap meminta konfirmasi "YA"
 *   satu per satu di terminal.
 *
 * Tanpa flag apa pun, perintah ini hanya mencetak bantuan dan berhenti.
 */

import {
  ALLOWLIST_CONFIRMED,
  DEMO_AMOUNT_USD,
  DEMO_CHAIN_ID,
  DEMO_NETWORK_NAME,
  DEMO_TOKEN_SYMBOL,
  HSP_MCP_URL,
  MERCHANT_NAME,
  PAY_TO_ADDRESS,
  PAYER_ADDRESS,
  isValidEvmAddress,
} from "./config.js";
import { HspMcpClient } from "./mcp-client.js";
import { createOrder } from "./merchant-agent.js";
import { payOrder } from "./payer-agent.js";
import { ManualSigner, askConfirm } from "./signer.js";
import type { ChainConfig } from "./types.js";

interface CliArgs {
  dryRun: boolean;
  confirm: boolean;
  allowlistConfirmed: boolean;
  amount: string;
  payTo: string;
  merchantName: string;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    dryRun: false,
    confirm: false,
    allowlistConfirmed: false,
    amount: DEMO_AMOUNT_USD,
    payTo: PAY_TO_ADDRESS,
    merchantName: MERCHANT_NAME,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") args.dryRun = true;
    else if (arg === "--confirm") args.confirm = true;
    else if (arg === "--allowlist-confirmed") args.allowlistConfirmed = true;
    else if (arg === "--amount" && argv[i + 1]) args.amount = argv[++i] as string;
    else if (arg === "--pay-to" && argv[i + 1]) args.payTo = argv[++i] as string;
    else if (arg === "--merchant-name" && argv[i + 1])
      args.merchantName = argv[++i] as string;
    else if (arg === "--help" || arg === "-h") {
      printUsage();
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${arg}`);
      printUsage();
      process.exit(1);
    }
  }
  return args;
}

function printUsage(): void {
  console.log(`
Usage:
  npm run demo:dry
      Full simulation (no network, no MCP, no transactions).

  npm run demo -- --confirm --allowlist-confirmed [--amount 1] [--pay-to 0x...] [--merchant-name kadocay]
      LIVE mode: merchant -> payer flow via HSP MCP QA.
      Requirements: HSP has confirmed the allowlist (VPS 85.190.110.42 ✅ in the sheet, 2 Dec 2026),
      .env is filled in (PAY_TO_ADDRESS, PAYER_ADDRESS), and the payer wallet
      has been funded manually with test tokens.
      Sign/send steps still ask for a "YES" confirmation in the terminal.

  npm run check:allowlist   Check the health endpoint + egress IP (no MCP connection).
  npm run mcp:tools         List HSP tools (explicit MCP connection, after the allowlist is OK).
`);
}

/** Simulasi alur lengkap — TIDAK ada koneksi jaringan, TIDAK ada transaksi. */
async function runDryRun(args: CliArgs): Promise<void> {
  console.log("=== DEMO DRY-RUN (SIMULATION — no network, no MCP) ===");
  console.log(`[sim] merchant_name : ${args.merchantName}`);
  console.log(`[sim] pay_to        : ${args.payTo || "(not set — example: 0x1111111111111111111111111111111111111111)"}`);
  console.log(`[sim] amount        : ${args.amount} USD`);
  console.log("");

  // Langkah 1 — get_chain_config (simulasi: nilai CONTOH, bukan data asli).
  console.log("[sim] 1. get_chain_config");
  console.log(
    "      -> network=hashkey-testnet, chain_id=133, EXAMPLE token 0x1111111111111111111111111111111111111111",
  );
  console.log("         (EXAMPLE — the real token address comes ONLY from live get_chain_config)");
  console.log("");

  // Langkah 2 — merchant create_order.
  console.log("[sim] 2. merchant-agent create_order");
  console.log("      -> order_id=SIM-ORDER-001, payment_request_id=SIM-PAYREQ-001");
  console.log("      -> (merchant_authorization NOT sent — created by the HSP server)");
  console.log("");

  // Langkah 3 — payer get_order + prepare_payment.
  console.log("[sim] 3. payer-agent get_order + prepare_payment");
  console.log("      -> token_total_raw=1000000 (EXAMPLE, 1 USDC @ 6 decimals)");
  console.log("");

  // Langkah 4 — cek saldo (simulasi: cukup).
  console.log("[sim] 4. check payer balance");
  console.log("      -> SIMULATED balance sufficient (1000000 >= 1000000)");
  console.log("");

  // Langkah 5 — finalize + tanda tangan (simulasi: tidak ada signature asli).
  console.log("[sim] 5. finalize_payment + manual signing");
  console.log("      -> SIMULATED signature (no wallet, no transaction)");
  console.log("");

  // Langkah 6 — submit + poll.
  console.log("[sim] 6. submit_payment + query_payment");
  console.log("      -> payment-required -> payment-submitted -> payment-verified -> payment-processing -> payment-included -> payment-safe -> payment-finalized");
  console.log("");
  console.log("=== DRY-RUN DONE: full simulated flow, 0 network connections ===");
  console.log("For live mode: fill in .env, wait for HSP allowlist confirmation, then");
  console.log("run: npm run demo -- --confirm --allowlist-confirmed");
}

/** Mode live — semua pengaman aktif. */
async function runLive(args: CliArgs): Promise<void> {
  console.log("=== DEMO LIVE — HSP MCP QA ===");

  if (!args.confirm) {
    console.error(
      "REJECTED: live mode requires the --confirm flag.\n" +
        "Run: npm run demo -- --confirm --allowlist-confirmed",
    );
    process.exit(1);
  }
  if (!args.allowlistConfirmed && !ALLOWLIST_CONFIRMED) {
    console.error(
      "REJECTED: HSP allowlist not confirmed.\n" +
        "Make sure HSP has confirmed this machine's egress IP, then set " +
        "ALLOWLIST_CONFIRMED=true di .env atau berikan flag --allowlist-confirmed.",
    );
    process.exit(1);
  }
  if (!args.merchantName.trim()) {
    console.error("REJECTED: merchant_name is empty — set MERCHANT_NAME in .env.");
    process.exit(1);
  }
  if (!isValidEvmAddress(args.payTo)) {
    console.error(
      `REJECTED: --pay-to is invalid ("${args.payTo}") — must be a 42-character EVM address (0x...).`,
    );
    process.exit(1);
  }
  if (!isValidEvmAddress(PAYER_ADDRESS)) {
    console.error(
      "REJECTED: PAYER_ADDRESS is invalid — set the payer wallet's EVM address in .env.",
    );
    process.exit(1);
  }

  // Konfirmasi terakhir sebelum konek + transaksi.
  const go = await askConfirm(
    `Run the LIVE demo of ${args.amount} USD from wallet ${PAYER_ADDRESS} ` +
      `ke ${args.payTo} via ${HSP_MCP_URL}?`,
  );
  if (!go) {
    console.log("Cancelled by user — no connection, no transaction.");
    return;
  }

  const client = new HspMcpClient();
  try {
    await client.connect();
    console.log("Connected to HSP MCP QA.");
    await client.requireTools();
    console.log("All required tools are available.");

    // Token SELALU dari get_chain_config saat runtime — tidak pernah hardcode.
    // Bentuk LIVE: {networks: [...], tokens: [...]} — network + token dipilih
    // dari .env (DEMO_NETWORK_NAME / DEMO_CHAIN_ID / DEMO_TOKEN_SYMBOL).
    const chainConfig = (await client.callTool("get_chain_config", {})) as ChainConfig;
    const networks = Array.isArray(chainConfig.networks) ? chainConfig.networks : [];
    const network = networks.find(
      (n) => n.chain_id === DEMO_CHAIN_ID || n.name === DEMO_NETWORK_NAME,
    );
    if (!network) {
      throw new Error(
        `get_chain_config did not return network ${DEMO_NETWORK_NAME} (chain ${DEMO_CHAIN_ID}) — stopping before create_order.`,
      );
    }
    console.log(
      `Chain config: network=${network.name}, chain_id=${network.chain_id}`,
    );
    const tokens = Array.isArray(chainConfig.tokens) ? chainConfig.tokens : [];
    if (tokens.length === 0) {
      throw new Error(
        "get_chain_config did not return any token — stopping before create_order.",
      );
    }
    // Normalisasi: respons live memakai `symbol` (mis. "USDC"), bukan `coin`.
    for (const token of tokens) {
      if (!token.coin && token.symbol) token.coin = token.symbol;
    }
    for (const token of tokens) {
      console.log(
        `  token: ${token.coin} ${token.address} (chain ${token.chain_id ?? "?"}, decimals ${token.decimals}, ${token.payment_protocol})`,
      );
    }
    const methodToken = tokens.find(
      (t) =>
        t.chain_id === DEMO_CHAIN_ID &&
        (t.coin === DEMO_TOKEN_SYMBOL || t.symbol === DEMO_TOKEN_SYMBOL),
    );
    if (!methodToken) {
      throw new Error(
        `get_chain_config did not return ${DEMO_TOKEN_SYMBOL} on chain ${DEMO_CHAIN_ID} — stopping before create_order.`,
      );
    }
    console.log(
      `Demo payment method: ${methodToken.coin} ${methodToken.address} ` +
        `(${methodToken.payment_protocol}) di ${network.name}`,
    );

    // Merchant: buat order.
    const order = await createOrder(client, {
      merchant_name: args.merchantName,
      pay_to: args.payTo,
      amount: args.amount,
      currency: "USD",
      description: "HSK Hackathon Track 2 demo — agent-to-agent payment",
      method_token: methodToken,
      method_network: network.name,
    });
    console.log(
      `Order created: order_id=${order.order_id}, payment_request_id=${order.payment_request_id}, flow_id=${order.flow_id}`,
    );
    if (order.payment_url) console.log(`  payment_url: ${order.payment_url}`);

    // Payer: bayar order (cek saldo, konfirmasi, tanda tangan manual, submit, poll).
    const signer = new ManualSigner(PAYER_ADDRESS);
    const flow = await payOrder(
      client,
      {
        flowId: order.flow_id,
        paymentRequestId: order.payment_request_id,
        merchantName: args.merchantName,
        token: methodToken,
        protocol: methodToken.payment_protocol,
      },
      signer,
    );
    console.log("");
    console.log(`=== FINAL RESULT: ${flow.status} ===`);
    console.log(`payment_request_id: ${flow.payment_request_id}`);
    if (flow.payment_id) console.log(`payment_id: ${flow.payment_id}`);
  } finally {
    await client.close();
    console.log("MCP connection closed.");
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.dryRun) {
    await runDryRun(args);
    return;
  }
  // Tanpa --dry-run dan tanpa --confirm: hanya tampilkan bantuan.
  if (!args.confirm && !args.allowlistConfirmed) {
    printUsage();
    process.exit(1);
  }
  await runLive(args);
}

main().catch((error: unknown) => {
  console.error(`FAILED: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
