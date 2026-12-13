export interface SettlementCalculation {
  principal: number;
  ratePercent: number;
  cycleLabel: string;
  cycleDays: number;
  startDate: string;
  settlementDate: string;
  elapsedDays: number;
  cyclesElapsed: number;
  accruedInterest: number;
  totalSettlement: number;
}

export function calculateSettlementBreakdown(params: {
  principal: number;
  interestRate: number;
  interestType: string;
  customDays?: number | null;
  interestEnabled?: boolean;
  startDateIso: string;
  settlementDateIso: string;
}): SettlementCalculation {
  const {
    principal,
    interestRate,
    interestType,
    customDays,
    interestEnabled = true,
    startDateIso,
    settlementDateIso,
  } = params;

  const cycleDays =
    interestType === "daily"
      ? 1
      : interestType === "weekly"
      ? 7
      : interestType === "custom"
      ? Number(customDays || 30)
      : 30;

  const cycleLabel =
    interestType === "no_interest" || !interestEnabled
      ? "No Interest"
      : interestType === "custom"
      ? `Custom (${cycleDays}d)`
      : interestType.toUpperCase();

  const startMs = new Date(startDateIso.slice(0, 10)).getTime();
  const settleMs = new Date(settlementDateIso.slice(0, 10)).getTime();
  const rawDays = Math.round((settleMs - startMs) / (1000 * 60 * 60 * 24));
  const elapsedDays = Math.max(1, Number.isNaN(rawDays) ? 1 : rawDays);
  const cyclesElapsed = Number((elapsedDays / cycleDays).toFixed(4));

  const effectiveRate = interestEnabled && interestType !== "no_interest" ? Number(interestRate || 0) : 0;
  const accruedInterest = Number(((principal * (effectiveRate / 100) * elapsedDays) / cycleDays).toFixed(2));
  const totalSettlement = Number((principal + accruedInterest).toFixed(2));

  return {
    principal,
    ratePercent: effectiveRate,
    cycleLabel,
    cycleDays,
    startDate: startDateIso.slice(0, 10),
    settlementDate: settlementDateIso.slice(0, 10),
    elapsedDays,
    cyclesElapsed,
    accruedInterest,
    totalSettlement,
  };
}

export function getCalculationSheetHtml(params: {
  refNo: string;
  partyTitle: string;
  partyName: string;
  partyCode?: string;
  calc: SettlementCalculation;
  autoPrint?: boolean;
}) {
  const { refNo, partyTitle, partyName, partyCode = "-", calc, autoPrint = false } = params;
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Settlement Calculation - ${refNo}</title>
  <style>
    @page { size: A4; margin: 18mm; }
    body { font-family: 'Segoe UI', system-ui, sans-serif; color: #0F172A; margin: 0; padding: 24px; line-height: 1.5; }
    .letterhead { display: flex; justify-content: space-between; border-bottom: 3px solid #059669; padding-bottom: 14px; margin-bottom: 20px; }
    .brand { font-size: 22px; font-weight: 800; color: #059669; }
    .sub { font-size: 12px; color: #475569; }
    table { width: 100%; border-collapse: collapse; margin-top: 14px; }
    th, td { border: 1px solid #CBD5E1; padding: 10px 12px; font-size: 13px; text-align: left; }
    th { background: #F8FAFC; width: 42%; }
    .num { text-align: right; font-family: monospace; font-weight: 600; }
    .total td { background: #ECFDF5; color: #065F46; font-size: 15px; font-weight: 800; }
  </style>
</head>
<body>
  <div class="letterhead">
    <div>
      <div class="brand">LENDBOOK FINANCE</div>
      <div class="sub">Interest & Settlement Calculation Sheet</div>
    </div>
    <div style="text-align:right;font-size:12px;font-family:monospace;">
      Ref: <strong>${refNo}</strong><br/>
      Calculated: ${new Date().toLocaleDateString()}
    </div>
  </div>
  <table>
    <tr><th>${partyTitle}</th><td>${partyName} (${partyCode})</td></tr>
    <tr><th>Start Date</th><td>${calc.startDate}</td></tr>
    <tr><th>Settlement Date</th><td><strong>${calc.settlementDate}</strong></td></tr>
    <tr><th>Duration (Elapsed Days)</th><td>${calc.elapsedDays} day(s) (${calc.cyclesElapsed.toFixed(2)} cycles @ ${calc.cycleDays}d/${calc.cycleLabel})</td></tr>
    <tr><th>Principal Amount</th><td class="num">LKR ${calc.principal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
    <tr><th>Interest Rate</th><td class="num">${calc.ratePercent}% per ${calc.cycleLabel}</td></tr>
    <tr><th>Calculated Accrued Interest</th><td class="num">LKR ${calc.accruedInterest.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
    <tr class="total"><td>TOTAL SETTLEMENT PAYABLE ON ${calc.settlementDate}</td><td class="num">LKR ${calc.totalSettlement.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr>
  </table>
  <p style="margin-top:18px;font-size:11px;color:#64748B;">Formula: Principal + (Principal × Rate% × Elapsed Days / Cycle Days) • LendBook Cloud System</p>
  ${autoPrint ? "<script>window.onload = function(){ window.print(); };</script>" : ""}
</body>
</html>`;
}

export function getLetterheadAgreementHtml(loan: any, accountName?: string, autoPrint = false) {
  const c = loan.customers || {};
  const cycleLabel =
    loan.interest_type === "custom" && loan.custom_days
      ? `Custom (${loan.custom_days} Days)`
      : String(loan.interest_type || "monthly").toUpperCase();

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Loan Agreement - ${loan.agreement_no}</title>
  <style>
    @page { size: A4; margin: 18mm; }
    body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: #0F172A; margin: 0; padding: 24px; line-height: 1.5; }
    .letterhead { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #059669; padding-bottom: 16px; margin-bottom: 22px; }
    .brand-name { font-size: 24px; font-weight: 800; color: #059669; letter-spacing: -0.5px; }
    .brand-sub { font-size: 12px; color: #475569; margin-top: 2px; }
    .doc-badge { text-align: right; }
    .doc-type { font-size: 16px; font-weight: 800; color: #0F172A; text-transform: uppercase; letter-spacing: 1px; }
    .doc-ref { font-size: 12px; color: #475569; margin-top: 4px; font-family: monospace; }
    .ref-strip { background: #F1F5F9; border-left: 4px solid #059669; padding: 10px 14px; border-radius: 6px; font-size: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; }
    .section-title { font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; color: #059669; margin: 18px 0 8px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    th, td { border: 1px solid #CBD5E1; padding: 9px 12px; font-size: 13px; text-align: left; }
    th { background: #F8FAFC; width: 34%; color: #334155; font-weight: 600; }
    .clauses { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 14px 18px; font-size: 12px; color: #334155; }
    .clauses li { margin-bottom: 6px; }
    .sigs { display: flex; justify-content: space-between; margin-top: 48px; gap: 40px; }
    .sig-box { flex: 1; border-top: 1px solid #334155; padding-top: 8px; font-size: 12px; color: #334155; }
    .footer { margin-top: 32px; border-top: 1px solid #E2E8F0; padding-top: 10px; font-size: 11px; color: #64748B; text-align: center; }
  </style>
</head>
<body>
  <div class="letterhead">
    <div>
      <div class="brand-name">LENDBOOK FINANCE</div>
      <div class="brand-sub">Private Lending & Capital Management • Sri Lanka</div>
      <div class="brand-sub">Tel: +94 11 000 0000 • Email: finance@lendbook.lk</div>
    </div>
    <div class="doc-badge">
      <div class="doc-type">Loan Agreement</div>
      <div class="doc-ref">Agreement No: <strong>${loan.agreement_no}</strong></div>
      <div class="doc-ref">Date: ${new Date(loan.created_at || Date.now()).toLocaleDateString()}</div>
    </div>
  </div>

  <div class="ref-strip">
    <span><strong>Loan File:</strong> ${loan.loan_no}</span>
    <span><strong>Agreement:</strong> ${loan.agreement_no}</span>
    <span><strong>Invoice Ref:</strong> ${loan.invoice_no}</span>
  </div>

  <div class="section-title">1. Borrower / Customer Details</div>
  <table>
    <tr><th>Full Name</th><td>${c.full_name || "-"} (${c.customer_code || "-"})</td></tr>
    <tr><th>NIC / ID Number</th><td>${c.nic_number || "-"}</td></tr>
    <tr><th>Phone / WhatsApp</th><td>${c.whatsapp_number || c.phone || "-"}</td></tr>
    <tr><th>Email Address</th><td>${c.email || "-"}</td></tr>
    <tr><th>Residential Address</th><td>${c.address || "-"}</td></tr>
  </table>

  <div class="section-title">2. Facility & Repayment Terms</div>
  <table>
    <tr><th>Principal Loan Amount</th><td><strong>LKR ${Number(loan.principal).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></td></tr>
    <tr><th>Interest Rate & Cycle</th><td>${loan.interest_rate}% per ${cycleLabel}</td></tr>
    <tr><th>Disbursement Source</th><td>${accountName || "Cash / Direct"}</td></tr>
    <tr><th>Start Date</th><td>${new Date(loan.start_date || loan.created_at || Date.now()).toLocaleDateString()}</td></tr>
    <tr><th>Current Status</th><td>${String(loan.status || "active").toUpperCase()}</td></tr>
  </table>

  <div class="section-title">3. Terms & Conditions</div>
  <div class="clauses">
    <ol style="margin:0;padding-left:18px;">
      <li>The Borrower acknowledges receipt of the Principal Amount stated above and agrees to repay the principal and agreed interest on or before each due cycle.</li>
      <li>All payments shall reference Loan No <strong>${loan.loan_no}</strong> and official receipts will be issued under the same Loan File.</li>
      <li>Upon full settlement of principal and accrued interest, a final Settlement Invoice (<strong>${loan.invoice_no}</strong>) will be issued to close this facility.</li>
    </ol>
  </div>

  <div class="sigs">
    <div class="sig-box">
      <strong>Borrower Signature</strong><br/>
      Name: ${c.full_name || "-"}<br/>
      NIC: ${c.nic_number || "-"}<br/>
      Date: ____ / ____ / 20____
    </div>
    <div class="sig-box">
      <strong>Authorized Signatory (LendBook Finance)</strong><br/>
      Lender / Manager<br/>
      Ref: ${loan.agreement_no}<br/>
      Date: ${new Date().toLocaleDateString()}
    </div>
  </div>

  <div class="footer">
    Official Computer-Generated Agreement • LendBook Cloud System • File Ref: ${loan.loan_no} / ${loan.agreement_no}
  </div>
  ${autoPrint ? "<script>window.onload = function(){ window.print(); };</script>" : ""}
</body>
</html>`;
  return html;
}

export function openLetterheadAgreement(loan: any, accountName?: string) {
  const html = getLetterheadAgreementHtml(loan, accountName, true);

  const w = window.open("", "_blank");
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
}

export function getLetterheadInvoiceHtml(loan: any, accountName?: string, autoPrint = false) {
  const c = loan.customers || {};
  const principal = Number(loan.principal || 0);
  const interestAmt = Number(((principal * Number(loan.interest_rate || 0)) / 100).toFixed(2));
  const totalAmount = principal + interestAmt;
  const isSettled = loan.status === "settled";

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Settlement Invoice - ${loan.invoice_no}</title>
  <style>
    @page { size: A4; margin: 18mm; }
    body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: #0F172A; margin: 0; padding: 24px; line-height: 1.5; }
    .letterhead { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #059669; padding-bottom: 16px; margin-bottom: 22px; }
    .brand-name { font-size: 24px; font-weight: 800; color: #059669; }
    .brand-sub { font-size: 12px; color: #475569; margin-top: 2px; }
    .inv-title { font-size: 20px; font-weight: 800; color: #0F172A; text-align: right; }
    .inv-meta { font-size: 12px; color: #475569; text-align: right; font-family: monospace; margin-top: 4px; }
    .stamp { display: inline-block; padding: 6px 14px; border: 2px solid ${isSettled ? "#059669" : "#D97706"}; color: ${isSettled ? "#059669" : "#D97706"}; font-weight: 800; border-radius: 6px; font-size: 13px; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 16px; }
    .bill-grid { display: flex; justify-content: space-between; gap: 20px; margin-bottom: 22px; background: #F8FAFC; padding: 14px 16px; border-radius: 8px; border: 1px solid #E2E8F0; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
    th, td { border: 1px solid #CBD5E1; padding: 10px 12px; font-size: 13px; text-align: left; }
    th { background: #F1F5F9; font-weight: 700; }
    .num { text-align: right; font-family: monospace; }
    .total-row td { background: #ECFDF5; font-weight: 800; font-size: 14px; color: #065F46; }
    .footer { margin-top: 40px; border-top: 1px solid #E2E8F0; padding-top: 12px; font-size: 11px; color: #64748B; text-align: center; }
  </style>
</head>
<body>
  <div class="letterhead">
    <div>
      <div class="brand-name">LENDBOOK FINANCE</div>
      <div class="brand-sub">Private Lending & Capital Management • Sri Lanka</div>
      <div class="brand-sub">Tel: +94 11 000 0000 • Email: finance@lendbook.lk</div>
    </div>
    <div>
      <div class="inv-title">SETTLEMENT INVOICE</div>
      <div class="inv-meta">Invoice No: <strong>${loan.invoice_no}</strong></div>
      <div class="inv-meta">Loan No: ${loan.loan_no} | Agr: ${loan.agreement_no}</div>
      <div class="inv-meta">Date: ${new Date(loan.settled_at || Date.now()).toLocaleDateString()}</div>
    </div>
  </div>

  <div class="stamp">${isSettled ? "PAID IN FULL • SETTLED" : "PROFORMA / ACTIVE"}</div>

  <div class="bill-grid">
    <div>
      <strong>Billed To:</strong><br/>
      ${c.full_name || "-"} (${c.customer_code || "-"})<br/>
      NIC: ${c.nic_number || "-"}<br/>
      Phone: ${c.whatsapp_number || c.phone || "-"}<br/>
      Email: ${c.email || "-"}
    </div>
    <div style="text-align:right;">
      <strong>Loan File Reference:</strong><br/>
      Loan No: ${loan.loan_no}<br/>
      Agreement No: ${loan.agreement_no}<br/>
      Account: ${accountName || "Direct"}<br/>
      Settled Date: ${loan.settled_at ? new Date(loan.settled_at).toLocaleDateString() : "-"}
    </div>
  </div>

  <table>
    <thead>
      <tr><th>Description</th><th>Reference</th><th class="num">Amount (LKR)</th></tr>
    </thead>
    <tbody>
      <tr>
        <td>Principal Loan Facility</td>
        <td>${loan.loan_no}</td>
        <td class="num">${principal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
      </tr>
      <tr>
        <td>Interest (${loan.interest_rate}% • ${loan.interest_type})</td>
        <td>${loan.agreement_no}</td>
        <td class="num">${interestAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
      </tr>
      <tr class="total-row">
        <td colspan="2">TOTAL SETTLEMENT AMOUNT</td>
        <td class="num">LKR ${totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
      </tr>
    </tbody>
  </table>

  <div class="footer">
    Thank you for your business • LendBook Cloud System • Official Invoice ${loan.invoice_no}
  </div>
  ${autoPrint ? "<script>window.onload = function(){ window.print(); };</script>" : ""}
</body>
</html>`;
  return html;
}

export function openLetterheadInvoice(loan: any, accountName?: string) {
  const html = getLetterheadInvoiceHtml(loan, accountName, true);

  const w = window.open("", "_blank");
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
}

export function getDisbursementReceiptHtml(loan: any, accountName?: string, autoPrint = false) {
  const c = loan.customers || {};
  const receiptNo = String(loan.loan_no || "").replace("LN-", "RCP-") + "-01";
  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Disbursement Receipt - ${receiptNo}</title>
  <style>
    body { font-family: 'Segoe UI', system-ui, sans-serif; padding: 28px; color: #0F172A; }
    .box { max-width: 680px; margin: 0 auto; border: 2px solid #059669; border-radius: 10px; padding: 24px; }
    .top { display: flex; justify-content: space-between; border-bottom: 2px solid #E2E8F0; padding-bottom: 12px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #CBD5E1; padding: 8px 10px; font-size: 13px; text-align: left; }
    th { background: #F8FAFC; width: 38%; }
  </style>
</head>
<body>
  <div class="box">
    <div class="top">
      <div><strong style="font-size:18px;color:#059669;">LENDBOOK FINANCE</strong><br/><span style="font-size:12px;color:#475569;">Disbursement Receipt</span></div>
      <div style="text-align:right;font-size:12px;font-family:monospace;">Receipt: <strong>${receiptNo}</strong><br/>Date: ${new Date(loan.created_at || Date.now()).toLocaleDateString()}</div>
    </div>
    <table>
      <tr><th>Customer</th><td>${c.full_name || "-"} (${c.customer_code || "-"})</td></tr>
      <tr><th>Loan File No</th><td>${loan.loan_no} (Agr: ${loan.agreement_no})</td></tr>
      <tr><th>Amount Disbursed</th><td><strong>LKR ${Number(loan.principal).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></td></tr>
      <tr><th>Disbursed From</th><td>${accountName || "Direct / Cash"}</td></tr>
    </table>
    <p style="margin-top:24px;font-size:12px;color:#475569;">Received by: ___________________________ &nbsp;&nbsp;&nbsp; Authorized: ___________________________</p>
  </div>
  ${autoPrint ? "<script>window.onload = function(){ window.print(); };</script>" : ""}
</body>
</html>`;
  return html;
}

export function openDisbursementReceipt(loan: any, accountName?: string) {
  const html = getDisbursementReceiptHtml(loan, accountName, true);
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
}
