import { Alert, Platform } from "react-native";
import * as Print from "expo-print";
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface WhatsAppApiConfig {
  apiUrl: string;
  apiKey: string;
  instanceName: string;
}

const STORAGE_KEY = "lendbook.whatsapp.config.v1";

export async function getWhatsAppConfig(): Promise<WhatsAppApiConfig> {
  const envUrl = process.env.EXPO_PUBLIC_WHATSAPP_API_URL || "https://lendbook-whatsapp-api.onrender.com";
  const envKey = process.env.EXPO_PUBLIC_WHATSAPP_API_KEY || "lendbook-wa-key-2026";
  const envInst = process.env.EXPO_PUBLIC_WHATSAPP_INSTANCE || "lendbook";

  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        apiUrl: String(parsed.apiUrl || envUrl).replace(/\/+$/, ""),
        apiKey: parsed.apiKey || envKey,
        instanceName: parsed.instanceName || envInst,
      };
    }
  } catch {
    // ignore
  }
  return { apiUrl: envUrl.replace(/\/+$/, ""), apiKey: envKey, instanceName: envInst };
}

export async function saveWhatsAppConfig(cfg: WhatsAppApiConfig) {
  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      apiUrl: cfg.apiUrl.trim().replace(/\/+$/, ""),
      apiKey: cfg.apiKey.trim(),
      instanceName: cfg.instanceName.trim(),
    })
  );
}

export function normalizeWhatsAppNumber(phone?: string | null): string {
  const digits = String(phone || "").replace(/[^\d]/g, "");
  if (!digits) return "";
  if (digits.startsWith("0") && digits.length === 10) {
    return "94" + digits.slice(1);
  }
  return digits;
}

export function notifyUser(title: string, message: string) {
  if (Platform.OS === "web" && typeof window !== "undefined" && typeof window.alert === "function") {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
}

function encodePdfText(s: string): string {
  return String(s).replace(/[^\x20-\x7E]/g, " ").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function toBase64Ascii(str: string): string {
  if (typeof btoa === "function") return btoa(str);
  return Buffer.from(str, "binary").toString("base64");
}

function buildSimplePdfBase64(params: {
  title: string;
  subtitle: string;
  refNo: string;
  rows: Array<[string, string]>;
}): string {
  const commands: string[] = [
    // Header navy banner
    "0.059 0.090 0.165 rg",
    "0 762 595 80 re f",
    // Emerald accent stripe
    "0.063 0.725 0.506 rg",
    "0 758 595 4 re f",
    // Brand title
    "BT /F2 20 Tf 1 1 1 rg 42 806 Td (LendBook Financial Services) Tj ET",
    `BT /F1 10 Tf 0.80 0.86 0.94 rg 42 786 Td (${encodePdfText(params.subtitle)}) Tj ET`,
    `BT /F1 9 Tf 0.80 0.86 0.94 rg 420 806 Td (Date: ${encodePdfText(new Date().toLocaleDateString())}) Tj ET`,
    // Document Title & Ref
    `BT /F2 15 Tf 0.059 0.090 0.165 rg 42 724 Td (${encodePdfText(params.title.toUpperCase())}) Tj ET`,
    `BT /F1 10 Tf 0.28 0.33 0.41 rg 42 706 Td (Reference: ${encodePdfText(params.refNo)}) Tj ET`,
    // Divider line
    "0.80 0.84 0.88 RG 1 w 42 694 m 553 694 l S",
  ];

  let y = 668;
  for (const [k, v] of params.rows.slice(0, 16)) {
    // Row background box
    commands.push("0.96 0.97 0.98 rg");
    commands.push(`42 ${y - 7} 511 24 re f`);
    commands.push("0.88 0.91 0.94 RG 0.5 w");
    commands.push(`42 ${y - 7} 511 24 re S`);
    commands.push(`BT /F2 10 Tf 0.20 0.25 0.33 rg 52 ${y + 1} Td (${encodePdfText(k)}) Tj ET`);
    commands.push(`BT /F1 10 Tf 0.06 0.09 0.16 rg 220 ${y + 1} Td (${encodePdfText(v || "-")}) Tj ET`);
    y -= 28;
  }

  // Footer
  commands.push("0.80 0.84 0.88 RG 0.75 w 42 86 m 553 86 l S");
  commands.push("BT /F1 9 Tf 0.39 0.45 0.55 rg 42 68 Td (Official computer-generated document from LendBook Cloud System.) Tj ET");
  commands.push("BT /F1 9 Tf 0.39 0.45 0.55 rg 42 54 Td (Authorized Digital Record  |  https://www.kaveesha.work) Tj ET");

  const ops = commands.join("\n");

  const objs = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >> endobj\n",
    `4 0 obj << /Length ${ops.length} >> stream\n${ops}\nendstream endobj\n`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
    "6 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const o of objs) {
    offsets.push(pdf.length);
    pdf += o;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return toBase64Ascii(pdf);
}

export async function buildMobilePdfBase64(params: {
  title: string;
  subtitle: string;
  refNo: string;
  rows: Array<[string, string]>;
  htmlFallback?: string;
}): Promise<string> {
  if (Platform.OS !== "web" && params.htmlFallback) {
    const result = await Print.printToFileAsync({ html: params.htmlFallback, base64: true });
    if (result.base64) return result.base64;
  }
  return buildSimplePdfBase64(params);
}

export async function sendWhatsAppPdfDirect(params: {
  phone: string;
  fileName: string;
  caption: string;
  pdfBase64: string;
}): Promise<{ ok: boolean; message: string }> {
  const num = normalizeWhatsAppNumber(params.phone);
  if (!num) {
    return { ok: false, message: "Customer does not have a valid WhatsApp / phone number." };
  }

  const cfg = await getWhatsAppConfig();
  const endpoint = `${cfg.apiUrl}/message/sendMedia/${encodeURIComponent(cfg.instanceName)}`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.apiKey,
      },
      body: JSON.stringify({
        number: num,
        mediatype: "document",
        mimetype: "application/pdf",
        fileName: params.fileName.endsWith(".pdf") ? params.fileName : `${params.fileName}.pdf`,
        caption: params.caption,
        media: params.pdfBase64,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.response?.message?.[0] || data?.message || `WhatsApp API error (${res.status})`;
      notifyUser("WhatsApp API", msg);
      return { ok: false, message: msg };
    }
    notifyUser("Sent to WhatsApp", `PDF & message sent directly to +${num}`);
    return { ok: true, message: `PDF & message sent directly to +${num}` };
  } catch (err: any) {
    const msg = err?.message || `Cannot reach WhatsApp API at ${cfg.apiUrl}`;
    notifyUser("WhatsApp API Offline", msg);
    return { ok: false, message: msg };
  }
}
