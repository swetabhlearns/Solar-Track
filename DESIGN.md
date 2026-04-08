# Design Specification

## Product

Mobile-first Android PWA for managing a village solar grid system.

## 1. Design Goals

The interface should feel:

- Clean and minimal
- Easy to understand for rural and low-literacy users
- Touch friendly on low-end Android devices
- High contrast and readable in sunlight
- Familiar to users who are comfortable with simple Android apps

The UI should prioritize:

- Large tap targets
- Short labels
- Strong visual hierarchy
- Clear success and error states
- Reduced cognitive load

## 2. Design Language

### Visual Direction

- Material-inspired, simplified for field use
- Soft rounded cards
- Light shadows
- Spacious layouts
- Minimal decorative elements
- Strong icon support for quick recognition

### Layout Principles

- Single-column mobile layout
- Full-width cards and form controls
- Sticky top app bar
- Persistent bottom navigation
- Floating primary action button when a page needs a main action

### Accessibility Principles

- Minimum touch target: `48px`
- Large buttons and inputs
- High contrast text and controls
- Avoid dense tables on mobile unless simplified into cards
- Always pair icons with text labels
- Prefer plain-language labels in both English and Hindi

## 3. Typography

**Primary Font:** `Figtree`

### Type Scale

- App title: `32 / 36`, weight `700`
- Screen title: `24 / 30`, weight `700`
- Section title: `18 / 24`, weight `600`
- Body: `16 / 24`, weight `400`
- Secondary text: `14 / 20`, weight `400`
- Caption: `12 / 16`, weight `500`
- Button label: `16 / 20`, weight `600`

### Typography Rules

- Use sentence case
- Keep labels short
- Use Hindi text with generous line-height
- Avoid long paragraphs on-screen

## 4. Color System

### Core Palette

- Primary: `#F59E0B` (Solar Yellow)
- Secondary: `#1E293B` (Dark Blue)
- Background: `#F8FAFC`
- Accent: `#10B981` (Green success)
- Error: `#EF4444`

### Supporting Neutrals

- Surface: `#FFFFFF`
- Border: `#E2E8F0`
- Muted text: `#64748B`
- Strong text: `#0F172A`

### Usage Rules

- Use Solar Yellow for main CTAs and active highlights
- Use Dark Blue for headers, icons, and structural emphasis
- Use Green for sync success, completed payments, or solar active state
- Use Red only for destructive or error actions
- Keep backgrounds very light for readability

## 5. Spacing, Radius, and Elevation

### Spacing Scale

- `4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`

### Radius

- Input fields: `16px`
- Cards: `20px`
- Buttons: `16px`
- FAB / floating action: `999px` or pill style

### Shadows

- Card shadow: soft, low elevation
- Floating action shadow: medium elevation for visibility
- Avoid heavy shadows or glassy effects

## 6. Iconography

Use simple, recognizable Material-style outlined or rounded icons.

### Required Icons

- Families: `groups`
- Solar: `solar_power`
- Payments: `payments` or `currency_rupee`
- Usage: `bolt`
- Reports: `bar_chart`
- Settings: `settings`

### Icon Rules

- Always pair icon with a label
- Use filled or accent color for active states
- Keep icon size between `20px` and `24px`

## 7. Navigation

### App Structure

- Top app bar with screen title and optional language or sync indicator
- Bottom navigation with 5 key sections

### Bottom Navigation Items

- Home / Dashboard
- Families
- Solar
- Usage
- Payments

If Reports and Settings are not shown in the main bottom nav, place them in secondary navigation from the dashboard or overflow area.

### Navigation Style

- Fixed bottom bar
- Icon + label
- Strong active state color
- Easy thumb reach

## 8. Shared Components

### Buttons

Use three button levels:

- Primary button: Solar Yellow background, dark text
- Secondary button: white background, dark border
- Destructive button: red outline or red fill

Button rules:

- Height: `52px` minimum
- Full-width for key tasks
- Clear labels like `Add family`, `Log ON`, `Save payment`

### Cards

Cards should be used for:

- Family summaries
- Payment history rows
- Usage summaries
- Report tiles
- Solar status summaries

Card style:

- White background
- Rounded corners
- Soft shadow
- Strong heading
- Optional status chip

### Form Inputs

Use large mobile-friendly controls:

- Text input
- Number input
- Select dropdown
- Date picker
- Time picker
- Toggle or segmented controls where appropriate

Input style:

- Large height
- Clear border
- Label always visible
- Error state with red outline and helper text

### Tables

On mobile, replace most tables with stacked cards.

Use real tables only when:

- Comparing daily or monthly reports
- Showing structured summaries

For tables:

- Sticky header if possible
- Large cell padding
- Alternate row separation via borders, not strong striping

### Charts

Charts must remain simple:

- Bar chart for usage
- Line chart for trend over time
- Donut or summary ring only if clearly understandable

Rules:

- Avoid clutter
- Use large labels
- Provide text summaries under charts

### Toggles

Use for:

- Solar ON/OFF control
- Language switch if presented as a quick toggle

Toggle rules:

- Large size
- Clear active color
- Always include text state

### Status Indicators

Use chips, badges, or pills for:

- Solar active / inactive
- Payment paid / pending
- Sync online / offline / syncing
- Family active / inactive

Color mapping:

- Active / success: green
- Warning / pending: yellow
- Error / failed: red
- Neutral / inactive: slate

## 9. Bilingual Support

The design must support:

- English
- Hindi

### Localization Rules

- Keep labels short enough for Hindi expansion
- Avoid fixed narrow button widths
- Test all screens with Hindi text
- Maintain Figtree as the primary font unless Hindi rendering needs a fallback

### Recommended UX

- Language selector in Settings
- Optional quick language toggle in top bar
- Do not mix languages on the same screen unless intentional

## 10. Screen Designs

### Screen 1 — Login

**Purpose**

Secure admin access.

**Layout**

- Centered logo or solar icon
- App title
- Phone number input
- Password input
- Primary `Login` button
- Secondary `Forgot password` text button

**Visual Notes**

- Calm and simple
- Minimal distractions
- Strong contrast between input fields and background

### Screen 2 — Dashboard

**Purpose**

Provide a quick summary and entry point to main tasks.

**Layout**

- Top app bar with app title and sync status
- Four summary cards:
  - Total families
  - Solar status
  - Today’s usage
  - Today’s payments
- Quick action area:
  - Log solar ON/OFF
  - Add usage
  - Add payment
- Recent activity list

**Visual Notes**

- Use large cards
- Keep data easy to scan
- Dashboard should not feel overloaded

### Screen 3 — Families List

**Purpose**

Browse and manage families.

**Layout**

- Search field at top
- Filter chips if needed
- Scrollable family cards
- Floating `Add family` button

**Family Card**

- Head name
- House number
- Connection type
- Last payment
- Outstanding amount
- Quick actions: `View`, `Edit`

### Screen 4 — Add Family Form

**Purpose**

Create a new family record.

**Layout**

- Form screen with:
  - Head name
  - Phone number
  - House number
  - Connection type
- Sticky bottom action bar with `Cancel` and `Save`

**Validation UI**

- Show inline helper text
- Highlight required errors clearly

### Screen 5 — Family Detail Page

**Purpose**

View all details for a single family.

**Layout**

- Family summary card at top
- Balance card
- Usage history section
- Payment history section
- Quick actions:
  - Add payment
  - Add usage
  - Edit family

### Screen 6 — Solar ON/OFF Control Screen

**Purpose**

Log solar operations quickly.

**Layout**

- Current solar status card
- Session duration card
- Two large action buttons:
  - `Start Solar`
  - `Stop Solar`
- Recent solar events list below

**Visual Notes**

- This screen should be one of the easiest in the app
- ON button can use green accent
- OFF button can use dark blue or outlined style

### Screen 7 — Usage Entry Screen

**Purpose**

Record family electricity usage.

**Layout**

- Family selector
- Session selector or auto-selected current session
- Hours used input
- Units consumed input
- Save action in sticky footer

### Screen 8 — Payments Entry Screen

**Purpose**

Record a payment.

**Layout**

- Family selector
- Amount input
- Payment method selector
- Notes field
- Save action in sticky footer

**Payment Method UI**

- Segmented selection for `Cash` and `UPI`

### Screen 9 — Payments History

**Purpose**

Review recorded payments.

**Layout**

- Date filter
- Family filter
- Payment cards or simplified list rows

**Each Item Shows**

- Family name
- Amount
- Date
- Method
- Notes if available

### Screen 10 — Usage History

**Purpose**

Review electricity usage records.

**Layout**

- Month filter
- Family filter
- Usage cards or list rows

**Each Item Shows**

- Family name
- Units consumed
- Hours used
- Linked solar session
- Date

### Screen 11 — Reports Dashboard

**Purpose**

Provide simple daily and monthly reporting.

**Layout**

- Report filter tabs: `Daily`, `Monthly`, `Outstanding`
- Summary cards
- One or two simple charts
- Table or card list for detailed values

**Charts**

- Usage trend
- Payment trend

**Visual Notes**

- Charts must support quick reading
- Always include plain-language summaries under charts

### Screen 12 — Settings Screen

**Purpose**

Manage preferences and system status.

**Layout**

- Language setting
- Sync status card
- Backup option
- Logout action

**Settings Item Style**

- Large tappable rows
- Left icon, title, optional status or chevron

## 11. Screen-by-Screen Interaction Notes

### Floating Actions

Use floating primary actions on screens where users must frequently add data:

- Families list: `Add family`
- Usage history: `Add usage`
- Payments history: `Add payment`
- Solar screen: `Log ON` and `Log OFF`

### Sticky Actions

Use sticky bottom bars on forms for:

- Save
- Cancel

This is especially important on low-height Android devices.

## 12. States

Every screen should support these states where applicable:

- Loading
- Empty
- Error
- Success
- Offline
- Syncing

### Empty State Pattern

- Friendly icon
- Short explanation
- Primary next-step button

## 13. Motion and Feedback

Keep motion minimal and purposeful:

- Soft screen transitions
- Button press feedback
- Success toast/snackbar
- Sync status transitions

Avoid:

- Fancy animation
- Large parallax effects
- Motion that may confuse low-tech users

## 14. PWA Design Considerations

- Respect Android safe areas
- Keep the app usable in standalone mode
- Support offline screen loading
- Show sync state clearly when internet is unavailable
- Use app-style top and bottom bars rather than web-like chrome

## 15. Implementation Notes

### Recommended Frontend Stack

- React
- Material UI
- i18next
- IndexedDB

### Styling Guidance

- Use theme tokens for all color values
- Keep card and button patterns consistent
- Prefer reusable components for:
  - Screen headers
  - Summary cards
  - Status chips
  - Floating action buttons
  - Form footers

## 16. Summary

This design should feel like a simple, trustworthy field app:

- Fast to learn
- Easy to tap
- Readable in bright environments
- Friendly for English and Hindi users
- Focused on operational clarity rather than visual complexity
