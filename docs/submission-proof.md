# Submission Proof — HSK Chain Horizon Hackathon · Seoul, Track 2

**Submitted:** Wed 2 Dec 2026 ~21:37 WIB (deadline was Thu 3 Dec 2026 11:00 WIB)
**Status:** Under Review (DoraHacks confirmed "Build Submitted!")

## Links

- **Submitted project:** https://dorahacks.io/build/52978
- **Hackathon builds list:** https://dorahacks.io/hackathon/hskchainseoul/build (project under "Your Build", status Under Review, Track "Agent Payments & A2A Settlement (HSP: HashKey Settlement Platform)")
- **Repo (public):** https://github.com/kadocay/hsk-track2-agent-payments (commit c84ec1e)
- **Demo video (Unlisted):** https://www.youtube.com/watch?v=ezcSo6ghM7I

## What was submitted

- **Title:** Agent Payments & A2A Settlement on HSP — Two Agents Paying Each Other On-Chain
- **Team:** kadocay — solo team (1 person)
- **Track:** Track 2 — Agent Payments & A2A Settlement
- **Brief (shortened to fit DoraHacks 256-char limit, same meaning):** "Two autonomous agents settle a payment between themselves via HSP (HashKey Settlement Platform): merchant-agent bills, payer-agent checks balance, signs in its own wallet, and HSP executes and verifies settlement on-chain — no human in the middle."
- **Long description:** full text in `docs/dorahacks-description-draft.md`
- **Logo:** letter "A" (DoraHacks built-in letter logo; no file uploaded)
- **Contacts (visible only to organizers/support):** Telegram @Rarati123, Discord pehong0639 (filled in by kadocay himself)

## Live demo evidence (in the submission)

- **Payment:** PAY-mx6701b5-3276, 1.000301 USDC, status **payment-safe** ("Block safe confirmed")
- **Tx:** 0x0e267ca842a07e26bc351131e6a95e34d4c9269b4042f62c72c1388c83ebf5e4 (Sepolia block 12257132)
- **Etherscan:** https://sepolia.etherscan.io/tx/0x0e267ca842a07e26bc351131e6a95e34d4c9269b4042f62c72c1388c83ebf5e4
- **Log:** `docs/demo-live-log.txt`

## What happens next

- **Demo Day:** 5 Dec 2026 — selected teams present (in person in Seoul gets priority)
- **Winners announced:** 6 Dec 2026
- **If selected for Demo Day / win:** must deploy the settlement flow on HSK Chain **mainnet** (chain ID 177) to claim the prize. The code is config-driven; the HSK testnet path (chain ID 133) is available via `.env`.
- The build can still be edited on DoraHacks before judging ("Manage Submission").
