# DoraHacks Submission Draft — Track 2 Agent Payments

**Prepared:** 1 Dec 2026, 17:40 WIB (research stage — NOT submitted)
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
signing is manual, in the payer's own wallet (OKX Agentic Wallet). Every
sign/send step requires an explicit confirmation. Token addresses, decimals,
and payment protocols are never hardcoded; they come from `get_chain_config`
at runtime.

**Demo evidence.** [FILL AFTER DEC 2 DEMO — live run from the VPS
85.190.110.42, amount 1 USD, target SUCCESS. Paste `payment_request_id` and
final status here, and the video link below.]

- Live demo: [payment_request_id + query_payment status — FILL IN]
- Demo video (2–3 min): [VIDEO LINK — FILL IN]

**Honest status note (keep in the description if the live demo is not ready
by submission time — do not claim a live demo that did not happen):**
The live HSP connection was initially blocked from our first machine
(Cloudflare 403 + unstable egress IP), so execution moved to a VPS with a
static IP (85.190.110.42) after HSP allowlisting. [If submitting on dry-run:
"The video shows a dry-run simulation and says so clearly; the full flow,
balance guard, and manual signing are exactly as shown."]

**Next step if we win.** Winners must deploy on HSK Chain mainnet to claim
the prize — the settlement flow is built to carry over to mainnet (chain ID
177; QA/testnet used here is chain ID 133).

## DoraHacks form checklist (status 1 Dec 17:40 WIB)

- [x] Repo public, code pushed (latest commit 9d9be67; see note below)
- [x] Repo hygiene checked 1 Dec 17:40 WIB: `git ls-files` shows only
      `.env.example` matching env/pem/key/secret — no `.env`, no private key,
      no `node_modules/` or `dist/` tracked
- [ ] `BUILD-VPS-2026-12-01.md` is still untracked locally — commit + push it
      before submitting so the repo matches the workspace
- [ ] DoraHacks registration — UNVERIFIED (page earlier showed "Submit Build" /
      "Unregister", suggesting the account may already be registered; confirm
      in the browser before submitting)
- [ ] Live demo end-to-end (HSP ✅ for VPS IP 85.190.110.42 arrived 2 Dec 19:20 WIB, row 51; run `mcp:tools` → `mcp:chain-config` → live demo 1 USD from the VPS, then record the video)
- [ ] Demo video recorded (script ready in `docs/demo-video-script.md`,
      2–3 min, terminal + narration) and uploaded (YouTube unlisted / Loom)
- [ ] All DoraHacks required fields filled, GitHub + video links pasted

## After submitting

- Save the submission page URL + a screenshot in `docs/submission-proof.md`
- Record the submit time (must be < 11:00 WIB, 3 Dec 2026)
- Demo Day 5 Dec 2026; winners announced 6 Dec 2026
