import { getSupabaseClient, isSupabaseConfigured } from "@/src/lib/supabase";
import { db } from "@/src/db/store";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(val?: string | null): boolean {
  return !!val && UUID_RE.test(val);
}

export function generateUuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function testSupabaseConnection(): Promise<{ ok: boolean; message: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, message: "Supabase URL or Key not configured in .env" };
  }
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, message: "Failed to initialize Supabase client" };
  }
  const { data: sessionData, error } = await client.auth.getSession();
  if (error) {
    return { ok: false, message: error.message };
  }
  return {
    ok: true,
    message: sessionData.session
      ? `Connected as ${sessionData.session.user.email}`
      : "Connected to Supabase Cloud (Sign in to sync user data)",
  };
}

export async function pushSingleToCloud(
  table: "customers" | "loans" | "accounts" | "expenses" | "lenders" | "borrowed_money" | "assets",
  payload: Record<string, any>
): Promise<void> {
  try {
    const client = getSupabaseClient();
    if (!client) return;
    const { data: userRes } = await client.auth.getUser();
    if (!userRes.user) return;
    const row: Record<string, any> = { ...payload, owner_id: userRes.user.id };
    if (row.id && isUuid(row.id)) {
      await client.from(table).upsert(row, { onConflict: "id" });
    } else {
      delete row.id;
      await client.from(table).insert(row);
    }
  } catch {
    // Non-blocking background sync
  }
}

export async function pullFromSupabase(email?: string, password?: string): Promise<{ ok: boolean; count: number; message: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, count: 0, message: "Supabase not configured" };

  if (email && password) {
    const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { ok: false, count: 0, message: error.message };
  }

  const { data: userRes } = await client.auth.getUser();
  if (!userRes.user) {
    return { ok: false, count: 0, message: "Please sign in with your Supabase email & password." };
  }

  const [accRes, expRes, cusRes, lnRes, lndRes, brwRes, astRes] = await Promise.all([
    client.from("accounts").select("*"),
    client.from("expenses").select("*"),
    client.from("customers").select("*"),
    client.from("loans").select("*"),
    client.from("lenders").select("*"),
    client.from("borrowed_money").select("*"),
    client.from("assets").select("*"),
  ]);

  let count = 0;

  for (const a of accRes.data || []) {
    await db.saveAccount(
      {
        id: a.id,
        name: a.name,
        accountType: a.account_type,
        bankName: a.bank_name || undefined,
        accountNumberLast4: a.account_number_last4 || undefined,
        openingBalance: Number(a.opening_balance || 0),
        currentBalance: Number(a.current_balance || 0),
        creditLimit: a.credit_limit ? Number(a.credit_limit) : undefined,
        currencyCode: a.currency_code || "LKR",
        isActive: a.is_active ?? true,
        notes: a.notes || undefined,
        createdAt: a.created_at,
      },
      { skipCloud: true }
    );
    count++;
  }

  for (const c of cusRes.data || []) {
    await db.saveCustomer(
      {
        id: c.id,
        customerCode: c.customer_code,
        name: c.full_name,
        email: c.email || undefined,
        phone: c.phone || "",
        whatsappNumber: c.whatsapp_number || undefined,
        nic: c.nic_number || undefined,
        address: c.address || undefined,
        status: c.status || "active",
        riskLevel: c.risk_level || "low",
        notes: c.notes || undefined,
        createdAt: c.created_at,
      },
      { skipCloud: true }
    );
    count++;
  }

  for (const l of lnRes.data || []) {
    await db.saveLoan(
      {
        id: l.id,
        customerId: l.customer_id,
        disbursementAccountId: l.disbursement_account_id || undefined,
        loanNo: l.loan_no,
        agreementNo: l.agreement_no,
        invoiceNo: l.invoice_no,
        principal: Number(l.principal || 0),
        interestRate: Number(l.interest_rate || 0),
        interestType: l.interest_type || "monthly",
        customDays: l.custom_days || undefined,
        repaymentMethod: l.repayment_method || "interest_only",
        startDate: l.start_date || l.created_at,
        status: l.status || "active",
        settledAt: l.settled_at || undefined,
        createdAt: l.created_at,
      },
      { skipCloud: true }
    );
    count++;
  }

  for (const ln of lndRes.data || []) {
    await db.saveLender(
      {
        id: ln.id,
        name: ln.name,
        phone: ln.phone || "",
        nic: ln.nic_or_reg || undefined,
        address: ln.address || undefined,
        notes: ln.bank_details || ln.notes || undefined,
        relationshipType: ln.relationship_type || "bank",
        riskLevel: "low",
        status: ln.status || "active",
        createdAt: ln.created_at,
      },
      { skipCloud: true }
    );
    count++;
  }

  for (const b of brwRes.data || []) {
    await db.saveBorrowed(
      {
        id: b.id,
        lenderId: b.lender_id,
        amount: Number(b.amount || 0),
        startDate: b.start_date || b.created_at,
        interestEnabled: b.interest_enabled ?? true,
        interestRate: Number(b.interest_rate || 0),
        interestType: b.interest_type || "monthly",
        customDays: b.custom_days || undefined,
        repaymentMethod: b.repayment_method || "interest_only",
        status: b.status || "active",
        createdAt: b.created_at,
      },
      { skipCloud: true }
    );
    count++;
  }

  for (const ast of astRes.data || []) {
    await db.saveAsset(
      {
        id: ast.id,
        name: ast.name,
        type: ast.asset_type || "property",
        purchaseValue: Number(ast.purchase_value || 0),
        currentValue: Number(ast.current_value || 0),
        purchaseDate: ast.purchase_date || ast.created_at,
        location: ast.location || undefined,
        ownershipStatus: ast.ownership_status || "owned",
        customFields: ast.custom_fields || undefined,
        notes: ast.notes || undefined,
        valueUpdatedDate: ast.updated_at || ast.created_at,
        valueHistory: [],
        createdAt: ast.created_at,
      },
      { skipCloud: true }
    );
    count++;
  }

  const existingExps = await db.listExpenses();
  const existingIds = new Set(existingExps.map((e) => e.id));
  for (const ex of expRes.data || []) {
    if (!existingIds.has(ex.id)) {
      await db.saveExpenseOnly({
        id: ex.id,
        accountId: ex.account_id,
        amount: Number(ex.amount || 0),
        reason: ex.reason,
        category: ex.category || "General",
        paymentMethod: ex.payment_method || "card",
        transactionType: ex.transaction_type || "debit",
        expenseDate: ex.expense_date || ex.created_at,
        createdAt: ex.created_at,
      });
      count++;
    }
  }

  return { ok: true, count, message: `Synced ${count} records from Supabase Cloud!` };
}

export async function syncLocalToSupabase(email?: string, password?: string): Promise<{ ok: boolean; syncedCount: number; message: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, syncedCount: 0, message: "Supabase not configured" };

  if (email && password) {
    const { error: signInErr } = await client.auth.signInWithPassword({ email: email.trim(), password });
    if (signInErr) return { ok: false, syncedCount: 0, message: signInErr.message };
  }

  const { data: userRes } = await client.auth.getUser();
  if (!userRes.user) {
    return { ok: false, syncedCount: 0, message: "Please sign in to Supabase first to sync cloud records." };
  }
  const uid = userRes.user.id;
  let syncedCount = 0;

  const [accounts, customers, assets] = await Promise.all([
    db.listAccounts(),
    db.listCustomers(),
    db.listAssets(),
  ]);

  if (accounts.length > 0) {
    const rows = accounts.map((a) => ({
      ...(isUuid(a.id) ? { id: a.id } : {}),
      owner_id: uid,
      name: a.name,
      account_type: a.accountType,
      bank_name: a.bankName || null,
      account_number_last4: a.accountNumberLast4 || null,
      opening_balance: a.openingBalance,
      current_balance: a.currentBalance,
      credit_limit: a.creditLimit ?? null,
      currency_code: a.currencyCode,
      notes: a.notes || null,
    }));
    const { error } = await client.from("accounts").upsert(rows, { onConflict: "id" });
    if (!error) syncedCount += rows.length;
  }

  if (customers.length > 0) {
    const rows = customers.map((c) => ({
      ...(isUuid(c.id) ? { id: c.id } : {}),
      owner_id: uid,
      customer_code: c.customerCode || `CUS-${c.id.slice(-4)}`,
      full_name: c.name,
      email: c.email || null,
      phone: c.phone || "-",
      whatsapp_number: c.whatsappNumber || c.phone || null,
      address: c.address || null,
      nic_number: c.nic || null,
      emergency_contact: c.emergencyContact || null,
      risk_level: c.riskLevel || "low",
      status: c.status,
      notes: c.notes || null,
    }));
    const { error } = await client.from("customers").upsert(rows, { onConflict: "owner_id,customer_code" });
    if (!error) syncedCount += rows.length;
  }

  if (assets.length > 0) {
    const rows = assets.map((a) => ({
      ...(isUuid(a.id) ? { id: a.id } : {}),
      owner_id: uid,
      name: a.name,
      asset_type: a.type,
      purchase_value: a.purchaseValue,
      current_value: a.currentValue,
      purchase_date: a.purchaseDate,
      location: a.location || null,
      ownership_status: a.ownershipStatus,
      custom_fields: a.customFields || {},
      notes: a.notes || null,
    }));
    const { error } = await client.from("assets").upsert(rows, { onConflict: "id" });
    if (!error) syncedCount += rows.length;
  }

  return {
    ok: true,
    syncedCount,
    message: `Synced ${syncedCount} records to Supabase Cloud!`,
  };
}
