import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useTheme } from "@/src/theme";
import { useApp } from "@/src/state/AppState";
import { KpiCard } from "@/src/components/KpiCard";
import { Currency } from "@/src/components/Currency";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import {
  getDateRange,
  generateMonthlyProfitReport,
  generateReceivableReport,
  generatePayableReport,
  generateCashFlowReport,
  generatePersonWiseReport,
} from "@/src/services/advancedReportService";
import { exportService } from "@/src/services/exportService";
import { BrandTopBar, GradientBanner, SCREEN_GRADIENTS } from "@/src/components/GradientBanner";

type ReportType = "profit" | "cashflow" | "receivables" | "payables" | "persons";
type RangeType = "today" | "this_week" | "this_month" | "last_month" | "custom";

export default function Reports() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const {
    customers,
    loans,
    payments,
    borrowed,
    borrowedPayments,
    familyMembers,
    familyMoney,
    familyPayments,
    lenders,
    expenses,
    settings,
  } = useApp();

  const [activeTab, setActiveTab] = useState<ReportType>("profit");
  const [rangeFilter, setRangeFilter] = useState<RangeType>("this_month");

  // Calculate dates
  const dateRange = useMemo(() => {
    return getDateRange(rangeFilter);
  }, [rangeFilter]);

  // Compute reports data
  const profitData = useMemo(() => {
    return generateMonthlyProfitReport(loans, payments, borrowed, borrowedPayments, dateRange);
  }, [loans, payments, borrowed, borrowedPayments, dateRange]);

  const expenseStats = useMemo(() => {
    const inRange = expenses.filter((e) => {
      const d = new Date(e.expenseDate);
      return d >= dateRange.start && d <= dateRange.end;
    });
    const total = inRange.reduce((s, e) => s + e.amount, 0);
    const debit = inRange.filter((e) => e.transactionType === "debit").reduce((s, e) => s + e.amount, 0);
    const credit = inRange.filter((e) => e.transactionType === "credit").reduce((s, e) => s + e.amount, 0);
    return {
      total,
      debit,
      credit,
      netAfterExpenses: profitData.netInterestProfit - total,
    };
  }, [expenses, dateRange, profitData.netInterestProfit]);

  const cashFlowData = useMemo(() => {
    return generateCashFlowReport(loans, payments, borrowed, borrowedPayments, familyMoney, familyPayments, dateRange);
  }, [loans, payments, borrowed, borrowedPayments, familyMoney, familyPayments, dateRange]);

  const receivablesData = useMemo(() => {
    return generateReceivableReport(loans, payments, familyMoney, familyPayments);
  }, [loans, payments, familyMoney, familyPayments]);

  const payablesData = useMemo(() => {
    return generatePayableReport(borrowed, borrowedPayments);
  }, [borrowed, borrowedPayments]);

  const personWiseData = useMemo(() => {
    return generatePersonWiseReport(
      customers,
      loans,
      payments,
      familyMembers,
      familyMoney,
      familyPayments,
      lenders,
      borrowed,
      borrowedPayments
    );
  }, [customers, loans, payments, familyMembers, familyMoney, familyPayments, lenders, borrowed, borrowedPayments]);

  // PDF Export
  const handleExportPDF = async () => {
    let reportTitle = "";
    let htmlContent = "";

    if (activeTab === "profit") {
      reportTitle = `Profit & Loss Statement (${rangeFilter.replace(/_/g, " ")})`;
      htmlContent = `
        <h1>Profit & Loss Statement</h1>
        <p>Period: ${dateRange.start.toLocaleDateString()} to ${dateRange.end.toLocaleDateString()}</p>
        <table>
          <tr><th>Category</th><th class="text-right">Amount</th></tr>
          <tr><td>Total Collected Interest / Penalties</td><td class="text-right">${settings.currency} ${profitData.totalCollectedInterest.toFixed(2)}</td></tr>
          <tr><td>Less: Borrowed Interest Expenses Paid</td><td class="text-right badge-danger">${settings.currency} ${profitData.borrowedInterestPaid.toFixed(2)}</td></tr>
          <tr style="font-weight: bold; background: #e2e8f0;"><td>Net Interest Income (Realized Profit)</td><td class="text-right">${settings.currency} ${profitData.netInterestProfit.toFixed(2)}</td></tr>
          <tr><td>Expected Accrued Interest (Booked)</td><td class="text-right">${settings.currency} ${profitData.expectedInterestIncome.toFixed(2)}</td></tr>
          <tr><td>Pending Accrued Interest Receivable</td><td class="text-right">${settings.currency} ${profitData.pendingInterest.toFixed(2)}</td></tr>
          <tr><td>Outstanding Borrowed Interest Payable</td><td class="text-right badge-danger">${settings.currency} ${profitData.borrowedInterestPayable.toFixed(2)}</td></tr>
          <tr><td>Outstanding Overdue Amount</td><td class="text-right badge-danger">${settings.currency} ${profitData.overdueAmount.toFixed(2)}</td></tr>
          <tr><td>Collection Efficiency</td><td class="text-right">${profitData.collectionEfficiency.toFixed(1)}%</td></tr>
        </table>
      `;
    } else if (activeTab === "cashflow") {
      reportTitle = `Cash Flow Report (${rangeFilter.replace(/_/g, " ")})`;
      htmlContent = `
        <h1>Cash Flow Statement</h1>
        <p>Period: ${dateRange.start.toLocaleDateString()} to ${dateRange.end.toLocaleDateString()}</p>
        <h2>Inflows</h2>
        <table>
          <tr><td>Loan Collections Received</td><td class="text-right">${settings.currency} ${cashFlowData.moneyReceived.toFixed(2)}</td></tr>
          <tr><td>Lending Capital Borrowed (Inflow)</td><td class="text-right">${settings.currency} ${cashFlowData.moneyBorrowed.toFixed(2)}</td></tr>
          <tr><td>Family Money Repayments Received</td><td class="text-right">${settings.currency} ${cashFlowData.familyMoneyReceived.toFixed(2)}</td></tr>
          <tr style="font-weight: bold;"><td>Total Inflows</td><td class="text-right">${settings.currency} ${(cashFlowData.moneyReceived + cashFlowData.moneyBorrowed + cashFlowData.familyMoneyReceived).toFixed(2)}</td></tr>
        </table>
        <h2>Outflows</h2>
        <table>
          <tr><td>Lent Out Principal (Outflow)</td><td class="text-right badge-danger">${settings.currency} ${cashFlowData.moneyGivenOut.toFixed(2)}</td></tr>
          <tr><td>Borrowed Capital Repaid</td><td class="text-right badge-danger">${settings.currency} ${cashFlowData.moneyRepaid.toFixed(2)}</td></tr>
          <tr><td>Family Money Given</td><td class="text-right badge-danger">${settings.currency} ${cashFlowData.familyMoneyGiven.toFixed(2)}</td></tr>
          <tr style="font-weight: bold;"><td>Total Outflows</td><td class="text-right badge-danger">${settings.currency} ${(cashFlowData.moneyGivenOut + cashFlowData.moneyRepaid + cashFlowData.familyMoneyGiven).toFixed(2)}</td></tr>
        </table>
        <h2>Summary</h2>
        <table>
          <tr style="font-weight: bold; font-size: 16px; background-color: #f1f5f9;">
            <td>Net Cash Movement</td>
            <td class="text-right ${cashFlowData.netCashMovement >= 0 ? "badge-success" : "badge-danger"}">
              ${settings.currency} ${cashFlowData.netCashMovement.toFixed(2)}
            </td>
          </tr>
        </table>
      `;
    } else if (activeTab === "receivables") {
      reportTitle = "Receivables Audit Report";
      htmlContent = `
        <h1>Outstanding Receivables Audit</h1>
        <table>
          <tr><td>Customer Loans Pending Principal</td><td class="text-right">${settings.currency} ${receivablesData.totalPendingPrincipal.toFixed(2)}</td></tr>
          <tr><td>Customer Loans Pending Interest / Penalties</td><td class="text-right">${settings.currency} ${receivablesData.totalPendingInterest.toFixed(2)}</td></tr>
          <tr><td>Family Money Receivables</td><td class="text-right">${settings.currency} ${receivablesData.totalFamilyReceivable.toFixed(2)}</td></tr>
          <tr style="font-weight: bold; background: #cbd5e1;"><td>Total Active Receivables</td><td class="text-right">${settings.currency} ${receivablesData.totalToReceive.toFixed(2)}</td></tr>
          <tr><td>Of Which Overdue</td><td class="text-right badge-danger">${settings.currency} ${receivablesData.totalOverdueReceivable.toFixed(2)}</td></tr>
        </table>
      `;
    } else if (activeTab === "payables") {
      reportTitle = "Payables Audit Report";
      htmlContent = `
        <h1>Outstanding Payables Audit</h1>
        <table>
          <tr><td>Borrowed Capital Outstanding Principal</td><td class="text-right">${settings.currency} ${payablesData.pendingBorrowedPrincipal.toFixed(2)}</td></tr>
          <tr><td>Borrowed Capital Pending Interest</td><td class="text-right">${settings.currency} ${payablesData.pendingBorrowedInterest.toFixed(2)}</td></tr>
          <tr style="font-weight: bold; background: #fca5a5;"><td>Total Outstanding Liabilities</td><td class="text-right">${settings.currency} ${payablesData.totalToPay.toFixed(2)}</td></tr>
          <tr><td>Upcoming Short-Term Obligations</td><td class="text-right badge-info">${settings.currency} ${payablesData.upcomingRepayments.toFixed(2)}</td></tr>
          <tr><td>Overdue Liabilities Payable</td><td class="text-right badge-danger">${settings.currency} ${payablesData.overdueRepayments.toFixed(2)}</td></tr>
        </table>
      `;
    } else if (activeTab === "persons") {
      reportTitle = "Person-wise Financial Audit";
      const rows = personWiseData
        .map(
          (row) => `
        <tr>
          <td>${row.name}</td>
          <td><span class="badge ${
            row.type === "customer" ? "badge-info" : row.type === "family" ? "badge-success" : "badge-danger"
          }">${row.type.toUpperCase()}</span></td>
          <td class="text-right">${row.totalTransactions}</td>
          <td class="text-right">${settings.currency} ${row.totalPaid.toFixed(0)}</td>
          <td class="text-right">${settings.currency} ${row.totalReceived.toFixed(0)}</td>
          <td class="text-right" style="font-weight: bold;">${settings.currency} ${row.outstanding.toFixed(0)}</td>
        </tr>
      `
        )
        .join("");

      htmlContent = `
        <h1>Person-Wise Balance Sheet</h1>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th class="text-right">Tx Count</th>
              <th class="text-right">Total Out / Lent</th>
              <th class="text-right">Total In / Received</th>
              <th class="text-right">Net Outstanding</th>
            </tr>
          </thead>
          <tbody>
            ${rows || `<tr><td colspan="6" style="text-align: center;">No transaction records found.</td></tr>`}
          </tbody>
        </table>
      `;
    }

    const cleanFilename = reportTitle.toLowerCase().replace(/[^a-z0-9]/g, "_");
    await exportService.exportToPDF(cleanFilename, htmlContent);
  };

  // CSV Export
  const handleExportCSV = async () => {
    let filename = "";
    let headers: string[] = [];
    let rows: any[][] = [];

    if (activeTab === "profit") {
      filename = `profit_report_${rangeFilter}`;
      headers = ["Category", "Realized / Collected", "Accrued / Booked"];
      rows = [
        ["Customer Interest Income", profitData.totalCollectedInterest, profitData.expectedInterestIncome],
        ["Borrowed Interest Expense", profitData.borrowedInterestPaid, profitData.borrowedInterestPayable],
        ["Net Income Profit", profitData.netInterestProfit, profitData.expectedInterestIncome - profitData.borrowedInterestPayable],
        ["Overdue Loan Receivables", profitData.overdueAmount, "-"],
        ["Collection Efficiency (%)", profitData.collectionEfficiency.toFixed(1), "-"],
      ];
    } else if (activeTab === "cashflow") {
      filename = `cashflow_report_${rangeFilter}`;
      headers = ["Cash Movement Type", "Cash Inflows (Received)", "Cash Outflows (Paid)"];
      rows = [
        ["Customer Loans", cashFlowData.moneyReceived, cashFlowData.moneyGivenOut],
        ["Borrowed money / Debt", cashFlowData.moneyBorrowed, cashFlowData.moneyRepaid],
        ["Family Money", cashFlowData.familyMoneyReceived, cashFlowData.familyMoneyGiven],
        ["Net Cash Flow Movement", cashFlowData.netCashMovement, "-"],
      ];
    } else if (activeTab === "receivables") {
      filename = "receivables_report";
      headers = ["Receivable Category", "Pending Balance"];
      rows = [
        ["Customer Loans Principal", receivablesData.totalPendingPrincipal],
        ["Customer Loans Interest & Penalty", receivablesData.totalPendingInterest],
        ["Family Money Receivable", receivablesData.totalFamilyReceivable],
        ["Total Assets & Receivables Due", receivablesData.totalToReceive],
        ["Total Overdue Receivables", receivablesData.totalOverdueReceivable],
      ];
    } else if (activeTab === "payables") {
      filename = "payables_report";
      headers = ["Payable Liability Category", "Pending Outstanding"];
      rows = [
        ["Borrowed Loans Principal", payablesData.pendingBorrowedPrincipal],
        ["Borrowed Loans Interest", payablesData.pendingBorrowedInterest],
        ["Total Liabilities Outstanding", payablesData.totalToPay],
        ["Short-Term Upcoming Commitments", payablesData.upcomingRepayments],
        ["Overdue Liabilities Payable", payablesData.overdueRepayments],
      ];
    } else if (activeTab === "persons") {
      filename = "personwise_summary";
      headers = ["Name", "Relationship Type", "Transactions Count", "Total Paid / Lent", "Total Received", "Net Outstanding"];
      rows = personWiseData.map((r) => [r.name, r.type, r.totalTransactions, r.totalPaid, r.totalReceived, r.outstanding]);
    }

    await exportService.exportToCSV(filename, headers, rows);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 12, paddingBottom: 140 }}>
        <BrandTopBar
          accentColor="#7C3AED"
          rightContent={
            <>
              <Pressable
                onPress={() => router.push("/(tabs)/due")}
                style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: theme.colors.border, alignItems: "center", justifyContent: "center" }}
              >
                <Ionicons name="notifications-outline" size={18} color={theme.colors.textPrimary} />
              </Pressable>
              <Pressable
                onPress={() => router.push("/(tabs)/settings")}
                style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: theme.colors.border, alignItems: "center", justifyContent: "center" }}
              >
                <Ionicons name="person-outline" size={18} color={theme.colors.textPrimary} />
              </Pressable>
            </>
          }
        />
        <GradientBanner
          colors={SCREEN_GRADIENTS.reports}
          icon="stats-chart"
          title="Reports Center"
          subtitle="Business performance, cash flow and lending reports in one place."
        />

        {/* Tab selection */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
          {([
            { v: "profit", l: "Profit & Loss" },
            { v: "cashflow", l: "Cash Flow" },
            { v: "receivables", l: "Receivables" },
            { v: "payables", l: "Payables" },
            { v: "persons", l: "Person Summary" },
          ] as { v: ReportType; l: string }[]).map((tab) => {
            const sel = activeTab === tab.v;
            return (
              <Pressable
                key={tab.v}
                onPress={() => setActiveTab(tab.v)}
                testID={`tab-report-${tab.v}`}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 12,
                  backgroundColor: sel ? theme.colors.primary : theme.colors.surfaceElevated,
                  borderWidth: 1,
                  borderColor: sel ? theme.colors.primary : theme.colors.border,
                }}
              >
                <Text style={{ color: sel ? "#fff" : theme.colors.textPrimary, fontFamily: theme.fonts.medium, fontSize: 13 }}>
                  {tab.l}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Date Filters (Only show for Profit & Loss / Cash Flow which are range dependent) */}
        {(activeTab === "profit" || activeTab === "cashflow") && (
          <View style={{ flexDirection: "row", gap: 8, marginVertical: 12, flexWrap: "wrap" }}>
            {([
              { v: "today", l: "Today" },
              { v: "this_week", l: "This Week" },
              { v: "this_month", l: "This Month" },
              { v: "last_month", l: "Last Month" },
            ] as { v: RangeType; l: string }[]).map((rng) => {
              const sel = rangeFilter === rng.v;
              return (
                <Pressable
                  key={rng.v}
                  onPress={() => setRangeFilter(rng.v)}
                  testID={`range-${rng.v}`}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 99,
                    backgroundColor: sel ? theme.colors.primary + "20" : "transparent",
                    borderWidth: 1,
                    borderColor: sel ? theme.colors.primary : theme.colors.border,
                  }}
                >
                  <Text style={{ color: sel ? theme.colors.primary : theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 12 }}>
                    {rng.l}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* --- REPORT CONTENT RENDERS --- */}

        {/* 1. PROFIT & LOSS */}
        {activeTab === "profit" && (
          <View style={{ gap: 12, marginTop: 12 }}>
            <View
              style={[
                styles.netCard,
                {
                  backgroundColor: expenseStats.netAfterExpenses >= 0 ? "#E6F6EF" : "#FEE2E2",
                  borderColor: expenseStats.netAfterExpenses >= 0 ? "#A7F3D0" : "#FECACA",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 14,
                },
              ]}
            >
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  backgroundColor: expenseStats.netAfterExpenses >= 0 ? "#C7EFE0" : "#FECACA",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="bar-chart-outline" size={24} color={expenseStats.netAfterExpenses >= 0 ? "#067A52" : "#DC2626"} />
              </View>
              <View>
                <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.headingSemi, fontSize: 13 }}>
                  Net Profit / Loss
                </Text>
                <Currency
                  amount={expenseStats.netAfterExpenses}
                  symbol={settings.currency}
                  color={expenseStats.netAfterExpenses >= 0 ? "#067A52" : "#DC2626"}
                  style={{ fontSize: 26, fontFamily: theme.fonts.heading, marginTop: 2 }}
                />
              </View>
            </View>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <KpiCard label="Period Expenses" amount={expenseStats.total} icon="layers-outline" symbol={settings.currency} accent={theme.colors.textPrimary} />
              <KpiCard label="Debit / Credit Exp." amount={expenseStats.debit} icon="swap-horizontal-outline" symbol={settings.currency} accent={theme.colors.textPrimary} />
            </View>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <KpiCard label="Interest Collected" amount={profitData.totalCollectedInterest} icon="cash-outline" symbol={settings.currency} accent={theme.colors.textPrimary} />
              <KpiCard label="Interest Paid" amount={profitData.borrowedInterestPaid} icon="wallet-outline" symbol={settings.currency} accent={theme.colors.textPrimary} />
            </View>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <KpiCard label="Accrued Income" amount={profitData.expectedInterestIncome} icon="trending-up-outline" symbol={settings.currency} accent={theme.colors.textPrimary} />
              <KpiCard label="Accrued Payable" amount={profitData.borrowedInterestPayable} icon="trending-down-outline" symbol={settings.currency} accent={theme.colors.textPrimary} />
            </View>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <KpiCard label="Overdue Amount" amount={profitData.overdueAmount} icon="warning-outline" symbol={settings.currency} accent={theme.colors.danger} />
              <View style={[styles.efficiencyCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, flexDirection: "row", alignItems: "center", gap: 10 }]}>
                <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: theme.colors.mintSoft, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="speedometer-outline" size={18} color={theme.colors.primary} />
                </View>
                <View>
                  <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 11.5 }}>
                    Efficiency
                  </Text>
                  <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 19, marginTop: 2 }}>
                    {profitData.collectionEfficiency > 0 ? `${profitData.collectionEfficiency.toFixed(1)}%` : "—"}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* 2. CASH FLOW */}
        {activeTab === "cashflow" && (
          <View style={{ gap: 12, marginTop: 12 }}>
            <View style={[styles.netCard, { backgroundColor: cashFlowData.netCashMovement >= 0 ? "#10B98115" : "#EF444415", borderColor: cashFlowData.netCashMovement >= 0 ? "#10B981" : "#EF4444" }]}>
              <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 12, letterSpacing: 0.8, textTransform: "uppercase" }}>
                NET CASH MOVEMENT
              </Text>
              <Currency
                amount={cashFlowData.netCashMovement}
                symbol={settings.currency}
                color={cashFlowData.netCashMovement >= 0 ? "#10B981" : "#EF4444"}
                style={{ fontSize: 28, fontFamily: theme.fonts.heading, marginTop: 6 }}
              />
            </View>

            <Text style={styles.sectionHeader}>Inflows (+)</Text>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <KpiCard label="Loan Collections" amount={cashFlowData.moneyReceived} accent="#10B981" />
              </View>
              <View style={{ flex: 1 }}>
                <KpiCard label="Capital Borrowed" amount={cashFlowData.moneyBorrowed} accent="#3B82F6" />
              </View>
            </View>
            <KpiCard label="Family Money Received" amount={cashFlowData.familyMoneyReceived} accent="#8B5CF6" />

            <Text style={styles.sectionHeader}>Outflows (-)</Text>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <KpiCard label="Principal Lent Out" amount={cashFlowData.moneyGivenOut} accent={theme.colors.danger} />
              </View>
              <View style={{ flex: 1 }}>
                <KpiCard label="Borrowed Repaid" amount={cashFlowData.moneyRepaid} accent="#EF4444" />
              </View>
            </View>
            <KpiCard label="Family Money Given" amount={cashFlowData.familyMoneyGiven} accent="#EC4899" />
          </View>
        )}

        {/* 3. RECEIVABLES */}
        {activeTab === "receivables" && (
          <View style={{ gap: 12, marginTop: 12 }}>
            <View style={[styles.netCard, { backgroundColor: theme.colors.primary + "15", borderColor: theme.colors.primary }]}>
              <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 12, letterSpacing: 0.8, textTransform: "uppercase" }}>
                TOTAL ACTIVE RECEIVABLES
              </Text>
              <Currency
                amount={receivablesData.totalToReceive}
                symbol={settings.currency}
                color={theme.colors.primary}
                style={{ fontSize: 28, fontFamily: theme.fonts.heading, marginTop: 6 }}
              />
            </View>

            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <KpiCard label="Pending Principal" amount={receivablesData.totalPendingPrincipal} accent={theme.colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <KpiCard label="Pending Interest" amount={receivablesData.totalPendingInterest} accent="#F59E0B" />
              </View>
            </View>

            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <KpiCard label="Family Receivable" amount={receivablesData.totalFamilyReceivable} accent="#8B5CF6" />
              </View>
              <View style={{ flex: 1 }}>
                <KpiCard label="Overdue Receivable" amount={receivablesData.totalOverdueReceivable} accent={theme.colors.danger} />
              </View>
            </View>
          </View>
        )}

        {/* 4. PAYABLES */}
        {activeTab === "payables" && (
          <View style={{ gap: 12, marginTop: 12 }}>
            <View style={[styles.netCard, { backgroundColor: theme.colors.danger + "15", borderColor: theme.colors.danger }]}>
              <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 12, letterSpacing: 0.8, textTransform: "uppercase" }}>
                TOTAL OUTSTANDING LIABILITIES
              </Text>
              <Currency
                amount={payablesData.totalToPay}
                symbol={settings.currency}
                color={theme.colors.danger}
                style={{ fontSize: 28, fontFamily: theme.fonts.heading, marginTop: 6 }}
              />
            </View>

            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <KpiCard label="Borrowed Principal" amount={payablesData.pendingBorrowedPrincipal} accent={theme.colors.danger} />
              </View>
              <View style={{ flex: 1 }}>
                <KpiCard label="Borrowed Interest" amount={payablesData.pendingBorrowedInterest} accent="#EF4444" />
              </View>
            </View>

            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <KpiCard label="Upcoming Repayments" amount={payablesData.upcomingRepayments} accent="#3B82F6" />
              </View>
              <View style={{ flex: 1 }}>
                <KpiCard label="Overdue Liabilities" amount={payablesData.overdueRepayments} accent={theme.colors.danger} />
              </View>
            </View>
          </View>
        )}

        {/* 5. PERSON SUMMARY */}
        {activeTab === "persons" && (
          <View style={{ marginTop: 12 }}>
            <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.medium, fontSize: 12, marginBottom: 12, textTransform: "uppercase" }}>
              Balance Sheet Per Contact
            </Text>
            {personWiseData.length === 0 ? (
              <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontStyle: "italic", textAlign: "center", marginVertical: 20 }}>
                No contact balance sheet records.
              </Text>
            ) : (
              personWiseData.map((row) => (
                <View key={row.id} style={[styles.personCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Text style={{ color: theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 15 }}>
                        {row.name}
                      </Text>
                      <View style={{
                        paddingHorizontal: 6,
                        paddingVertical: 1,
                        borderRadius: 4,
                        backgroundColor: row.type === "customer" ? "#3B82F620" : row.type === "family" ? "#10B98120" : "#EF444420"
                      }}>
                        <Text style={{
                          fontSize: 9,
                          fontFamily: theme.fonts.headingSemi,
                          color: row.type === "customer" ? "#3B82F6" : row.type === "family" ? "#10B981" : "#EF4444",
                          textTransform: "uppercase"
                        }}>
                          {row.type}
                        </Text>
                      </View>
                    </View>
                    <Text style={{ color: theme.colors.textSecondary, fontFamily: theme.fonts.body, fontSize: 11, marginTop: 4 }}>
                      Lent/Received: <Currency amount={row.totalPaid} /> / <Currency amount={row.totalReceived} />
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={{ color: row.outstanding > 0 ? theme.colors.primary : theme.colors.textPrimary, fontFamily: theme.fonts.heading, fontSize: 14 }}>
                      <Currency amount={row.outstanding} />
                    </Text>
                    <Text style={{ color: theme.colors.textMuted, fontFamily: theme.fonts.body, fontSize: 10, marginTop: 2 }}>
                      {row.totalTransactions} Tx
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {/* Action Buttons */}
        <View style={{ marginTop: 24, gap: 12 }}>
          <PrimaryButton title="Export PDF Report" icon="document-text" onPress={handleExportPDF} testID="export-pdf" />
          <PrimaryButton title="Export Excel (.xlsx)" icon="download" onPress={handleExportCSV} variant="secondary" testID="export-csv" />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  netCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  efficiencyCard: {
    flex: 1,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: "center",
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: "bold",
    marginTop: 16,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    color: "#6B7280",
  },
  personCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
});
