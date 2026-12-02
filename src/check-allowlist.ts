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
  console.log("=== HSP QA Allowlist Check ===");
  console.log(`Health endpoint: ${HSP_HEALTH_URL}`);
  console.log(`Requested IP: ${ALLOWLISTED_IP} (via Telegram group, 29 Nov 2026 21:54 WIB)`);
  console.log("");

  // 1. IP egress mesin ini.
  try {
    const ip = await fetchText("https://api.ipify.org", 10000);
    console.log(`This machine's egress IP: ${ip.body.trim()}`);
    console.log(`IPs already ✅ in the sheet: ${ALLOWLISTED_IPS.join(", ")}`);
    if (!ALLOWLISTED_IPS.includes(ip.body.trim() as never)) {
      console.log(
        "WARNING: the current egress IP is NOT on the allowlist. " +
          "This VPS IP is static (85.190.110.42) — if the MCP connection fails, " +
          "this is most likely NOT the cause. " +
          "Add a new row in the HSP QA Access Request sheet for this IP (do not edit old rows) " +
          "or run from a machine whose IP is already allowlisted.",
      );
    } else {
      console.log("The current egress IP IS on the allowlist.");
    }
  } catch (error) {
    console.log(`Cannot read egress IP: ${String(error)}`);
  }
  console.log("");

  // 2. Health check.
  try {
    const result = await fetchText(HSP_HEALTH_URL);
    console.log(`Health check HTTP ${result.status}`);
    console.log(`Response: ${result.body.slice(0, 500)}`);
    if (result.status === 200 && result.body.includes('"status":"ok"')) {
      console.log("");
      console.log("RESULT: the HSP QA endpoint is reachable (health OK).");
      console.log(
        "NOTE: this is NOT proof the allowlist is active. Continue to `npm run mcp:tools` " +
          "ONLY once HSP has confirmed the allowlist.",
      );
      return 0;
    }
    if (result.status === 403 && result.body.includes("Cloudflare")) {
      console.log("");
      console.log(
        "RESULT: INCONCLUSIVE — Cloudflare blocks plain requests from this VM (HTTP 403).",
      );
      console.log(
        "This is Cloudflare bot protection, NOT the HSP allowlist status. Wait for HSP confirmation, " +
          "then test the MCP connection via `npm run mcp:tools`.",
      );
      return 2;
    }
    console.log("");
    console.log(`RESULT: health check not OK (HTTP ${result.status}). Report as-is.`);
    return 1;
  } catch (error) {
    console.log("");
    console.log(`RESULT: health check failed — network error: ${String(error)}`);
    return 1;
  }
}

main()
  .then((code) => process.exit(code))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
