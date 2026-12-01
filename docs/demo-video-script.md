# Demo Video Script — Track 2 Agent Payments (2–3 min)

**Status 1 Des 2026:** script siap direkam. Rekam versi LIVE begitu koneksi MCP QA
berhasil dari mesin eksekusi (lihat `BUILD-2026-12-01.md` — VM ini diblokir
Cloudflare, jadi rekaman dilakukan dari mesin dengan IP stabil / mesin kadocay).
Bila sampai 2 Des sore demo live belum jalan, rekam versi DRY-RUN dan sebutkan
itu dengan jelas di video (jangan klaim live bila simulasi).

**Format:** rekam layar terminal + narasi suara (bahasa Inggris sederhana).
Target 2–3 menit. Tampilkan terminal fullscreen, font besar.

---

## 0:00–0:20 — Masalah

> "AI agents can already browse, write code and negotiate — but they cannot pay
> each other. There is no safe, auditable way for one agent to charge another
> agent and settle on-chain. That is the machine economy gap."

Tampilkan: judul proyek + arsitektur singkat (teks di README).

## 0:20–1:00 — Arsitektur (tampilkan diagram README)

> "We built two agents on top of HashKey Settlement Platform, HSP.
> The merchant-agent creates an order and a Payment Mandate through HSP's MCP.
> The payer-agent fetches the order, checks its balance first — it never signs
> when funds are insufficient — then signs in its own wallet and submits the
> payment through the HSP Gateway, which verifies and executes it on-chain.
> Every step is verifiable with query_payment."

Tampilkan: `README.md` bagian alur (6 langkah).

## 1:00–2:00 — Demo live (atau dry-run bila live belum tersedia)

Perintah yang dijalankan di terminal (live):

```bash
npm run mcp:tools          # 7 tools HSP tersedia
npm run mcp:chain-config   # network hashkey-testnet, chain 133, token dari server
npm run demo -- --confirm --allowlist-confirmed --amount 1
```

Narasi saat jalan:

> "Merchant creates a one-dollar order. Payer fetches it, prepares the payment,
> balance check passes, then signs manually in the wallet — no private key ever
> touches the code. Submit, and query_payment confirms: SUCCESS."

Tampilkan jelas di layar: `payment_request_id` + status akhir `SUCCESS`.

### Versi dry-run (fallback — sebutkan di video)

```bash
npm run demo:dry
```

Narasi:

> "This run is a simulation — the live HSP connection is still blocked by
> Cloudflare from this machine, and we are moving execution to a stable-IP
> machine. The full flow, the balance guard and the manual signing are exactly
> as shown."

## 2:00–2:30 — Verifikasi + penutup

> "The settlement status comes from HSP itself, not from our code — anyone can
> re-check it with query_payment. Next: deploy the settlement contracts on HSK
> Chain mainnet if we win. Code is public on GitHub — link in the description."

Tampilkan: log akhir + link repo GitHub.

---

## Checklist rekaman

- [ ] Terminal font besar, tidak ada secret di layar (tidak ada `.env`, tidak ada key)
- [ ] `payment_request_id` + `SUCCESS` terbaca jelas (versi live)
- [ ] Bila dry-run: kata "simulation" diucapkan + ditulis di layar
- [ ] Durasi 2–3 menit, upload YouTube unlisted / Loom, link dicatat di `SUBMISSION.md`
