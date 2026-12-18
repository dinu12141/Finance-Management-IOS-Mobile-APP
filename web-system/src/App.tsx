import React, { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { optimizeFileForUpload } from "./fileOptimizer";
import { exportToExcel, exportToPDF, ExportColumn } from "./exportUtils";
import {
  openLetterheadAgreement,
  openLetterheadInvoice,
  openDisbursementReceipt,
  getLetterheadAgreementHtml,
  getLetterheadInvoiceHtml,
  getDisbursementReceiptHtml,
  calculateSettlementBreakdown,
  getCalculationSheetHtml,
} from "./documentTemplates";
import {
  buildDocumentPdfBase64,
  htmlToPdfBase64,
  sendWhatsAppPdfDirect,
  getWhatsAppConfig,
  saveWhatsAppConfig,
  getWhatsAppInstanceStatus,
  resetWhatsAppInstance,
} from "./whatsappService";
import {
  CloudBackupItem,
  deleteCloudBackup,
  downloadCloudBackup,
  downloadFullExcelBackup,
  downloadLocalJsonBackup,
  getLastAutoBackupAt,
  isAutoBackupEnabled,
  listCloudBackups,
  readBackupBlobText,
  restoreFromBackupJson,
  restoreFromCloudSnapshot,
  runAutoBackupIfDue,
  setAutoBackupEnabled,
  uploadCloudBackup,
} from "./backupService";
import {
  LayoutDashboard,
  Users,
  FileText,
  Landmark,
  Receipt,
  Building2,
  HandCoins,
  LogOut,
  Send,
  Mail,
  CheckCircle2,
  Printer,
  FileSpreadsheet,
  Download,
  FolderOpen,
  ArrowLeft,
  Eye,
  EyeOff,
  X,
  Bell,
  Wallet,
  CreditCard,
  TrendingUp,
  Calculator,
  FileCheck2,
  Search,
  HardDrive,
  RefreshCw,
  Trash2,
  Upload,
  Sun,
  Moon,
} from "lucide-react";

function ReportToolbar<T>({
  title,
  filename,
  columns,
  rows,
  search,
  onSearch,
  searchPlaceholder,
  extraLeft,
}: {
  title: string;
  filename: string;
  columns: ExportColumn<T>[];
  rows: T[];
  search?: string;
  onSearch?: (v: string) => void;
  searchPlaceholder?: string;
  extraLeft?: React.ReactNode;
}) {
  return (
    <div>
      <div className="toolbar-row">
        <h3 style={{ margin: 0, fontSize: 16 }}>{title}</h3>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="btn btn-secondary" onClick={() => exportToExcel(filename, columns, rows)}>
            <FileSpreadsheet size={14} color="#34D399" /> Excel
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => exportToPDF(title, columns, rows)}>
            <Download size={14} color="#94A3B8" /> PDF
          </button>
        </div>
      </div>
      {(onSearch || extraLeft) && (
        <div className="toolbar-row" style={{ marginBottom: 12 }}>
          {onSearch && (
            <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
              <Search size={14} color="#64748B" style={{ position: "absolute", left: 11, top: 11 }} />
              <input
                className="search-input"
                style={{ paddingLeft: 32, maxWidth: "100%", width: "100%" }}
                placeholder={searchPlaceholder || "Search..."}
                value={search || ""}
                onChange={(e) => onSearch(e.target.value)}
              />
            </div>
          )}
          {extraLeft}
        </div>
      )}
    </div>
  );
}

function KpiStrip({
  items,
  cols = 4,
}: {
  items: { label: string; value: string | number; sub?: string; color?: string; icon?: React.ReactNode }[];
  cols?: 4 | 6;
}) {
  return (
    <div className={cols === 6 ? "grid-6" : "grid-4"}>
      {items.map((it, idx) => (
        <div key={idx} className="kpi-card">
          {it.icon && (
            <div className="kpi-icon-box" style={{ background: `${it.color || "#10B981"}1A`, color: it.color || "#10B981" }}>
              {it.icon}
            </div>
          )}
          <div style={{ minWidth: 0 }}>
            <div className="kpi-label">{it.label}</div>
            <div className="kpi-val" style={{ color: it.color || "var(--text-primary)" }}>{it.value}</div>
            {it.sub && <div className="kpi-sub">{it.sub}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

type Page = "dashboard" | "customers" | "loans" | "lenders" | "accounts" | "expenses" | "assets" | "whatsapp" | "backup";

const PAGE_LABELS: Record<Page, string> = {
  dashboard: "Dashboard & P&L",
  customers: "Customers (KYC)",
  loans: "Loans & Loan Files",
  lenders: "Lenders & Borrowed",
  accounts: "Accounts & Ledger",
  expenses: "Expenses",
  assets: "Assets & Plans",
  whatsapp: "WhatsApp Connect",
  backup: "Backup & Storage",
};

const WEB_THEMES = [
  { id: "emerald-dark", label: "Emerald Dark", swatch: "#10B981" },
  { id: "ocean-dark", label: "Ocean Blue", swatch: "#0EA5E9" },
  { id: "royal-dark", label: "Royal Violet", swatch: "#8B5CF6" },
  { id: "amber-dark", label: "Amber Gold", swatch: "#F59E0B" },
  { id: "clean-light", label: "Clean Light", swatch: "#F8FAFC" },
] as const;

type WebThemeId = (typeof WEB_THEMES)[number]["id"];

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authMsg, setAuthMsg] = useState("");
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [newAccountPassword, setNewAccountPassword] = useState("");

  const [page, setPage] = useState<Page>("dashboard");
  const [accounts, setAccounts] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [loans, setLoans] = useState<any[]>([]);
  const [lenders, setLenders] = useState<any[]>([]);
  const [borrowed, setBorrowed] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [dailyPnl, setDailyPnl] = useState<any[]>([]);
  const [monthlyPnl, setMonthlyPnl] = useState<any[]>([]);
  const [cycles, setCycles] = useState<{ key: string; label: string; type: "daily" | "weekly" | "monthly" | "custom"; days?: number }[]>(() => {
    const defaults = [
      { key: "daily", label: "Daily", type: "daily" as const },
      { key: "weekly", label: "Weekly", type: "weekly" as const },
      { key: "monthly", label: "Monthly", type: "monthly" as const },
      { key: "quarterly_90", label: "Quarterly (90 Days)", type: "custom" as const, days: 90 },
      { key: "yearly_365", label: "Yearly (365 Days)", type: "custom" as const, days: 365 },
    ];
    try {
      const saved = localStorage.getItem("lendbook.custom_cycles");
      if (saved) return JSON.parse(saved);
    } catch {}
    return defaults;
  });
  const [showAddCycle, setShowAddCycle] = useState(false);
  const [newCycleName, setNewCycleName] = useState("");
  const [newCycleDays, setNewCycleDays] = useState("15");
  const [waSending, setWaSending] = useState<string | null>(null);
  const [waCfg, setWaCfg] = useState(() => getWhatsAppConfig());
  const [waStatus, setWaStatus] = useState<{ connected: boolean; state: string; qrBase64?: string; message?: string } | null>(null);
  const [waTestPhone, setWaTestPhone] = useState("");

  useEffect(() => {
    if (page !== "whatsapp") return;
    let alive = true;
    // Fetch QR once on tab open
    getWhatsAppInstanceStatus(true).then((st) => {
      if (alive) setWaStatus(st);
    });
    // Poll connectionState ONLY (do not regenerate QR every few seconds while user scans)
    const id = setInterval(() => {
      getWhatsAppInstanceStatus(false).then((st) => {
        if (!alive) return;
        setWaStatus((prev) =>
          st.connected
            ? st
            : { ...st, qrBase64: st.qrBase64 || prev?.qrBase64 }
        );
      });
    }, 10000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [page]);

  // Search & Filter states
  const [custSearch, setCustSearch] = useState("");
  const [loanSearch, setLoanSearch] = useState("");
  const [accSearch, setAccSearch] = useState("");
  const [assetSearch, setAssetSearch] = useState("");
  const [assetTypeFilter, setAssetTypeFilter] = useState("all");
  const [expFrom, setExpFrom] = useState("");
  const [expTo, setExpTo] = useState("");
  const [expTypeFilter, setExpTypeFilter] = useState("all");
  const [lenderRightMode, setLenderRightMode] = useState<"borrow" | "lender">("borrow");

  // Form states
  const [accForm, setAccForm] = useState({ name: "", account_type: "bank", bank_name: "", opening_balance: "" });
  const [expForm, setExpForm] = useState({ account_id: "", amount: "", reason: "", category: "General", payment_method: "card", transaction_type: "debit", payment_type_ui: "debit_card" });
  const [custForm, setCustForm] = useState({ full_name: "", email: "", phone: "", whatsapp_number: "", nic_number: "", address: "" });
  const [loanForm, setLoanForm] = useState({ customer_id: "", disbursement_account_id: "", principal: "", interest_rate: "10", interest_type: "monthly" });
  const [lenderForm, setLenderForm] = useState({ name: "", phone: "", email: "", relationship_type: "bank", bank_details: "" });
  const [borrowedForm, setBorrowedForm] = useState({ lender_id: "", receiving_account_id: "", amount: "", interest_rate: "5", interest_type: "monthly", bank_slip_url: "", invoice_url: "", notes: "" });
  const [assetForm, setAssetForm] = useState({ name: "", asset_type: "property", purchase_value: "", current_value: "", location: "", deed_no: "", perches: "" });
  const [assetRightMode, setAssetRightMode] = useState<"asset" | "plan">("asset");
  const [invPlans, setInvPlans] = useState<any[]>([]);
  const [invSchedules, setInvSchedules] = useState<any[]>([]);
  const [planForm, setPlanForm] = useState({ asset_id: "", plan_name: "", frequency: "monthly", custom_days: "30", first_amount: "", next_amount: "", count: "12" });
  const [planPayAccountId, setPlanPayAccountId] = useState("");
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [selectedLoanId, setSelectedLoanId] = useState<string | null>(null);
  const [loanDocs, setLoanDocs] = useState<any[]>([]);
  const [docForm, setDocForm] = useState({ title: "", doc_type: "bank_slip", file_url: "", file_name: "" });
  const [selectedBorrowedId, setSelectedBorrowedId] = useState<string | null>(null);
  const [borrowedDocs, setBorrowedDocs] = useState<any[]>([]);
  const [borrowedDocForm, setBorrowedDocForm] = useState({ title: "", doc_type: "bank_slip", file_url: "", file_name: "" });
  const [previewDoc, setPreviewDoc] = useState<{ title: string; kind: "image" | "frame" | "html"; content: string } | null>(null);
  const [loanSettleDate, setLoanSettleDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [borrowedSettleDate, setBorrowedSettleDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [cloudBackups, setCloudBackups] = useState<CloudBackupItem[]>([]);
  const [backupBusy, setBackupBusy] = useState<string | null>(null);
  const [autoBackupOn, setAutoBackupOn] = useState<boolean>(() => isAutoBackupEnabled());
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => getLastAutoBackupAt());
  const [webTheme, setWebTheme] = useState<WebThemeId>(() => {
    try {
      return (localStorage.getItem("lendbook.web_theme") as WebThemeId) || "clean-light";
    } catch {
      return "clean-light";
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", webTheme);
    try {
      localStorage.setItem("lendbook.web_theme", webTheme);
    } catch {
      // ignore
    }
  }, [webTheme]);

  const refreshCloudBackups = async () => {
    if (!session?.user?.id) return;
    try {
      const items = await listCloudBackups(session.user.id);
      setCloudBackups(items);
    } catch (err: any) {
      notify(err?.message || "Failed loading cloud backups.", "err");
    }
  };

  useEffect(() => {
    if (!session?.user?.id) return;
    runAutoBackupIfDue(session.user.id, session.user.email || "")
      .then((ran) => {
        if (ran) {
          setLastBackupAt(getLastAutoBackupAt());
          if (page === "backup") refreshCloudBackups();
        }
      })
      .catch(() => {
        // Silent background check
      });
  }, [session?.user?.id]);

  useEffect(() => {
    if (page === "backup" && session?.user?.id) {
      refreshCloudBackups();
    }
  }, [page, session?.user?.id]);

  const openUploadedPreview = (title: string, url: string) => {
    const isImg = String(url).startsWith("data:image") || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(String(url));
    setPreviewDoc({ title, kind: isImg ? "image" : "frame", content: url });
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const loadAll = async () => {
    if (!session) return;
    const [a, ex, c, l, ln, br, ast, dp, mp] = await Promise.all([
      supabase.from("accounts").select("*").order("created_at", { ascending: false }),
      supabase.from("expenses").select("*").order("expense_date", { ascending: false }),
      supabase.from("customers").select("*").order("created_at", { ascending: false }),
      supabase.from("loans").select("*, customers(full_name, phone, whatsapp_number, email, customer_code, nic_number, address)").order("created_at", { ascending: false }),
      supabase.from("lenders").select("*").order("created_at", { ascending: false }),
      supabase.from("borrowed_money").select("*, lenders(name, lender_code, phone, email, relationship_type, bank_details)").order("created_at", { ascending: false }),
      supabase.from("assets").select("*").order("created_at", { ascending: false }),
      supabase.from("v_daily_pnl").select("*").limit(7),
      supabase.from("v_monthly_pnl").select("*").limit(6),
    ]);
    const [ipRes, isRes] = await Promise.all([
      supabase.from("investment_plans").select("*, assets(name)").order("created_at", { ascending: false }),
      supabase.from("investment_schedules").select("*").order("installment_no", { ascending: true }),
    ]);
    setInvPlans(ipRes.data || []);
    setInvSchedules(isRes.data || []);
    setAccounts(a.data || []);
    setExpenses(ex.data || []);
    setCustomers(c.data || []);
    setLoans(l.data || []);
    setLenders(ln.data || []);
    setBorrowed(br.data || []);
    setAssets(ast.data || []);
    setDailyPnl(dp.data || []);
    setMonthlyPnl(mp.data || []);
  };

  useEffect(() => {
    loadAll();
  }, [session]);

  useEffect(() => {
    if (!selectedLoanId || !session) {
      setLoanDocs([]);
      return;
    }
    supabase
      .from("loan_documents")
      .select("*")
      .eq("loan_id", selectedLoanId)
      .order("created_at", { ascending: false })
      .then(({ data }) => setLoanDocs(data || []));
  }, [selectedLoanId, session]);

  useEffect(() => {
    if (!selectedBorrowedId || !session) {
      setBorrowedDocs([]);
      return;
    }
    supabase
      .from("borrowed_documents")
      .select("*")
      .eq("borrowed_id", selectedBorrowedId)
      .order("created_at", { ascending: false })
      .then(({ data }) => setBorrowedDocs(data || []));
  }, [selectedBorrowedId, session]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMsg("");
    const res =
      authMode === "signin"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });
    if (res.error) setAuthMsg(res.error.message);
    else if (authMode === "signup" && !res.data.session) {
      setAuthMsg("Account created! Check your email to confirm, or sign in.");
    }
  };

  const notify = (text: string, type: "ok" | "err" = "ok") => {
    setStatusMsg({ type, text });
    setTimeout(() => setStatusMsg(null), 5000);
  };

  const adjustAccountBalance = async (
    accountId: string,
    delta: number,
    direction: "inflow" | "outflow",
    referenceType: string,
    referenceId: string,
    description: string
  ) => {
    if (!accountId) return;
    const { data: accRow } = await supabase.from("accounts").select("*").eq("id", accountId).single();
    if (!accRow) return;
    const nextBal = Number((Number(accRow.current_balance) + delta).toFixed(2));
    await supabase.from("accounts").update({ current_balance: nextBal }).eq("id", accountId);
    await supabase.from("account_transactions").insert({
      account_id: accountId,
      direction,
      transaction_mode: accRow.account_type === "credit" ? "credit" : "debit",
      amount: Math.abs(delta),
      balance_after: nextBal,
      reference_type: referenceType,
      reference_id: referenceId,
      description,
    });
    setAccounts((prev) => prev.map((a) => (a.id === accountId ? { ...a, current_balance: nextBal } : a)));
  };

  const uploadDocFile = async (file: File, folder: string): Promise<string> => {
    const optimized = await optimizeFileForUpload(file);
    if (session?.user?.id) {
      const ext = optimized.name.split(".").pop() || "bin";
      const path = `${session.user.id}/${folder}/${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("finance-docs").upload(path, optimized, {
        contentType: optimized.type || undefined,
        upsert: true,
      });
      if (!error) {
        const { data } = await supabase.storage.from("finance-docs").createSignedUrl(path, 60 * 60 * 24 * 365);
        if (data?.signedUrl) return data.signedUrl;
      }
    }
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.readAsDataURL(optimized);
    });
  };

  const createAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const bal = parseFloat(accForm.opening_balance || "0");
      const { data, error } = await supabase
        .from("accounts")
        .insert({
          name: accForm.name,
          account_type: accForm.account_type,
          bank_name: accForm.bank_name || null,
          opening_balance: bal,
          current_balance: bal,
        })
        .select()
        .single();
      if (error) return notify(error.message, "err");
      if (data) setAccounts((prev) => [data, ...prev]);
      setAccForm({ name: "", account_type: "bank", bank_name: "", opening_balance: "" });
      notify("Account registered!");
    } finally {
      setSubmitting(false);
    }
  };


  const createExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data, error } = await supabase.rpc("record_expense_with_ledger", {
        p_account_id: expForm.account_id,
        p_amount: parseFloat(expForm.amount),
        p_reason: expForm.reason,
        p_category: expForm.category,
        p_payment_method: expForm.payment_method,
        p_transaction_type: expForm.transaction_type,
      });
      if (error) return notify(error.message, "err");
      if (data) setExpenses((prev) => [data, ...prev]);
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === expForm.account_id
            ? { ...a, current_balance: Number(a.current_balance) - parseFloat(expForm.amount) }
            : a
        )
      );
      setExpForm({ ...expForm, amount: "", reason: "" });
      notify("Expense recorded & account balance updated!");
    } finally {
      setSubmitting(false);
    }
  };


  const createCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: code, error: rpcErr } = await supabase.rpc("generate_doc_number", { p_doc_type: "CUS" });
      if (rpcErr) return notify(rpcErr.message, "err");
      const { data, error } = await supabase
        .from("customers")
        .insert({
          customer_code: code || `CUS-${Date.now().toString().slice(-4)}`,
          full_name: custForm.full_name,
          email: custForm.email || null,
          phone: custForm.phone,
          whatsapp_number: custForm.whatsapp_number || custForm.phone,
          nic_number: custForm.nic_number || null,
          address: custForm.address || null,
        })
        .select()
        .single();
      if (error) return notify(error.message, "err");
      if (data) setCustomers((prev) => [data, ...prev]);
      setCustForm({ full_name: "", email: "", phone: "", whatsapp_number: "", nic_number: "", address: "" });
      notify(`Customer ${data?.customer_code || ""} registered!`);
    } finally {
      setSubmitting(false);
    }
  };


  const createLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const [lnRes, agrRes, invRes] = await Promise.all([
        supabase.rpc("generate_doc_number", { p_doc_type: "LN" }),
        supabase.rpc("generate_doc_number", { p_doc_type: "AGR" }),
        supabase.rpc("generate_doc_number", { p_doc_type: "INV" }),
      ]);
      const selectedCycle = cycles.find((c) => c.key === loanForm.interest_type) || { type: "monthly" as const, days: undefined };
      const { data, error } = await supabase
        .from("loans")
        .insert({
          customer_id: loanForm.customer_id,
          disbursement_account_id: loanForm.disbursement_account_id || null,
          loan_no: lnRes.data || `LN-${Date.now()}`,
          agreement_no: agrRes.data || `AGR-${Date.now()}`,
          invoice_no: invRes.data || `INV-${Date.now()}`,
          principal: parseFloat(loanForm.principal),
          interest_rate: parseFloat(loanForm.interest_rate || "0"),
          interest_type: selectedCycle.type,
          custom_days: selectedCycle.type === "custom" ? selectedCycle.days || 15 : null,
          repayment_method: "interest_only",
        })
        .select("*, customers(full_name, phone, whatsapp_number, email, customer_code, nic_number, address)")
        .single();
      if (error) return notify(error.message, "err");
      if (data) {
        if (data.disbursement_account_id) {
          await adjustAccountBalance(
            data.disbursement_account_id,
            -Number(data.principal),
            "outflow",
            "loan_disbursement",
            data.id,
            `Loan disbursed: ${data.loan_no} (${data.customers?.full_name || ""})`
          );
        }
        const rcpNo = String(data.loan_no || "").replace("LN-", "RCP-") + "-01";
        await supabase.from("loan_documents").insert([
          { loan_id: data.id, doc_type: "kyc_profile", doc_number: data.customers?.customer_code || "CUS" },
          { loan_id: data.id, doc_type: "agreement", doc_number: data.agreement_no },
          { loan_id: data.id, doc_type: "disbursement_receipt", doc_number: rcpNo },
        ]);
        setLoans((prev) => [data, ...prev]);
        setSelectedLoanId(data.id);
      }
      setLoanForm({ ...loanForm, principal: "" });
      notify(`Loan File ${data?.loan_no || ""} created & account balance updated!`);
    } finally {
      setSubmitting(false);
    }
  };


  const settleLoan = async (loan: any, targetDate?: string) => {
    const settleDateIso = targetDate || loanSettleDate || new Date().toISOString().slice(0, 10);
    const settledAt = new Date(settleDateIso).toISOString();
    const { error } = await supabase
      .from("loans")
      .update({ status: "settled", settled_at: settledAt })
      .eq("id", loan.id);
    if (error) return notify(error.message, "err");

    const calc = calculateSettlementBreakdown({
      principal: Number(loan.principal || 0),
      interestRate: Number(loan.interest_rate || 0),
      interestType: loan.interest_type,
      customDays: loan.custom_days,
      startDateIso: loan.start_date || loan.created_at || settleDateIso,
      settlementDateIso: settleDateIso,
    });
    const totalSettled = calc.totalSettlement;
    const rcpNo = String(loan.loan_no || "").replace("LN-", "RCP-") + "-FINAL";

    await supabase.from("payments").insert({
      loan_id: loan.id,
      customer_id: loan.customer_id,
      account_id: loan.disbursement_account_id || null,
      receipt_no: rcpNo,
      amount: totalSettled,
      payment_type: "full_settlement",
      note: `Settlement on ${calc.settlementDate} (${calc.elapsedDays} days, Interest LKR ${calc.accruedInterest})`,
    });

    if (loan.disbursement_account_id) {
      await adjustAccountBalance(
        loan.disbursement_account_id,
        totalSettled,
        "inflow",
        "loan_payment",
        loan.id,
        `Loan settled: ${loan.loan_no} (${loan.invoice_no})`
      );
    }

    await supabase.from("loan_documents").insert({
      loan_id: loan.id,
      doc_type: "settlement_invoice",
      doc_number: loan.invoice_no,
    });
    setLoans((prev) => prev.map((l) => (l.id === loan.id ? { ...l, status: "settled", settled_at: settledAt } : l)));
    notify(`Loan ${loan.loan_no} settled, LKR ${totalSettled.toLocaleString()} added to account!`);
  };

  const addLoanDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoanId || !docForm.file_url) {
      return notify("Please enter a document name and select a file.", "err");
    }
    setSubmitting(true);
    try {
      const docNo = `DOC-${Date.now().toString().slice(-6)}`;
      const { data, error } = await supabase
        .from("loan_documents")
        .insert({
          loan_id: selectedLoanId,
          doc_type: docForm.doc_type,
          doc_number: docNo,
          file_url: docForm.file_url,
          metadata: { title: docForm.title.trim(), fileName: docForm.file_name },
        })
        .select()
        .single();
      if (error) return notify(error.message, "err");
      if (data) setLoanDocs((prev) => [data, ...prev]);
      setDocForm({ title: "", doc_type: "bank_slip", file_url: "", file_name: "" });
      notify("Document added to Loan File!");
    } finally {
      setSubmitting(false);
    }
  };


  const createLender = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: code } = await supabase.rpc("generate_doc_number", { p_doc_type: "LND" });
      const { data, error } = await supabase
        .from("lenders")
        .insert({
          lender_code: code || `LND-${Date.now().toString().slice(-4)}`,
          name: lenderForm.name,
          phone: lenderForm.phone,
          email: lenderForm.email || null,
          relationship_type: lenderForm.relationship_type,
          bank_details: lenderForm.bank_details || null,
        })
        .select()
        .single();
      if (error) return notify(error.message, "err");
      if (data) setLenders((prev) => [data, ...prev]);
      setLenderForm({ name: "", phone: "", email: "", relationship_type: "bank", bank_details: "" });
      notify("Lender registered!");
    } finally {
      setSubmitting(false);
    }
  };


  const createBorrowed = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data: brwNo } = await supabase.rpc("generate_doc_number", { p_doc_type: "BRW" });
      const amt = parseFloat(borrowedForm.amount);
      const { data, error } = await supabase
        .from("borrowed_money")
        .insert({
          lender_id: borrowedForm.lender_id,
          receiving_account_id: borrowedForm.receiving_account_id || null,
          borrowed_no: brwNo || `BRW-${Date.now()}`,
          amount: amt,
          interest_enabled: borrowedForm.interest_type !== "no_interest",
          interest_rate: borrowedForm.interest_type === "no_interest" ? 0 : parseFloat(borrowedForm.interest_rate || "0"),
          interest_type: borrowedForm.interest_type,
          repayment_method: "interest_only",
          bank_slip_url: borrowedForm.bank_slip_url || null,
          invoice_url: borrowedForm.invoice_url || null,
          notes: borrowedForm.notes || null,
        })
        .select("*, lenders(name, lender_code, phone, email, relationship_type, bank_details)")
        .single();
      if (error) return notify(error.message, "err");
      if (data && borrowedForm.receiving_account_id) {
        await adjustAccountBalance(
          borrowedForm.receiving_account_id,
          amt,
          "inflow",
          "borrowed_inflow",
          data.id,
          `Borrowed capital: ${data.borrowed_no} (${data.lenders?.name || ""})`
        );
      }
      if (data) {
        setBorrowed((prev) => [data, ...prev]);
        setSelectedBorrowedId(data.id);
      }
      setBorrowedForm({ lender_id: "", receiving_account_id: "", amount: "", interest_rate: "5", interest_type: "monthly", bank_slip_url: "", invoice_url: "", notes: "" });
      notify(`Borrowed Capital ${data?.borrowed_no || ""} recorded & deposited to account!`);
    } finally {
      setSubmitting(false);
    }
  };


  const settleBorrowed = async (b: any, targetDate?: string) => {
    const settleDateIso = targetDate || borrowedSettleDate || new Date().toISOString().slice(0, 10);
    const { error } = await supabase.from("borrowed_money").update({ status: "settled" }).eq("id", b.id);
    if (error) return notify(error.message, "err");

    const calc = calculateSettlementBreakdown({
      principal: Number(b.amount || 0),
      interestRate: Number(b.interest_rate || 0),
      interestType: b.interest_type,
      customDays: b.custom_days,
      interestEnabled: b.interest_enabled,
      startDateIso: b.start_date || b.created_at || settleDateIso,
      settlementDateIso: settleDateIso,
    });
    const totalRepay = calc.totalSettlement;

    await supabase.from("borrowed_payments").insert({
      borrowed_id: b.id,
      lender_id: b.lender_id,
      account_id: b.receiving_account_id || null,
      amount: totalRepay,
      payment_type: "full_settlement",
      note: `Settlement on ${calc.settlementDate} (${calc.elapsedDays} days, Interest LKR ${calc.accruedInterest})`,
    });

    if (b.receiving_account_id) {
      await adjustAccountBalance(
        b.receiving_account_id,
        -totalRepay,
        "outflow",
        "borrowed_payment",
        b.id,
        `Borrowed settled: ${b.borrowed_no} (${b.lenders?.name || ""})`
      );
    }

    setBorrowed((prev) => prev.map((x) => (x.id === b.id ? { ...x, status: "settled" } : x)));
    notify(`Borrowed ${b.borrowed_no} settled & LKR ${totalRepay.toLocaleString()} deducted from account!`);
  };

  const addBorrowedDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBorrowedId || !borrowedDocForm.file_url) {
      return notify("Please enter a document name and select a file.", "err");
    }
    setSubmitting(true);
    try {
      const docNo = `BDOC-${Date.now().toString().slice(-6)}`;
      const { data, error } = await supabase
        .from("borrowed_documents")
        .insert({
          borrowed_id: selectedBorrowedId,
          doc_type: borrowedDocForm.doc_type,
          doc_number: docNo,
          file_url: borrowedDocForm.file_url,
          metadata: { title: borrowedDocForm.title.trim(), fileName: borrowedDocForm.file_name },
        })
        .select()
        .single();
      if (error) return notify(error.message, "err");
      if (data) setBorrowedDocs((prev) => [data, ...prev]);
      setBorrowedDocForm({ title: "", doc_type: "bank_slip", file_url: "", file_name: "" });
      notify("Document added to Borrowed File!");
    } finally {
      setSubmitting(false);
    }
  };


  const printBorrowedInvoice = (b: any) => {
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`
      <html><body style="font-family:sans-serif;padding:30px;">
        <h2>LendBook Cloud — ${b.status === "settled" ? "BORROWED SETTLEMENT INVOICE" : "BORROWED CAPITAL INVOICE"}</h2>
        <p><strong>Reference No:</strong> ${b.borrowed_no}</p>
        <p><strong>Lender:</strong> ${b.lenders?.name || "-"}</p>
        <p><strong>Amount:</strong> LKR ${Number(b.amount).toLocaleString()}</p>
        <p><strong>Interest:</strong> ${b.interest_rate}% (${b.interest_type})</p>
        <p><strong>Status:</strong> ${b.status.toUpperCase()}</p>
        <p><strong>Bank Slip:</strong> ${b.bank_slip_url ? "Attached" : "Not attached"}</p>
        <script>window.print();</script>
      </body></html>
    `);
    w.document.close();
  };

  const createAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const custom_fields: Record<string, string> = {};
      if (assetForm.deed_no) custom_fields["Deed / Reg No"] = assetForm.deed_no;
      if (assetForm.perches) custom_fields["Size / Specs"] = assetForm.perches;
      const { data, error } = await supabase
        .from("assets")
        .insert({
          name: assetForm.name,
          asset_type: assetForm.asset_type,
          purchase_value: parseFloat(assetForm.purchase_value || "0"),
          current_value: parseFloat(assetForm.current_value || "0"),
          location: assetForm.location || null,
          custom_fields,
        })
        .select()
        .single();
      if (error) return notify(error.message, "err");
      if (data) setAssets((prev) => [data, ...prev]);
      setAssetForm({ name: "", asset_type: "property", purchase_value: "", current_value: "", location: "", deed_no: "", perches: "" });
      notify("Asset added!");
    } finally {
      setSubmitting(false);
    }
  };
  const createInvestmentPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planForm.asset_id) return notify("Select an asset first.", "err");
    setSubmitting(true);
    try {
      const count = Math.max(1, Math.min(120, parseInt(planForm.count, 10) || 1));
      const firstAmt = parseFloat(planForm.first_amount || "0");
      const nextAmt = parseFloat(planForm.next_amount || planForm.first_amount || "0");
      const totalTarget = firstAmt + Math.max(0, count - 1) * nextAmt;

      const { data: plan, error } = await supabase
        .from("investment_plans")
        .insert({
          asset_id: planForm.asset_id,
          plan_name: planForm.plan_name.trim(),
          frequency: planForm.frequency,
          custom_interval_days: planForm.frequency === "custom" ? parseInt(planForm.custom_days, 10) || 30 : null,
          total_target_amount: totalTarget,
        })
        .select("*, assets(name)")
        .single();
      if (error) return notify(error.message, "err");

      const start = new Date();
      const rows = Array.from({ length: count }, (_, i) => {
        const d = new Date(start);
        if (planForm.frequency === "daily") d.setDate(d.getDate() + i);
        else if (planForm.frequency === "weekly") d.setDate(d.getDate() + i * 7);
        else if (planForm.frequency === "monthly") d.setMonth(d.getMonth() + i);
        else if (planForm.frequency === "quarterly") d.setMonth(d.getMonth() + i * 3);
        else if (planForm.frequency === "yearly") d.setFullYear(d.getFullYear() + i);
        else d.setDate(d.getDate() + i * (parseInt(planForm.custom_days, 10) || 30));

        return {
          plan_id: plan.id,
          installment_no: i + 1,
          due_date: d.toISOString().slice(0, 10),
          amount: i === 0 ? firstAmt : nextAmt,
          status: "pending",
        };
      });

      const { data: schedData } = await supabase.from("investment_schedules").insert(rows).select();
      if (plan) setInvPlans((prev) => [plan, ...prev]);
      if (schedData) setInvSchedules((prev) => [...prev, ...schedData]);
      setPlanForm({ ...planForm, plan_name: "", first_amount: "", next_amount: "" });
      notify(`Investment Plan "${plan.plan_name}" created with ${count} installments!`);
    } finally {
      setSubmitting(false);
    }
  };

  const payScheduleInstallment = async (item: any) => {
    const accId = planPayAccountId || accounts[0]?.id || "";
    const { error } = await supabase
      .from("investment_schedules")
      .update({ status: "paid", paid_date: new Date().toISOString(), account_id: accId || null })
      .eq("id", item.id);
    if (error) return notify(error.message, "err");
    if (accId) {
      await adjustAccountBalance(
        accId,
        -Number(item.amount),
        "outflow",
        "investment",
        item.id,
        `Investment installment #${item.installment_no}`
      );
    }
    setInvSchedules((prev) => prev.map((s) => (s.id === item.id ? { ...s, status: "paid" } : s)));
    notify(`Installment #${item.installment_no} paid!`);
  };


  if (!session) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
          background: "#070C17",
        }}
      >
        {/* Left Branding & Glowing Layered Ledger Illustration */}
        <div
          style={{
            position: "relative",
            padding: "36px 48px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            borderRight: "1px solid #1A2333",
            background:
              "radial-gradient(circle at 45% 55%, rgba(45, 212, 191, 0.14) 0%, rgba(7, 12, 23, 0) 60%), linear-gradient(180deg, #070C17 0%, #091120 100%)",
            overflow: "hidden",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <img
              src="/logo.png"
              alt="LendBook"
              style={{ width: 46, height: 46, borderRadius: 12, objectFit: "cover" }}
            />
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#F8FAFC", letterSpacing: -0.4 }}>LendBook</div>
              <div style={{ fontSize: 13, color: "#94A3B8" }}>Finance workspace</div>
            </div>
          </div>

          {/* Layered Glowing Ledger Cards SVG */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", flex: 1, padding: "40px 0" }}>
            <svg viewBox="0 0 420 290" style={{ width: "100%", maxWidth: 420, filter: "drop-shadow(0 0 28px rgba(45, 212, 191, 0.22))" }}>
              {/* Back card */}
              <g transform="translate(88, 18) skewY(-8)">
                <rect x="0" y="0" width="270" height="175" rx="10" fill="rgba(14, 28, 38, 0.55)" stroke="rgba(45, 212, 191, 0.35)" strokeWidth="1.5" />
              </g>
              {/* Middle card */}
              <g transform="translate(52, 42) skewY(-6)">
                <rect x="0" y="0" width="275" height="180" rx="10" fill="rgba(12, 26, 36, 0.72)" stroke="rgba(45, 212, 191, 0.55)" strokeWidth="1.5" />
              </g>
              {/* Front ledger card */}
              <g transform="translate(14, 68) skewY(-4)">
                <rect x="0" y="0" width="285" height="188" rx="10" fill="rgba(10, 24, 34, 0.9)" stroke="#2DD4BF" strokeWidth="2" />
                <rect x="14" y="14" width="257" height="22" rx="4" fill="rgba(45, 212, 191, 0.18)" />
                <line x1="78" y1="36" x2="78" y2="176" stroke="rgba(45, 212, 191, 0.35)" strokeWidth="1" />
                {[56, 76, 96, 116, 136, 156, 174].map((y) => (
                  <line key={y} x1="14" y1={y} x2="271" y2={y} stroke="rgba(45, 212, 191, 0.28)" strokeWidth="1" />
                ))}
              </g>
            </svg>
          </div>
          <div style={{ fontSize: 12, color: "#475569" }}>LendBook Cloud • Secure Multi-Module Lending & Ledger</div>
        </div>

        {/* Right Sign-In Card */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "36px 24px" }}>
          <form
            onSubmit={handleAuth}
            style={{
              width: "100%",
              maxWidth: 420,
              background: "#0B1220",
              border: "1px solid #1E293B",
              borderRadius: 16,
              padding: "36px 32px",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.45)",
            }}
          >
            <h1 style={{ margin: "0 0 24px", fontSize: 24, fontWeight: 700, color: "#F8FAFC", letterSpacing: -0.3 }}>
              {authMode === "signin" ? "Sign in to LendBook" : "Create LendBook Account"}
            </h1>

            <div className="form-stack" style={{ gap: 16 }}>
              <div>
                <label style={{ fontSize: 13, color: "#E2E8F0", marginBottom: 7 }}>Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  style={{ padding: "12px 14px", fontSize: 14, background: "#090F1C", borderColor: "#293548" }}
                />
              </div>

              <div>
                <label style={{ fontSize: 13, color: "#E2E8F0", marginBottom: 7 }}>Password</label>
                <div style={{ position: "relative" }}>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••"
                    style={{ padding: "12px 42px 12px 14px", fontSize: 14, background: "#090F1C", borderColor: "#293548" }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    style={{
                      position: "absolute",
                      right: 10,
                      top: "50%",
                      transform: "translateY(-50%)",
                      background: "transparent",
                      border: "none",
                      color: "#94A3B8",
                      cursor: "pointer",
                      padding: 4,
                      display: "flex",
                    }}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {authMsg && <p style={{ color: "#F59E0B", fontSize: 12.5, margin: 0 }}>{authMsg}</p>}

              {authMode === "signin" && (
                <div style={{ textAlign: "right", marginTop: -6 }}>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!email.trim()) {
                        setAuthMsg("Enter your email above first, then click Forgot Password.");
                        return;
                      }
                      const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
                      setAuthMsg(error ? error.message : `Password reset link sent to ${email.trim()}!`);
                    }}
                    style={{ background: "transparent", border: "none", color: "#2DD4BF", fontSize: 12.5, cursor: "pointer", padding: 0 }}
                  >
                    Forgot Password?
                  </button>
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: "100%", padding: "12px 16px", fontSize: 15, fontWeight: 700, marginTop: 4 }}
              >
                Sign In to Cloud Vault
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const totalBalance = accounts.reduce((s, a) => s + Number(a.current_balance || 0), 0);
  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const totalLoansOut = loans.filter((l) => l.status === "active").reduce((s, l) => s + Number(l.principal || 0), 0);
  const activeLoanFile = page === "loans" && selectedLoanId ? loans.find((l) => l.id === selectedLoanId) : null;
  const activeBorrowedFile = page === "lenders" && selectedBorrowedId ? borrowed.find((b) => b.id === selectedBorrowedId) : null;

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand-wrap">
          <img
            src="/logo.png"
            alt="LendBook"
            style={{ width: 38, height: 38, borderRadius: 10, objectFit: "cover" }}
          />
          <div>
            <div className="brand-title">LendBook</div>
            <div className="brand-sub">Finance workspace</div>
          </div>
        </div>
        {[
          { id: "dashboard", label: "Dashboard & P&L", icon: LayoutDashboard },
          { id: "customers", label: "Customers (KYC)", icon: Users },
          { id: "loans", label: "Loans & Loan Files", icon: FileText },
          { id: "lenders", label: "Lenders & Borrowed", icon: HandCoins },
          { id: "accounts", label: "Accounts & Ledger", icon: Landmark },
          { id: "expenses", label: "Expenses", icon: Receipt },
          { id: "assets", label: "Assets & Plans", icon: Building2 },
          { id: "whatsapp", label: "WhatsApp Connect", icon: Send },
          { id: "backup", label: "Backup & Storage", icon: HardDrive },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`nav-btn ${page === item.id ? "active" : ""}`}
              onClick={() => {
                setPage(item.id as Page);
                setSelectedLoanId(null);
                setSelectedBorrowedId(null);
              }}
            >
              <Icon size={17} /> {item.label}
            </button>
          );
        })}
        <div style={{ marginTop: "auto", paddingTop: 14, borderTop: "1px solid #1A2333" }}>
          <div style={{ fontSize: 11, color: "#64748B", marginBottom: 8, paddingLeft: 6 }}>{session.user.email}</div>
          <button className="nav-btn" onClick={() => supabase.auth.signOut()} style={{ width: "100%", color: "#FB7185" }}>
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </aside>

      <div className="content-wrap">
        <header className="topbar">
          <div className="breadcrumb">
            <span>LendBook</span>
            <span>›</span>
            <strong>{PAGE_LABELS[page]}</strong>
            {activeLoanFile && (
              <>
                <span>›</span>
                <strong style={{ color: "#34D399" }}>{activeLoanFile.loan_no}</strong>
              </>
            )}
            {activeBorrowedFile && (
              <>
                <span>›</span>
                <strong style={{ color: "#34D399" }}>{activeBorrowedFile.borrowed_no}</strong>
              </>
            )}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: "5px 11px", fontSize: 12 }}
              onClick={() => setWebTheme(webTheme === "clean-light" ? "emerald-dark" : "clean-light")}
              title={webTheme === "clean-light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
            >
              {webTheme === "clean-light" ? <Moon size={13} /> : <Sun size={13} color="#FBBF24" />}
              {webTheme === "clean-light" ? "Dark Mode" : "Light Mode"}
            </button>
            <div className="theme-dots" title="Change Color Theme">
              {WEB_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  title={t.label}
                  aria-label={t.label}
                  onClick={() => setWebTheme(t.id)}
                  className={`theme-dot ${webTheme === t.id ? "active" : ""}`}
                  style={{ background: t.swatch }}
                />
              ))}
            </div>
            <button
              type="button"
              className="user-pill"
              onClick={() => setShowAccountModal(true)}
              style={{ background: "transparent", border: "none", cursor: "pointer" }}
            >
              <Bell size={16} color="#94A3B8" />
              <div className="avatar">FA</div>
              <span>Finance Admin</span>
            </button>
          </div>
        </header>

        <main className="main">
          {statusMsg && (
            <div
              style={{
                background: statusMsg.type === "err" ? "#E11D4822" : "#10B98122",
                border: `1px solid ${statusMsg.type === "err" ? "#E11D48" : "#10B981"}`,
                padding: "10px 16px",
                borderRadius: 10,
                marginBottom: 16,
                color: statusMsg.type === "err" ? "#FB7185" : "#34D399",
                fontSize: 13,
              }}
            >
              {statusMsg.text}
            </div>
          )}

          {/* 1. EXECUTIVE DASHBOARD */}
          {page === "dashboard" && (() => {
            const activeLoans = loans.filter((l) => l.status === "active");
            const settledLoans = loans.filter((l) => l.status === "settled");
            const activeBorrowedAmt = borrowed.filter((b) => b.status !== "settled").reduce((s, b) => s + Number(b.amount || 0), 0);
            const totalAssetVal = assets.reduce((s, a) => s + Number(a.current_value || 0), 0);
            const netWorth = totalBalance + totalLoansOut + totalAssetVal - activeBorrowedAmt;
            const todayIso = new Date().toISOString().slice(0, 10);
            const monthIso = todayIso.slice(0, 7);
            const todayExp = expenses.filter((e) => String(e.expense_date).slice(0, 10) === todayIso).reduce((s, e) => s + Number(e.amount || 0), 0);
            const monthExp = expenses.filter((e) => String(e.expense_date).slice(0, 7) === monthIso).reduce((s, e) => s + Number(e.amount || 0), 0);
            const expectedLoanInt = activeLoans.reduce((s, l) => s + (Number(l.principal || 0) * Number(l.interest_rate || 0)) / 100, 0);
            const expectedBorrowedInt = borrowed.filter((b) => b.status !== "settled" && b.interest_enabled).reduce((s, b) => s + (Number(b.amount || 0) * Number(b.interest_rate || 0)) / 100, 0);
            const debitExp = expenses.filter((e) => e.transaction_type === "debit").reduce((s, e) => s + Number(e.amount || 0), 0);
            const loanSettledPct = loans.length > 0 ? Math.round((settledLoans.length / loans.length) * 100) : 0;
            const debitPct = totalExpenses > 0 ? Math.round((debitExp / totalExpenses) * 100) : 0;

            // Build 7-day chart bars
            const last7Days = Array.from({ length: 7 }, (_, i) => {
              const d = new Date();
              d.setDate(d.getDate() - (6 - i));
              const iso = d.toISOString().slice(0, 10);
              const row = dailyPnl.find((p) => String(p.day).slice(0, 10) === iso);
              return {
                label: d.toLocaleDateString(undefined, { day: "numeric", month: "short" }),
                income: Number(row?.loan_income || 0),
                expense: Number(row?.operating_expenses || 0),
              };
            });
            const maxBarVal = Math.max(1000, ...last7Days.map((x) => Math.max(x.income, x.expense)));

            return (
              <>
                <div className="page-head">
                  <h1 className="page-title">Executive Finance Dashboard</h1>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button className="btn btn-primary" onClick={() => setPage("customers")}>+ Register Customer</button>
                    <button className="btn btn-primary" onClick={() => setPage("expenses")}>+ Add Expense</button>
                    <button className="btn btn-primary" onClick={() => setPage("loans")}>+ New Loan File</button>
                  </div>
                </div>

                <KpiStrip
                  cols={6}
                  items={[
                    { label: "Liquid Accounts", value: `LKR ${totalBalance.toLocaleString()}`, color: "#34D399", icon: <Wallet size={18} /> },
                    { label: "Active Loans", value: `LKR ${totalLoansOut.toLocaleString()}`, color: "#3B82F6", icon: <FileText size={18} /> },
                    { label: "Borrowed Capital", value: `LKR ${activeBorrowedAmt.toLocaleString()}`, color: "#F59E0B", icon: <HandCoins size={18} /> },
                    { label: "Net Interest Spread", value: `LKR ${(expectedLoanInt - expectedBorrowedInt).toLocaleString()}`, color: "#2DD4BF", icon: <TrendingUp size={18} /> },
                    { label: "Expenses", value: `LKR ${monthExp.toLocaleString()}`, sub: `Today: LKR ${todayExp.toLocaleString()}`, color: "#FB7185", icon: <Receipt size={18} /> },
                    { label: "Estimated Net Worth", value: `LKR ${netWorth.toLocaleString()}`, color: "#A78BFA", icon: <Building2 size={18} /> },
                  ]}
                />

                <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.5fr) minmax(300px, 1fr)", gap: 18, marginBottom: 18 }}>
                  {/* 7-Day Bar Chart */}
                  <div className="card" style={{ marginBottom: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <div>
                        <h3 style={{ margin: 0, fontSize: 16 }}>Profit & Loss</h3>
                        <span style={{ fontSize: 12, color: "#64748B" }}>Last 7 Days</span>
                      </div>
                      <div style={{ display: "flex", gap: 14, fontSize: 12 }}>
                        <span style={{ color: "#2DD4BF" }}>■ Income</span>
                        <span style={{ color: "#FB7185" }}>■ Expenses</span>
                      </div>
                    </div>
                    <div className="chart-bars">
                      {last7Days.map((d, i) => (
                        <div key={i} className="chart-col">
                          <div className="chart-pair">
                            <div className="bar-inc" style={{ height: `${Math.max(3, (d.income / maxBarVal) * 130)}px` }} title={`Income: LKR ${d.income}`} />
                            <div className="bar-exp" style={{ height: `${Math.max(3, (d.expense / maxBarVal) * 130)}px` }} title={`Expense: LKR ${d.expense}`} />
                          </div>
                          <span style={{ fontSize: 11, color: "#64748B" }}>{d.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Account & Card Balances + Progress */}
                  <div className="card" style={{ marginBottom: 0 }}>
                    <h3 style={{ margin: "0 0 12px", fontSize: 16 }}>Account & Card Balances</h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
                      {accounts.length === 0 ? (
                        <span style={{ fontSize: 12, color: "#64748B" }}>No accounts registered yet.</span>
                      ) : (
                        accounts.slice(0, 4).map((a) => (
                          <div key={a.id} className="file-pill" style={{ margin: 0, justifyContent: "space-between" }}>
                            <span><Landmark size={14} color="#2DD4BF" style={{ verticalAlign: "middle", marginRight: 6 }} />{a.name}</span>
                            <strong style={{ color: "#34D399" }}>LKR {Number(a.current_balance).toLocaleString()}</strong>
                          </div>
                        ))
                      )}
                    </div>
                    <div style={{ marginBottom: 14 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                        <strong>Loan Settlement</strong>
                        <span style={{ color: "#94A3B8" }}>{settledLoans.length} of {loans.length} settled</span>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: `${loanSettledPct}%`, background: "#2DD4BF" }} />
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Expense Split</div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#94A3B8" }}>
                        <span>Debit</span><span>{debitPct}%</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#94A3B8", marginTop: 4 }}>
                        <span>Credit</span><span>{100 - debitPct}%</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid-2">
                  <div className="card">
                    <ReportToolbar
                      title="Daily P&L"
                      filename="daily-pnl-report"
                      rows={dailyPnl}
                      columns={[
                        { header: "Date", accessor: (d) => d.day },
                        { header: "Income (LKR)", accessor: (d) => d.loan_income },
                        { header: "Expenses (LKR)", accessor: (d) => d.operating_expenses },
                        { header: "Net P&L (LKR)", accessor: (d) => d.net_profit },
                      ]}
                    />
                    <table>
                      <thead><tr><th>Date</th><th>Income (LKR)</th><th>Expenses (LKR)</th><th>Net P&L (LKR)</th></tr></thead>
                      <tbody>
                        {dailyPnl.length === 0 ? <tr><td colSpan={4} style={{ color: "#64748B" }}>No entries yet.</td></tr> : dailyPnl.map((d) => (
                          <tr key={d.day}><td>{d.day}</td><td>LKR {Number(d.loan_income).toLocaleString()}</td><td>LKR {Number(d.operating_expenses).toLocaleString()}</td><td style={{ color: d.net_profit >= 0 ? "#34D399" : "#FB7185" }}>LKR {Number(d.net_profit).toLocaleString()}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="card">
                    <ReportToolbar
                      title="Monthly P&L"
                      filename="monthly-pnl-report"
                      rows={monthlyPnl}
                      columns={[
                        { header: "Period", accessor: (m) => m.month },
                        { header: "Income (LKR)", accessor: (m) => m.loan_income },
                        { header: "Expenses (LKR)", accessor: (m) => m.operating_expenses },
                        { header: "Net P&L (LKR)", accessor: (m) => m.net_profit },
                      ]}
                    />
                    <table>
                      <thead><tr><th>Period</th><th>Income (LKR)</th><th>Expenses (LKR)</th><th>Net P&L (LKR)</th></tr></thead>
                      <tbody>
                        {monthlyPnl.length === 0 ? <tr><td colSpan={4} style={{ color: "#64748B" }}>No entries yet.</td></tr> : monthlyPnl.map((m) => (
                          <tr key={m.month}><td>{m.month}</td><td>LKR {Number(m.loan_income).toLocaleString()}</td><td>LKR {Number(m.operating_expenses).toLocaleString()}</td><td style={{ color: m.net_profit >= 0 ? "#34D399" : "#FB7185" }}>LKR {Number(m.net_profit).toLocaleString()}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            );
          })()}

          {/* 2. CUSTOMERS & KYC */}
          {page === "customers" && (() => {
            const activeBorrowerIds = new Set(loans.filter((l) => l.status === "active").map((l) => l.customer_id));
            const filtered = customers.filter((c) => {
              const q = custSearch.trim().toLowerCase();
              if (!q) return true;
              return (
                String(c.full_name || "").toLowerCase().includes(q) ||
                String(c.customer_code || "").toLowerCase().includes(q) ||
                String(c.phone || "").toLowerCase().includes(q) ||
                String(c.email || "").toLowerCase().includes(q)
              );
            });
            return (
              <>
                <div className="page-head">
                  <h1 className="page-title">Customers & KYC</h1>
                </div>
                <KpiStrip
                  items={[
                    { label: "Total Customers", value: customers.length, color: "#34D399", icon: <Users size={18} /> },
                    { label: "WhatsApp Ready", value: customers.filter((c) => c.whatsapp_number || c.phone).length, color: "#2DD4BF", icon: <Send size={18} /> },
                    { label: "Email Ready", value: customers.filter((c) => c.email).length, color: "#3B82F6", icon: <Mail size={18} /> },
                    { label: "Active Borrowers", value: activeBorrowerIds.size, color: "#F59E0B", icon: <HandCoins size={18} /> },
                  ]}
                />
                <div className="workspace-split">
                  <div className="card" style={{ overflowX: "auto" }}>
                    <ReportToolbar
                      title="Customer Directory"
                      filename="customers-report"
                      rows={filtered}
                      search={custSearch}
                      onSearch={setCustSearch}
                      searchPlaceholder="Search by name, code, phone or email..."
                      columns={[
                        { header: "Customer Code", accessor: (c) => c.customer_code },
                        { header: "Full Name", accessor: (c) => c.full_name },
                        { header: "Phone", accessor: (c) => c.phone || "-" },
                        { header: "Email", accessor: (c) => c.email || "-" },
                        { header: "WhatsApp", accessor: (c) => c.whatsapp_number || "-" },
                        { header: "NIC / ID", accessor: (c) => c.nic_number || "-" },
                        { header: "Address", accessor: (c) => c.address || "-" },
                        { header: "Borrower", accessor: (c) => (activeBorrowerIds.has(c.id) ? "Yes" : "No") },
                      ]}
                    />
                    <table>
                      <thead><tr><th>Customer Code</th><th>Full Name</th><th>Phone</th><th>Email</th><th>NIC / ID</th><th>Address</th><th>Borrower</th></tr></thead>
                      <tbody>
                        {filtered.map((c) => {
                          const isB = activeBorrowerIds.has(c.id);
                          return (
                            <tr key={c.id}>
                              <td><strong>{c.customer_code}</strong></td>
                              <td>{c.full_name}</td>
                              <td>{c.phone || "-"}</td>
                              <td>{c.email || "-"}</td>
                              <td>{c.nic_number || "-"}</td>
                              <td>{c.address || "-"}</td>
                              <td><span className={`badge ${isB ? "badge-amber" : "badge-muted"}`}>{isB ? "Yes" : "No"}</span></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <form onSubmit={createCustomer} className="card form-stack">
                    <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>Register Customer</h3>
                    <div><label>Full Name *</label><input required placeholder="Enter full name" value={custForm.full_name} onChange={(e) => setCustForm({ ...custForm, full_name: e.target.value })} /></div>
                    <div><label>Phone *</label><input required placeholder="+94 7X XXX XXXX" value={custForm.phone} onChange={(e) => setCustForm({ ...custForm, phone: e.target.value })} /></div>
                    <div><label>Email</label><input type="email" placeholder="name@example.com" value={custForm.email} onChange={(e) => setCustForm({ ...custForm, email: e.target.value })} /></div>
                    <div><label>WhatsApp</label><input placeholder="+94 7X XXX XXXX" value={custForm.whatsapp_number} onChange={(e) => setCustForm({ ...custForm, whatsapp_number: e.target.value })} /></div>
                    <div><label>NIC / ID</label><input placeholder="########V" value={custForm.nic_number} onChange={(e) => setCustForm({ ...custForm, nic_number: e.target.value })} /></div>
                    <div><label>Address</label><textarea rows={2} placeholder="Enter address" value={custForm.address} onChange={(e) => setCustForm({ ...custForm, address: e.target.value })} /></div>
                    <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: "100%" }}>
                      {submitting ? "Saving..." : "Register Customer"}
                    </button>
                  </form>
                </div>
              </>
            );
          })()}

          {/* 3. LOANS & CUSTOMER LOAN FILES */}
          {page === "loans" && (() => {
            if (activeLoanFile) {
              const c = activeLoanFile.customers || {};
              const accName = accounts.find((a) => a.id === activeLoanFile.disbursement_account_id)?.name || "Cash / Direct";
              const rcpNo = String(activeLoanFile.loan_no || "").replace("LN-", "RCP-") + "-01";
              const waNum = (c.whatsapp_number || c.phone || "").replace(/[^\d]/g, "");
              const loanCalc = calculateSettlementBreakdown({
                principal: Number(activeLoanFile.principal || 0),
                interestRate: Number(activeLoanFile.interest_rate || 0),
                interestType: activeLoanFile.interest_type,
                customDays: activeLoanFile.custom_days,
                startDateIso: activeLoanFile.start_date || activeLoanFile.created_at,
                settlementDateIso: loanSettleDate,
              });
              const calcRef = String(activeLoanFile.loan_no || "").replace("LN-", "CALC-");
              const calcHtml = getCalculationSheetHtml({
                refNo: calcRef,
                partyTitle: "Customer",
                partyName: c.full_name || "-",
                partyCode: c.customer_code,
                calc: loanCalc,
              });
              const agrWaMsg = `Hello ${c.full_name || ""},\n\nYour Loan Agreement *${activeLoanFile.agreement_no}* (${activeLoanFile.loan_no}) is ready.\n• Amount: LKR ${Number(activeLoanFile.principal).toLocaleString()}\n• Interest: ${activeLoanFile.interest_rate}% (${activeLoanFile.interest_type})`;
              const invWaMsg = `Hello ${c.full_name || ""},\n\nYour Loan File *${activeLoanFile.loan_no}* has been *SETTLED*.\n• Invoice No: *${activeLoanFile.invoice_no}*\n• Total: LKR ${loanCalc.totalSettlement.toLocaleString()}`;

              return (
                <>
                  <div className="page-head">
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <button type="button" className="btn btn-secondary" onClick={() => setSelectedLoanId(null)}>
                        <ArrowLeft size={14} /> Back
                      </button>
                      <h1 className="page-title">{c.full_name || "Customer"} — Loan File</h1>
                      <span className={`badge ${activeLoanFile.status === "settled" ? "badge-green" : "badge-amber"}`}>
                        {String(activeLoanFile.status).toUpperCase()}
                      </span>
                    </div>
                    {activeLoanFile.status === "active" && (
                      <button type="button" className="btn btn-amber" onClick={() => settleLoan(activeLoanFile, loanSettleDate)}>
                        <CheckCircle2 size={14} /> Settle Loan & Create Invoice
                      </button>
                    )}
                  </div>

                  {/* 4-Column Summary Strip */}
                  <div className="card" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
                    <div><div className="kpi-label">Principal</div><div className="kpi-val">LKR {Number(activeLoanFile.principal).toLocaleString()}</div></div>
                    <div><div className="kpi-label">Interest Rate</div><div className="kpi-val">{activeLoanFile.interest_rate}% {activeLoanFile.interest_type}</div></div>
                    <div><div className="kpi-label">Source</div><div className="kpi-val" style={{ fontSize: 17 }}>{accName}</div></div>
                    <div><div className="kpi-label">{activeLoanFile.status === "settled" ? "Settled On" : "Start Date"}</div><div className="kpi-val" style={{ fontSize: 17 }}>{new Date(activeLoanFile.settled_at || activeLoanFile.created_at).toLocaleDateString()}</div></div>
                  </div>

                  {/* 3-Column Uniform Document Boxes */}
                  <div className="doc-grid">
                    {/* Box 1: Customer KYC */}
                    <div className="card doc-box">
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                          <strong style={{ display: "flex", alignItems: "center", gap: 6 }}><Users size={15} color="#34D399" /> Customer KYC</strong>
                          <button type="button" className="btn btn-secondary" style={{ padding: "4px 8px" }} onClick={() => setPreviewDoc({ title: `Customer KYC — ${c.full_name || ""}`, kind: "html", content: `<div style="font-family:sans-serif;padding:24px;"><h2>Customer KYC (${c.customer_code || "-"})</h2><hr/><p><strong>Name:</strong> ${c.full_name || "-"}</p><p><strong>NIC / ID:</strong> ${c.nic_number || "-"}</p><p><strong>Phone:</strong> ${c.phone || "-"}</p><p><strong>WhatsApp:</strong> ${c.whatsapp_number || "-"}</p><p><strong>Email:</strong> ${c.email || "-"}</p><p><strong>Address:</strong> ${c.address || "-"}</p></div>` })}><Eye size={13} /></button>
                        </div>
                        <p style={{ margin: "5px 0", fontSize: 12.5 }}><strong>Name:</strong> {c.full_name || "-"}</p>
                        <p style={{ margin: "5px 0", fontSize: 12.5 }}><strong>NIC / ID:</strong> {c.nic_number || "-"}</p>
                        <p style={{ margin: "5px 0", fontSize: 12.5 }}><strong>Mobile:</strong> {c.whatsapp_number || c.phone || "-"}</p>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10 }}>
                        <span style={{ fontSize: 12, color: "#64748B" }}>KYC Status</span>
                        <span className="badge badge-amber">Verified</span>
                      </div>
                    </div>

                    {/* Box 2: Loan Agreement */}
                    <div className="card doc-box">
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <strong style={{ display: "flex", alignItems: "center", gap: 6 }}><FileText size={15} color="#3B82F6" /> Loan Agreement</strong>
                          <button type="button" className="btn btn-secondary" style={{ padding: "4px 8px" }} onClick={() => setPreviewDoc({ title: `Agreement — ${activeLoanFile.agreement_no}`, kind: "html", content: getLetterheadAgreementHtml(activeLoanFile, accName, false) })}><Eye size={13} /></button>
                        </div>
                        <div className="file-pill">
                          <span className="badge badge-red">PDF</span>
                          <span>Loan_Agreement_{activeLoanFile.loan_no}.pdf</span>
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => openLetterheadAgreement(activeLoanFile, accName)}><Printer size={13} /> PDF</button>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled={waSending === "agr"}
                          onClick={async () => {
                            setWaSending("agr");
                            try {
                              const pdfBase64 = await htmlToPdfBase64(
                                getLetterheadAgreementHtml(activeLoanFile, accName, false)
                              );
                              const res = await sendWhatsAppPdfDirect({
                                phone: c.whatsapp_number || c.phone || "",
                                fileName: `Loan_Agreement_${activeLoanFile.agreement_no}.pdf`,
                                caption: `Dear ${c.full_name || "Customer"},\n\nPlease find attached your official *Loan Agreement (${activeLoanFile.agreement_no})* for Loan *${activeLoanFile.loan_no}* (LKR ${Number(activeLoanFile.principal || 0).toLocaleString()} @ ${activeLoanFile.interest_rate}% ${activeLoanFile.interest_type}).\n\nThank you — LendBook`,
                                pdfBase64,
                              });
                              notify(res.message, res.ok ? "ok" : "err");
                            } catch (e: any) {
                              notify(e?.message || "Failed to send WhatsApp PDF", "err");
                            } finally {
                              setWaSending(null);
                            }
                          }}
                        >
                          <Send size={13} /> {waSending === "agr" ? "Sending..." : "WhatsApp"}
                        </button>
                        {c.email && <a className="btn btn-secondary" style={{ textDecoration: "none" }} href={`mailto:${c.email}?subject=${encodeURIComponent(`Loan Agreement ${activeLoanFile.agreement_no}`)}&body=${encodeURIComponent(agrWaMsg)}`}><Mail size={13} /> Email</a>}
                      </div>
                    </div>

                    {/* Box 3: Disbursement Receipt */}
                    <div className="card doc-box">
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <strong style={{ display: "flex", alignItems: "center", gap: 6 }}><Receipt size={15} color="#F59E0B" /> Disbursement Receipt</strong>
                          <button type="button" className="btn btn-secondary" style={{ padding: "4px 8px" }} onClick={() => setPreviewDoc({ title: `Receipt — ${rcpNo}`, kind: "html", content: getDisbursementReceiptHtml(activeLoanFile, accName, false) })}><Eye size={13} /></button>
                        </div>
                        <div className="file-pill">
                          <span className="badge badge-red">PDF</span>
                          <span>Disbursement_Receipt_{activeLoanFile.loan_no}.pdf</span>
                        </div>
                      </div>
                      <button type="button" className="btn btn-primary" style={{ width: "100%" }} onClick={() => openDisbursementReceipt(activeLoanFile, accName)}><Printer size={13} /> Print PDF</button>
                    </div>

                    {/* Box 4: Settlement Invoice */}
                    <div className="card doc-box">
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <strong style={{ display: "flex", alignItems: "center", gap: 6 }}><FileCheck2 size={15} color="#10B981" /> Settlement Invoice</strong>
                          <button type="button" className="btn btn-secondary" style={{ padding: "4px 8px" }} onClick={() => setPreviewDoc({ title: `Invoice — ${activeLoanFile.invoice_no}`, kind: "html", content: getLetterheadInvoiceHtml(activeLoanFile, accName, false) })}><Eye size={13} /></button>
                        </div>
                        <div className="file-pill">
                          <span className="badge badge-red">PDF</span>
                          <span>Settlement_Invoice_{activeLoanFile.loan_no}.pdf</span>
                        </div>
                      </div>
                      {activeLoanFile.status === "settled" ? (
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => openLetterheadInvoice(activeLoanFile, accName)}><Printer size={13} /> PDF</button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={waSending === "inv"}
                            onClick={async () => {
                              setWaSending("inv");
                              try {
                                const pdfBase64 = await htmlToPdfBase64(
                                  getLetterheadInvoiceHtml(activeLoanFile, accName, false)
                                );
                                const res = await sendWhatsAppPdfDirect({
                                  phone: c.whatsapp_number || c.phone || "",
                                  fileName: `Settlement_Invoice_${activeLoanFile.invoice_no}.pdf`,
                                  caption: `Dear ${c.full_name || "Customer"},\n\nYour Loan *${activeLoanFile.loan_no}* has been settled. Attached is your official *Settlement Invoice (${activeLoanFile.invoice_no})* for LKR ${loanCalc.totalSettlement.toLocaleString()}.\n\nThank you — LendBook`,
                                  pdfBase64,
                                });
                                notify(res.message, res.ok ? "ok" : "err");
                              } catch (e: any) {
                                notify(e?.message || "Failed to send WhatsApp PDF", "err");
                              } finally {
                                setWaSending(null);
                              }
                            }}
                          >
                            <Send size={13} /> {waSending === "inv" ? "Sending..." : "WhatsApp"}
                          </button>
                          {c.email && <a className="btn btn-secondary" style={{ textDecoration: "none" }} href={`mailto:${c.email}?subject=${encodeURIComponent(`Settlement Invoice ${activeLoanFile.invoice_no}`)}&body=${encodeURIComponent(invWaMsg)}`}><Mail size={13} /> Email</a>}
                        </div>
                      ) : (
                        <button type="button" className="btn btn-amber" style={{ width: "100%" }} onClick={() => settleLoan(activeLoanFile, loanSettleDate)}><CheckCircle2 size={13} /> Settle & Create Invoice</button>
                      )}
                    </div>

                    {/* Box 5: Settlement Calculation */}
                    <div className="card doc-box">
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                          <strong style={{ display: "flex", alignItems: "center", gap: 6 }}><Calculator size={15} color="#A78BFA" /> Settlement Calculation</strong>
                          <button type="button" className="btn btn-secondary" style={{ padding: "4px 8px" }} onClick={() => setPreviewDoc({ title: `Calculation — ${calcRef}`, kind: "html", content: calcHtml })}><Eye size={13} /></button>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, marginBottom: 4 }}>
                          <span style={{ color: "#94A3B8" }}>Target Date</span>
                          <input type="date" value={loanSettleDate} onChange={(e) => setLoanSettleDate(e.target.value)} style={{ width: 135, padding: "4px 8px", fontSize: 12 }} />
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, margin: "4px 0" }}>
                          <span style={{ color: "#94A3B8" }}>Interest ({loanCalc.elapsedDays}d)</span>
                          <span>LKR {loanCalc.accruedInterest.toLocaleString()}</span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700, marginTop: 4 }}>
                          <span>Total Payable</span>
                          <span style={{ color: "#34D399" }}>LKR {loanCalc.totalSettlement.toLocaleString()}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ width: "100%", marginTop: 10 }}
                        onClick={() => {
                          const w = window.open("", "_blank");
                          if (!w) return;
                          w.document.open();
                          w.document.write(getCalculationSheetHtml({ refNo: calcRef, partyTitle: "Customer", partyName: c.full_name || "-", partyCode: c.customer_code, calc: loanCalc, autoPrint: true }));
                          w.document.close();
                        }}
                      >
                        <Download size={13} /> Calculation PDF
                      </button>
                    </div>

                    {/* Box 6+: Additional Uploaded Documents */}
                    {loanDocs
                      .filter((d) => d.file_url)
                      .map((d) => {
                        const title = d.metadata?.title || d.doc_type.replace("_", " ");
                        return (
                          <div key={d.id} className="card doc-box">
                            <div>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <strong style={{ display: "flex", alignItems: "center", gap: 6 }}><Landmark size={15} color="#2DD4BF" /> {title}</strong>
                                <button type="button" className="btn btn-secondary" style={{ padding: "4px 8px" }} onClick={() => openUploadedPreview(title, d.file_url)}><Eye size={13} /></button>
                              </div>
                              <div className="file-pill">
                                <span className="badge badge-amber">{d.doc_type.replace("_", " ")}</span>
                                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.metadata?.fileName || d.doc_number}</span>
                              </div>
                            </div>
                            <div style={{ display: "flex", gap: 8 }}>
                              <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => openUploadedPreview(title, d.file_url)}><Eye size={13} /> Open</button>
                              <a href={d.file_url} target="_blank" rel="noreferrer" className="btn btn-secondary" style={{ flex: 1, textDecoration: "none" }}><Download size={13} /> Download</a>
                            </div>
                          </div>
                        );
                      })}
                  </div>

                  {/* Bottom Additional Documents Bar */}
                  <form onSubmit={addLoanDocument} className="card">
                    <div style={{ fontWeight: 600, marginBottom: 10, fontSize: 14 }}>Additional Documents</div>
                    <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1.5fr auto", gap: 10, alignItems: "end" }}>
                      <div>
                        <label>Document Name</label>
                        <input required placeholder="e.g. Bank Transfer Slip" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} />
                      </div>
                      <div>
                        <label>Type</label>
                        <select value={docForm.doc_type} onChange={(e) => setDocForm({ ...docForm, doc_type: e.target.value })}>
                          <option value="bank_slip">Bank Slip</option>
                          <option value="payment_receipt">Payment Receipt</option>
                          <option value="agreement">Signed Agreement</option>
                          <option value="kyc_profile">Other (PDF / Image)</option>
                        </select>
                      </div>
                      <div>
                        <label>Upload File</label>
                        <input type="file" accept="image/*,.pdf" onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            const url = await uploadDocFile(f, `loan-${activeLoanFile.id}`);
                            setDocForm({ ...docForm, file_url: url, file_name: f.name, title: docForm.title || f.name.replace(/\.[^/.]+$/, "") });
                          }
                        }} />
                      </div>
                      <button type="submit" className="btn btn-primary" disabled={submitting}>+ Add Document</button>
                    </div>
                  </form>
                </>
              );
            }

            const filteredLoans = loans.filter((l) => {
              const q = loanSearch.trim().toLowerCase();
              if (!q) return true;
              return String(l.loan_no || "").toLowerCase().includes(q) || String(l.customers?.full_name || "").toLowerCase().includes(q);
            });

            return (
              <>
                <div className="page-head">
                  <h1 className="page-title">Loans & Customer Loan Files</h1>
                </div>
                <KpiStrip
                  items={[
                    { label: "Total Loan Files", value: loans.length, color: "#34D399", icon: <FileText size={18} /> },
                    { label: "Active Principal Out", value: `LKR ${totalLoansOut.toLocaleString()}`, color: "#3B82F6", icon: <Wallet size={18} /> },
                    { label: "Settled Loans", value: loans.filter((l) => l.status === "settled").length, color: "#2DD4BF", icon: <CheckCircle2 size={18} /> },
                    { label: "Expected Cycle Interest", value: `LKR ${loans.filter((l) => l.status === "active").reduce((s, l) => s + (Number(l.principal || 0) * Number(l.interest_rate || 0)) / 100, 0).toLocaleString()}`, color: "#F59E0B", icon: <TrendingUp size={18} /> },
                  ]}
                />
                <div className="workspace-split">
                  <div className="card" style={{ overflowX: "auto" }}>
                    <ReportToolbar
                      title="Loan Files Register"
                      filename="loans-report"
                      rows={filteredLoans}
                      search={loanSearch}
                      onSearch={setLoanSearch}
                      searchPlaceholder="Search by loan no or customer..."
                      columns={[
                        { header: "Loan No", accessor: (l) => l.loan_no },
                        { header: "Agreement No", accessor: (l) => l.agreement_no },
                        { header: "Invoice No", accessor: (l) => l.invoice_no },
                        { header: "Customer", accessor: (l) => l.customers?.full_name || "-" },
                        { header: "Account", accessor: (l) => accounts.find((a) => a.id === l.disbursement_account_id)?.name || "-" },
                        { header: "Principal (LKR)", accessor: (l) => l.principal },
                        { header: "Interest %", accessor: (l) => l.interest_rate },
                        { header: "Cycle", accessor: (l) => (l.interest_type === "custom" && l.custom_days ? `Custom (${l.custom_days}d)` : l.interest_type) },
                        { header: "Status", accessor: (l) => l.status },
                      ]}
                    />
                    <table>
                      <thead><tr><th>Loan / Agr / Inv</th><th>Customer</th><th>Account</th><th>Principal</th><th>Cycle</th><th>Status</th><th>Actions</th></tr></thead>
                      <tbody>
                        {filteredLoans.map((l) => (
                          <tr key={l.id}>
                            <td><strong>{l.loan_no}</strong><br /><span style={{ fontSize: 11, color: "#64748B" }}>{l.agreement_no}</span></td>
                            <td>{l.customers?.full_name || "-"}</td>
                            <td>{accounts.find((a) => a.id === l.disbursement_account_id)?.name || "-"}</td>
                            <td>LKR {Number(l.principal).toLocaleString()}</td>
                            <td>{l.interest_rate}% / {l.interest_type === "custom" && l.custom_days ? `${l.custom_days}d` : l.interest_type}</td>
                            <td><span className={`badge ${l.status === "settled" ? "badge-green" : "badge-amber"}`}>{l.status}</span></td>
                            <td>
                              <button className="btn btn-primary" onClick={() => setSelectedLoanId(l.id)}><FolderOpen size={13} /> Open File</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <form onSubmit={createLoan} className="card form-stack">
                    <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>Create Loan File</h3>
                    <div>
                      <label>Customer *</label>
                      <select required value={loanForm.customer_id} onChange={(e) => setLoanForm({ ...loanForm, customer_id: e.target.value })}>
                        <option value="">Select Customer</option>
                        {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name} ({c.customer_code})</option>)}
                      </select>
                    </div>
                    <div>
                      <label>Disbursement Account *</label>
                      <select required value={loanForm.disbursement_account_id} onChange={(e) => setLoanForm({ ...loanForm, disbursement_account_id: e.target.value })}>
                        <option value="">Select Account</option>
                        {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} (LKR {Number(a.current_balance).toLocaleString()})</option>)}
                      </select>
                    </div>
                    <div className="form-row-2">
                      <div><label>Principal (LKR) *</label><input type="number" required value={loanForm.principal} onChange={(e) => setLoanForm({ ...loanForm, principal: e.target.value })} /></div>
                      <div><label>Interest %</label><input type="number" value={loanForm.interest_rate} onChange={(e) => setLoanForm({ ...loanForm, interest_rate: e.target.value })} /></div>
                    </div>
                    <div>
                      <label>Cycle</label>
                      <div style={{ display: "flex", gap: 6 }}>
                        <select style={{ flex: 1 }} value={loanForm.interest_type} onChange={(e) => setLoanForm({ ...loanForm, interest_type: e.target.value })}>
                          {cycles.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                        </select>
                        <button type="button" className="btn btn-secondary" onClick={() => setShowAddCycle((v) => !v)} style={{ padding: "0 12px" }}>+</button>
                      </div>
                      {showAddCycle && (
                        <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                          <input placeholder="Name" value={newCycleName} onChange={(e) => setNewCycleName(e.target.value)} style={{ flex: 2 }} />
                          <input type="number" placeholder="Days" value={newCycleDays} onChange={(e) => setNewCycleDays(e.target.value)} style={{ flex: 1 }} />
                          <button type="button" className="btn btn-primary" onClick={() => {
                            if (!newCycleName.trim()) return;
                            const days = parseInt(newCycleDays, 10) || 15;
                            const key = `custom_${Date.now()}`;
                            const next = [...cycles, { key, label: `${newCycleName.trim()} (${days}d)`, type: "custom" as const, days }];
                            setCycles(next);
                            try { localStorage.setItem("lendbook.custom_cycles", JSON.stringify(next)); } catch {}
                            setLoanForm({ ...loanForm, interest_type: key });
                            setNewCycleName("");
                            setShowAddCycle(false);
                          }}>Add</button>
                        </div>
                      )}
                    </div>
                    <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: "100%" }}>
                      Create Loan File
                    </button>
                  </form>
                </div>
              </>
            );
          })()}

          {/* 4. LENDERS & BORROWED CAPITAL */}
          {page === "lenders" && (() => {
            if (activeBorrowedFile) {
              const ln = activeBorrowedFile.lenders || {};
              const accName = accounts.find((a) => a.id === activeBorrowedFile.receiving_account_id)?.name || "Direct";
              const waNum = (ln.phone || "").replace(/[^\d]/g, "");
              const brwCalc = calculateSettlementBreakdown({
                principal: Number(activeBorrowedFile.amount || 0),
                interestRate: Number(activeBorrowedFile.interest_rate || 0),
                interestType: activeBorrowedFile.interest_type,
                customDays: activeBorrowedFile.custom_days,
                interestEnabled: activeBorrowedFile.interest_enabled,
                startDateIso: activeBorrowedFile.start_date || activeBorrowedFile.created_at,
                settlementDateIso: borrowedSettleDate,
              });
              const brwCalcRef = String(activeBorrowedFile.borrowed_no || "").replace("BRW-", "BCALC-");
              const brwCalcHtml = getCalculationSheetHtml({
                refNo: brwCalcRef,
                partyTitle: "Lender",
                partyName: ln.name || "-",
                partyCode: ln.lender_code,
                calc: brwCalc,
              });
              const brwWaMsg = `Hello ${ln.name || ""},\n\nBorrowed Capital File *${activeBorrowedFile.borrowed_no}*\n• Amount: LKR ${Number(activeBorrowedFile.amount).toLocaleString()}\n• Total Payable: LKR ${brwCalc.totalSettlement.toLocaleString()}`;

              return (
                <>
                  <div className="page-head">
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <button type="button" className="btn btn-secondary" onClick={() => setSelectedBorrowedId(null)}><ArrowLeft size={14} /> Back</button>
                      <h1 className="page-title">{ln.name || "Lender"} — Borrowed File</h1>
                      <span className={`badge ${activeBorrowedFile.status === "settled" ? "badge-green" : "badge-amber"}`}>{String(activeBorrowedFile.status).toUpperCase()}</span>
                    </div>
                    {activeBorrowedFile.status !== "settled" && (
                      <button type="button" className="btn btn-amber" onClick={() => settleBorrowed(activeBorrowedFile, borrowedSettleDate)}>
                        <CheckCircle2 size={14} /> Settle & Deduct Account
                      </button>
                    )}
                  </div>

                  <div className="card" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
                    <div><div className="kpi-label">Borrowed Amount</div><div className="kpi-val">LKR {Number(activeBorrowedFile.amount).toLocaleString()}</div></div>
                    <div><div className="kpi-label">Interest Rate</div><div className="kpi-val">{activeBorrowedFile.interest_rate}% {activeBorrowedFile.interest_type}</div></div>
                    <div><div className="kpi-label">Deposit Account</div><div className="kpi-val" style={{ fontSize: 17 }}>{accName}</div></div>
                    <div><div className="kpi-label">Start Date</div><div className="kpi-val" style={{ fontSize: 17 }}>{new Date(activeBorrowedFile.created_at).toLocaleDateString()}</div></div>
                  </div>

                  <div className="doc-grid">
                    <div className="card doc-box">
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                          <strong style={{ display: "flex", alignItems: "center", gap: 6 }}><HandCoins size={15} color="#34D399" /> Lender KYC</strong>
                          <span className="badge badge-green">{ln.lender_code || "LND"}</span>
                        </div>
                        <p style={{ margin: "5px 0", fontSize: 12.5 }}><strong>Name:</strong> {ln.name || "-"}</p>
                        <p style={{ margin: "5px 0", fontSize: 12.5 }}><strong>Phone:</strong> {ln.phone || "-"}</p>
                        <p style={{ margin: "5px 0", fontSize: 12.5 }}><strong>Bank:</strong> {ln.bank_details || "-"}</p>
                      </div>
                      <span className="badge badge-muted">{ln.relationship_type || "Lender"}</span>
                    </div>

                    <div className="card doc-box">
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <strong>Borrowed Invoice</strong>
                          <span className="badge badge-green">{activeBorrowedFile.borrowed_no}</span>
                        </div>
                        <div className="file-pill"><span className="badge badge-red">PDF</span><span>Borrowed_{activeBorrowedFile.borrowed_no}.pdf</span></div>
                      </div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => printBorrowedInvoice(activeBorrowedFile)}><Printer size={13} /> PDF</button>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled={waSending === "brw"}
                          onClick={async () => {
                            setWaSending("brw");
                            const pdfBase64 = buildDocumentPdfBase64({
                              title: "Borrowed Capital Statement",
                              subtitle: `Official Statement • ${activeBorrowedFile.borrowed_no}`,
                              refNo: activeBorrowedFile.borrowed_no || "-",
                              rows: [
                                ["Lender Name", ln.name || "-"],
                                ["Phone", ln.phone || "-"],
                                ["Borrowed Amount", `LKR ${Number(activeBorrowedFile.amount || 0).toLocaleString()}`],
                                ["Interest Rate", `${activeBorrowedFile.interest_rate}% (${activeBorrowedFile.interest_type})`],
                                ["Deposit Account", accName],
                                ["Status", String(activeBorrowedFile.status || "active").toUpperCase()],
                              ],
                            });
                            const res = await sendWhatsAppPdfDirect({
                              phone: ln.phone || "",
                              fileName: `Borrowed_${activeBorrowedFile.borrowed_no}.pdf`,
                              caption: `Hello ${ln.name || "Partner"},\n\nPlease find attached the *Borrowed Capital Statement (${activeBorrowedFile.borrowed_no})* for LKR ${Number(activeBorrowedFile.amount || 0).toLocaleString()}.\n\n— LendBook`,
                              pdfBase64,
                            });
                            setWaSending(null);
                            notify(res.message, res.ok ? "ok" : "err");
                          }}
                        >
                          <Send size={13} /> {waSending === "brw" ? "Sending..." : "WhatsApp"}
                        </button>
                        {ln.email && <a className="btn btn-secondary" style={{ textDecoration: "none" }} href={`mailto:${ln.email}?subject=${encodeURIComponent(`Borrowed ${activeBorrowedFile.borrowed_no}`)}&body=${encodeURIComponent(brwWaMsg)}`}><Mail size={13} /> Email</a>}
                      </div>
                    </div>

                    <div className="card doc-box">
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <strong>Bank Slip & Agreement</strong>
                          <span className="badge badge-amber">PROOF</span>
                        </div>
                        <div className="file-pill"><span>{activeBorrowedFile.bank_slip_url ? "Bank Slip Attached" : "No initial slip"}</span></div>
                      </div>
                      <div style={{ display: "flex", gap: 6 }}>
                        {activeBorrowedFile.bank_slip_url && <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => openUploadedPreview("Bank Slip", activeBorrowedFile.bank_slip_url)}><Eye size={13} /> View Slip</button>}
                        {activeBorrowedFile.invoice_url && <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => openUploadedPreview("Lender Invoice", activeBorrowedFile.invoice_url)}><Eye size={13} /> Invoice</button>}
                      </div>
                    </div>

                    <div className="card doc-box">
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                          <strong style={{ display: "flex", alignItems: "center", gap: 6 }}><Calculator size={15} color="#A78BFA" /> Settlement Calculation</strong>
                          <button type="button" className="btn btn-secondary" style={{ padding: "4px 8px" }} onClick={() => setPreviewDoc({ title: `Calculation — ${brwCalcRef}`, kind: "html", content: brwCalcHtml })}><Eye size={13} /></button>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, marginBottom: 4 }}>
                          <span style={{ color: "#94A3B8" }}>Target Date</span>
                          <input type="date" value={borrowedSettleDate} onChange={(e) => setBorrowedSettleDate(e.target.value)} style={{ width: 135, padding: "4px 8px", fontSize: 12 }} />
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, margin: "4px 0" }}>
                          <span style={{ color: "#94A3B8" }}>Interest ({brwCalc.elapsedDays}d)</span>
                          <span>LKR {brwCalc.accruedInterest.toLocaleString()}</span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700 }}>
                          <span>Total Payable</span>
                          <span style={{ color: "#34D399" }}>LKR {brwCalc.totalSettlement.toLocaleString()}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ width: "100%", marginTop: 10 }}
                        onClick={() => {
                          const w = window.open("", "_blank");
                          if (!w) return;
                          w.document.open();
                          w.document.write(getCalculationSheetHtml({ refNo: brwCalcRef, partyTitle: "Lender", partyName: ln.name || "-", partyCode: ln.lender_code, calc: brwCalc, autoPrint: true }));
                          w.document.close();
                        }}
                      >
                        <Download size={13} /> Calculation PDF
                      </button>
                    </div>

                    {borrowedDocs
                      .filter((d) => d.file_url)
                      .map((d) => {
                        const title = d.metadata?.title || d.doc_type.replace("_", " ");
                        return (
                          <div key={d.id} className="card doc-box">
                            <div>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <strong>{title}</strong>
                                <button type="button" className="btn btn-secondary" style={{ padding: "4px 8px" }} onClick={() => openUploadedPreview(title, d.file_url)}><Eye size={13} /></button>
                              </div>
                              <div className="file-pill"><span className="badge badge-amber">{d.doc_type}</span><span>{d.metadata?.fileName || d.doc_number}</span></div>
                            </div>
                            <a href={d.file_url} target="_blank" rel="noreferrer" className="btn btn-secondary" style={{ textDecoration: "none" }}><Download size={13} /> Download</a>
                          </div>
                        );
                      })}
                  </div>

                  <form onSubmit={addBorrowedDocument} className="card">
                    <div style={{ fontWeight: 600, marginBottom: 10, fontSize: 14 }}>Additional Documents & Bank Slips</div>
                    <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1.5fr auto", gap: 10, alignItems: "end" }}>
                      <div><label>Document Name</label><input required placeholder="e.g. Repayment Bank Slip" value={borrowedDocForm.title} onChange={(e) => setBorrowedDocForm({ ...borrowedDocForm, title: e.target.value })} /></div>
                      <div>
                        <label>Type</label>
                        <select value={borrowedDocForm.doc_type} onChange={(e) => setBorrowedDocForm({ ...borrowedDocForm, doc_type: e.target.value })}>
                          <option value="bank_slip">Bank Slip</option>
                          <option value="settlement_invoice">Settlement Receipt</option>
                          <option value="agreement">Signed Agreement</option>
                        </select>
                      </div>
                      <div><label>Upload File</label><input type="file" accept="image/*,.pdf" onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          const url = await uploadDocFile(f, `borrowed-${activeBorrowedFile.id}`);
                          setBorrowedDocForm({ ...borrowedDocForm, file_url: url, file_name: f.name, title: borrowedDocForm.title || f.name.replace(/\.[^/.]+$/, "") });
                        }
                      }} /></div>
                      <button type="submit" className="btn btn-primary" disabled={submitting}>+ Add Document</button>
                    </div>
                  </form>
                </>
              );
            }

            return (
              <>
                <div className="page-head">
                  <h1 className="page-title">Lenders & Borrowed Capital</h1>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button type="button" className={`btn ${lenderRightMode === "lender" ? "btn-primary" : "btn-secondary"}`} onClick={() => setLenderRightMode("lender")}>+ Register Lender</button>
                    <button type="button" className={`btn ${lenderRightMode === "borrow" ? "btn-primary" : "btn-secondary"}`} onClick={() => setLenderRightMode("borrow")}>+ Record Borrowing</button>
                  </div>
                </div>
                <KpiStrip
                  items={[
                    { label: "Registered Lenders", value: lenders.length, color: "#34D399", icon: <Landmark size={18} /> },
                    { label: "Active Borrowed", value: `LKR ${borrowed.filter((b) => b.status !== "settled").reduce((s, b) => s + Number(b.amount || 0), 0).toLocaleString()}`, color: "#F59E0B", icon: <HandCoins size={18} /> },
                    { label: "Settled Files", value: borrowed.filter((b) => b.status === "settled").length, color: "#3B82F6", icon: <CheckCircle2 size={18} /> },
                    { label: "Borrowed Files", value: borrowed.length, color: "#A78BFA", icon: <FileText size={18} /> },
                  ]}
                />
                <div className="workspace-split">
                  <div>
                    <div className="card" style={{ overflowX: "auto" }}>
                      <ReportToolbar
                        title="Lenders Directory"
                        filename="lenders-report"
                        rows={lenders}
                        columns={[
                          { header: "Code", accessor: (ln) => ln.lender_code },
                          { header: "Lender Name", accessor: (ln) => ln.name },
                          { header: "Relationship Type", accessor: (ln) => ln.relationship_type },
                          { header: "Bank Details", accessor: (ln) => ln.bank_details || "-" },
                          { header: "Phone", accessor: (ln) => ln.phone },
                          { header: "Email", accessor: (ln) => ln.email || "-" },
                        ]}
                      />
                      <table>
                        <thead><tr><th>Lender Name</th><th>Relationship</th><th>Bank Account</th><th>Contact</th><th>Code</th></tr></thead>
                        <tbody>
                          {lenders.map((ln) => (
                            <tr key={ln.id}><td><strong>{ln.name}</strong></td><td>{ln.relationship_type}</td><td>{ln.bank_details || "-"}</td><td>{ln.phone}</td><td><span className="badge badge-green">{ln.lender_code}</span></td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="card" style={{ overflowX: "auto" }}>
                      <ReportToolbar
                        title="Borrowed Capital & Settlement"
                        filename="borrowed-capital-report"
                        rows={borrowed}
                        columns={[
                          { header: "File No.", accessor: (b) => b.borrowed_no },
                          { header: "Lender", accessor: (b) => b.lenders?.name || "-" },
                          { header: "Amount (LKR)", accessor: (b) => b.amount },
                          { header: "Interest %", accessor: (b) => b.interest_rate },
                          { header: "Cycle", accessor: (b) => b.interest_type },
                          { header: "Status", accessor: (b) => b.status },
                        ]}
                      />
                      <table>
                        <thead><tr><th>File No.</th><th>Lender</th><th>Amount</th><th>Interest</th><th>Cycle</th><th>Bank Slip</th><th>Status</th><th>Actions</th></tr></thead>
                        <tbody>
                          {borrowed.map((b) => (
                            <tr key={b.id}>
                              <td><strong>{b.borrowed_no}</strong></td>
                              <td>{b.lenders?.name || "-"}</td>
                              <td>LKR {Number(b.amount).toLocaleString()}</td>
                              <td>{b.interest_rate}%</td>
                              <td>{b.interest_type}</td>
                              <td>{b.bank_slip_url ? <a href={b.bank_slip_url} target="_blank" rel="noreferrer" style={{ color: "#34D399" }}>Bank Slip</a> : "-"}</td>
                              <td><span className={`badge ${b.status === "settled" ? "badge-green" : "badge-amber"}`}>{b.status}</span></td>
                              <td style={{ display: "flex", gap: 6 }}>
                                <button className="btn btn-secondary" onClick={() => setSelectedBorrowedId(b.id)}>Open File</button>
                                <button className="btn btn-secondary" onClick={() => printBorrowedInvoice(b)}>Invoice</button>
                                {b.status !== "settled" && <button className="btn btn-primary" onClick={() => settleBorrowed(b)}>Settle</button>}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {lenderRightMode === "borrow" ? (
                    <form onSubmit={createBorrowed} className="card form-stack">
                      <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>Record Borrowing</h3>
                      <div>
                        <label>Lender *</label>
                        <select required value={borrowedForm.lender_id} onChange={(e) => setBorrowedForm({ ...borrowedForm, lender_id: e.target.value })}>
                          <option value="">Select Lender</option>
                          {lenders.map((ln) => <option key={ln.id} value={ln.id}>{ln.name} ({ln.lender_code})</option>)}
                        </select>
                      </div>
                      <div>
                        <label>Deposit Account (Borrowed To) *</label>
                        <select required value={borrowedForm.receiving_account_id} onChange={(e) => setBorrowedForm({ ...borrowedForm, receiving_account_id: e.target.value })}>
                          <option value="">Select Account</option>
                          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} (LKR {Number(a.current_balance).toLocaleString()})</option>)}
                        </select>
                      </div>
                      <div className="form-row-2">
                        <div><label>Amount (LKR) *</label><input type="number" required value={borrowedForm.amount} onChange={(e) => setBorrowedForm({ ...borrowedForm, amount: e.target.value })} /></div>
                        <div><label>Interest Rate</label><input type="number" value={borrowedForm.interest_rate} onChange={(e) => setBorrowedForm({ ...borrowedForm, interest_rate: e.target.value })} /></div>
                      </div>
                      <div>
                        <label>Cycle</label>
                        <select value={borrowedForm.interest_type} onChange={(e) => setBorrowedForm({ ...borrowedForm, interest_type: e.target.value })}>
                          <option value="monthly">Monthly</option><option value="weekly">Weekly</option><option value="daily">Daily</option><option value="no_interest">No Interest</option>
                        </select>
                      </div>
                      <div><label>Bank Slip</label><input type="file" accept="image/*,.pdf" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setBorrowedForm({ ...borrowedForm, bank_slip_url: await uploadDocFile(f, "borrowed-slips") }); }} /></div>
                      <div><label>Lender Agreement</label><input type="file" accept="image/*,.pdf" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setBorrowedForm({ ...borrowedForm, invoice_url: await uploadDocFile(f, "borrowed-invoices") }); }} /></div>
                      <div><label>Notes</label><textarea rows={2} value={borrowedForm.notes} onChange={(e) => setBorrowedForm({ ...borrowedForm, notes: e.target.value })} /></div>
                      <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: "100%" }}>Record Borrowing</button>
                    </form>
                  ) : (
                    <form onSubmit={createLender} className="card form-stack">
                      <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>Register Lender</h3>
                      <div><label>Lender Name *</label><input required value={lenderForm.name} onChange={(e) => setLenderForm({ ...lenderForm, name: e.target.value })} /></div>
                      <div><label>Phone *</label><input required value={lenderForm.phone} onChange={(e) => setLenderForm({ ...lenderForm, phone: e.target.value })} /></div>
                      <div><label>Email</label><input value={lenderForm.email} onChange={(e) => setLenderForm({ ...lenderForm, email: e.target.value })} /></div>
                      <div>
                        <label>Relationship</label>
                        <select value={lenderForm.relationship_type} onChange={(e) => setLenderForm({ ...lenderForm, relationship_type: e.target.value })}>
                          <option value="bank">Bank</option><option value="investor">Investor</option><option value="friend">Friend</option><option value="family">Family</option>
                        </select>
                      </div>
                      <div><label>Bank Details</label><input value={lenderForm.bank_details} onChange={(e) => setLenderForm({ ...lenderForm, bank_details: e.target.value })} /></div>
                      <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: "100%" }}>Register Lender</button>
                    </form>
                  )}
                </div>
              </>
            );
          })()}

          {/* 5. ACCOUNTS & OPENING BALANCES */}
          {page === "accounts" && (() => {
            const filteredAccs = accounts.filter((a) => {
              const q = accSearch.trim().toLowerCase();
              if (!q) return true;
              return String(a.name || "").toLowerCase().includes(q) || String(a.bank_name || "").toLowerCase().includes(q) || String(a.account_type || "").toLowerCase().includes(q);
            });
            return (
              <>
                <div className="page-head">
                  <h1 className="page-title">Accounts & Opening Balances</h1>
                </div>
                <KpiStrip
                  items={[
                    { label: "Total Balance", value: `LKR ${totalBalance.toLocaleString()}`, color: "#34D399", icon: <Wallet size={18} /> },
                    { label: "Bank & Debit", value: `LKR ${accounts.filter((a) => a.account_type === "bank" || a.account_type === "debit").reduce((s, a) => s + Number(a.current_balance || 0), 0).toLocaleString()}`, color: "#2DD4BF", icon: <Landmark size={18} /> },
                    { label: "Available Credit", value: `LKR ${accounts.filter((a) => a.account_type === "credit").reduce((s, a) => s + Number(a.current_balance || 0), 0).toLocaleString()}`, color: "#F59E0B", icon: <CreditCard size={18} /> },
                    { label: "Cash Wallets", value: `LKR ${accounts.filter((a) => a.account_type === "cash").reduce((s, a) => s + Number(a.current_balance || 0), 0).toLocaleString()}`, color: "#3B82F6", icon: <Wallet size={18} /> },
                  ]}
                />
                <div className="workspace-split">
                  <div className="card" style={{ overflowX: "auto" }}>
                    <ReportToolbar
                      title="Accounts Report"
                      filename="accounts-report"
                      rows={filteredAccs}
                      search={accSearch}
                      onSearch={setAccSearch}
                      searchPlaceholder="Search accounts by name, bank, or type..."
                      columns={[
                        { header: "Account Name", accessor: (a) => a.name },
                        { header: "Type", accessor: (a) => a.account_type.toUpperCase() },
                        { header: "Bank Name", accessor: (a) => a.bank_name || "-" },
                        { header: "Opening Balance (LKR)", accessor: (a) => a.opening_balance },
                        { header: "Current Balance (LKR)", accessor: (a) => a.current_balance },
                      ]}
                    />
                    <table>
                      <thead><tr><th>Account Name</th><th>Type</th><th>Bank Name</th><th>Opening Balance</th><th>Current Balance</th></tr></thead>
                      <tbody>
                        {filteredAccs.map((a) => (
                          <tr key={a.id}><td><strong>{a.name}</strong></td><td>{a.account_type}</td><td>{a.bank_name || "-"}</td><td>LKR {Number(a.opening_balance).toLocaleString()}</td><td style={{ color: "#34D399", fontWeight: 700 }}>LKR {Number(a.current_balance).toLocaleString()}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <form onSubmit={createAccount} className="card form-stack">
                    <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>Register Account</h3>
                    <div><label>Account Name *</label><input required placeholder="Enter account name" value={accForm.name} onChange={(e) => setAccForm({ ...accForm, name: e.target.value })} /></div>
                    <div>
                      <label>Type *</label>
                      <select value={accForm.account_type} onChange={(e) => setAccForm({ ...accForm, account_type: e.target.value })}>
                        <option value="bank">Bank</option><option value="debit">Debit Card</option><option value="credit">Credit Card</option><option value="cash">Cash</option>
                      </select>
                    </div>
                    <div><label>Bank Name</label><input placeholder="Enter bank name" value={accForm.bank_name} onChange={(e) => setAccForm({ ...accForm, bank_name: e.target.value })} /></div>
                    <div><label>Opening Balance (LKR) *</label><input type="number" required placeholder="0" value={accForm.opening_balance} onChange={(e) => setAccForm({ ...accForm, opening_balance: e.target.value })} /></div>
                    <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: "100%" }}>Register Account</button>
                  </form>
                </div>
              </>
            );
          })()}

          {/* 6. EXPENSES */}
          {page === "expenses" && (() => {
            const matchingAccounts = accounts.filter((a) =>
              expForm.payment_type_ui === "credit_card" ? a.account_type === "credit" : a.account_type !== "credit"
            );
            const filteredExpenses = expenses.filter((ex) => {
              const d = String(ex.expense_date).slice(0, 10);
              if (expFrom && d < expFrom) return false;
              if (expTo && d > expTo) return false;
              if (expTypeFilter === "credit" && ex.transaction_type !== "credit") return false;
              if (expTypeFilter === "debit" && ex.transaction_type !== "debit") return false;
              return true;
            });
            const debitSum = filteredExpenses.filter((e) => e.transaction_type === "debit").reduce((s, e) => s + Number(e.amount || 0), 0);
            const creditSum = filteredExpenses.filter((e) => e.transaction_type === "credit").reduce((s, e) => s + Number(e.amount || 0), 0);
            const filtTotal = debitSum + creditSum;
            const debitBarPct = filtTotal > 0 ? Math.round((debitSum / filtTotal) * 100) : 0;

            return (
              <>
                <div className="page-head">
                  <h1 className="page-title">Expenses</h1>
                </div>
                <KpiStrip
                  items={[
                    { label: "Today", value: `LKR ${expenses.filter((e) => String(e.expense_date).slice(0, 10) === new Date().toISOString().slice(0, 10)).reduce((s, e) => s + Number(e.amount || 0), 0).toLocaleString()}`, color: "#FB7185", icon: <Receipt size={18} /> },
                    { label: "This Month", value: `LKR ${expenses.filter((e) => String(e.expense_date).slice(0, 7) === new Date().toISOString().slice(0, 7)).reduce((s, e) => s + Number(e.amount || 0), 0).toLocaleString()}`, color: "#F59E0B", icon: <Receipt size={18} /> },
                    { label: "Debit / Bank", value: `LKR ${expenses.filter((e) => e.transaction_type === "debit").reduce((s, e) => s + Number(e.amount || 0), 0).toLocaleString()}`, color: "#34D399", icon: <Landmark size={18} /> },
                    { label: "Credit Card", value: `LKR ${expenses.filter((e) => e.transaction_type === "credit").reduce((s, e) => s + Number(e.amount || 0), 0).toLocaleString()}`, color: "#A78BFA", icon: <CreditCard size={18} /> },
                  ]}
                />
                <div className="workspace-split">
                  <div>
                    <div className="card" style={{ overflowX: "auto" }}>
                      <ReportToolbar
                        title="Expenses Report"
                        filename="expenses-report"
                        rows={filteredExpenses}
                        columns={[
                          { header: "Date", accessor: (ex) => new Date(ex.expense_date).toLocaleDateString() },
                          { header: "Reason / Expense", accessor: (ex) => ex.reason },
                          { header: "Account / Card", accessor: (ex) => accounts.find((a) => a.id === ex.account_id)?.name || "-" },
                          { header: "Payment Type", accessor: (ex) => (ex.transaction_type === "credit" ? "Credit Card" : "Debit Card") },
                          { header: "Method", accessor: (ex) => ex.payment_method },
                          { header: "Amount (LKR)", accessor: (ex) => ex.amount },
                        ]}
                      />
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 14 }}>
                        <div><label>From Date</label><input type="date" value={expFrom} onChange={(e) => setExpFrom(e.target.value)} /></div>
                        <div><label>To Date</label><input type="date" value={expTo} onChange={(e) => setExpTo(e.target.value)} /></div>
                        <div>
                          <label>Payment Type</label>
                          <select value={expTypeFilter} onChange={(e) => setExpTypeFilter(e.target.value)}>
                            <option value="all">All Payments</option><option value="debit">Debit / Bank</option><option value="credit">Credit Card</option>
                          </select>
                        </div>
                      </div>
                      <table>
                        <thead><tr><th>Date</th><th>Reason / Expense</th><th>Account / Card</th><th>Payment Type</th><th>Method</th><th>Amount (LKR)</th></tr></thead>
                        <tbody>
                          {filteredExpenses.map((ex) => (
                            <tr key={ex.id}>
                              <td>{new Date(ex.expense_date).toLocaleDateString()}</td>
                              <td>{ex.reason}</td>
                              <td>{accounts.find((a) => a.id === ex.account_id)?.name || "-"}</td>
                              <td>{ex.transaction_type === "credit" ? "Credit Card" : "Debit Card"}</td>
                              <td>{ex.payment_method.replace("_", " ")}</td>
                              <td style={{ color: "#FB7185", fontWeight: 600 }}>-LKR {Number(ex.amount).toLocaleString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="card">
                      <h3 style={{ margin: "0 0 12px", fontSize: 15 }}>Payment Breakdown</h3>
                      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
                        <span style={{ width: 90, fontSize: 12.5, color: "#94A3B8" }}>Bank / Debit</span>
                        <div className="progress-track" style={{ flex: 1, marginTop: 0 }}><div className="progress-fill" style={{ width: `${debitBarPct}%`, background: "#2DD4BF" }} /></div>
                        <span style={{ width: 40, textAlign: "right", fontSize: 12.5 }}>{debitBarPct}%</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <span style={{ width: 90, fontSize: 12.5, color: "#94A3B8" }}>Credit</span>
                        <div className="progress-track" style={{ flex: 1, marginTop: 0 }}><div className="progress-fill" style={{ width: `${100 - debitBarPct}%`, background: "#F59E0B" }} /></div>
                        <span style={{ width: 40, textAlign: "right", fontSize: 12.5 }}>{100 - debitBarPct}%</span>
                      </div>
                    </div>
                  </div>

                  <form onSubmit={createExpense} className="card form-stack">
                    <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>Add Expense</h3>
                    <div>
                      <label>Payment Type *</label>
                      <select
                        value={expForm.payment_type_ui}
                        onChange={(e) => {
                          const val = e.target.value;
                          const isCredit = val === "credit_card";
                          const txType = isCredit ? "credit" : "debit";
                          const method = val === "cash" ? "cash" : val === "debit_card" || val === "credit_card" ? "card" : "bank_transfer";
                          const nextList = accounts.filter((a) => (isCredit ? a.account_type === "credit" : a.account_type !== "credit"));
                          setExpForm({ ...expForm, payment_type_ui: val, transaction_type: txType, payment_method: method, account_id: nextList[0]?.id || "" });
                        }}
                      >
                        <option value="debit_card">Debit Card</option>
                        <option value="credit_card">Credit Card</option>
                        <option value="cash">Cash</option>
                        <option value="bank_transfer">Bank Transfer</option>
                        <option value="online">Online / Mobile Pay</option>
                      </select>
                    </div>
                    <div>
                      <label>Account / Card *</label>
                      <select required value={expForm.account_id} onChange={(e) => setExpForm({ ...expForm, account_id: e.target.value })}>
                        <option value="">{matchingAccounts.length === 0 ? "No matching account" : "Select Account / Card"}</option>
                        {matchingAccounts.map((a) => <option key={a.id} value={a.id}>{a.name} (LKR {Number(a.current_balance).toLocaleString()})</option>)}
                      </select>
                    </div>
                    <div><label>Amount (LKR) *</label><input type="number" required value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} /></div>
                    <div><label>Reason *</label><input required value={expForm.reason} onChange={(e) => setExpForm({ ...expForm, reason: e.target.value })} /></div>
                    <div>
                      <label>Method</label>
                      <select value={expForm.payment_method} onChange={(e) => setExpForm({ ...expForm, payment_method: e.target.value })}>
                        <option value="card">Card</option><option value="cash">Cash</option><option value="bank_transfer">Bank Transfer</option>
                      </select>
                    </div>
                    <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: "100%" }}>Save Expense</button>
                  </form>
                </div>
              </>
            );
          })()}

          {/* 7. ASSETS & PROPERTY */}
          {page === "assets" && (() => {
            const filteredAssets = assets.filter((a) => {
              if (assetTypeFilter !== "all" && a.asset_type !== assetTypeFilter) return false;
              const q = assetSearch.trim().toLowerCase();
              if (!q) return true;
              return String(a.name || "").toLowerCase().includes(q) || String(a.asset_type || "").toLowerCase().includes(q);
            });
            return (
              <>
                <div className="page-head">
                  <h1 className="page-title">Assets & Property</h1>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button type="button" className={`btn ${assetRightMode === "asset" ? "btn-primary" : "btn-secondary"}`} onClick={() => setAssetRightMode("asset")}>+ Add Asset</button>
                    <button type="button" className={`btn ${assetRightMode === "plan" ? "btn-primary" : "btn-secondary"}`} onClick={() => setAssetRightMode("plan")}>+ Investment Plan</button>
                  </div>
                </div>
                <KpiStrip
                  items={[
                    { label: "Total Asset Value", value: `LKR ${assets.reduce((s, a) => s + Number(a.current_value || 0), 0).toLocaleString()}`, color: "var(--text-primary)" },
                    { label: "Purchase Cost", value: `LKR ${assets.reduce((s, a) => s + Number(a.purchase_value || 0), 0).toLocaleString()}`, color: "var(--text-primary)" },
                    { label: "Capital Gain", value: `LKR ${assets.reduce((s, a) => s + (Number(a.current_value || 0) - Number(a.purchase_value || 0)), 0).toLocaleString()}`, color: "#10B981" },
                    { label: "Properties", value: assets.filter((a) => a.asset_type === "property").length, color: "var(--text-primary)" },
                  ]}
                />
                <div className="workspace-split">
                  <div className="card" style={{ overflowX: "auto" }}>
                    <ReportToolbar
                      title="Asset Register"
                      filename="assets-report"
                      rows={filteredAssets}
                      search={assetSearch}
                      onSearch={setAssetSearch}
                      searchPlaceholder="Search assets..."
                      extraLeft={
                        <select style={{ width: 150 }} value={assetTypeFilter} onChange={(e) => setAssetTypeFilter(e.target.value)}>
                          <option value="all">All Types</option><option value="property">Property</option><option value="investment">Investment</option><option value="vehicle">Vehicle</option><option value="gold">Gold</option><option value="other">Other</option>
                        </select>
                      }
                      columns={[
                        { header: "Asset Name", accessor: (a) => a.name },
                        { header: "Type", accessor: (a) => a.asset_type },
                        { header: "Deed / Reg. No.", accessor: (a) => a.custom_fields?.["Deed / Reg No"] || "-" },
                        { header: "Size / Specs", accessor: (a) => a.custom_fields?.["Size / Specs"] || "-" },
                        { header: "Purchase Cost (LKR)", accessor: (a) => a.purchase_value },
                        { header: "Current Value (LKR)", accessor: (a) => a.current_value },
                      ]}
                    />
                    <table>
                      <thead><tr><th>#</th><th>Asset Name</th><th>Type</th><th>Deed / Reg. No.</th><th>Size / Specs</th><th>Purchase Cost</th><th>Current Value</th></tr></thead>
                      <tbody>
                        {filteredAssets.map((a, idx) => (
                          <tr key={a.id}>
                            <td>{idx + 1}</td>
                            <td><strong>{a.name}</strong></td>
                            <td style={{ textTransform: "capitalize" }}>{a.asset_type}</td>
                            <td>{a.custom_fields?.["Deed / Reg No"] || "—"}</td>
                            <td>{a.custom_fields?.["Size / Specs"] || "—"}</td>
                            <td>LKR {Number(a.purchase_value).toLocaleString()}</td>
                            <td style={{ fontWeight: 700 }}>LKR {Number(a.current_value).toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {assetRightMode === "asset" ? (
                    <form onSubmit={createAsset} className="card form-stack">
                      <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>Add Asset</h3>
                      <div><label>Asset Name *</label><input required placeholder="Enter asset name" value={assetForm.name} onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })} /></div>
                      <div>
                        <label>Type</label>
                        <select value={assetForm.asset_type} onChange={(e) => setAssetForm({ ...assetForm, asset_type: e.target.value })}>
                          <option value="property">Property</option><option value="investment">Investment</option><option value="vehicle">Vehicle</option><option value="gold">Gold</option><option value="other">Other</option>
                        </select>
                      </div>
                      <div className="form-row-2">
                        <div><label>Purchase Value</label><input type="number" placeholder="0.00" value={assetForm.purchase_value} onChange={(e) => setAssetForm({ ...assetForm, purchase_value: e.target.value })} /></div>
                        <div><label>Current Value</label><input type="number" placeholder="0.00" value={assetForm.current_value} onChange={(e) => setAssetForm({ ...assetForm, current_value: e.target.value })} /></div>
                      </div>
                      <div><label>Deed / Registration No.</label><input placeholder="Enter deed / registration no." value={assetForm.deed_no} onChange={(e) => setAssetForm({ ...assetForm, deed_no: e.target.value })} /></div>
                      <div><label>Size / Specs</label><input placeholder="e.g., 15 perches" value={assetForm.perches} onChange={(e) => setAssetForm({ ...assetForm, perches: e.target.value })} /></div>
                      <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: "100%" }}>Add Asset</button>
                    </form>
                  ) : (
                    <form onSubmit={createInvestmentPlan} className="card form-stack">
                      <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>Create Variable Investment Plan</h3>
                      <div>
                        <label>Asset *</label>
                        <select required value={planForm.asset_id} onChange={(e) => setPlanForm({ ...planForm, asset_id: e.target.value })}>
                          <option value="">Select Asset</option>
                          {assets.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.asset_type})</option>)}
                        </select>
                      </div>
                      <div><label>Plan Name *</label><input required placeholder="e.g. Land Installment Plan" value={planForm.plan_name} onChange={(e) => setPlanForm({ ...planForm, plan_name: e.target.value })} /></div>
                      <div className="form-row-2">
                        <div>
                          <label>Frequency</label>
                          <select value={planForm.frequency} onChange={(e) => setPlanForm({ ...planForm, frequency: e.target.value })}>
                            <option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option><option value="custom">Custom</option>
                          </select>
                        </div>
                        <div><label>Installments</label><input type="number" required value={planForm.count} onChange={(e) => setPlanForm({ ...planForm, count: e.target.value })} /></div>
                      </div>
                      {planForm.frequency === "custom" && (
                        <div><label>Custom Interval (Days)</label><input type="number" value={planForm.custom_days} onChange={(e) => setPlanForm({ ...planForm, custom_days: e.target.value })} /></div>
                      )}
                      <div className="form-row-2">
                        <div><label>Month 1 Payment *</label><input type="number" required placeholder="500000" value={planForm.first_amount} onChange={(e) => setPlanForm({ ...planForm, first_amount: e.target.value })} /></div>
                        <div><label>Month 2+ Payment</label><input type="number" placeholder="50000" value={planForm.next_amount} onChange={(e) => setPlanForm({ ...planForm, next_amount: e.target.value })} /></div>
                      </div>
                      <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: "100%" }}>Create Plan & Schedule</button>
                    </form>
                  )}
                </div>

                {/* Investment Plans & Variable Schedules */}
                {invPlans.length > 0 && (
                  <div className="card">
                    <div className="toolbar-row">
                      <h3 style={{ margin: 0, fontSize: 16 }}>Investment Plans & Variable Schedules ({invPlans.length})</h3>
                      <select style={{ width: 220 }} value={planPayAccountId} onChange={(e) => setPlanPayAccountId(e.target.value)}>
                        <option value="">Pay From: Auto / First Account</option>
                        {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} (LKR {Number(a.current_balance).toLocaleString()})</option>)}
                      </select>
                    </div>
                    {invPlans.map((p) => {
                      const items = invSchedules.filter((s) => s.plan_id === p.id);
                      return (
                        <div key={p.id} style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #1E293B" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                            <strong>{p.plan_name} ({p.assets?.name || "Asset"})</strong>
                            <span className="badge badge-amber">{p.frequency.toUpperCase()} • Target: LKR {Number(p.total_target_amount || 0).toLocaleString()}</span>
                          </div>
                          <table>
                            <thead><tr><th>#</th><th>Due Date</th><th>Amount (LKR)</th><th>Status</th><th>Action</th></tr></thead>
                            <tbody>
                              {items.slice(0, 12).map((it) => (
                                <tr key={it.id}>
                                  <td>#{it.installment_no}</td>
                                  <td>{it.due_date}</td>
                                  <td>LKR {Number(it.amount).toLocaleString()}</td>
                                  <td><span className={`badge ${it.status === "paid" ? "badge-green" : "badge-amber"}`}>{it.status}</span></td>
                                  <td>
                                    {it.status !== "paid" && (
                                      <button type="button" className="btn btn-primary" onClick={() => payScheduleInstallment(it)}>Pay Now</button>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            );
          })()}

          {/* 8. WHATSAPP CONNECT & LIVE QR */}
          {page === "whatsapp" && (
            <>
              <div className="page-head">
                <h1 className="page-title">WhatsApp API Connect (Live QR)</h1>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={async () => {
                      const st = await getWhatsAppInstanceStatus();
                      setWaStatus(st);
                    }}
                  >
                    Refresh Status / QR
                  </button>
                  <button
                    type="button"
                    className="btn btn-amber"
                    onClick={async () => {
                      notify("Generating fresh WhatsApp QR...");
                      const st = await resetWhatsAppInstance();
                      setWaStatus(st);
                    }}
                  >
                    Reset & New QR
                  </button>
                </div>
              </div>

              <div className="workspace-split">
                <div className="card" style={{ textAlign: "center", padding: 28 }}>
                  <h3 style={{ marginTop: 0 }}>Scan QR with Phone WhatsApp</h3>
                  <p style={{ color: "#94A3B8", fontSize: 13 }}>
                    Open WhatsApp on your phone → <strong>Linked Devices</strong> → <strong>Link a Device</strong>.
                    QR auto-refreshes every 12 seconds.
                  </p>
                  <div style={{ margin: "16px 0" }}>
                    <span className={`badge ${waStatus?.connected ? "badge-green" : "badge-amber"}`} style={{ fontSize: 13, padding: "6px 14px" }}>
                      {waStatus?.connected ? "CONNECTED (READY)" : `STATUS: ${(waStatus?.state || "checking...").toUpperCase()}`}
                    </span>
                  </div>
                  {waStatus?.connected ? (
                    <div style={{ padding: 20, borderRadius: 12, background: "#064E3B33", border: "1px solid #10B981", color: "#34D399" }}>
                      WhatsApp is linked and ready! You can now send PDFs + messages directly from Loans & Borrowed pages.
                    </div>
                  ) : waStatus?.qrBase64 ? (
                    <div style={{ display: "inline-block", background: "#FFFFFF", padding: 14, borderRadius: 16 }}>
                      <img src={waStatus.qrBase64} alt="WhatsApp Live QR" style={{ width: 260, height: 260, display: "block" }} />
                    </div>
                  ) : (
                    <p style={{ color: "#94A3B8", fontSize: 13 }}>Loading QR code from {waCfg.apiUrl}...</p>
                  )}
                </div>

                <div className="card">
                  <h3 style={{ marginTop: 0 }}>WhatsApp API Server Settings</h3>
                  <div className="form-stack" style={{ marginBottom: 18 }}>
                    <div>
                      <label>WhatsApp API URL (HTTPS for Live Site)</label>
                      <input
                        placeholder="https://your-whatsapp-api-url"
                        value={waCfg.apiUrl}
                        onChange={(e) => setWaCfg({ ...waCfg, apiUrl: e.target.value })}
                      />
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                      <div>
                        <label>API Key</label>
                        <input
                          placeholder="API Key"
                          value={waCfg.apiKey}
                          onChange={(e) => setWaCfg({ ...waCfg, apiKey: e.target.value })}
                        />
                      </div>
                      <div>
                        <label>Instance Name</label>
                        <input
                          placeholder="lendbook"
                          value={waCfg.instanceName}
                          onChange={(e) => setWaCfg({ ...waCfg, instanceName: e.target.value })}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={async () => {
                        saveWhatsAppConfig(waCfg);
                        notify("WhatsApp API URL saved! Refreshing QR...");
                        const st = await getWhatsAppInstanceStatus();
                        setWaStatus(st);
                      }}
                    >
                      Save & Connect
                    </button>
                  </div>

                  <h3 style={{ marginTop: 0, borderTop: "1px solid #1E293B", paddingTop: 14 }}>Test Direct PDF + Message Send</h3>
                  <div className="form-stack">
                    <div>
                      <label>Test WhatsApp Number (e.g. 0771234567)</label>
                      <input
                        placeholder="0771234567"
                        value={waTestPhone}
                        onChange={(e) => setWaTestPhone(e.target.value)}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={waSending === "test"}
                      onClick={async () => {
                        setWaSending("test");
                        const pdfBase64 = buildDocumentPdfBase64({
                          title: "LendBook WhatsApp Test Document",
                          subtitle: "Direct Evolution API Verification",
                          refNo: `TEST-${Date.now().toString().slice(-4)}`,
                          rows: [
                            ["System", "LendBook Cloud System"],
                            ["Status", "WhatsApp Direct PDF Connected"],
                            ["Date", new Date().toLocaleString()],
                          ],
                        });
                        const res = await sendWhatsAppPdfDirect({
                          phone: waTestPhone,
                          fileName: "LendBook_Test_Document.pdf",
                          caption: "Hello! This is a test PDF + message sent directly from LendBook Cloud System.",
                          pdfBase64,
                        });
                        setWaSending(null);
                        notify(res.message, res.ok ? "ok" : "err");
                      }}
                    >
                      <Send size={14} /> {waSending === "test" ? "Sending..." : "Send Test PDF + Message"}
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {page === "backup" && (
            <>
              <div className="toolbar-row">
                <div>
                  <h2 style={{ margin: 0 }}>Backup & Separate Cloud Storage</h2>
                  <p style={{ margin: "4px 0 0", fontSize: 13, color: "#94A3B8" }}>
                    Backups are stored in dedicated Supabase Object Storage (<code>finance-docs/backups</code>) separate from the database so your server never slows down.
                  </p>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={!!backupBusy}
                    onClick={refreshCloudBackups}
                  >
                    <RefreshCw size={14} /> Refresh
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!!backupBusy}
                    onClick={async () => {
                      if (!session?.user?.id) return;
                      setBackupBusy("cloud");
                      try {
                        const res = await uploadCloudBackup(session.user.id, session.user.email || "", "manual");
                        setLastBackupAt(res.payload.createdAt);
                        await refreshCloudBackups();
                        notify(`Cloud backup saved: ${res.fileName}`);
                      } catch (err: any) {
                        notify(err?.message || "Cloud backup failed", "err");
                      } finally {
                        setBackupBusy(null);
                      }
                    }}
                  >
                    <HardDrive size={14} /> {backupBusy === "cloud" ? "Backing up..." : "Backup to Cloud Now"}
                  </button>
                </div>
              </div>

              <div className="kpi-grid" style={{ marginBottom: 16 }}>
                <div className="card">
                  <div className="kpi-label">Storage Architecture</div>
                  <div className="kpi-val" style={{ fontSize: 16, color: "#10B981" }}>Supabase Object Storage</div>
                  <div className="kpi-sub">Separate from Postgres DB</div>
                </div>
                <div className="card">
                  <div className="kpi-label">Cloud Snapshots</div>
                  <div className="kpi-val">{cloudBackups.length}</div>
                  <div className="kpi-sub">Stored in finance-docs/backups</div>
                </div>
                <div className="card">
                  <div className="kpi-label">Last Cloud Backup</div>
                  <div className="kpi-val" style={{ fontSize: 15 }}>
                    {lastBackupAt ? new Date(lastBackupAt).toLocaleString() : cloudBackups[0]?.createdAt ? new Date(cloudBackups[0].createdAt).toLocaleString() : "Never"}
                  </div>
                  <div className="kpi-sub">13 tables included</div>
                </div>
                <div className="card">
                  <div className="kpi-label">Daily Auto-Backup</div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 6 }}>
                    <span className={`badge ${autoBackupOn ? "badge-green" : "badge-amber"}`}>
                      {autoBackupOn ? "ENABLED (24h)" : "PAUSED"}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: "4px 10px", fontSize: 12 }}
                      onClick={() => {
                        const next = !autoBackupOn;
                        setAutoBackupEnabled(next);
                        setAutoBackupOn(next);
                        notify(next ? "Daily auto-backup enabled." : "Daily auto-backup paused.");
                      }}
                    >
                      {autoBackupOn ? "Pause" : "Enable"}
                    </button>
                  </div>
                </div>
              </div>

              <div className="workspace-split" style={{ marginBottom: 16 }}>
                <div className="card">
                  <h3 style={{ marginTop: 0 }}>Local & Offline Exports</h3>
                  <p style={{ fontSize: 13, color: "#94A3B8", marginTop: 0 }}>
                    Save a complete copy to your computer, USB drive, or Google Drive anytime.
                  </p>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={!!backupBusy}
                      onClick={async () => {
                        if (!session?.user?.id) return;
                        setBackupBusy("json");
                        try {
                          await downloadLocalJsonBackup(session.user.id, session.user.email || "");
                          notify("Full JSON backup downloaded!");
                        } catch (err: any) {
                          notify(err?.message || "JSON export failed", "err");
                        } finally {
                          setBackupBusy(null);
                        }
                      }}
                    >
                      <Download size={14} /> {backupBusy === "json" ? "Exporting..." : "Download Full JSON"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={!!backupBusy}
                      onClick={async () => {
                        if (!session?.user?.id) return;
                        setBackupBusy("xlsx");
                        try {
                          await downloadFullExcelBackup(session.user.id, session.user.email || "");
                          notify("Full 13-sheet Excel backup downloaded!");
                        } catch (err: any) {
                          notify(err?.message || "Excel export failed", "err");
                        } finally {
                          setBackupBusy(null);
                        }
                      }}
                    >
                      <FileSpreadsheet size={14} color="#34D399" /> {backupBusy === "xlsx" ? "Exporting..." : "Download Full Excel (.xlsx)"}
                    </button>
                  </div>
                </div>

                <div className="card">
                  <h3 style={{ marginTop: 0 }}>Restore from Local Backup File</h3>
                  <p style={{ fontSize: 13, color: "#94A3B8", marginTop: 0 }}>
                    Upload a previously downloaded <code>lendbook-*.json</code> file to restore all records safely.
                  </p>
                  <label className="btn btn-secondary" style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                    <Upload size={14} /> {backupBusy === "restore" ? "Restoring..." : "Select JSON Backup & Restore"}
                    <input
                      type="file"
                      accept=".json,.gz,.json.gz,application/json,application/gzip"
                      style={{ display: "none" }}
                      disabled={!!backupBusy}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        if (!window.confirm(`Restore records from "${file.name}"? Existing matching IDs will be updated.`)) return;
                        setBackupBusy("restore");
                        try {
                          const text = await readBackupBlobText(file, file.name);
                          const res = await restoreFromBackupJson(text, (m) => notify(m));
                          await loadAll();
                          if (res.ok) {
                            notify("All tables restored successfully from local backup!");
                          } else {
                            notify(`Restored with warnings: ${res.errors.join("; ")}`, "err");
                          }
                        } catch (err: any) {
                          notify(err?.message || "Restore failed", "err");
                        } finally {
                          setBackupBusy(null);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>Cloud Backup History ({cloudBackups.length})</h3>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Snapshot File</th>
                        <th>Created</th>
                        <th>Size</th>
                        <th style={{ textAlign: "right" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cloudBackups.length === 0 ? (
                        <tr>
                          <td colSpan={4} style={{ textAlign: "center", color: "#94A3B8", padding: 24 }}>
                            No cloud backups yet. Click "Backup to Cloud Now" above to create your first snapshot.
                          </td>
                        </tr>
                      ) : (
                        cloudBackups.map((b) => (
                          <tr key={b.path}>
                            <td><code style={{ fontSize: 12 }}>{b.name}</code></td>
                            <td>{b.createdAt ? new Date(b.createdAt).toLocaleString() : "-"}</td>
                            <td>{b.sizeBytes ? `${(b.sizeBytes / 1024).toFixed(1)} KB` : "-"}</td>
                            <td style={{ textAlign: "right" }}>
                              <div style={{ display: "inline-flex", gap: 6 }}>
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  style={{ padding: "5px 10px", fontSize: 12 }}
                                  disabled={!!backupBusy}
                                  onClick={async () => {
                                    try {
                                      await downloadCloudBackup(b.path, b.name);
                                    } catch (err: any) {
                                      notify(err?.message || "Download failed", "err");
                                    }
                                  }}
                                >
                                  <Download size={12} /> Download
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-primary"
                                  style={{ padding: "5px 10px", fontSize: 12 }}
                                  disabled={!!backupBusy}
                                  onClick={async () => {
                                    if (!window.confirm(`Restore database from cloud snapshot "${b.name}"?`)) return;
                                    setBackupBusy("restore");
                                    try {
                                      const res = await restoreFromCloudSnapshot(b.path, (m) => notify(m));
                                      await loadAll();
                                      notify(res.ok ? "Restored from Cloud Storage!" : `Warnings: ${res.errors.join("; ")}`, res.ok ? "ok" : "err");
                                    } catch (err: any) {
                                      notify(err?.message || "Cloud restore failed", "err");
                                    } finally {
                                      setBackupBusy(null);
                                    }
                                  }}
                                >
                                  <RefreshCw size={12} /> Restore
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  style={{ padding: "5px 10px", fontSize: 12, color: "#F87171" }}
                                  disabled={!!backupBusy}
                                  onClick={async () => {
                                    if (!window.confirm(`Delete cloud snapshot "${b.name}"?`)) return;
                                    try {
                                      await deleteCloudBackup(b.path);
                                      await refreshCloudBackups();
                                      notify("Snapshot deleted.");
                                    } catch (err: any) {
                                      notify(err?.message || "Delete failed", "err");
                                    }
                                  }}
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </main>
      </div>

      {/* Account & Password Management Modal */}
      {showAccountModal && (
        <div
          onClick={() => setShowAccountModal(false)}
          style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.8)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}
        >
          <div onClick={(e) => e.stopPropagation()} className="card" style={{ width: 420, marginBottom: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Account & Password Security</h3>
              <button type="button" className="btn btn-secondary" onClick={() => setShowAccountModal(false)}><X size={14} /></button>
            </div>
            <p style={{ fontSize: 12.5, color: "#94A3B8", marginTop: 0 }}>
              Signed in as: <strong style={{ color: "var(--text-primary)" }}>{session.user.email}</strong>
            </p>
            <div className="form-stack">
              <div>
                <label>Set New Password (Min 6 characters)</label>
                <input type="password" value={newAccountPassword} onChange={(e) => setNewAccountPassword(e.target.value)} placeholder="New password" />
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  if (newAccountPassword.length < 6) return notify("Password must be at least 6 characters.", "err");
                  const { error } = await supabase.auth.updateUser({ password: newAccountPassword });
                  if (error) return notify(error.message, "err");
                  setNewAccountPassword("");
                  setShowAccountModal(false);
                  notify("Cloud password updated successfully!");
                }}
              >
                Update Password
              </button>

              <div style={{ borderTop: "1px solid #1E293B", marginTop: 14, paddingTop: 14 }}>
                <strong style={{ display: "block", fontSize: 13.5, color: "#2DD4BF", marginBottom: 8 }}>
                  WhatsApp API (Direct PDF Dispatch)
                </strong>
                <div className="form-stack" style={{ gap: 8 }}>
                  <input
                    placeholder="API URL (e.g. http://localhost:8080)"
                    value={waCfg.apiUrl}
                    onChange={(e) => setWaCfg({ ...waCfg, apiUrl: e.target.value })}
                  />
                  <input
                    placeholder="API Key"
                    value={waCfg.apiKey}
                    onChange={(e) => setWaCfg({ ...waCfg, apiKey: e.target.value })}
                  />
                  <input
                    placeholder="Instance Name"
                    value={waCfg.instanceName}
                    onChange={(e) => setWaCfg({ ...waCfg, instanceName: e.target.value })}
                  />
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ flex: 1 }}
                      onClick={() => {
                        saveWhatsAppConfig(waCfg);
                        notify("WhatsApp API settings saved!");
                      }}
                    >
                      Save API Settings
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ flex: 1 }}
                      onClick={async () => {
                        saveWhatsAppConfig(waCfg);
                        const st = await getWhatsAppInstanceStatus();
                        setWaStatus(st);
                      }}
                    >
                      Check / Link QR
                    </button>
                  </div>
                  {waStatus && (
                    <div style={{ padding: 10, borderRadius: 10, background: "var(--bg-input)", border: "1px solid var(--border-input)", fontSize: 12 }}>
                      <div>Status: <strong style={{ color: waStatus.connected ? "#10B981" : "#F59E0B" }}>{waStatus.state}</strong> {waStatus.message ? `(${waStatus.message})` : ""}</div>
                      {waStatus.qrBase64 && (
                        <div style={{ marginTop: 8, textAlign: "center" }}>
                          <img src={waStatus.qrBase64} alt="WhatsApp QR" style={{ width: 180, height: 180, borderRadius: 8, background: "#fff", padding: 6 }} />
                          <div style={{ color: "#94A3B8", marginTop: 4 }}>Scan in WhatsApp → Linked Devices</div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* In-App Document Viewer Modal */}
      {previewDoc && (
        <div
          onClick={() => setPreviewDoc(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(2, 6, 23, 0.85)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(920px, 95vw)",
              height: "min(85vh, 780px)",
              background: "#0E1625",
              border: "1px solid #334155",
              borderRadius: 16,
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 18px", borderBottom: "1px solid #1E293B" }}>
              <strong style={{ fontSize: 15, color: "var(--text-primary)" }}>{previewDoc.title}</strong>
              <div style={{ display: "flex", gap: 8 }}>
                {previewDoc.kind === "html" && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      const w = window.open("", "_blank");
                      if (!w) return;
                      w.document.open();
                      w.document.write(previewDoc.content);
                      w.document.close();
                      setTimeout(() => w.print(), 250);
                    }}
                  >
                    <Printer size={14} /> Print / PDF
                  </button>
                )}
                {previewDoc.kind !== "html" && (
                  <a href={previewDoc.content} target="_blank" rel="noreferrer" className="btn btn-primary" style={{ textDecoration: "none" }}>
                    <Download size={14} /> Download
                  </a>
                )}
                <button type="button" className="btn btn-secondary" onClick={() => setPreviewDoc(null)}>
                  <X size={15} /> Close
                </button>
              </div>
            </div>
            <div style={{ flex: 1, background: previewDoc.kind === "image" ? "#070C17" : "#FFFFFF", overflow: "auto", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {previewDoc.kind === "image" ? (
                <img src={previewDoc.content} alt={previewDoc.title} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
              ) : previewDoc.kind === "frame" ? (
                <iframe src={previewDoc.content} title={previewDoc.title} style={{ width: "100%", height: "100%", border: "none" }} />
              ) : (
                <iframe srcDoc={previewDoc.content} title={previewDoc.title} style={{ width: "100%", height: "100%", border: "none" }} />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
