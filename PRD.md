# Product Requirements Document

## 1. Product Overview

**Product Name**

SuryaGrid (working name)

**Goal**

Provide a simple mobile app for village solar grid management to:

- Manage families connected to the solar grid
- Record solar ON/OFF timings
- Track electricity usage per family
- Record payments
- Provide simple reporting

The app is designed for low-tech users in villages and should remain simple, fast, and reliable in unstable connectivity conditions.

## 2. Target Users

**Primary User**

- Village solar operator / manager

**Secondary Users**

- Village committee members monitoring usage

## 3. Platforms

**Primary Platform**

- Android via PWA

**Secondary Platform**

- Browser access

## 4. Core Requirements

### Must-Have Features

| Feature | Description |
| --- | --- |
| Family Management | Add, edit, and remove families |
| Solar Timing | Log solar ON/OFF times |
| Usage Tracking | Assign usage hours per family |
| Payments | Record payments |
| Reports | Daily and monthly usage summary |
| Offline Mode | Works without internet |
| Sync | Sync data when internet returns |
| Multi-device | All devices share central data |
| Language | English + Hindi |

## 5. Architecture

```text
Mobile App (PWA)
        |
Service Worker
        |
Offline Store (IndexedDB)
        |
Sync Queue
        |
REST API
        |
Cloud Database
(Postgres / Supabase / Firebase)
```

## 6. Data Models

### Family

```ts
type Family = {
  id: string;
  headName: string;
  phoneNumber?: string;
  houseNumber?: string;
  connectionType: "BASIC" | "PREMIUM";
  active: boolean;
  createdAt: string;
};
```

### Solar Session

```ts
type SolarSession = {
  id: string;
  startTime: string;
  endTime?: string;
  operatorId: string;
  createdAt: string;
};
```

### Usage Record

```ts
type Usage = {
  id: string;
  familyId: string;
  solarSessionId: string;
  unitsConsumed: number;
  hoursUsed: number;
  createdAt: string;
};
```

### Payment

```ts
type Payment = {
  id: string;
  familyId: string;
  amount: number;
  method: "CASH" | "UPI";
  notes?: string;
  createdAt: string;
};
```

### Sync Queue (Offline)

```ts
type SyncQueue = {
  id: string;
  actionType: "CREATE" | "UPDATE" | "DELETE";
  entityType: "FAMILY" | "PAYMENT" | "USAGE";
  payload: Record<string, unknown>;
  status: "PENDING" | "SYNCED";
};
```

## 7. Offline Architecture

### Local Storage

Use:

- IndexedDB

Recommended libraries:

- Dexie.js
- PouchDB

### Sync Flow

1. User creates data offline
2. Data is stored locally
3. Entry is added to `SyncQueue`
4. Internet connectivity is detected
5. Background sync pushes changes

## 8. Screens

**Total screens:** 12

## 9. App Navigation

```text
Login
   |
Dashboard
   |
---------------------------------
| Families | Solar | Usage | Payments |
---------------------------------
```

## 10. Screen Specifications

### Screen 1 — Login

**Purpose**

Secure admin access

**Fields**

- Phone number
- Password

**Buttons**

- Login
- Forgot password

**States**

- loading
- error
- success

### Screen 2 — Dashboard

**Displays**

- Total families
- Solar status
- Today's usage
- Today's payments

**Widgets**

- Solar ON/OFF toggle
- Recent activity
- Quick add buttons

### Screen 3 — Family List

**Displays**

- List of families
- Search
- Filter

**Item Card**

- Family name
- House number
- Last payment
- Outstanding amount

**Buttons**

- Add family
- Edit
- View details

### Screen 4 — Add Family

**Fields**

- Head name
- Phone number
- House number
- Connection type

**Validation**

- `headName` required
- `houseNumber` unique

### Screen 5 — Family Detail

**Shows**

- Usage history
- Payment history
- Total balance

**Actions**

- Add payment
- Add usage
- Edit family

### Screen 6 — Solar Control

**Purpose**

Log solar ON/OFF

**Buttons**

- Start Solar
- Stop Solar

**Displays**

- Current session duration

### Screen 7 — Usage Entry

**Fields**

- Select family
- Enter hours used
- Enter units
- Session auto-selected

### Screen 8 — Payment Entry

**Fields**

- Family
- Amount
- Payment method
- Notes

### Screen 9 — Payments List

**Filters**

- Date
- Family

**Display**

- Amount
- Date
- Method

### Screen 10 — Usage History

**Shows**

- Family usage records
- Units consumed
- Hours used

### Screen 11 — Reports

**Reports**

- Daily report
- Monthly report
- Outstanding balances

**Charts**

- Usage chart
- Payments chart

### Screen 12 — Settings

**Options**

- Language
- Sync status
- Backup
- Logout

## 11. API Design

### Auth APIs

**POST** `/auth/login`

```json
{
  "phoneNumber": "string",
  "password": "string"
}
```

### Families

**GET** `/families`

**POST** `/families`

```json
{
  "headName": "string",
  "houseNumber": "string",
  "phoneNumber": "string",
  "connectionType": "string"
}
```

**PATCH** `/families/:id`

**DELETE** `/families/:id`

### Solar Sessions

**POST** `/solar/start`

**POST** `/solar/stop`

**GET** `/solar/sessions`

### Usage

**POST** `/usage`

```json
{
  "familyId": "string",
  "hoursUsed": 0,
  "unitsConsumed": 0,
  "solarSessionId": "string"
}
```

### Payments

**POST** `/payments`

```json
{
  "familyId": "string",
  "amount": 0,
  "method": "string"
}
```

**GET** `/payments`

### Reports

**GET** `/reports/daily`

**GET** `/reports/monthly`

**GET** `/reports/outstanding`

## 12. State Management

**Recommended**

- React Query
- Zustand

**State Categories**

- `authState`
- `familyState`
- `usageState`
- `paymentState`
- `solarState`
- `syncState`

## 13. Type Safety

Use TypeScript.

Example:

```ts
type Family = {
  id: string;
  headName: string;
  phoneNumber?: string;
  houseNumber: string;
  connectionType: "BASIC" | "PREMIUM";
};
```

## 14. Validation

Use Zod.

Example:

```ts
const FamilySchema = z.object({
  headName: z.string().min(2),
  houseNumber: z.string(),
  phoneNumber: z.string().optional(),
});
```

## 15. Sync Strategy

Conflict resolution options:

- Server wins
- Latest timestamp wins

## 16. Internationalization

Use `i18next`.

Example:

```json
{
  "add_family": {
    "en": "Add Family",
    "hi": "परिवार जोड़ें"
  }
}
```

## 17. PWA Configuration

Required:

- `manifest.json`
- `service-worker.js`
- offline caching
- background sync

## 18. Security

Features:

- JWT auth
- HTTPS only
- Role-based access

## 19. Performance Requirements

- App size under 2 MB
- Works on low-end Android devices
- Offline operations complete in under 50 ms
