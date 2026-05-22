import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Alert, Pressable, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system";

import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { computeDashboard } from "@/src/services/reports";
import { KpiCard } from "@/src/components/KpiCard";
import { ProfitChart } from "@/src/components/ProfitChart";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { summarizeLoan, formatCurrency } from "@/src/services/interest";

type Period = "7d" | "30d" | "month" | "all";

export default function Reports() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { customers, loans, payments, settings } = useApp();
  const [period, setPeriod] = useState<Period>("30d");

  const periodStart = useMemo(() => {
    const d = new Date();
    if (period === "7d") d.setDate(d.getDate() - 7);
    else if (period === "30d") d.setDate(d.getDate() - 30);
    else if (period === "month") d.setDate(1);
    else d.setFullYear(d.getFullYear() - 5);
    d.setHours(0, 0, 0, 0);
    return d;
  }, [period]);

  const periodPayments = useMemo(
    () => payments.filter((p) => new Date(p.date) >= periodStart),
    [payments, periodStart],
  );

  const metrics = useMemo(() => computeDashboard(customers, loans, payments), [customers, loans, payments]);

  const collectionsTotal = periodPayments.reduce((a, p) => a + p.amount, 0);
  const interestTotal = periodPayments.filter((p) => p.type === "interest").reduce((a, p) => a + p.amount, 0);
  const capitalTotal = periodPayments.filter((p) => p.type === "capital").reduce((a, p) => a + p.amount, 0);
  const penaltyTotal = periodPayments.filter((p) => p.type === "penalty").reduce((a, p) => a + p.amount, 0);

  async function exportPdf() {
    const rows = loans
      .filter((l) => l.status === "active")
      .map((l) => {
        const ps = payments.filter((p) => p.loanId === l.id);
        const s = summarizeLoan(l, ps);
        const c = customers.find((x) => x.id === l.customerId);
        return `<tr>
          <td>${escapeHtml(c?.name ?? "Unknown")}</td>
          <td>${escapeHtml(c?.phone ?? "")}</td>
          <td>${formatCurrency(l.principal, settings.currency)}</td>
          <td>${l.interestRate}% ${l.interestType}</td>
          <td>${formatCurrency(s.pendingInterest, settings.currency)}</td>
          <td>${formatCurrency(s.totalOutstanding, settings.currency)}</td>
          <td>${l.dueDate ? new Date(l.dueDate).toLocaleDateString() : "-"}</td>
        </tr>`;
      })
      .join("");
    const html = `
      <html><head><meta charset="utf-8"/>
      <style>
        body { font-family: -apple-system, sans-serif; padding: 24px; color: #0F172A; }
        h1 { font-size: 22px; margin: 0 0 8px; }
        .sub { color: #64748B; font-size: 12px; margin-bottom: 20px; }
        .kpis { display: flex; gap: 12px; margin-bottom: 24px; }
        .k { border: 1px solid #E2E8F0; padding: 12px 16px; border-radius: 12px; flex: 1; }
        .k .l { font-size: 10px; color: #64748B; text-transform: uppercase; letter-spacing: 0.5px; }
        .k .v { font-size: 18px; font-weight: 700; margin-top: 4px; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th, td { padding: 10px; text-align: left; border-bottom: 1px solid #E2E8F0; }
        th { background: #F1F5F9; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; color: #475569; }
      </style></head><body>
      <h1>LendBook — Loan Report</h1>
      <div class="sub">Generated ${new Date().toLocaleString()} · Lender: ${escapeHtml(settings.lenderName || "—")}</div>
      <div class="kpis">
        <div class="k"><div class="l">Total Lent</div><div class="v">${formatCurrency(metrics.totalLent, settings.currency)}</div></div>
        <div class="k"><div class="l">Pending Interest</div><div class="v">${formatCurrency(metrics.pendingInterest, settings.currency)}</div></div>
        <div class="k"><div class="l">Pending Capital</div><div class="v">${formatCurrency(metrics.pendingCapital, settings.currency)}</div></div>
        <div class="k"><div class="l">Overdue</div><div class="v">${metrics.overdueCount}</div></div>
      </div>
      <table>
        <thead><tr><th>Customer</th><th>Phone</th><th>Principal</th><th>Rate</th><th>Pending Interest</th><th>Outstanding</th><th>Due</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="7" style="text-align:center; padding:24px; color:#64748B;">No active loans</td></tr>`}</tbody>
      </table>
      </body></html>`;
    try {
      const { uri } = await Print.printToFileAsync({ html });

      if (Platform.OS === "web") {
        const a = document.createElement("a");
        a.href = uri;
        a.download = `lendbook-report-${new Date().toISOString().slice(0, 10)}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        return;
      }

      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri);
      else Alert.alert("PDF saved", uri);
    } catch (e) {
      Alert.alert("Export failed", String(e));
    }
  }

  async function exportCsv() {
    const header = "Date,Customer,Phone,Type,Amount,LoanId\n";
    const rows = payments
      .map((p) => {
        const c = customers.find((x) => x.id === p.customerId);
        return [
          new Date(p.date).toISOString().slice(0, 10),
          quote(c?.name ?? ""),
          quote(c?.phone ?? ""),
          p.type,
          p.amount,
          p.loanId,
        ].join(",");
      })
      .join("\n");
    const csv = header + rows;
    
    try {
      if (Platform.OS === "web") {
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `lendbook-payments-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        return;
      }

      const path = (FileSystem as any).cacheDirectory + "lendbook-payments.csv";
      await (FileSystem as any).writeAsStringAsync(path, csv);
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(path, { mimeType: "text/csv" });
      else Alert.alert("CSV saved", path);
    } catch (e) {
      Alert.alert("Export failed", String(e));
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 120 }}
    >
      <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 24 }}>Reports</Text>

      <View style={[styles.row, { marginVertical: 12 }]}>
        {(["7d", "30d", "month", "all"] as Period[]).map((p) => {
          const sel = period === p;
          return (
            <Pressable
              key={p}
              onPress={() => setPeriod(p)}
              testID={`period-${p}`}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: sel ? theme.colors.primary : theme.colors.surfaceElevated,
                borderWidth: 1,
                borderColor: sel ? theme.colors.primary : theme.colors.border,
              }}
            >
              <Text style={{ color: sel ? "#fff" : theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 12 }}>
                {p === "7d" ? "7 Days" : p === "30d" ? "30 Days" : p === "month" ? "This Month" : "All Time"}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <Text style={{ color: theme.colors.textSecondary, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase", fontFamily: theme.fonts.medium }}>
          Profit Trend (6 months)
        </Text>
        <View style={{ marginTop: 12 }}>
          <ProfitChart data={metrics.monthlyTrend} height={140} />
        </View>
      </View>

      <View style={{ flexDirection: "row", gap: 12, marginTop: 16 }}>
        <KpiCard label="Collections" amount={collectionsTotal} symbol={settings.currency} accent={theme.colors.primary} />
        <KpiCard label="Interest" amount={interestTotal} symbol={settings.currency} accent={theme.colors.accentGold} />
      </View>
      <View style={{ flexDirection: "row", gap: 12, marginTop: 12 }}>
        <KpiCard label="Capital Recovered" amount={capitalTotal} symbol={settings.currency} />
        <KpiCard label="Penalty" amount={penaltyTotal} symbol={settings.currency} accent={theme.colors.danger} />
      </View>

      <View style={{ marginTop: 24, gap: 12 }}>
        <PrimaryButton title="Export PDF Report" icon="document-text" onPress={exportPdf} testID="export-pdf" />
        <PrimaryButton title="Export CSV" icon="download" onPress={exportCsv} variant="secondary" testID="export-csv" />
      </View>
    </ScrollView>
  );
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
function quote(s: string) {
  return `"${s.replace(/"/g, '""')}"`;
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  card: { padding: 16, borderRadius: 20, borderWidth: 1 },
});
