import * as XLSX from "xlsx";
import { supabase } from "./supabase";

export const BACKUP_BUCKET = "finance-docs";

export const BACKUP_TABLES = [
  "accounts",
  "customers",
  "lenders",
  "assets",
  "loans",
  "payments",
  "loan_documents",
  "expenses",
  "borrowed_money",
  "borrowed_payments",
  "investment_plans",
  "investment_schedules",
  "account_transactions",
] as const;

export type BackupTableName = (typeof BACKUP_TABLES)[number];

export interface LendBookBackupPayload {
  app: "LendBook";
  version: number;
  createdAt: string;
  userId: string;
  userEmail: string;
  counts: Record<BackupTableName, number>;
  tables: Record<BackupTableName, any[]>;
}

export interface CloudBackupItem {
  name: string;
  path: string;
  createdAt: string;
  sizeBytes: number;
}

const LAST_AUTO_KEY = "lendbook.last_auto_backup_at";
const AUTO_ENABLED_KEY = "lendbook.auto_backup_enabled";

export function isAutoBackupEnabled(): boolean {
  try {
    return localStorage.getItem(AUTO_ENABLED_KEY) !== "false";
  } catch {
    return true;
  }
}

export function setAutoBackupEnabled(enabled: boolean) {
  try {
    localStorage.setItem(AUTO_ENABLED_KEY, enabled ? "true" : "false");
  } catch {
    // ignore
  }
}

export function getLastAutoBackupAt(): string | null {
  try {
    return localStorage.getItem(LAST_AUTO_KEY);
  } catch {
    return null;
  }
}

export async function createBackupPayload(userId: string, userEmail: string): Promise<LendBookBackupPayload> {
  const results = await Promise.all(
    BACKUP_TABLES.map((table) => supabase.from(table).select("*"))
  );

  const tables = {} as Record<BackupTableName, any[]>;
  const counts = {} as Record<BackupTableName, number>;

  BACKUP_TABLES.forEach((table, idx) => {
    const res = results[idx];
    if (res.error) {
      throw new Error(`Failed reading "${table}": ${res.error.message}`);
    }
    const rows = res.data || [];
    tables[table] = rows;
    counts[table] = rows.length;
  });

  return {
    app: "LendBook",
    version: 2,
    createdAt: new Date().toISOString(),
    userId,
    userEmail,
    counts,
    tables,
  };
}

function formatStamp(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
}

async function compressJsonLossless(jsonText: string): Promise<{ blob: Blob; ext: "json.gz" | "json"; contentType: string }> {
  if (typeof CompressionStream !== "undefined") {
    try {
      const stream = new Blob([jsonText]).stream().pipeThrough(new CompressionStream("gzip"));
      const compressed = await new Response(stream).blob();
      return {
        blob: new Blob([compressed], { type: "application/gzip" }),
        ext: "json.gz",
        contentType: "application/gzip",
      };
    } catch {
      // fallback below
    }
  }
  return {
    blob: new Blob([jsonText], { type: "application/json" }),
    ext: "json",
    contentType: "application/json",
  };
}

export async function readBackupBlobText(blob: Blob, fileName = ""): Promise<string> {
  const isGz = fileName.endsWith(".gz") || blob.type === "application/gzip" || blob.type === "application/x-gzip";
  if (isGz && typeof DecompressionStream !== "undefined") {
    const stream = blob.stream().pipeThrough(new DecompressionStream("gzip"));
    return await new Response(stream).text();
  }
  return await blob.text();
}

export async function uploadCloudBackup(userId: string, userEmail: string, prefix = "manual"): Promise<{ fileName: string; path: string; payload: LendBookBackupPayload }> {
  const payload = await createBackupPayload(userId, userEmail);
  const { blob, ext, contentType } = await compressJsonLossless(JSON.stringify(payload));
  const fileName = `lendbook-${prefix}-${formatStamp()}.${ext}`;
  const path = `backups/${userId}/${fileName}`;

  const { error } = await supabase.storage.from(BACKUP_BUCKET).upload(path, blob, {
    contentType,
    upsert: true,
  });

  if (error) {
    throw new Error(`Cloud Storage upload failed: ${error.message}`);
  }

  try {
    localStorage.setItem(LAST_AUTO_KEY, payload.createdAt);
  } catch {
    // ignore
  }

  return { fileName, path, payload };
}

export async function runAutoBackupIfDue(userId: string, userEmail: string): Promise<boolean> {
  if (!userId || !isAutoBackupEnabled()) return false;
  const last = getLastAutoBackupAt();
  if (last) {
    const ageMs = Date.now() - new Date(last).getTime();
    if (!Number.isNaN(ageMs) && ageMs < 24 * 60 * 60 * 1000) {
      return false;
    }
  }
  await uploadCloudBackup(userId, userEmail, "auto");
  return true;
}

export async function listCloudBackups(userId: string): Promise<CloudBackupItem[]> {
  if (!userId) return [];
  const folder = `backups/${userId}`;
  const { data, error } = await supabase.storage.from(BACKUP_BUCKET).list(folder, {
    limit: 50,
    sortBy: { column: "created_at", order: "desc" },
  });

  if (error) {
    throw new Error(`Failed listing cloud backups: ${error.message}`);
  }

  return (data || [])
    .filter((f) => f.name.endsWith(".json") || f.name.endsWith(".json.gz"))
    .map((f) => ({
      name: f.name,
      path: `${folder}/${f.name}`,
      createdAt: f.created_at || f.updated_at || "",
      sizeBytes: Number((f.metadata as any)?.size || 0),
    }));
}

export async function downloadCloudBackup(path: string, fileName: string) {
  const { data, error } = await supabase.storage.from(BACKUP_BUCKET).download(path);
  if (error || !data) {
    throw new Error(error?.message || "Failed downloading cloud backup");
  }
  triggerBlobDownload(data, fileName);
}

export async function deleteCloudBackup(path: string) {
  const { error } = await supabase.storage.from(BACKUP_BUCKET).remove([path]);
  if (error) {
    throw new Error(error.message);
  }
}

export async function downloadLocalJsonBackup(userId: string, userEmail: string): Promise<LendBookBackupPayload> {
  const payload = await createBackupPayload(userId, userEmail);
  const { blob, ext } = await compressJsonLossless(JSON.stringify(payload));
  triggerBlobDownload(blob, `lendbook-backup-${formatStamp()}.${ext}`);
  return payload;
}

export async function downloadFullExcelBackup(userId: string, userEmail: string): Promise<LendBookBackupPayload> {
  const payload = await createBackupPayload(userId, userEmail);
  const workbook = XLSX.utils.book_new();

  BACKUP_TABLES.forEach((table) => {
    const rows = payload.tables[table] || [];
    const sheet = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ status: "No records" }]);
    const sheetName = table.slice(0, 31);
    XLSX.utils.book_append_sheet(workbook, sheet, sheetName);
  });

  XLSX.writeFile(workbook, `lendbook-full-backup-${new Date().toISOString().slice(0, 10)}.xlsx`);
  return payload;
}

export async function restoreFromBackupJson(
  jsonText: string,
  onProgress?: (msg: string) => void
): Promise<{ ok: boolean; restoredCounts: Record<string, number>; errors: string[] }> {
  let parsed: any;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("Invalid JSON file. Please select a valid LendBook backup file.");
  }

  if (!parsed || parsed.app !== "LendBook" || !parsed.tables || typeof parsed.tables !== "object") {
    throw new Error("This file is not a valid LendBook v2 backup snapshot.");
  }

  const restoredCounts: Record<string, number> = {};
  const errors: string[] = [];

  for (const table of BACKUP_TABLES) {
    const rows = Array.isArray(parsed.tables[table]) ? parsed.tables[table] : [];
    restoredCounts[table] = 0;
    if (rows.length === 0) continue;

    onProgress?.(`Restoring ${table} (${rows.length} rows)...`);
    // Chunk upserts in batches of 200 to stay fast and avoid payload limits
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200);
      const { error } = await supabase.from(table).upsert(chunk, { onConflict: "id" });
      if (error) {
        errors.push(`${table}: ${error.message}`);
        break;
      }
      restoredCounts[table] += chunk.length;
    }
  }

  return {
    ok: errors.length === 0,
    restoredCounts,
    errors,
  };
}

export async function restoreFromCloudSnapshot(
  path: string,
  onProgress?: (msg: string) => void
) {
  onProgress?.("Downloading snapshot from Cloud Storage...");
  const { data, error } = await supabase.storage.from(BACKUP_BUCKET).download(path);
  if (error || !data) {
    throw new Error(error?.message || "Could not download cloud snapshot.");
  }
  const text = await readBackupBlobText(data, path);
  return restoreFromBackupJson(text, onProgress);
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
