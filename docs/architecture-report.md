# AGS LiveTracker MCP Migration: Architecture Report

**Review date:** 2026-11-24  
**Scope:** Read-only inspection of all 13 Apps Script source modules (`.js` in this checkout), `appsscript.json`, `.clasp.json` (sensitive values not reproduced), and Git state.

## Executive summary

The repository contains the original Apps Script backend and analytics code, but no MCP server, adapter, tests, deployment guide, or AGS-specific agent instructions yet. The current migration branch is `ags-mcp-migration`; it and `main` point to the baseline commit `5858a9f` (`Backup original AGS apps Script`), and the worktree was clean during review. No source or production code was changed for this report.

Apps Script exposes two routes from one module: `doGet` dispatches analytics actions or legacy table reads; `doPost` formats a receipt for billing. There is no duplicate entry-point definition in this checkout. The web app manifest permits anonymous access. The `doGet` token check is commented out, so analytics and raw sheet reads are currently unauthenticated. The billing route also has no authentication or payload validation. A spreadsheet ID is embedded in source (the value is intentionally omitted here), and the clasp config contains a script deployment identifier; neither should be copied into new code or public reports.

Several requested tools can reuse existing analytics functions. Four requested capabilities are missing or unresolved in the inspected source: fixed-variable retrieval, labour-cost analytics, business insights, and a reports implementation (`getReports` is called but not defined anywhere in this repository). Schema assumptions also need validation against the live sheet before implementing the adapter.

## Files inspected

All files were read in full. Apps Script modules and their primary roles:

| Module | Main responsibilities |
|---|---|
| `AgsCode.js` | `doGet`/`doPost`, legacy sheet API, row mapping, daily/grocery row creation, receipt rendering |
| `Analytics.js` | Action router and success/error envelopes |
| `Dashboard.js` | Dashboard aggregation and profit arithmetic |
| `Sales.js` | Daily sales totals, trends, high/low days |
| `Expense.js` | Expense filters, summaries, breakdowns, comparisons, transactions |
| `Production.js` | Production totals, grouping, waste, estimated sale quantities |
| `MenuSales.js` | Menu sales wrapper over production analytics |
| `Attendance.js` | Attendance analytics and calendar synchronization |
| `Employee.js` | Employee, attendance, and salary-payment analytics |
| `Vendor.js` | Grocery vendor ledger, balances, payment and transaction summaries |
| `Utilities.js` | Sheet access, date/number helpers, filters, JSON envelopes |
| `Cache.js` | Per-execution master table and lookup caches |
| `Health.js` | API version, cache state, generated date, status |
| `appsscript.json` | V8 runtime, Asia/Kolkata timezone, anonymous web app access |
| `.clasp.json` | Apps Script deployment mapping; sensitive identifier not reproduced |

## Routes and current behavior

### Existing route inventory

| Entry point | Route behavior | Existing implementation / concern |
|---|---|---|
| `GET ?action=...` | `dashboard`, `sales`, `menusales`, `expenses`, `production`, `vendors`, `employees`, `attendance`, `health`; unknown actions return a failure envelope | `Analytics.js` delegates to existing functions. Authentication is commented out in `AgsCode.js`. |
| `GET ?table=...` | Raw/legacy table endpoint for any sheet name; special handlers for `DailyEntry`, `DailyProd`, `ExpenseLineItems`, `GroceryVendorLedger`, `Attendance`, and `SalaryPayments`; other tables return up to 200 raw rows | Anonymous, arbitrary sheet lookup. No allowlist and no header/empty-sheet guard before `data[0]`. |
| `POST` | Parses JSON, uses `generateBill`, returns `{status:"success", bill:...}` | No authentication or validation. It currently renders a receipt and does not write a sale record. Keep this separate from the MCP read-only interface and preserve its contract. |

Only one `doGet` and one `doPost` were found, both in `AgsCode.js`. Preserve the existing handlers and route behavior when adding an adapter; avoid introducing another global entry point. A separately deployed adapter project or an additive, namespaced route in the existing router should be considered after approval and compatibility review.

## Requested MCP tool to function mapping

| MCP tool | Existing function/action | Assessment |
|---|---|---|
| `get_dashboard` | `getDashboard` / `action=dashboard` | Reusable, but defaults to today and current month. Till-date should cap through the prior Kolkata business date. `Dashboard.js` computes sales less expense; expense inclusion rules and salary treatment need schema/ledger confirmation. |
| `get_sales` | `getSales` / `action=sales` | Reusable for financial sales only. Do not use it for menu quantities. |
| `get_expenses` | `getExpenses` / `action=expenses` | Reusable. Reads `ExpenseLineItems`; whether salary or fixed costs are represented here is unknown. |
| `get_menu_sales` | `getMenuSales` / `action=menusales` | Reuses production analytics; `estimatedSold = CalOutputQty - WasteQty`. This matches the required production-minus-wastage rule. Validate units/negative values against historical records before relying on it. |
| `get_production` | `getProduction` / `action=production` | Reusable; uses `DailyProd` fields including `Qty`, `CalOutputQty`, `WasteQty`, and units. |
| `get_attendance` | `getAttendance` / `action=attendance` | Reusable; reads `Attendance` and employee lookup data. |
| `get_employee_analytics` | `getEmployees` / `action=employees` | Reusable; includes attendance and salary-payment analytics. Sensitive employee details require field minimization and authorization in the MCP layer. |
| `get_labour_cost` | No dedicated implementation | Candidate derivation from `SalaryPayments` or `getEmployees`, but payment fields, accrual semantics, and overlap must be confirmed before calculating cost. |
| `get_vendor_ledger` | `getVendorLedger` / `action=vendors` | Reusable and reads `GroceryVendorLedger`. Keep this source authoritative for grocery outstanding. |
| `get_fixed_variables` | No implementation found | `FixedVariable` is not referenced by the inspected code. Need live schema/column semantics. |
| `get_business_health` | `getHealth` / `action=health` | Reusable, though current status only reports a constant healthy value and in-memory cache state; it does not verify all dependencies. |
| `get_business_insights` | No implementation found | Additive analysis can consume validated outputs after definitions of margin, operating profit, breakfast periods, service constraints, and available data are confirmed. |

`Analytics.js` also calls `getReports(params)`, but repository-wide search finds no implementation. This action will fail at runtime and be wrapped as a failure response by `handleAnalytics`.

## Function dependencies

The analytics dependency chain is:

```text
doGet -> handleAnalytics -> {getDashboard, getSales, getMenuSales,
                             getExpenses, getProduction, getVendorLedger,
                             getEmployees, getAttendance, getHealth, getReports*}
analytics functions -> getObjects -> getHeaders/getRows -> getSheet -> getSS
filters / summaries -> formatDate, formatMonth, toNumber, lookupNameCached
lookupNameCached -> getCachedObjects -> getObjects
getHealth -> cacheStatus
```

`* getReports is referenced but absent.` `getDashboard` calls sales, expenses, production, and vendor analytics. `getMenuSales` calls `getProduction`; its estimated sold amount comes from production output minus recorded waste. `getEmployees` reads `Employees`, `Attendance`, and `SalaryPayments`, and does cached employee lookups. `getAttendance`, `getProduction`, and `Expense` use cached master lookups (`Employees`, `MenuItems`, `CategoryMaster`, `ItemMaster`).

Legacy `doGet` table handlers use positional column indices, unlike the analytics functions, which use header names. `createDailyEntry`, `createGroceryLedgerEntry`, `syncAttendanceCalendar`, and billing helpers are separate workflows and must remain intact for AppSheet and billing compatibility.

## Data sources and schema assumptions found in code

| Sheet | Fields inferred from source |
|---|---|
| `DailyEntry` | `EntryID`, `Date`, three sales periods, seven expense columns, plus notes/procurement/submission fields in the row creator |
| `DailyProd` | `Date`, `Item`, `Qty`, `Unit`, `WasteQty`, `WasteUnit`, `CalOutputQty`, `CalOutputUnit`, and optionally `ShiftID` |
| `ExpenseLineItems` | `ExpenseItemID`, `EntryID`, `Date`, `CategoryID`, `ItemID`, `Qty`, `Unit`, `UnitPrice`, `Amount`, `VendorName`, `PaymentMode`, `Notes` |
| `GroceryVendorLedger` | `EntryID`, month text, `Date`, `Bill`, `Cash`, `UPI`, `Balance`, `Notes`; analytics also expects `MonthYearText` |
| `Attendance` | `Date`, `EmployeeID`, `ShiftID`, `Status` |
| `Employees` | `EmployeeID`, `Name`, `Role`, `SalaryType`, `BaseSalary`, `IsActive`, joining/resigned dates |
| `SalaryPayments` | `PaymentsID`, `EmployeeID`, `BaseSalary`, `SpecialPay`, `PaymentMode`, `Advance`, `PaidOn`, `BalancePayment` |
| Master sheets | `CategoryMaster`, `ItemMaster`, `MenuItems` with IDs and display names |
| `FixedVariable` | No code/schema evidence found |

These are code-derived assumptions, not a verified live database schema. No connection to Google Sheets was made during this review.

## Findings and risks to resolve before coding

1. **Anonymous data exposure:** `appsscript.json` uses `ANYONE_ANONYMOUS`; the `doGet` token check is disabled. The table route accepts a caller-supplied sheet name and can expose arbitrary sheet rows. Secure authentication must be established without disrupting the existing AppSheet identity/workflow.
2. **Billing contract exposure:** `doPost` is anonymous and accepts unchecked JSON. It currently renders a receipt only. It must remain compatible; MCP tools should not invoke or alter it.
3. **Credential/config hygiene:** A spreadsheet ID is hardcoded in multiple Apps Script functions. `.clasp.json` contains a deployment identifier. Avoid echoing either into reports, test fixtures, or MCP responses. Move secrets/config to Script Properties or a deployment mechanism only after approval and migration compatibility review.
4. **Missing action implementation:** `getReports` is unresolved. Fixed-variable, labour-cost, and business-insight functions are also absent.
5. **Timezone/date semantics:** `Utilities.js` formats `new Date(value)` in Asia/Kolkata; date-only strings may be parsed as UTC and shift a day. `Dashboard.js` uses `Session.getScriptTimeZone()` for month formatting despite the explicit business timezone constant. The current default dashboard includes today, contrary to the requirement to use completed business data through yesterday.
6. **Profit definition:** Current dashboard profit is `sales - ExpenseLineItems amount`; the code does not subtract salaries or fixed-variable costs there. Salary payments may or may not already be recorded as expenses. Avoid double counting only after establishing authoritative cost ledgers and accrual/payment rules.
7. **Vendor month field mismatch:** `Vendor.js` filters and groups by `MonthYearText`, while `AgsCode.js` legacy creation writes a `Month` field. Confirm actual sheet headers and historical rows.
8. **Legacy table edge cases:** `doGet` can dereference `data[0]` on an empty sheet, and `headers` is unused. Raw table output has only a row-count limit, no column or privacy policy.
9. **Read consistency and limits:** `getObjects` reads full sheet ranges, while only the raw handler limits rows. The MCP adapter should bound date ranges/result payloads and fail closed on malformed filters.
10. **Operating rules not encoded:** No instructions were found for the 11:30 PM close, four-table maximum, breakfast focus, South Indian menu focus, or no third-party delivery recommendation. Those belong in MCP instructions/skill and business insight rules, not in financial aggregation code.

## Proposed migration plan (approval gate before production code)

1. **Schema and compatibility confirmation:** Obtain a sanitized header/schema export (including `FixedVariable`) and representative historical fixtures. Record current AppSheet actions/sync dependencies and confirm billing POST contract. Do not fetch or print credentials.
2. **Design adapter:** Prefer a separate Apps Script project/deployment for the MCP adapter to avoid changing AppSheet and billing routes. If shared code is necessary, add an explicitly namespaced MCP route while preserving existing entry points and response contracts. The adapter will allowlist read-only analytics actions and return only needed fields.
3. **Authentication/configuration:** Put the adapter behind a secret-bearing API gateway or implement a high-entropy bearer token checked server-side via Script Properties. Do not rely on query-string tokens. Keep production anonymous settings and routes untouched until the separate adapter is validated; then change deployment access only with a reviewed cutover plan.
4. **MCP server:** Build a remote TypeScript or Python MCP server with the 12 named tools, strict schemas, date-only ISO validation, Asia/Kolkata business-date defaults, bounded ranges, safe error mapping, timeouts, and read-only HTTP calls. Never expose backend credentials in tool outputs.
5. **Business semantics:** Cap default till-date ranges at yesterday in Asia/Kolkata; use production minus wastage for menu quantities; retrieve grocery balances from `GroceryVendorLedger`; use `FixedVariable` for fixed costs; define labour cost and operating profit from validated source semantics to prevent double counting; enforce the specified hotel recommendations in the AGS instruction file.
6. **Tests and historical comparison:** Create fixture-based tests for every tool, date boundary/timezone cases, auth failures, validation, errors, and no-mutation guarantees. Compare output to agreed historical AGS records before any deployment. No live Sheets comparison can happen until a sanitized dataset or authorized read-only connection is available.
7. **Documentation and rollout:** Provide env template with placeholders, local run instructions, Google Apps Script deployment steps, ChatGPT custom MCP connection steps, smoke-check checklist, rollback procedure, and a staged cutover that keeps AppSheet and billing available.
8. **Production gate:** Do not deploy or change production configuration until you explicitly approve the concrete reviewed changes and cutover.

## Git and change status

- Branch: `ags-mcp-migration` (separate from `main`).
- Baseline backup commit: `5858a9f` (`Backup original AGS apps Script`).
- Initial worktree: clean.
- Production Apps Script files: unchanged during inspection.
- This report is the only intended repository addition before approval.

## Approval requested

Please review this report and approve or adjust the proposed migration plan. I will wait before editing Apps Script production code. A useful next input, when ready, is a sanitized list of sheet headers for `FixedVariable` and the cost/payment fields, plus confirmation whether the adapter should be a separate Apps Script project (recommended for preserving AppSheet routes) or an additive route in the existing project.
