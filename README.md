# RFQ Portal — HEN Technologies

A self-serve procurement portal for fire departments. Select equipment, get contract pricing applied automatically, and generate a formal Request for Quote — no sales-team involvement required.

---

## How to Run Locally

```bash
git clone <repo-url> && cd rfq-portal
npm install          # installs all workspace dependencies (shared, backend, frontend)
npm run dev          # starts backend on :3001, frontend on :5173
```

Open **http://localhost:5173** in your browser.

Environment variables (optional — defaults work out of the box):

| Variable       | Default                  | Purpose                     |
|----------------|--------------------------|-----------------------------|
| `PORT`         | `3001`                   | Backend port                |
| `VITE_API_URL` | `http://localhost:3001`  | API base URL for the frontend |

### Run backend tests

```bash
npm test -w backend   # runs Vitest unit tests for the pricing engine
```

---

## Architecture

This is an **npm workspaces monorepo** with three packages:

```
packages/
  shared/    → TypeScript interfaces shared by FE and BE
  backend/   → Node.js + Express + TypeScript API
  frontend/  → React + Vite + TypeScript SPA
```

---

## Design Choices

### 1. Monorepo with shared types

`packages/shared/src/types.ts` defines every interface used by both the frontend and backend — `Equipment`, `Department`, `RFQ`, `LineItemSnapshot`, `PricingBreakdown`, etc.

**Why:** A type change propagates immediately to both consumers with zero manual sync and no drift. If you rename `basePrice` to `unitPrice`, TypeScript will flag every incorrect usage across the entire codebase in one compile.

### 2. Server-authoritative pricing — always

The client sends only SKUs and quantities. The server looks up all prices from the in-memory catalog, applies all discounts and surcharges, and returns the complete `PricingBreakdown`. The client **never** sends a price.

**Why:** If pricing were computed client-side and the result sent to the server, a purchasing officer could manipulate the payload in DevTools and produce an RFQ with an arbitrary total. By recomputing on every `POST /rfqs`, the server is the single source of truth regardless of what the client sends.

### 3. Debounced POST for live pricing preview

The `PricingSummary` component debounces (300ms) a real `POST /rfqs` call on every change to line items or department. The returned `pricing` object drives the live preview.

**Why not a client-side formula?** The spec states "the server is the source of truth." Replicating the formula client-side creates two divergence risks: a silent formula bug where the preview shows one number but the saved RFQ stores another, and the temptation to trust the client-computed number at submit time. A debounced POST costs ~50ms on localhost and eliminates the risk entirely.

**Trade-off documented:** In a production environment with real network latency, a hybrid approach (client-side preview + server validation on submit) would give better perceived performance. For a demo on localhost, the server-first approach is cleanest and most correct.

### 4. Zod for validation

Request bodies are validated with Zod schemas before any business logic runs. Zod gives both runtime safety and TypeScript inference from a single schema definition, and its error messages are specific enough to surface directly to the UI.

### 5. `status` derived on read, never stored

The `expired`/`active` status field in `RFQ` is always computed as `new Date() > new Date(rfq.expiresAt)` at the moment of a `GET /rfqs/:id` call. It is never written to the store.

**Why:** Storing `status` would require either a background job that periodically mutates records, or accepting that the stored value is stale. Deriving it on read is always correct, zero-maintenance, and adds negligible cost.

### 6. Price snapshotting

When a `POST /rfqs` is processed, every field that could change in the future — `unitBasePrice`, `name`, `contractDiscountRate`, `bundleDiscountRate`, `surchargeRate` — is written into the RFQ document as a plain value. The stored RFQ is then never mutated.

**Why:** This is the guarantee that "saved RFQs must not silently change when base prices or rates change later." The `rfqStore.findById()` reads from the stored document, never from the live catalog.

### 7. Rates in a separate JSON file

`packages/backend/src/data/rates.json` holds all discount and surcharge rates, isolated from business logic.

**Why:** A mid-year rate change is a one-line file edit — not a code change — and requires no redeployment in a system with hot-reload configuration. Existing RFQs are unaffected because their rates are already snapshotted.

---

## Trade-offs

| Decision | Chosen | Traded away |
|---|---|---|
| Storage | In-memory `Map` | Data persistence across restarts |
| Auth | Department dropdown | Real identity verification |
| Live preview | Debounced POST | Instant client-side feedback |
| PDF export | Browser print-to-PDF | Programmatic PDF generation |
| Testing | Unit tests on pricing engine | Full integration / e2e tests |

---

## Mid-Year Contract Renegotiation

> Existing issued RFQs are **completely unaffected**. All prices (`unitBasePrice`), discount rates (`contractDiscountRate`, `bundleDiscountRate`), and surcharge rates (`surchargeRate`) are **snapshotted into the RFQ document at creation time** and stored as plain values. They are never references to live configuration.
>
> To handle a mid-year renegotiation: update the relevant entry in `rates.json` or `departments.json`. New RFQs generated after this change use the new rate. All previously issued RFQs retain their original snapshotted rates forever.
>
> If a department needs a revised quote under new pricing, they generate a new RFQ. The old one remains a valid historical record for audit purposes.
>
> *In a production system:* add an `amendedById` field pointing to the superseding RFQ, surface both in the UI so a purchasing officer can see the audit trail, and mark the superseded RFQ as `superseded` so it doesn't appear as `active` in dashboards.

---

## Assumptions

- Department login is a dropdown picker (no real authentication required per spec)
- Base prices are in USD; no multi-currency support needed
- A state not in `stateSurcharges` gets a 0% surcharge rather than an error
- Duplicate SKUs in a single `POST /rfqs` request are a validation error (update qty on the existing row instead)
- The contact name on the RFQ is free-text; it does not need to match a stored user record
- In-memory store is acceptable; data is lost on server restart (explicitly allowed by spec)

---

## API Reference

| Method | Path | Description |
|--------|------|-------------|
| `GET`  | `/equipment` | Return full equipment catalog |
| `GET`  | `/departments` | Return all departments |
| `GET`  | `/departments/:id` | Return one department by ID |
| `POST` | `/rfqs` | Create a new RFQ (server computes all pricing) |
| `GET`  | `/rfqs/:id` | Retrieve a saved RFQ (status derived live) |
| `GET`  | `/health` | Health check |

### `POST /rfqs` request body

```json
{
  "departmentId": "dept-001",
  "contactName": "Chief Maria Santos",
  "lineItems": [
    { "sku": "HOSE-300-1.5", "qty": 3 },
    { "sku": "NOZ-FOG-TFT",  "qty": 2 },
    { "sku": "GEAR-COAT-PBI","qty": 5 }
  ]
}
```

### Pricing stack (strict order)

```
① Line subtotal          = Σ (unitBasePrice × qty)
② Contract discount      = lineSubtotal × contractTierDiscountRate
③ Bundle discount        = if (distinct categories ≥ 3): × 0.04
④ Freight & tax surcharge = subtotalAfterAllDiscounts × stateSurchargeRate
⑤ Final total            = subtotalAfterAllDiscounts + surchargeAmount
```

Rounding is applied **at each intermediate step** (2dp) to prevent floating-point accumulation.
