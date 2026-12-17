import { getSupabaseClient, isSupabaseConfigured } from "@/src/lib/supabase";

const BACKUP_BUCKET = "finance-docs";
const BACKUP_TABLES = [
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

export async function createMobileCloudBackup(): Promise<{ ok: boolean; message: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, message: "Supabase is not configured." };
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase client unavailable." };
  }
  const { data: sessionData } = await supabase.auth.getSession();
  const user = sessionData?.session?.user;
  if (!user) {
    return { ok: false, message: "Please sign in with your Cloud account first." };
  }

  const results = await Promise.all(BACKUP_TABLES.map((t) => supabase.from(t).select("*")));
  const tables: Record<string, any[]> = {};
  const counts: Record<string, number> = {};

  for (let i = 0; i < BACKUP_TABLES.length; i++) {
    const t = BACKUP_TABLES[i];
    if (results[i].error) {
      return { ok: false, message: `Failed reading ${t}: ${results[i].error?.message}` };
    }
    const rows = results[i].data || [];
    tables[t] = rows;
    counts[t] = rows.length;
  }

  const payload = {
    app: "LendBook",
    version: 2,
    createdAt: new Date().toISOString(),
    userId: user.id,
    userEmail: user.email || "",
    counts,
    tables,
  };

  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const fileName = `lendbook-mobile-${stamp}.json`;
  const path = `backups/${user.id}/${fileName}`;

  const body = JSON.stringify(payload, null, 2);
  const uploadData = typeof Blob !== "undefined" ? new Blob([body], { type: "application/json" }) : body;

  const { error } = await supabase.storage.from(BACKUP_BUCKET).upload(path, uploadData as any, {
    contentType: "application/json",
    upsert: true,
  });

  if (error) {
    return { ok: false, message: `Cloud upload failed: ${error.message}` };
  }

  return { ok: true, message: `Backup saved to Cloud Storage (${fileName})` };
}
