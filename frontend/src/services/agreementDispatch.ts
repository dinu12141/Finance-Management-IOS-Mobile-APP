import { Linking, Platform } from "react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Customer, Loan, Payment } from "@/src/db/models";
import { buildMobilePdfBase64, notifyUser, sendWhatsAppPdfDirect } from "./whatsappService";

export function buildLoanNumbers(existingCount: number) {
  const year = new Date().getFullYear();
  const seq = String(existingCount + 1).padStart(4, "0");
  return {
    loanNo: `LN-${year}-${seq}`,
    agreementNo: `AGR-${year}-${seq}`,
    invoiceNo: `INV-${year}-${seq}`,
    disbursementReceiptNo: `RCP-${year}-${seq}-01`,
  };
}

export function buildDocumentMeta(params: {
  docType: "agreement" | "disbursement_receipt" | "settlement_invoice";
  loan: Loan;
  customer: Customer;
  payments?: Payment[];
  currency?: string;
  lenderName?: string;
}) {
  const { docType, loan, customer, payments = [], currency = "LKR", lenderName = "LendBook Finance" } = params;
  const loanNo = loan.loanNo || loan.id;
  const agrNo = loan.agreementNo || `AGR-${loanNo}`;
  const invNo = loan.invoiceNo || `INV-${loanNo}`;
  const totalPaid = payments.reduce((s, p) => s + p.amount, 0);

  const title =
    docType === "agreement"
      ? `LOAN AGREEMENT (${agrNo})`
      : docType === "disbursement_receipt"
      ? `DISBURSEMENT RECEIPT (RCP-${loanNo})`
      : `SETTLEMENT INVOICE (${invNo})`;

  const fileName =
    docType === "agreement"
      ? `Loan_Agreement_${agrNo}.pdf`
      : docType === "disbursement_receipt"
      ? `Disbursement_Receipt_${loanNo}.pdf`
      : `Settlement_Invoice_${invNo}.pdf`;

  const rows: Array<[string, string]> = [
    ["Customer Name", `${customer.name} (${customer.customerCode || customer.id})`],
    ["Phone / WhatsApp", customer.whatsappNumber || customer.phone || "-"],
    ["Email", customer.email || "-"],
    ["NIC / ID", customer.nic || "-"],
    ["Address", customer.address || "-"],
    ["Loan Number", loanNo],
    ["Agreement No", agrNo],
    ["Invoice No", invNo],
    ["Principal Amount", `${currency} ${loan.principal.toLocaleString()}`],
    ["Interest Rate", `${loan.interestRate}% (${loan.interestType})`],
    ["Start Date", new Date(loan.startDate).toLocaleDateString()],
    ["Due Date", loan.dueDate ? new Date(loan.dueDate).toLocaleDateString() : "-"],
    ["Total Paid", `${currency} ${totalPaid.toLocaleString()}`],
    ["Status", loan.status.toUpperCase()],
  ];

  const html = `
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 24px; color: #0F172A; margin: 0; background: #FFFFFF; }
          .header { border-bottom: 2px solid #10B981; padding-bottom: 14px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
          .brand { font-size: 20px; font-weight: 700; color: #059669; }
          .doc-title { font-size: 15px; font-weight: 700; margin-top: 4px; color: #0F172A; }
          .refs { background: #F1F5F9; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; font-size: 12px; line-height: 1.5; }
          h3 { font-size: 14px; margin: 16px 0 8px; color: #1E293B; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #CBD5E1; padding: 9px 10px; text-align: left; font-size: 12px; }
          th { background: #F8FAFC; width: 38%; color: #334155; }
          .footer { margin-top: 28px; padding-top: 12px; border-top: 1px solid #E2E8F0; font-size: 11px; color: #64748B; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="brand">${lenderName}</div>
            <div class="doc-title">${title}</div>
          </div>
          <div style="text-align:right;font-size:12px;color:#475569;">
            Date: ${new Date().toLocaleDateString()}
          </div>
        </div>
        <div class="refs">
          <strong>Loan No:</strong> ${loanNo} &nbsp;|&nbsp;
          <strong>Agreement No:</strong> ${agrNo} &nbsp;|&nbsp;
          <strong>Invoice No:</strong> ${invNo}
        </div>
        <h3>Customer Details</h3>
        <table>
          <tr><th>Name</th><td>${customer.name} (${customer.customerCode || customer.id})</td></tr>
          <tr><th>Phone / WhatsApp</th><td>${customer.whatsappNumber || customer.phone || "-"}</td></tr>
          <tr><th>Email</th><td>${customer.email || "-"}</td></tr>
          <tr><th>NIC / ID</th><td>${customer.nic || "-"}</td></tr>
          <tr><th>Address</th><td>${customer.address || "-"}</td></tr>
        </table>
        <h3>Loan Terms & Summary</h3>
        <table>
          <tr><th>Principal Amount</th><td>${currency} ${loan.principal.toLocaleString()}</td></tr>
          <tr><th>Interest Rate</th><td>${loan.interestRate}% (${loan.interestType})</td></tr>
          <tr><th>Start Date</th><td>${new Date(loan.startDate).toLocaleDateString()}</td></tr>
          <tr><th>Due Date</th><td>${loan.dueDate ? new Date(loan.dueDate).toLocaleDateString() : "-"}</td></tr>
          <tr><th>Total Paid</th><td>${currency} ${totalPaid.toLocaleString()}</td></tr>
          <tr><th>Status</th><td>${loan.status.toUpperCase()}</td></tr>
        </table>
        ${loan.agreementNote ? `<p style="margin-top:14px;font-size:12px;"><strong>Terms / Notes:</strong> ${loan.agreementNote}</p>` : ""}
        <div class="footer">
          <p>Generated by ${lenderName} Cloud System • Reference: ${loanNo} / ${agrNo} / ${invNo}</p>
        </div>
      </body>
    </html>
  `;

  return { title, fileName, loanNo, agrNo, invNo, rows, html };
}

export async function downloadDocumentPdfWeb(params: {
  docType: "agreement" | "disbursement_receipt" | "settlement_invoice";
  loan: Loan;
  customer: Customer;
  payments?: Payment[];
  currency?: string;
  lenderName?: string;
}) {
  const meta = buildDocumentMeta(params);
  const b64 = await buildMobilePdfBase64({
    title: meta.title,
    subtitle: `${params.lenderName || "LendBook Financial Services"} • ${meta.agrNo}`,
    refNo: `${meta.loanNo} / ${meta.invNo}`,
    rows: meta.rows,
  });

  if (typeof window !== "undefined" && typeof document !== "undefined") {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = meta.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
}

export async function generateAndShareDocumentPDF(params: {
  docType: "agreement" | "disbursement_receipt" | "settlement_invoice";
  loan: Loan;
  customer: Customer;
  payments?: Payment[];
  currency?: string;
  lenderName?: string;
}): Promise<{ html: string; title: string; fileName: string } | void> {
  const meta = buildDocumentMeta(params);

  if (Platform.OS === "web") {
    return { html: meta.html, title: meta.title, fileName: meta.fileName };
  }
  const { uri } = await Print.printToFileAsync({ html: meta.html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: meta.title });
  }
}

export async function dispatchAgreementOneClick(params: {
  channel: "whatsapp" | "email";
  loan: Loan;
  customer: Customer;
  currency?: string;
}) {
  const { channel, loan, customer, currency = "LKR" } = params;
  const loanNo = loan.loanNo || loan.id;
  const agrNo = loan.agreementNo || `AGR-${loanNo}`;
  const invNo = loan.invoiceNo || `INV-${loanNo}`;

  const message =
    `Hello ${customer.name},\n\n` +
    `Your Loan Agreement (${agrNo}) is ready.\n` +
    `• Loan No: ${loanNo}\n` +
    `• Invoice Ref: ${invNo}\n` +
    `• Amount: ${currency} ${loan.principal.toLocaleString()}\n` +
    `• Interest: ${loan.interestRate}% (${loan.interestType})\n` +
    `• Start Date: ${new Date(loan.startDate).toLocaleDateString()}\n\n` +
    `Please reply to confirm your acceptance.`;

  if (channel === "whatsapp") {
    const rawNum = (customer.whatsappNumber || customer.phone || "").replace(/[^\d]/g, "");
    if (!rawNum) {
      notifyUser("No WhatsApp Number", "Customer does not have a phone/WhatsApp number registered.");
      return false;
    }
    const pdfBase64 = await buildMobilePdfBase64({
      title: "Loan Agreement",
      subtitle: `Official Agreement • ${agrNo}`,
      refNo: `${loanNo} / ${agrNo}`,
      rows: [
        ["Customer Name", customer.name],
        ["Phone / WhatsApp", customer.whatsappNumber || customer.phone || "-"],
        ["NIC / ID", customer.nic || "-"],
        ["Address", customer.address || "-"],
        ["Loan Number", loanNo],
        ["Agreement No", agrNo],
        ["Invoice No", invNo],
        ["Principal Amount", `${currency} ${loan.principal.toLocaleString()}`],
        ["Interest Rate", `${loan.interestRate}% (${loan.interestType})`],
        ["Start Date", new Date(loan.startDate).toLocaleDateString()],
        ["Due Date", loan.dueDate ? new Date(loan.dueDate).toLocaleDateString() : "-"],
        ["Status", loan.status.toUpperCase()],
      ],
    });
    const res = await sendWhatsAppPdfDirect({
      phone: customer.whatsappNumber || customer.phone || "",
      fileName: `Loan_Agreement_${agrNo}.pdf`,
      caption: `Dear ${customer.name},\n\nPlease find attached your official *Loan Agreement (${agrNo})* for Loan *${loanNo}* (${currency} ${loan.principal.toLocaleString()} @ ${loan.interestRate}% ${loan.interestType}).\n\nThank you — LendBook`,
      pdfBase64,
    });
    return res.ok;
  } else {
    if (!customer.email) {
      notifyUser("No Email", "Customer does not have an email address registered.");
      return false;
    }
    const subject = `Loan Agreement ${agrNo} (${loanNo})`;
    const url = `mailto:${customer.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.location.href = url;
      return true;
    }
    await Linking.openURL(url);
    return true;
  }
}
