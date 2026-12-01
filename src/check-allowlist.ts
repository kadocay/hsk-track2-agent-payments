/**
 * Cek status allowlist HSP QA — perintah cek EKSPLISIT.
 *
 * Yang dicek:
 * 1. GET https://mcp-qa.hashkeymerchant.com/health (harapan: {"status":"ok"}).
 * 2. IP egress publik mesin ini (untuk dibandingkan dengan IP yang di-allowlist).
 *
 * INTERPRETASI HASIL — baca dengan hati-hati:
 * - 200 + {"status":"ok"}: endpoint bisa dijangkau. INI BUKAN BUKTI allowlist
 *   sudah aktif — health check hanya membuktikan proses server hidup.
 *   Allowlist tetap harus dikonfirmasi HSP sebelum konek MCP.
 * - 403 Cloudflare ("You are unable to access hashkeymerchant.com"):
 *   proteksi bot Cloudflare memblokir curl/fetch polos dari VM ini.
 *   Hasil ini TIDAK MENENTUKAN status allowlist (allowlist HSP itu lapisan lain).
 *   Bila ini yang terjadi, jangan simpulkan allowlist gagal — tunggu konfirmasi HSP.
 * - Error jaringan lain: laporkan apa adanya.
 *
 * Script ini TIDAK konek ke MCP dan TIDAK melakukan transaksi apa pun.
 *
 * Penggunaan: npm run check:allowlist
 * Kode keluar: 0 = health OK, 2 = tidak dapat disimpulkan (mis. Cloudflare),
 * 1 = error lain.
 */

import { ALLOWLISTED_IP, ALLOWLISTED_IPS, HSP_HEALTH_URL } from "./config.js";

async function fetchText(url: string, timeoutMs = 15000): Promise<{
  status: number;
  body: string;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
      },
      signal: controller.signal,
    });
    const body = await response.text();
    return { status: response.status, body };
  } finally {
    clearTimeout(timer);
  }
}

async function main(): Promise<number> {
  console.log("=== Cek Allowlist HSP QA ===");
  console.log(`Health endpoint : ${HSP_HEALTH_URL}`);
  console.log(`IP yang diminta : ${ALLOWLISTED_IP} (via grup Telegram, 29 Nov 2026 21:54 WIB)`);
  console.log("");

  // 1. IP egress mesin ini.
  try {
    const ip = await fetchText("https://api.ipify.org", 10000);
    console.log(`IP egress mesin ini: ${ip.body.trim()}`);
    console.log(`IP yang sudah ✅ di sheet: ${ALLOWLISTED_IPS.join(", ")}`);
    if (!ALLOWLISTED_IPS.includes(ip.body.trim() as never)) {
      console.log(
        "PERHATIAN: IP egress saat ini TIDAK ADA di daftar allowlist. " +
          "Egress VM ini tidak stabil (NAT pool 104.29.192.x–200.x, berubah tiap request) — " +
          "bila koneksi MCP gagal, kemungkinan besar ini penyebabnya. " +
          "Tambah baris baru di sheet HSP QA Access Request untuk IP ini (jangan edit baris lama) " +
          "atau jalankan dari mesin dengan IP yang sudah di-allowlist.",
      );
    } else {
      console.log("IP egress saat ini ADA di daftar allowlist.");
    }
  } catch (error) {
    console.log(`Tidak bisa membaca IP egress: ${String(error)}`);
  }
  console.log("");

  // 2. Health check.
  try {
    const result = await fetchText(HSP_HEALTH_URL);
    console.log(`Health check HTTP ${result.status}`);
    console.log(`Respons: ${result.body.slice(0, 500)}`);
    if (result.status === 200 && result.body.includes('"status":"ok"')) {
      console.log("");
      console.log("HASIL: endpoint HSP QA bisa dijangkau (health OK).");
      console.log(
        "INGAT: ini BUKAN bukti allowlist aktif. Lanjutkan ke `npm run mcp:tools` " +
          "HANYA bila HSP sudah mengonfirmasi allowlist.",
      );
      return 0;
    }
    if (result.status === 403 && result.body.includes("Cloudflare")) {
      console.log("");
      console.log(
        "HASIL: TIDAK DAPAT DISIMPULKAN — Cloudflare memblokir request polos dari VM ini (HTTP 403).",
      );
      console.log(
        "Ini proteksi bot Cloudflare, BUKAN status allowlist HSP. Tunggu konfirmasi HSP, " +
          "lalu uji koneksi MCP lewat `npm run mcp:tools`.",
      );
      return 2;
    }
    console.log("");
    console.log(`HASIL: health check tidak OK (HTTP ${result.status}). Laporkan apa adanya.`);
    return 1;
  } catch (error) {
    console.log("");
    console.log(`HASIL: health check gagal — error jaringan: ${String(error)}`);
    return 1;
  }
}

main()
  .then((code) => process.exit(code))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
