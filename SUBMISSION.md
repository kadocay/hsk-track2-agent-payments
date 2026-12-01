# Checklist Submission — Track 2 Agent Payments

**Hackathon:** HSK Chain Horizon Hackathon · Seoul (DoraHacks)
**Deadline: 3 Des 2026, 11:00 WIB (13:00 KST). Target internal: 09:00 WIB.**

> Centang kotak dengan `[x]` saat selesai. Jangan submit sebelum semua
> kotak wajib tercentang.

## 1. Akun & registrasi

- [ ] Akun DoraHacks sudah login (halaman hackathon menampilkan "Submit Build")
- [ ] Terdaftar sebagai peserta hackathon ini (bukan hanya pre-registration)
- [ ] Tim 1–5 orang (catat anggota tim bila lebih dari 1 orang):
      - Anggota: kadocay (lead)
      - Anggota tambahan: _isi bila ada_
- [ ] Nama tim (dipakai juga sebagai `merchant_name` — HARUS konsisten):
      `kadocay`

## 2. Repo GitHub publik

- [x] Repo GitHub publik dibuat (nama repo: hsk-track2-agent-payments)
      URL: https://github.com/kadocay/hsk-track2-agent-payments
- [x] Kode di-push dari `~/workspace/hsk-hackathon/track2-agent-payments/`
      (commit fcaaa4318859849d0364cbc2499fa8dfa11d622a, 1 Des 2026; verifikasi
      via browser: Public, README tampil)
- [ ] `README.md` terbaca dengan baik di halaman repo
- [ ] **TIDAK ADA file rahasia di repo** — verifikasi sebelum push pertama:
  - [ ] Tidak ada `.env` (hanya `.env.example`)
  - [ ] Tidak ada private key / seed / `.pem` / `.key` / `app_secret`
  - [ ] Tidak ada `node_modules/` atau `dist/` yang ter-commit
  - [ ] Perintah cek: `git status` + `git ls-files | grep -i -E "env|pem|key|secret"` kosong
- [ ] Lisensi dicantumkan (MIT — sudah di `package.json`)

## 3. Proyek (yang dinilai juri)

- [ ] Proyek dibangun di HSK Chain (Track 2 — HSP)
- [ ] Menggunakan HSP (wajib untuk Track 2) — via MCP QA
- [ ] Demo end-to-end jalan: merchant create_order → payer bayar → `SUCCESS`
      - Bukti (pilih yang tersedia):
      - [ ] Log live tersimpan di `docs/demo-live-log.txt`
      - [ ] `payment_request_id` + status akhir tercatat
      - [ ] Fallback (bila allowlist belum datang): log `--dry-run` + bukti
            permintaan allowlist, dijelaskan jujur di video
- [ ] Kode orisinal, dibangun selama hackathon (20 Nov – 3 Des 2026)

## 4. Video demo

- [ ] Video direkam (target 2–3 menit)
- [ ] Isi video: masalah → arsitektur → demo live/simulasi → verifikasi status
- [ ] Video diunggah (YouTube unlisted / Loom / sejenisnya) dan link bisa dibuka
      URL video: _isi_
- [ ] Bila demo memakai `--dry-run`, video MENYEBUTKAN itu dengan jelas
      (jangan klaim live bila simulasi)

## 5. Form submission DoraHacks

- [ ] Semua field wajib terisi (judul, deskripsi, track = Track 2)
- [ ] Link GitHub publik ditempel
- [ ] Link video demo ditempel
- [ ] Deskripsi menjelaskan: apa yang dibangun, kenapa penting, cara kerja
      (merchant-agent + payer-agent + HSP Gateway), dan status allowlist
      dengan jujur bila masih menunggu
- [ ] Tidak ada klaim yang tidak bisa dibuktikan (mis. jangan klaim mainnet
      bila demo di testnet/QA)

## 6. Setelah submit (bila lolos / menang)

- [ ] Pemenang WAJIB deploy ke HSK Chain mainnet untuk klaim hadiah
      (belum dilakukan saat submit — hanya bila menang)
- [ ] Demo Day 5 Des 2026 (Seoul / online) — siapkan pitch bila terpilih
- [ ] Pengumuman pemenang 6 Des 2026; hadiah dalam 14 hari kerja

## 7. Bukti submission

- [ ] URL halaman submission tersimpan: _isi_
- [ ] Screenshot halaman submission tersimpan di `docs/submission-proof.md`
- [ ] Waktu submit tercatat (harus < 11:00 WIB 3 Des 2026): _isi_
