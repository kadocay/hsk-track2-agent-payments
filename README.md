# Track 2 — Agent Payments & A2A Settlement (HSP)

**HSK Chain Horizon Hackathon · Seoul (DoraHacks) — Track 2**
**Tim:** kadocay · **Deadline submit: 3 Des 2026, 11:00 WIB**
**Status 1 Des 2026: Repo publik ✅ — demo live BLOCKED dari VM ini (Cloudflare 403 + egress IPv6, bukan allowlist). Butuh mesin eksekusi ber-IP stabil. Mode dry-run jalan. Detail: `BUILD-2026-12-01.md`.**

## Konsep

**Demo pembayaran antar-agent end-to-end lewat HSP (HashKey Settlement Platform).**

Dua agent otonom bertransaksi satu sama lain tanpa perantara manusia:

1. **Merchant-agent** — berperan sebagai penjual. Ia menerima syarat pembayaran
   (penerima + jumlah USD), lalu membuat order lewat HSP dan menghasilkan
   **Cart Mandate** (Payment Mandate) yang bisa dibayar siapa pun.
2. **Payer-agent** — berperan sebagai pembeli. Ia mengambil order itu, memeriksa
   total yang harus dibayar, memastikan saldo wallet-nya cukup, menandatangani
   pembayaran di wallet-nya sendiri, lalu mengirim pembayaran lewat HSP Gateway.
3. **HSP Gateway** — memverifikasi mandate + signature, mengeksekusi pembayaran
   on-chain, dan mengembalikan status akhir (`SUCCESS` / `FAILED`) yang bisa
   diverifikasi siapa pun lewat `query_payment`.

Yang didemonstrasikan: **satu agent bisa menagih agent lain, dan agent lain bisa
membayarnya, dengan otorisasi yang bisa diaudit (Mandate) — tanpa manusia
menjadi perantara di tengah transaksi.** Inilah inti "Machine Economy" yang
dicari track ini: pembayaran antar-agent yang aman, teraudit, dan on-chain.

### Alur (6 langkah)

```
merchant-agent                 HSP MCP QA                    payer-agent
     |                              |                              |
     |-- create_order ------------->|  (Cart Mandate dibuat)       |
     |<-- payment_request_id -------|                              |
     |                              |<-- get_order -----------------|
     |                              |-- prepare_payment ----------->|
     |                              |    (token_total_raw)         |
     |                              |--- cek saldo payer --------->|
     |                              |    (STOP bila kurang)        |
     |                              |<-- finalize_payment ---------|
     |                              |    (payload tanda tangan)    |
     |                              |--- tanda tangan MANUAL ------>|
     |                              |    (wallet payer, OKX)       |
     |                              |<-- submit_payment -----------|
     |                              |--- query_payment ----------->|
     |                              |    (SUCCESS / FAILED)        |
```

### Arsitektur

```
┌──────────────────┐      MCP Streamable HTTP      ┌──────────────────────┐
│  merchant-agent  │ ─────────────────────────────▶│  HSP MCP QA          │
│  (src/)          │  create_order                 │  mcp-qa.hashkey...   │
└──────────────────┘                               │  App Key/Secret:     │
                                                   │  dikelola pusat      │
┌──────────────────┐                               │  (peserta tidak      │
│  payer-agent     │ ─────────────────────────────▶│   konfigurasi)       │
│  (src/)          │  get/prepare/finalize/        └──────────┬───────────┘
│  + ManualSigner  │  submit/query_payment                   │
│  (wallet OKX)    │                                         │ Gateway
└──────────────────┘                                         ▼
                                                   ┌──────────────────────┐
                                                   │  HSK Chain testnet   │
                                                   │  chain ID 133        │
                                                   │  (mainnet: 177)      │
                                                   └──────────────────────┘
```

### Aturan keamanan (tidak bisa ditawar)

- **Tidak ada private key / seed / secret di repo ini.** Penandatanganan
  dilakukan manual oleh tim di wallet mereka (OKX Agentic Wallet).
- **Tidak ada transaksi tanpa persetujuan eksplisit.** Setiap langkah
  sign/send meminta konfirmasi `YA` di terminal; mode live juga wajib
  flag `--confirm`.
- **Jangan tanda tangan bila saldo kurang.** Saldo dicek sebelum
  `finalize_payment`; bila kurang, alur berhenti sebelum signature dibuat.
- **Alamat token TIDAK PERNAH di-hardcode.** Semua alamat token, decimals,
  dan payment protocol berasal dari tool `get_chain_config` saat runtime.
- **`merchant_authorization` TIDAK PERNAH dikirim** — itu dibuat server HSP.
- **`amount.currency` HARUS `"USD"`**, `merchant_name` sama persis di semua
  order, `pay_to` alamat EVM 42 karakter (`0x...`).

## Struktur repo

```
track2-agent-payments/
├── README.md            # dokumen ini
├── PLAN.md              # rencana build sampai 3 Des 11:00 WIB
├── SUBMISSION.md        # checklist submission DoraHacks
├── package.json         # TypeScript + MCP SDK + ethers + tsx
├── tsconfig.json
├── .env.example         # contoh konfigurasi (tanpa secret)
├── .gitignore           # .env, node_modules, kunci — tidak pernah di-commit
└── src/
    ├── config.ts        # endpoint, chain ID, validasi (tanpa alamat token)
    ├── types.ts         # tipe bersama (ChainConfig, Order, PaymentFlow, ...)
    ├── mcp-client.ts    # koneksi MCP eksplisit + pemanggilan tool
    ├── merchant-agent.ts# create_order (validasi + tanpa merchant_authorization)
    ├── payer-agent.ts   # get/prepare -> cek saldo -> finalize -> submit -> poll
    ├── signer.ts        # ManualSigner: tanda tangan manual di wallet + prompt YA
    ├── check-allowlist.ts # cek health endpoint + IP egress (tanpa konek MCP)
    ├── list-tools.ts    # daftar tool + inputSchema (konek MCP eksplisit)
    └── demo.ts          # CLI: --dry-run (simulasi) / live (--confirm)
```

## Cara menjalankan

```bash
# 1. Install
npm install

# 2. Cek tipe (tanpa koneksi apa pun)
npm run typecheck

# 3. Simulasi lengkap (tanpa jaringan, tanpa MCP, tanpa transaksi)
npm run demo:dry

# 4. Cek allowlist (setelah HSP mengonfirmasi IP 104.29.194.57)
npm run check:allowlist

# 5. Daftar tool HSP (konek MCP eksplisit — HANYA setelah allowlist OK)
npm run mcp:tools

# 6. Demo LIVE (baca peringatan di bawah sebelum menjalankan)
cp .env.example .env   # lalu isi PAY_TO_ADDRESS + PAYER_ADDRESS
npm run demo -- --confirm --allowlist-confirmed
```

### Mode live — baca dulu

Mode live HANYA boleh jalan bila **ketiga** syarat ini terpenuhi:

1. HSP sudah mengonfirmasi IP `104.29.194.57` di-allowlist.
2. `.env` sudah diisi (`PAY_TO_ADDRESS`, `PAYER_ADDRESS`, `MERCHANT_NAME`).
3. Wallet payer sudah didanai **manual oleh tim** dengan test token yang
   persis dari `get_chain_config` (cek via `npm run mcp:tools` +
   `get_chain_config`).

Mode live tetap meminta konfirmasi `YA` di terminal sebelum konek, sebelum
tanda tangan, dan sebelum submit. Tanpa `--confirm`, mode live menolak jalan.

## Status saat ini (1 Des 2026 ~15:45 WIB)

| Item | Status |
|---|---|
| Kerangka repo + kode + dokumen | ✅ Selesai |
| `npm install` + `tsc --noEmit` + `npm run build` | ✅ Lolos (1 Des 2026, log di `logs/`) |
| `npm run demo:dry` | ✅ Jalan, simulasi lengkap (log di `logs/demo-dry-2026-12-01.txt`) |
| `npm run mcp:chain-config` (baru) | ✅ Kode siap — butuh koneksi MCP live |
| Allowlist HSP (4 IP) | ✅ Sheet ✅ semua (dicek 1 Des 12:35 WIB): 104.29.197.139, 104.29.194.57, 104.29.194.33, 104.29.193.195 |
| Koneksi MCP QA dari VM ini | ❌ **BLOCKED — lihat di bawah** |
| Wallet payer + pendanaan test token | ⏸️ Manual oleh tim (belum dilakukan — butuh `get_chain_config` live dulu) |
| Demo video | ⏸️ Script siap (`docs/demo-video-script.md`) — rekam setelah demo live jalan |
| Repo GitHub publik | ⏳ Dibuat 1 Des 2026 (lihat `BUILD-2026-12-01.md`) |

### ⛔ Blocker: VM ini TIDAK BISA konek ke MCP QA (terbukti 1 Des 2026)

1. **Cloudflare memblokir semua request dari VM ini** — `GET /health` dan
   `POST` MCP sama-sama HTTP 403 "Attention Required", bahkan dengan header
   browser lengkap. Ini proteksi bot (TLS fingerprint + IP datacenter),
   bukan allowlist HSP.
2. **Server melihat egress IPv6, bukan IPv4 allowlist** — Cloudflare mencatat
   IP VM sebagai `2606:54c1:1:*` (berubah tiap request), padahal allowlist
   hanya berisi IPv4. Semua traffic VM lewat egress proxy
   (`hatch-egress-proxy`), jadi IP asal tidak bisa dikontrol dari VM.
3. **Egress IPv4 pun tidak stabil** — 11 IP berbeda terukur 29 Nov–1 Des
   (192.133, 193.195, 193.196, 194.33, 194.57, 194.187, 196.209, 196.210,
   197.139, 200.165, 200.237); hanya ~50% yang ada di allowlist.
   Menambah baris IP satu per satu TIDAK menyelesaikan masalah.

**Jalan keluar (butuh keputusan kadocay):** jalankan demo dari mesin dengan
IP stabil + jaringan normal — mesin kadocay sendiri, atau VPS murah dengan
IPv4 statis. IP mesin itu ditambahkan ke sheet (baris baru, jangan edit yang
lama), tunggu ✅, lalu `npm run mcp:tools` → `npm run mcp:chain-config` →
demo live. Detail lengkap + bukti: `BUILD-2026-12-01.md`.

## Risiko terbesar

1. **Allowlist tidak kunjung dikonfirmasi — dan IP egress VM TIDAK STABIL.**
   IP egress IPv4 VM berubah-ubah tiap request (terukur 29 Nov ~22:05 WIB:
   `104.29.194.57`, `104.29.200.237`, `104.29.200.165`, `104.29.192.133`,
   `104.29.193.195` — semuanya dalam rentang 104.29.192.x–200.x, kemungkinan
   NAT pool). Permintaan allowlist single-IP `104.29.194.57` kemungkinan
   TIDAK CUKUP — koneksi MCP bisa keluar dari IP lain di pool yang sama.
   Mitigasi: minta HSP allowlist **rentang** (mis. `104.29.192.0/20`, mencakup
   192–207) atau jalankan demo dari mesin dengan IP stabil. Bila allowlist
   tak kunjung datang sampai 2 Des, submit dengan demo simulasi + bukti
   permintaan allowlist (bukan ideal, tapi lebih baik daripada tidak submit).
2. **Cloudflare memblokir request dari VM** — `curl` polos ke
   `mcp-qa.hashkeymerchant.com/health` kena HTTP 403 Cloudflare (29 Nov).
   Itu proteksi bot, terpisah dari allowlist. Bila MCP SDK dari VM juga
   diblokir, jalankan demo dari mesin lain (IP-nya harus ikut di-allowlist).
3. **Bentuk argumen tool live berbeda dari panduan** — dokumentasi HSP
   sempat menampilkan dua versi API. Mitigasi: `npm run mcp:tools`
   mencetak `inputSchema` tiap tool; sesuaikan satu tempat
   (`merchant-agent.ts` / `payer-agent.ts`) bila berbeda.
4. **Test token** — tidak ada faucet di panduan; wallet harus didanai manual
   dengan token pada alamat kontrak persis dari `get_chain_config`.
   HSK testnet hanya mendukung HSK sebagai gas; USDC di HSK testnet
   tidak didukung (per halaman faucet DoraHacks).

## Referensi

- Brief + riset lengkap: `../brief.md`
- Agentic Payment Guide: https://dorahacks.io/hackathon/hskchainseoul/agentic-payment-guide
- HSP API docs: https://hashkey-merchant.github.io/en/index.html#/
- MCP QA: https://mcp-qa.hashkeymerchant.com/ (Streamable HTTP)
- Hackathon: https://dorahacks.io/hackathon/hskchainseoul/detail
