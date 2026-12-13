-- ============================================================================
-- LendBook Cloud Finance & Lending Management System
-- Initial PostgreSQL Schema, RLS Policies, Ledger RPCs, P&L Views & Storage
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Document Numbering Sequences (per owner, per year/type)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.doc_sequences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  doc_type text NOT NULL, -- 'CUS', 'LND', 'LN', 'AGR', 'INV', 'RCP', 'BRW'
  doc_year int NOT NULL DEFAULT EXTRACT(YEAR FROM now())::int,
  last_number int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, doc_type, doc_year)
);

ALTER TABLE public.doc_sequences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "doc_sequences_select" ON public.doc_sequences
  FOR SELECT TO authenticated USING ((select auth.uid()) = owner_id);
CREATE POLICY "doc_sequences_insert" ON public.doc_sequences
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "doc_sequences_update" ON public.doc_sequences
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);

-- Helper function to generate sequential document numbers (SECURITY INVOKER)
CREATE OR REPLACE FUNCTION public.generate_doc_number(p_doc_type text)
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_year int := EXTRACT(YEAR FROM now())::int;
  v_next int;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.doc_sequences (owner_id, doc_type, doc_year, last_number)
  VALUES (v_uid, upper(p_doc_type), v_year, 1)
  ON CONFLICT (owner_id, doc_type, doc_year)
  DO UPDATE SET
    last_number = public.doc_sequences.last_number + 1,
    updated_at = now()
  RETURNING last_number INTO v_next;

  IF upper(p_doc_type) IN ('CUS', 'LND') THEN
    RETURN upper(p_doc_type) || '-' || lpad(v_next::text, 4, '0');
  ELSE
    RETURN upper(p_doc_type) || '-' || v_year::text || '-' || lpad(v_next::text, 4, '0');
  END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Accounts & Double-Entry Ledger
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  account_type text NOT NULL CHECK (account_type IN ('bank', 'credit', 'debit', 'cash')),
  bank_name text,
  account_number_last4 text,
  opening_balance numeric(14,2) NOT NULL DEFAULT 0,
  current_balance numeric(14,2) NOT NULL DEFAULT 0,
  credit_limit numeric(14,2),
  currency_code text NOT NULL DEFAULT 'LKR',
  is_active boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_accounts_owner ON public.accounts(owner_id);
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "accounts_select" ON public.accounts
  FOR SELECT TO authenticated USING ((select auth.uid()) = owner_id);
CREATE POLICY "accounts_insert" ON public.accounts
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "accounts_update" ON public.accounts
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "accounts_delete" ON public.accounts
  FOR DELETE TO authenticated USING ((select auth.uid()) = owner_id);

CREATE TABLE IF NOT EXISTS public.account_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  direction text NOT NULL CHECK (direction IN ('inflow', 'outflow')),
  transaction_mode text NOT NULL CHECK (transaction_mode IN ('credit', 'debit')),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  balance_after numeric(14,2) NOT NULL,
  reference_type text NOT NULL, -- 'opening', 'expense', 'loan_disbursement', 'loan_payment', 'borrowed_inflow', 'borrowed_payment', 'investment', 'adjustment'
  reference_id uuid,
  description text,
  tx_date timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_acc_tx_owner ON public.account_transactions(owner_id);
CREATE INDEX IF NOT EXISTS idx_acc_tx_account ON public.account_transactions(account_id, tx_date DESC);
ALTER TABLE public.account_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "acc_tx_select" ON public.account_transactions
  FOR SELECT TO authenticated USING ((select auth.uid()) = owner_id);
CREATE POLICY "acc_tx_insert" ON public.account_transactions
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = owner_id);

-- ----------------------------------------------------------------------------
-- 3. Expenses Module
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE RESTRICT,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  reason text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  payment_method text NOT NULL CHECK (payment_method IN ('bank_transfer', 'card', 'cash')),
  transaction_type text NOT NULL CHECK (transaction_type IN ('credit', 'debit')),
  bank_slip_url text,
  expense_date timestamptz NOT NULL DEFAULT now(),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expenses_owner_date ON public.expenses(owner_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_account ON public.expenses(account_id);
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "expenses_select" ON public.expenses
  FOR SELECT TO authenticated USING ((select auth.uid()) = owner_id);
CREATE POLICY "expenses_insert" ON public.expenses
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "expenses_update" ON public.expenses
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "expenses_delete" ON public.expenses
  FOR DELETE TO authenticated USING ((select auth.uid()) = owner_id);

-- Atomic RPC: Record Expense + Deduct from Account Balance + Write Ledger
CREATE OR REPLACE FUNCTION public.record_expense_with_ledger(
  p_account_id uuid,
  p_amount numeric,
  p_reason text,
  p_category text,
  p_payment_method text,
  p_transaction_type text,
  p_bank_slip_url text DEFAULT NULL,
  p_expense_date timestamptz DEFAULT now(),
  p_notes text DEFAULT NULL
)
RETURNS public.expenses
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_new_balance numeric(14,2);
  v_expense public.expenses;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Lock & update account balance (both credit & debit deduct from available balance)
  UPDATE public.accounts
  SET current_balance = current_balance - p_amount,
      updated_at = now()
  WHERE id = p_account_id AND owner_id = v_uid
  RETURNING current_balance INTO v_new_balance;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Account not found or unauthorized';
  END IF;

  INSERT INTO public.expenses (
    owner_id, account_id, amount, reason, category,
    payment_method, transaction_type, bank_slip_url, expense_date, notes
  )
  VALUES (
    v_uid, p_account_id, p_amount, p_reason, COALESCE(p_category, 'general'),
    p_payment_method, p_transaction_type, p_bank_slip_url, COALESCE(p_expense_date, now()), p_notes
  )
  RETURNING * INTO v_expense;

  INSERT INTO public.account_transactions (
    owner_id, account_id, direction, transaction_mode, amount,
    balance_after, reference_type, reference_id, description, tx_date
  )
  VALUES (
    v_uid, p_account_id, 'outflow', p_transaction_type, p_amount,
    v_new_balance, 'expense', v_expense.id, p_reason, COALESCE(p_expense_date, now())
  );

  RETURN v_expense;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. Customers (KYC Registration)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  customer_code text NOT NULL, -- CUS-0001
  full_name text NOT NULL,
  email text,
  phone text NOT NULL,
  whatsapp_number text,
  address text,
  nic_number text,
  id_front_url text,
  id_back_url text,
  photo_url text,
  emergency_contact text,
  risk_level text NOT NULL DEFAULT 'low' CHECK (risk_level IN ('low', 'medium', 'high')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'blacklisted')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customers_owner ON public.customers(owner_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_code ON public.customers(owner_id, customer_code);
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "customers_select" ON public.customers
  FOR SELECT TO authenticated USING ((select auth.uid()) = owner_id);
CREATE POLICY "customers_insert" ON public.customers
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "customers_update" ON public.customers
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "customers_delete" ON public.customers
  FOR DELETE TO authenticated USING ((select auth.uid()) = owner_id);

-- ----------------------------------------------------------------------------
-- 5. Loans, Unified Numbering & Loan File Documents
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.loans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  disbursement_account_id uuid REFERENCES public.accounts(id) ON DELETE SET NULL,
  -- Unified Reference Numbers (same series for easy tracking)
  loan_no text NOT NULL,       -- LN-2026-0001
  agreement_no text NOT NULL,  -- AGR-2026-0001
  invoice_no text NOT NULL,    -- INV-2026-0001
  principal numeric(14,2) NOT NULL CHECK (principal > 0),
  interest_rate numeric(6,2) NOT NULL DEFAULT 0,
  interest_type text NOT NULL CHECK (interest_type IN ('daily', 'weekly', 'monthly', 'custom')),
  custom_days int,
  repayment_method text NOT NULL CHECK (repayment_method IN ('interest_only', 'interest_plus_capital', 'full_settlement')),
  start_date timestamptz NOT NULL DEFAULT now(),
  due_date timestamptz,
  grace_days int DEFAULT 0,
  penalty_rate numeric(6,2) DEFAULT 0,
  agreement_note text,
  agreement_status text NOT NULL DEFAULT 'draft' CHECK (agreement_status IN ('draft', 'sent_whatsapp', 'sent_email', 'sent_both', 'signed')),
  agreement_sent_at timestamptz,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'settled', 'written_off')),
  settled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_loans_owner ON public.loans(owner_id);
CREATE INDEX IF NOT EXISTS idx_loans_customer ON public.loans(customer_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_loans_no ON public.loans(owner_id, loan_no);
ALTER TABLE public.loans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "loans_select" ON public.loans
  FOR SELECT TO authenticated USING ((select auth.uid()) = owner_id);
CREATE POLICY "loans_insert" ON public.loans
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "loans_update" ON public.loans
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "loans_delete" ON public.loans
  FOR DELETE TO authenticated USING ((select auth.uid()) = owner_id);

CREATE TABLE IF NOT EXISTS public.loan_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  loan_id uuid NOT NULL REFERENCES public.loans(id) ON DELETE CASCADE,
  doc_type text NOT NULL CHECK (doc_type IN ('kyc_profile', 'agreement', 'disbursement_receipt', 'payment_receipt', 'settlement_invoice', 'bank_slip')),
  doc_number text NOT NULL, -- Matches LN/AGR/RCP/INV
  file_url text,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_loan_docs_loan ON public.loan_documents(loan_id);
ALTER TABLE public.loan_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "loan_docs_select" ON public.loan_documents
  FOR SELECT TO authenticated USING ((select auth.uid()) = owner_id);
CREATE POLICY "loan_docs_insert" ON public.loan_documents
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "loan_docs_update" ON public.loan_documents
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);

CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  loan_id uuid NOT NULL REFERENCES public.loans(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  account_id uuid REFERENCES public.accounts(id) ON DELETE SET NULL,
  receipt_no text NOT NULL, -- RCP-2026-0001
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  payment_type text NOT NULL CHECK (payment_type IN ('interest', 'capital', 'penalty', 'full_settlement')),
  payment_date timestamptz NOT NULL DEFAULT now(),
  receipt_url text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_owner_date ON public.payments(owner_id, payment_date DESC);
CREATE INDEX IF NOT EXISTS idx_payments_loan ON public.payments(loan_id);
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payments_select" ON public.payments
  FOR SELECT TO authenticated USING ((select auth.uid()) = owner_id);
CREATE POLICY "payments_insert" ON public.payments
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "payments_update" ON public.payments
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);

-- ----------------------------------------------------------------------------
-- 6. Lenders & Borrowed Funds (Capital Sourcing)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lenders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  lender_code text NOT NULL, -- LND-0001
  name text NOT NULL,
  phone text NOT NULL,
  email text,
  nic_or_reg text,
  address text,
  bank_details text,
  relationship_type text NOT NULL CHECK (relationship_type IN ('bank', 'investor', 'friend', 'family', 'other')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_lenders_owner ON public.lenders(owner_id);
ALTER TABLE public.lenders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "lenders_select" ON public.lenders
  FOR SELECT TO authenticated USING ((select auth.uid()) = owner_id);
CREATE POLICY "lenders_insert" ON public.lenders
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "lenders_update" ON public.lenders
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);

CREATE TABLE IF NOT EXISTS public.borrowed_money (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  lender_id uuid NOT NULL REFERENCES public.lenders(id) ON DELETE RESTRICT,
  receiving_account_id uuid REFERENCES public.accounts(id) ON DELETE SET NULL,
  borrowed_no text NOT NULL, -- BRW-2026-0001
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  interest_enabled boolean NOT NULL DEFAULT true,
  interest_rate numeric(6,2) NOT NULL DEFAULT 0,
  interest_type text NOT NULL CHECK (interest_type IN ('no_interest', 'daily', 'weekly', 'monthly', 'custom')),
  custom_days int,
  repayment_method text NOT NULL CHECK (repayment_method IN ('interest_only', 'capital_repayment', 'interest_plus_capital', 'full_settlement')),
  start_date timestamptz NOT NULL DEFAULT now(),
  due_date timestamptz,
  bank_slip_url text,
  invoice_url text,
  agreement_url text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'partially_paid', 'settled', 'written_off')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_borrowed_owner ON public.borrowed_money(owner_id);
ALTER TABLE public.borrowed_money ENABLE ROW LEVEL SECURITY;

CREATE POLICY "borrowed_select" ON public.borrowed_money
  FOR SELECT TO authenticated USING ((select auth.uid()) = owner_id);
CREATE POLICY "borrowed_insert" ON public.borrowed_money
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "borrowed_update" ON public.borrowed_money
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);

CREATE TABLE IF NOT EXISTS public.borrowed_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  borrowed_id uuid NOT NULL REFERENCES public.borrowed_money(id) ON DELETE CASCADE,
  lender_id uuid NOT NULL REFERENCES public.lenders(id) ON DELETE RESTRICT,
  account_id uuid REFERENCES public.accounts(id) ON DELETE SET NULL,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  payment_type text NOT NULL CHECK (payment_type IN ('interest', 'capital', 'penalty', 'full_settlement')),
  payment_date timestamptz NOT NULL DEFAULT now(),
  receipt_url text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_borrowed_payments_owner ON public.borrowed_payments(owner_id, payment_date DESC);
ALTER TABLE public.borrowed_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "borrowed_payments_select" ON public.borrowed_payments
  FOR SELECT TO authenticated USING ((select auth.uid()) = owner_id);
CREATE POLICY "borrowed_payments_insert" ON public.borrowed_payments
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = owner_id);

-- ----------------------------------------------------------------------------
-- 7. Assets, Custom Property Fields & Flexible Investment Plans
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  asset_type text NOT NULL CHECK (asset_type IN (
    'cash_in_hand', 'bank_balance', 'gold', 'vehicle',
    'property', 'business_stock', 'electronics', 'investment', 'other'
  )),
  purchase_value numeric(14,2) NOT NULL DEFAULT 0,
  current_value numeric(14,2) NOT NULL DEFAULT 0,
  purchase_date timestamptz NOT NULL DEFAULT now(),
  location text,
  ownership_status text NOT NULL DEFAULT 'owned' CHECK (ownership_status IN ('owned', 'financed', 'leased', 'other')),
  custom_fields jsonb NOT NULL DEFAULT '{}'::jsonb, -- Property deed, perches, custom key-values
  attachment_url text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_assets_owner ON public.assets(owner_id);
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "assets_select" ON public.assets
  FOR SELECT TO authenticated USING ((select auth.uid()) = owner_id);
CREATE POLICY "assets_insert" ON public.assets
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "assets_update" ON public.assets
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "assets_delete" ON public.assets
  FOR DELETE TO authenticated USING ((select auth.uid()) = owner_id);

CREATE TABLE IF NOT EXISTS public.investment_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  asset_id uuid NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  plan_name text NOT NULL,
  frequency text NOT NULL CHECK (frequency IN ('daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'custom')),
  custom_interval_days int,
  total_target_amount numeric(14,2),
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inv_plans_asset ON public.investment_plans(asset_id);
ALTER TABLE public.investment_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "inv_plans_select" ON public.investment_plans
  FOR SELECT TO authenticated USING ((select auth.uid()) = owner_id);
CREATE POLICY "inv_plans_insert" ON public.investment_plans
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "inv_plans_update" ON public.investment_plans
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "inv_plans_delete" ON public.investment_plans
  FOR DELETE TO authenticated USING ((select auth.uid()) = owner_id);

-- Supports variable/step-down schedules (e.g. Month 1 large payment, Month 2+ smaller)
CREATE TABLE IF NOT EXISTS public.investment_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.investment_plans(id) ON DELETE CASCADE,
  installment_no int NOT NULL,
  due_date date NOT NULL,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'overdue')),
  paid_date timestamptz,
  account_id uuid REFERENCES public.accounts(id) ON DELETE SET NULL,
  receipt_url text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inv_sched_plan ON public.investment_schedules(plan_id, installment_no);
ALTER TABLE public.investment_schedules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "inv_sched_select" ON public.investment_schedules
  FOR SELECT TO authenticated USING ((select auth.uid()) = owner_id);
CREATE POLICY "inv_sched_insert" ON public.investment_schedules
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "inv_sched_update" ON public.investment_schedules
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "inv_sched_delete" ON public.investment_schedules
  FOR DELETE TO authenticated USING ((select auth.uid()) = owner_id);

-- ----------------------------------------------------------------------------
-- 8. Daily & Monthly Profit & Loss Views (SECURITY INVOKER)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_daily_pnl
WITH (security_invoker = true) AS
SELECT
  owner_id,
  day,
  SUM(loan_income) AS loan_income,
  SUM(lender_interest_cost) AS lender_interest_cost,
  SUM(operating_expenses) AS operating_expenses,
  SUM(loan_income) - SUM(lender_interest_cost) - SUM(operating_expenses) AS net_profit
FROM (
  SELECT owner_id, date_trunc('day', payment_date)::date AS day,
    CASE WHEN payment_type IN ('interest', 'penalty') THEN amount ELSE 0 END AS loan_income,
    0::numeric(14,2) AS lender_interest_cost,
    0::numeric(14,2) AS operating_expenses
  FROM public.payments
  UNION ALL
  SELECT owner_id, date_trunc('day', payment_date)::date AS day,
    0::numeric(14,2) AS loan_income,
    CASE WHEN payment_type IN ('interest', 'penalty') THEN amount ELSE 0 END AS lender_interest_cost,
    0::numeric(14,2) AS operating_expenses
  FROM public.borrowed_payments
  UNION ALL
  SELECT owner_id, date_trunc('day', expense_date)::date AS day,
    0::numeric(14,2) AS loan_income,
    0::numeric(14,2) AS lender_interest_cost,
    amount AS operating_expenses
  FROM public.expenses
) t
GROUP BY owner_id, day
ORDER BY day DESC;

CREATE OR REPLACE VIEW public.v_monthly_pnl
WITH (security_invoker = true) AS
SELECT
  owner_id,
  date_trunc('month', day)::date AS month,
  SUM(loan_income) AS loan_income,
  SUM(lender_interest_cost) AS lender_interest_cost,
  SUM(operating_expenses) AS operating_expenses,
  SUM(net_profit) AS net_profit
FROM public.v_daily_pnl
GROUP BY owner_id, date_trunc('month', day)::date
ORDER BY month DESC;

-- ----------------------------------------------------------------------------
-- 9. Storage Bucket for Bank Slips, IDs, Agreements & Receipts
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('finance-docs', 'finance-docs', false)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: users can only access files inside their own <uid>/ folder
-- Note: upsert requires SELECT + INSERT + UPDATE
CREATE POLICY "finance_docs_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'finance-docs' AND (storage.foldername(name))[1] = (select auth.uid())::text);

CREATE POLICY "finance_docs_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'finance-docs' AND (storage.foldername(name))[1] = (select auth.uid())::text);

CREATE POLICY "finance_docs_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'finance-docs' AND (storage.foldername(name))[1] = (select auth.uid())::text)
  WITH CHECK (bucket_id = 'finance-docs' AND (storage.foldername(name))[1] = (select auth.uid())::text);

CREATE POLICY "finance_docs_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'finance-docs' AND (storage.foldername(name))[1] = (select auth.uid())::text);
