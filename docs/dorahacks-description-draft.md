# DoraHacks Submission Draft — Track 2 Agent Payments

**Prepared:** 1 Dec 2026, 17:40 WIB — **SUBMITTED 2 Dec ~21:37 WIB**
(DoraHacks build 52978, status Under Review; proof in
`docs/submission-proof.md`).
**Deadline:** Thu 3 Dec 2026, 11:00 WIB (internal target 09:00 WIB)
**Hackathon:** HSK Chain Horizon Hackathon · Seoul — https://dorahacks.io/hackathon/hskchainseoul/detail
**Track:** Track 2 — Agent Payments & A2A Settlement
**Team name (also `merchant_name`, must stay consistent):** kadocay
**Repo (public):** https://github.com/kadocay/hsk-track2-agent-payments

> Fill the bracketed placeholders AFTER the live demo runs (Dec 2).
> Do not submit before the video link and the live-demo evidence are in.

## Title (paste into DoraHacks)

Agent Payments & A2A Settlement on HSP — Two Agents Paying Each Other On-Chain

## Short description / tagline

Two autonomous agents settle a payment between themselves through HashKey
Settlement Platform (HSP): the merchant-agent bills, the payer-agent checks
its balance, signs in its own wallet, and HSP executes and verifies the
settlement on-chain. No human in the middle of the transaction.

## Long description (paste into DoraHacks)

**The problem.** AI agents can already browse, write code, and negotiate —
but they cannot pay each other. There is no safe, auditable way for one agent
to charge another agent and settle on-chain. That is the machine-economy gap
this project closes.

**What we built.** An end-to-end agent-to-agent payment demo on HSP
(HashKey Settlement Platform), built on the HSP QA MCP:

1. **Merchant-agent** — takes a payee + USD amount, creates an order via HSP
   and produces a Cart Mandate (Payment Mandate) anyone can pay.
2. **Payer-agent** — fetches the order, checks the total, verifies its own
   wallet balance first (it never signs when funds are insufficient), signs
   the payment in its own wallet, and submits it through the HSP Gateway.
3. **HSP Gateway** — verifies the mandate + signature, executes the payment
   on-chain, and returns a final status (`SUCCESS` / `FAILED`) anyone can
   re-check with `query_payment`.

**Safety by design.** No private key, seed, or secret ever touches the code —
signing is manual, in the payer's own wallet (Rabby, Sepolia network). Every
sign/send step requires an explicit confirmation. Token addresses, decimals,
and payment protocols are never hardcoded; they come from `get_chain_config`
at runtime.

**Demo evidence.** Live run 2 Dec 2026 ~21:03 WIB from the VPS
85.190.110.42, amount 1 USD, on Ethereum Sepolia (chain 11155111, USDC
0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238, EIP-3009) — full demo output
in English:

- Live demo: `payment_request_id` **PAY-mx6701b5-3276** (order
  ORDER-mx6701b5-98be, flow 8b1f1247-f284-4350-b525-93a6cc2386e2) —
  final status **`payment-safe`** ("Block safe confirmed", HSP
  `query_payment`, reached inside the demo at poll #35, exit 0).
  On-chain: tx
  `0x0e267ca842a07e26bc351131e6a95e34d4c9269b4042f62c72c1388c83ebf5e4`
  (Sepolia block 12257132), merchant received exactly 1.000301 USDC.
  Etherscan: https://sepolia.etherscan.io/tx/0x0e267ca842a07e26bc351131e6a95e34d4c9269b4042f62c72c1388c83ebf5e4
  Full log: `docs/demo-live-log.txt` in the repo.
- Demo video (2 min 30 s): https://www.youtube.com/watch?v=ezcSo6ghM7I
  (Unlisted, KANG JJ channel; final corrected version uploaded 2 Dec ~21:29 WIB
  — the first upload cUanZo7AsZo had a defective last ~23 s and was deleted)

**How it ran.** The demo's poll loop (72×5 s) followed the status from
`payment-submitted` to `payment-included` to `payment-safe` and exited 0 —
no manual re-check was needed. The video shows this sequence truthfully —
no status in it is staged. (An earlier run the same evening, PAY-mx65crpp-3c80,
also reached payment-safe with tx 0xb0e0ffebdf7227508090cf6f8bb48abdb43a014ce0017a18e176c66fa9431937;
this submission uses the cleaner English run above.)

**Next step if we win.** Winners must deploy on HSK Chain mainnet to claim
the prize — the settlement flow is built to carry over to mainnet (chain ID
177). The live demo ran on Ethereum Sepolia (chain 11155111) per the official
HSP payment-testing path (Circle faucet); the code is config-driven and the
HSK testnet path (chain ID 133) is available via `.env`.

## DoraHacks form checklist (status 2 Dec 20:35 WIB)

- [x] Repo public, code pushed (latest commit c84ec1e, 2 Dec 21:30 WIB)
- [x] Repo hygiene checked 1 Dec 17:40 WIB: `git ls-files` shows only
      `.env.example` matching env/pem/key/secret — no `.env`, no private key,
      no `node_modules/` or `dist/` tracked
- [x] `BUILD-VPS-2026-12-01.md` tracked in the repo
- [x] DoraHacks registration — VERIFIED 2 Dec ~21:32 WIB (account already
      registered, "Submit Build" button present)
- [x] Live demo end-to-end — DONE 2 Dec ~21:03 WIB (English run): Sepolia,
      1 USD, `payment_request_id` PAY-mx6701b5-3276, status `payment-safe`
      (poll #35, demo exit 0), tx
      0x0e267ca842a07e26bc351131e6a95e34d4c9269b4042f62c72c1388c83ebf5e4
      (log `docs/demo-live-log.txt`)
- [x] Demo video recorded (2 min 30 s, terminal + narration, file
      `docs/demo-video.mp4`) — [x] uploaded to YouTube unlisted,
      https://www.youtube.com/watch?v=ezcSo6ghM7I, link pasted above
- [x] All DoraHacks required fields filled, GitHub + video links pasted —
      **SUBMITTED 2 Dec ~21:37 WIB, build https://dorahacks.io/build/52978,
      status Under Review** (contacts: Telegram @Rarati123, Discord pehong0639)

## After submitting

- Save the submission page URL + a screenshot in `docs/submission-proof.md`
- Record the submit time (must be < 11:00 WIB, 3 Dec 2026)
- Demo Day 5 Dec 2026; winners announced 6 Dec 2026
