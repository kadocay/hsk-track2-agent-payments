# Track 2 — Agent Payments & A2A Settlement (HSP)

**HSK Chain Horizon Hackathon · Seoul (DoraHacks) — Track 2**
**Team:** kadocay · **Submission deadline: 3 Dec 2026, 11:00 WIB**
**Status 2 Dec 2026: ✅ LIVE DEMO SUCCEEDED — real payment settled on Sepolia, status `payment-safe`. Video: `docs/demo-video.mp4`. Log: `docs/demo-live-log.txt`.**

## Concept

**End-to-end agent-to-agent payment demo via HSP (HashKey Settlement Platform).**

Two autonomous agents transact with each other, with no human in the middle:

1. **Merchant-agent** — acts as the seller. It takes the payment terms
   (recipient + USD amount), creates an order via HSP, and produces a
   **Cart Mandate** (Payment Mandate) anyone can pay.
2. **Payer-agent** — acts as the buyer. It fetches the order, checks the
   total to pay, makes sure its wallet balance is sufficient, signs the
   payment in its own wallet, then sends the payment via the HSP Gateway.
3. **HSP Gateway** — verifies the mandate + signature, executes the payment
   on-chain, and returns a final status (`payment-finalized` / `payment-safe` /
   `payment-failed`) anyone can verify via `query_payment`.

What this demonstrates: **one agent can charge another agent, and the other
agent can pay, with an auditable authorization (Mandate) — without a human
in the middle of the transaction.** That is the core of the "Machine Economy"
this track is looking for: agent-to-agent payments that are safe, auditable,
and on-chain.

### Flow (6 steps)

```
merchant-agent                 HSP MCP QA                    payer-agent
     |                              |                              |
     |-- create_order ------------->|  (Cart Mandate created)      |
     |<-- payment_request_id -------|                              |
     |                              |<-- get_order -----------------|
     |                              |-- prepare_payment ----------->|
     |                              |    (token_total_raw)         |
     |                              |--- check payer balance ----->|
     |                              |    (STOP if insufficient)    |
     |                              |<-- finalize_payment ---------|
     |                              |    (signing payload)         |
     |                              |--- MANUAL signing ---------->|
     |                              |    (payer wallet, Rabby)     |
     |                              |<-- submit_payment -----------|
     |                              |--- query_payment ----------->|
     |                              |    (payment-safe)            |
```

### Architecture

```
┌──────────────────┐      MCP Streamable HTTP      ┌──────────────────────┐
│  merchant-agent  │ ─────────────────────────────▶│  HSP MCP QA          │
│  (src/)          │  create_order                 │  mcp-qa.hashkey...   │
└──────────────────┘                               │  App Key/Secret:     │
                                                   │  centrally managed   │
┌──────────────────┐                               │  (participants do    │
│  payer-agent     │ ─────────────────────────────▶│   not configure)     │
│  (src/)          │  get/prepare/finalize/        └──────────┬───────────┘
│  + ManualSigner  │  submit/query_payment                   │
│  (payer wallet)  │                                         │ Gateway
└──────────────────┘                                         ▼
                                                   ┌──────────────────────┐
                                                   │  Ethereum Sepolia    │
                                                   │  chain ID 11155111   │
                                                   │  USDC (EIP-3009)     │
                                                   └──────────────────────┘
```

Live settlement runs on **Ethereum Sepolia** (the official HSP path for
payment testing: USDC via the Circle faucet). The hashkey-testnet path is
still available by switching `.env` (`DEMO_NETWORK_NAME` /
`DEMO_CHAIN_ID` / `DEMO_TOKEN_SYMBOL`).

### Security rules (non-negotiable)

- **No private key / seed / secret in this repo.** Signing is done manually
  by the team in their own wallet (Rabby).
- **No transaction without explicit approval.** Every sign/send step asks
  for a `YES` confirmation in the terminal; live mode also requires the
  `--confirm` flag.
- **Never sign when the balance is insufficient.** The balance is checked
  before `finalize_payment`; if it is short, the flow stops before any
  signature is created.
- **Token addresses are NEVER hardcoded.** Every token address, decimals,
  and payment protocol comes from the `get_chain_config` tool at runtime.
- **`merchant_authorization` is NEVER sent** — the HSP server creates it.
- **`amount.currency` MUST be `"USD"`**, `merchant_name` identical in every
  order, `pay_to` a 42-character EVM address (`0x...`).

## Repo structure

```
track2-agent-payments/
├── README.md            # this document
├── PLAN.md              # build plan up to 3 Dec 11:00 WIB
├── SUBMISSION.md        # DoraHacks submission checklist
├── package.json         # TypeScript + MCP SDK + ethers + tsx
├── tsconfig.json
├── .env.example         # example configuration (no secrets)
├── .gitignore           # .env, node_modules, keys — never committed
├── docs/
│   ├── demo-live-log.txt        # terminal log of the successful live run
│   ├── demo-video.mp4           # 2:30 demo video (live run + narration)
│   ├── demo-video-script.md     # video script
│   ├── dorahacks-description-draft.md
│   ├── chain-config-qa.json     # live get_chain_config output
│   └── tools-live-schema.txt    # live tool schemas from the MCP server
└── src/
    ├── config.ts        # endpoints, chain IDs, validation (no token addresses)
    ├── types.ts         # shared types (ChainConfig, Order, PaymentFlow, ...)
    ├── mcp-client.ts    # explicit MCP connection + tool calls
    ├── merchant-agent.ts# create_order (validation + no merchant_authorization)
    ├── payer-agent.ts   # get/prepare -> balance check -> finalize -> submit -> poll
    ├── signer.ts        # ManualSigner: manual wallet signing + YES prompt
    ├── check-allowlist.ts # health endpoint + egress IP check (no MCP connection)
    ├── list-tools.ts    # tool list + inputSchema (explicit MCP connection)
    └── demo.ts          # CLI: --dry-run (simulation) / live (--confirm)
```

## How to run

```bash
# 1. Install
npm install

# 2. Typecheck (no connection needed)
npm run typecheck

# 3. Full simulation (no network, no MCP, no transactions)
npm run demo:dry

# 4. Allowlist check (after HSP confirms IP 85.190.110.42)
npm run check:allowlist

# 5. List HSP tools (explicit MCP connection — ONLY after the allowlist is OK)
npm run mcp:tools

# 6. LIVE demo (read the warnings below before running)
cp .env.example .env   # then fill in PAY_TO_ADDRESS + PAYER_ADDRESS
npm run demo -- --confirm --allowlist-confirmed
```

**Execution machine:** the demo runs from a VPS with a static IP
(`85.190.110.42`, allowlisted by HSP, row 51 of the QA sheet). The VPS
egresses over IPv6 by default, which is NOT allowlisted, so every npm run
needs `NODE_OPTIONS=--dns-result-order=ipv4first` to force IPv4.

### Live mode — read first

Live mode ONLY runs when **all three** conditions are met:

1. HSP has confirmed IP `85.190.110.42` on the allowlist.
2. `.env` is filled in (`PAY_TO_ADDRESS`, `PAYER_ADDRESS`, `MERCHANT_NAME`).
3. The payer wallet has been funded **manually by the team** with the test
   token exactly as returned by `get_chain_config` (check with
   `npm run mcp:tools` + `get_chain_config`).

Live mode still asks for a `YES` confirmation in the terminal before
connecting, before signing, and before submitting. Without `--confirm`,
live mode refuses to run.

## Live result (2 Dec 2026 ~20:15 WIB) ✅

| Item | Value |
|---|---|
| Network | Ethereum Sepolia (chain 11155111), USDC `0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238` (EIP-3009) |
| Order | `ORDER-mx65crpp-a72f` |
| Payment request | `PAY-mx65crpp-3c80` |
| Flow | `ed031ea0-e8b9-40cc-8054-823918ef2b80` |
| Amount | 1.000301 USDC (1 USD + 0.000301 fee) |
| Payer | `0xF2Cb9f4C60EE4727E1523a28d00927fa4A61e10B` (20.0 → 18.999699 USDC) |
| Merchant (pay_to) | `0x245d4a53c9Bc67CA58d6249e623BAc5448B8B87c` (0 → 1.000301 USDC) |
| On-chain tx | `0xb0e0ffebdf7227508090cf6f8bb48abdb43a014ce0017a18e176c66fa9431937` (block 12256918) |
| HSP final status | `payment-safe` ("Block safe confirmed") |
| Log | `docs/demo-live-log.txt` |
| Video | `docs/demo-video.mp4` (2:30, English narration) |

Etherscan: https://sepolia.etherscan.io/tx/0xb0e0ffebdf7227508090cf6f8bb48abdb43a014ce0017a18e176c66fa9431937

Note: the demo's own poll loop (24×5 s at the time) ran out while HSP still
reported `payment-included`; a manual `query_payment` right after returned
`payment-safe`. The poll window has since been raised to 72×5 s (6 min).
The payment itself was never in doubt — the transfer was confirmed on-chain
before the status flipped.

## Current status (2 Dec 2026 ~20:40 WIB)

| Item | Status |
|---|---|
| Repo skeleton + code + docs | ✅ Done |
| `npm install` + `tsc --noEmit` + `npm run build` | ✅ Pass |
| `npm run demo:dry` | ✅ Runs, full simulation |
| `npm run mcp:tools` / `mcp:chain-config` | ✅ Live, 7 tools, 11 tokens |
| HSP allowlist (VPS IP) | ✅ Row 51 ✅ (checked 2 Dec 19:20 WIB) |
| MCP QA connection from the VPS | ✅ Works (IPv4 forced) |
| Payer wallet + test token funding | ✅ 20 Sepolia USDC via Circle faucet |
| **Live demo** | ✅ **payment-safe, 2 Dec ~20:15 WIB** |
| Demo video | ✅ `docs/demo-video.mp4` (2:30) |
| DoraHacks submission | ⏳ Draft ready — video link + payment IDs to fill in, submit before 3 Dec 11:00 WIB |

## Biggest risks

1. **Mainnet deployment is required only for teams selected for Demo Day /
   winners, after selection** (confirmed by the HSP team in the hackathon
   Telegram group, 2 Dec). Testnet is enough for the 3 Dec submission.
2. **Tool argument shapes may differ from the guide** — HSP docs showed two
   API versions at one point. Mitigation: `npm run mcp:tools` prints each
   tool's `inputSchema`; adjust in one place (`merchant-agent.ts` /
   `payer-agent.ts`) if they differ. Live schemas are saved in
   `docs/tools-live-schema.txt`.
3. **Test tokens** — there is no faucet in the guide; the wallet must be
   funded manually with the token at the exact contract address from
   `get_chain_config`. The official path is Sepolia USDC via the Circle
   faucet (https://faucet.circle.com/).

## References

- Brief + full research: `../brief.md`
- Agentic Payment Guide: https://dorahacks.io/hackathon/hskchainseoul/agentic-payment-guide
- HSP API docs: https://hashkey-merchant.github.io/en/index.html#/
- MCP QA: https://mcp-qa.hashkeymerchant.com/ (Streamable HTTP)
- Hackathon: https://dorahacks.io/hackathon/hskchainseoul/detail
