# Rencana Build — Track 2 Agent Payments

**Deadline submit: 3 Des 2026, 11:00 WIB.** Hari ini 29 Nov 2026 ~22:00 WIB
(kerangka selesai). Tersisa 4 hari kalender: 30 Nov, 1 Des, 2 Des, 3 Des (pagi).

**Prinsip:** tiap hari berakhir dengan sesuatu yang bisa didemokan. Bila satu hari
macet (mis. allowlist belum datang), hari berikutnya tetap jalan dengan fallback
yang sudah ditulis di tiap tahap.

---

## Hari 0 — 29 Nov malam (SELESAI)

**Target:** kerangka repo lengkap + terverifikasi.
**Kriteria selesai:**
- [x] Struktur repo + `README.md` + `PLAN.md` (file ini) + `SUBMISSION.md`
- [x] `package.json` + `tsconfig.json` + `.env.example` + `.gitignore`
- [x] `src/config.ts`, `types.ts`, `mcp-client.ts`, `merchant-agent.ts`,
      `payer-agent.ts`, `signer.ts`, `check-allowlist.ts`, `list-tools.ts`, `demo.ts`
- [x] `npm install` + `npm run typecheck` lolos (atau error dilaporkan jujur)
- [x] `npm run demo:dry` jalan dan mencetak simulasi lengkap
- [x] Permintaan allowlist IP 104.29.194.57 sudah dikirim (Telegram, 21:54 WIB)

---

## Hari 1 — 30 Nov: Konek MCP + `get_chain_config`

**Status 1 Des 2026 ~15:45 WIB — BLOCKED, pindah ke hari 2 (lihat BUILD-2026-12-01.md).**

1. Cek balasan HSP di grup Telegram — apakah IP sudah di-allowlist?
   - [x] **YA — 4 IP ✅ di sheet (dicek 1 Des 12:35 WIB).** Bukan cuma
     104.29.194.57: rows 42–45 (197.139, 194.57, 194.33, 193.195) ✅ semua.
   - [ ] **TAPI koneksi MCP dari VM ini tetap GAGAL** — Cloudflare 403 di
     `/health` maupun POST MCP (3x percobaan `npm run mcp:tools`, 1 Des).
     Server melihat egress IPv6 `2606:54c1:1:*` (berubah tiap request), bukan
     IPv4 allowlist. Menambah baris IP baru TIDAK menyelesaikan ini.
     **Keputusan yang dibutuhkan kadocay:** pindah eksekusi ke mesin ber-IP
     stabil (mesin sendiri / VPS IPv4 statis) — lihat BUILD-2026-12-01.md.
2. `npm run check:allowlist` — [x] jalan, exit 2 (Cloudflare, tidak dapat disimpulkan).
   Script diperbarui 1 Des: membandingkan egress dengan ke-4 IP allowlist.
3. `npm run mcp:tools` — [ ] **GAGAL 4x** (Cloudflare 403, Ray a630bc31698f3760
   dkk). Daftar tool + inputSchema BELUM didapat.
4. `get_chain_config` → `docs/chain-config-qa.json` — [ ] belum (butuh MCP).
   Script baru `npm run mcp:chain-config` (`src/chain-config.ts`) sudah siap.
5. Wallet payer + pendanaan — [ ] belum (butuh token dari `get_chain_config` live).

**Kriteria selesai hari 1:**
- [ ] `npm run mcp:tools` menampilkan ke-7 tool wajib — **BELUM, blocked**
- [ ] `docs/chain-config-qa.json` tersimpan — **BELUM, blocked**
- [ ] `.env` terisi — **BELUM**
- [ ] Wallet payer terdanai test token — **BELUM**

**Fallback bila allowlist belum datang:** kerjakan langkah 4–5 memakai data
dari dokumentasi (dicatat sebagai "belum terverifikasi live"), dan siapkan
naskah video demo dari mode `--dry-run`.

---

## Hari 2 — 1 Des: Alur merchant + payer (live)

**Tujuan:** satu pembayaran end-to-end berhasil di HSP QA.

1. `npm run demo -- --confirm --allowlist-confirmed --amount 1`
   (jumlah kecil dulu — 1 USD).
2. Bila gagal di tengah jalan, debug per langkah:
   - `create_order` gagal → cek `inputSchema` (hari 1 langkah 3) + validasi
     `merchant_name` / `pay_to` / `currency`.
   - `prepare_payment` gagal → cek `payment_request_id` + format argumen.
   - Saldo kurang → danai wallet manual, ulangi (jangan ubah kode).
   - `finalize_payment` / signature gagal → cek jenis signature yang diminta
     (EIP-712 / EIP-3009 / Permit2) dan sesuaikan instruksi di `signer.ts`.
   - `submit_payment` / `query_payment` gagal → catat respons mentah server.
3. Ulangi sampai **satu pembayaran mencapai `SUCCESS`** dan `query_payment`
   mengonfirmasinya. Simpan log lengkap ke `docs/demo-live-log.txt`.
4. Uji skenario gagal (penting untuk cerita demo):
   - Order dengan amount 0 → harus ditolak validasi lokal.
   - Saldo kurang → alur harus berhenti SEBELUM tanda tangan (bukti pengaman jalan).
   - (Opsional) `query_payment` untuk payment_request_id yang salah → error tertangani.

**Kriteria selesai hari 2:**
- [ ] Satu pembayaran live mencapai `SUCCESS` (log tersimpan)
- [ ] Penolakan amount 0 + saldo kurang terbukti berhenti sebelum sign
- [ ] Semua perbedaan argumen vs panduan sudah diperbaiki di kode + dicatat di README

**Fallback bila allowlist belum datang:** alur live tidak bisa diuji. Fokus ke
penyempurnaan demo simulasi + video; submit tetap dilakukan (lihat hari 4).

---

## Hari 3 — 2 Des: End-to-end + video demo

**Tujuan:** paket demo yang bisa dinilai juri tanpa menjalankan apa pun.

1. Jalankan demo live 2–3 kali (amount kecil, beda merchant_name konsisten)
   sampai stabil; simpan semua log + `payment_request_id` + status akhir.
2. Buat repo GitHub publik, push kode (pastikan `.env` + kunci TIDAK ikut —
   cek `git status` sebelum push pertama).
3. Rekam video demo (target 2–3 menit, bahasa Inggris sederhana):
   - 0:00–0:20 — masalah: agent tidak bisa saling membayar dengan aman.
   - 0:20–1:00 — arsitektur: merchant-agent + payer-agent + HSP Gateway.
   - 1:00–2:00 — demo live: terminal `npm run demo` (create order →
     sign manual di wallet → submit → `SUCCESS` via `query_payment`).
   - 2:00–2:30 — verifikasi on-chain / status + penutup (apa selanjutnya).
   - Bila demo live tidak tersedia (allowlist belum datang): rekam
     `--dry-run` + tampilkan bukti permintaan allowlist + jelaskan statusnya
     dengan jujur di video.
4. Tulis deskripsi proyek di DoraHacks (draf di `SUBMISSION.md`).

**Kriteria selesai hari 3:**
- [ ] Demo live stabil (atau fallback simulasi direkam + dijelaskan jujur)
- [ ] Repo GitHub publik sudah push, README terbaca tanpa `.env`
- [ ] Video demo selesai (file + link, durasi 2–3 menit)
- [ ] Draf submission DoraHacks selesai diisi

---

## Hari 4 — 3 Des (pagi): Submit

**Tujuan:** submission terkirim SEBELUM 11:00 WIB.

1. Periksa ulang `SUBMISSION.md` — semua kotak tercentang.
2. Submit di DoraHacks: isi semua field wajib, tempel link GitHub + video.
3. Verifikasi halaman submission menampilkan proyek dengan benar.
4. Simpan bukti submission (screenshot / URL) ke `docs/submission-proof.md`.

**Kriteria selesai hari 4:**
- [ ] Submission terkirim sebelum 11:00 WIB (bukti tersimpan)
- [ ] Link GitHub publik + video demo terlampir dan bisa dibuka

**Batas keras:** sistem DoraHacks menutup otomatis 11:00 WIB — submission
terlambat ditolak. Target internal: submit paling lambat **09:00 WIB**
untuk memberi ruang bila ada masalah teknis.

---

## Ketergantungan antar-hari

```
Hari 0 (kerangka) ──▶ Hari 1 (konek MCP + token + wallet)
                          │ (butuh: konfirmasi allowlist HSP)
                          ▼
                     Hari 2 (pembayaran live SUCCESS)
                          │ (butuh: hari 1 selesai)
                          ▼
                     Hari 3 (video + repo publik)
                          ▼
                     Hari 4 (submit < 11:00 WIB)
```

**Satu-satunya ketergantungan eksternal yang tidak bisa dikontrol:**
konfirmasi allowlist HSP. Bila sampai 2 Des pagi belum ada kabar, putuskan
bersama (kadocay): submit dengan demo simulasi, atau alihkan usaha ke
penyempurnaan naskah + dokumentasi. Jangan menunggu tanpa batas.
