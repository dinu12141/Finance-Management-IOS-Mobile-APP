# LendBook — PRD

## Overview
LendBook is a local-first iOS-style mobile app (Expo / React Native) for private money lenders to track customers, loans, interest accruals, and collections. All data is stored on-device via AsyncStorage; no backend sync.

## Tech Stack
- Expo SDK 54, expo-router (file-based routing)
- React Native + StyleSheet
- AsyncStorage (via `@/src/utils/storage`) — local persistence
- expo-local-authentication (Face ID / Touch ID)
- expo-image-picker (customer photo)
- expo-print + expo-sharing (PDF / CSV / receipt export)
- react-native-svg (charts)
- @expo-google-fonts/plus-jakarta-sans + jetbrains-mono

## Architecture
- `/app` — expo-router screens
- `/src/db` — types + AsyncStorage CRUD + demo seed
- `/src/services` — interest engine, dashboard aggregation, PIN hash
- `/src/components` — reusable RN components
- `/src/state` — global AppState provider (settings, customers, loans, payments)
- `/src/theme` — design tokens (dark/light)

## Core Features Implemented
1. **PIN + Biometric auth** (onboarding sets PIN; auto-lock on background)
2. **Dashboard**: total lent, active loans, pending/paid interest, today's collection, overdue, 6-month profit trend chart, quick actions, overdue list
3. **Customer Management**: add/edit/soft-delete; name/phone/NIC/address/photo/emergency/notes/status; photo via image picker (base64)
4. **Loan Creation**: principal, interest rate, cycle (daily/weekly/monthly/custom days), repayment method, duration, due date, grace, penalty, agreement note
5. **Interest Engine**: simple interest per cycle + penalty interest after due + grace; partial payments; full-settlement allocation (penalty→interest→capital)
6. **Payments**: type (interest/capital/penalty/full settlement), date, note; auto-mark loan settled when paid in full
7. **Receipts**: HTML receipt generated and shared via system share sheet
8. **Due / Reminders**: 3-tab list (Due Today, Overdue, Upcoming) computed from each loan's cycle
9. **Reports**: collection / interest / capital / penalty totals per period (7d/30d/this-month/all); 6-month profit chart; PDF export (via `expo-print`); CSV export
10. **Search & Filters** on customers (name/phone/NIC + status filter)
11. **Settings**: lender name, currency, default rate, change PIN, biometric toggle, lock-now, export JSON backup, clear all data, legal disclaimer
12. **Premium Design**: dark + light, navy/emerald/gold palette, Plus Jakarta Sans + JetBrains Mono tabular numerics, premium 3D illustrations
13. **Demo Seed Data**: 5 customers + 5 loans + 9 payments on first launch

## Default Settings
- Currency: LKR (₨)
- Default interest rate: 10%
- Default cycle: monthly
- Auto-lock: 120s on background

## Out of Scope (future)
- iCloud sync (requires CloudKit + custom EAS dev build with Apple Developer account; not available in Expo Go)

## Recent additions (iteration 2)
- **Local notifications scheduled** for next due-date of each active loan via `src/services/notifications.ts` (re-scheduled automatically on every data refresh). Settings has a `Due-date notifications` toggle and a `Reschedule reminders now` button. Permission gated.
- **Agreement photo attach** on loan creation (`expo-image-picker`). Photo persists with the loan and renders in an "Agreement" section on loan detail.
- **Import backup** from JSON file via `expo-document-picker` in Settings (`Import backup file`). Asks for confirm before replacing all data.
- AppStateProvider now gates the route tree on `ready` to prevent any screen from mounting before settings load.
