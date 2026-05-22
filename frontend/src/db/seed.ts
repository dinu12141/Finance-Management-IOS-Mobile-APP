import { db } from "./store";
import { Customer, Loan, Payment } from "./models";

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
}

function daysFromNow(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString();
}

export async function seedDemoData() {
  const now = new Date().toISOString();

  const customers: Customer[] = [
    {
      id: "cust-1",
      name: "Nimal Perera",
      phone: "+94 71 234 5678",
      nic: "892345678V",
      address: "23 Galle Rd, Colombo 04",
      emergencyContact: "Sunil Perera +94 77 111 2222",
      notes: "Vegetable shop owner. Reliable.",
      status: "active",
      riskLevel: "low",
      createdAt: daysAgo(90),
    },
    {
      id: "cust-2",
      name: "Kamala Silva",
      phone: "+94 76 555 0199",
      nic: "905671234V",
      address: "12 Lake View, Kandy",
      notes: "Tailoring business.",
      status: "active",
      riskLevel: "medium",
      createdAt: daysAgo(60),
    },
    {
      id: "cust-3",
      name: "Ranjith Bandara",
      phone: "+94 70 888 7766",
      nic: "780912345V",
      address: "Main St, Galle",
      notes: "Late payments last cycle.",
      status: "active",
      riskLevel: "high",
      createdAt: daysAgo(120),
    },
    {
      id: "cust-4",
      name: "Sandya Fernando",
      phone: "+94 77 333 4455",
      nic: "925632198V",
      address: "Negombo",
      status: "active",
      riskLevel: "low",
      createdAt: daysAgo(20),
    },
    {
      id: "cust-5",
      name: "Mahesh Jayasuriya",
      phone: "+94 71 666 9988",
      nic: "851122334V",
      address: "Matara",
      notes: "Loan fully settled.",
      status: "completed",
      riskLevel: "low",
      createdAt: daysAgo(200),
    },
  ];

  const loans: Loan[] = [
    {
      id: "loan-1",
      customerId: "cust-1",
      principal: 150000,
      startDate: daysAgo(45),
      interestRate: 10,
      interestType: "monthly",
      repaymentMethod: "interest_only",
      durationDays: 180,
      dueDate: daysFromNow(15),
      graceDays: 3,
      penaltyRate: 2,
      status: "active",
      createdAt: daysAgo(45),
    },
    {
      id: "loan-2",
      customerId: "cust-2",
      principal: 80000,
      startDate: daysAgo(20),
      interestRate: 3,
      interestType: "weekly",
      repaymentMethod: "interest_plus_capital",
      durationDays: 90,
      dueDate: daysFromNow(2),
      graceDays: 1,
      penaltyRate: 1.5,
      status: "active",
      createdAt: daysAgo(20),
    },
    {
      id: "loan-3",
      customerId: "cust-3",
      principal: 50000,
      startDate: daysAgo(80),
      interestRate: 12,
      interestType: "monthly",
      repaymentMethod: "interest_only",
      durationDays: 60,
      dueDate: daysAgo(10),
      graceDays: 3,
      penaltyRate: 3,
      status: "active",
      createdAt: daysAgo(80),
    },
    {
      id: "loan-4",
      customerId: "cust-4",
      principal: 25000,
      startDate: daysAgo(10),
      interestRate: 1,
      interestType: "daily",
      repaymentMethod: "interest_only",
      durationDays: 30,
      dueDate: daysFromNow(20),
      graceDays: 0,
      penaltyRate: 0,
      status: "active",
      createdAt: daysAgo(10),
    },
    {
      id: "loan-5",
      customerId: "cust-5",
      principal: 100000,
      startDate: daysAgo(180),
      interestRate: 8,
      interestType: "monthly",
      repaymentMethod: "full_settlement",
      durationDays: 150,
      dueDate: daysAgo(30),
      graceDays: 5,
      penaltyRate: 0,
      status: "settled",
      createdAt: daysAgo(180),
    },
  ];

  const payments: Payment[] = [
    { id: uid(), loanId: "loan-1", customerId: "cust-1", amount: 15000, type: "interest", date: daysAgo(15), createdAt: daysAgo(15) },
    { id: uid(), loanId: "loan-1", customerId: "cust-1", amount: 15000, type: "interest", date: daysAgo(45 - 30), createdAt: daysAgo(45 - 30) },
    { id: uid(), loanId: "loan-2", customerId: "cust-2", amount: 2400, type: "interest", date: daysAgo(13), createdAt: daysAgo(13) },
    { id: uid(), loanId: "loan-2", customerId: "cust-2", amount: 2400, type: "interest", date: daysAgo(6), createdAt: daysAgo(6) },
    { id: uid(), loanId: "loan-2", customerId: "cust-2", amount: 10000, type: "capital", date: daysAgo(5), createdAt: daysAgo(5) },
    { id: uid(), loanId: "loan-3", customerId: "cust-3", amount: 6000, type: "interest", date: daysAgo(50), createdAt: daysAgo(50) },
    { id: uid(), loanId: "loan-3", customerId: "cust-3", amount: 6000, type: "interest", date: daysAgo(20), createdAt: daysAgo(20) },
    { id: uid(), loanId: "loan-5", customerId: "cust-5", amount: 140000, type: "full_settlement", date: daysAgo(30), createdAt: daysAgo(30) },
    { id: uid(), loanId: "loan-4", customerId: "cust-4", amount: 250, type: "interest", date: daysAgo(2), createdAt: daysAgo(2) },
  ];

  for (const c of customers) await db.saveCustomer(c);
  for (const l of loans) await db.saveLoan(l);
  for (const p of payments) await db.savePayment(p);
  void now;
}
