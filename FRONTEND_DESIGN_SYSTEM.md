# KIET CampusFlow — Frontend Design System

**Product:** KIET CampusFlow — Unified Campus Service Management Platform  
**Tagline:** *Discover. Prepare. Access. Track.*  
**Institution:** KIET Deemed to be University, Ghaziabad

---

## 1. Brand Colour System

Built directly around the official KIET University logo palette:

| Token | Light Mode | Dark Mode | Role |
| --- | --- | --- | --- |
| `--kiet-navy` | `#02324D` | `#02324D` | Structural authority, sidebar, primary dark headers |
| `--kiet-navy-deep` | `#002840` | `#002840` | Hero / dark surface depth |
| `--kiet-orange` | `#F36621` | `#F36621` | Primary CTA buttons, active pill, focused accents |
| `--kiet-orange-hover` | `#DC5414` | `#FF7838` | Interactive hover elevation |
| `--bg-primary` | `#F5F7FA` | `#071421` | Main application canvas |
| `--surface-card` | `#FFFFFF` | `#0E2235` | Solid data cards, tables, forms |
| `--text-primary` | `#172033` | `#F1F5F9` | Primary headings and body text |
| `--text-secondary` | `#64748B` | `#94A3B8` | Supporting labels, captions, table metadata |
| `--border-color` | `#E5EAF0` | `#1E364D` | Hairline dividers and card outlines |

### Semantic Status Tokens
- **Success:** `--status-success` (`#059669` light / `#34D399` dark)
- **Warning:** `--status-warning` (`#D97706` light / `#FBBF24` dark)
- **Danger:** `--status-danger` (`#DC2626` light / `#F87171` dark)
- **Info:** `--status-info` (`#0284C7` light / `#38BDF8` dark)
- Used consistently for Queue statuses, SupportRequest statuses (`open`, `in-progress`, `visit-required`, `resolved`, `closed`), Document Verification (`pending`, `verified`, `rejected`), and Live Service Availability (`available`, `busy`, `limited-capacity`, `temporarily-unavailable`, `closed`, `not-updated`).

---

## 2. Theme Architecture (Light & Dark)

- **Zero-Flash Initialisation:** Inline pre-paint script in `frontend/index.html` reads `localStorage.getItem("theme")` and falls back to `window.matchMedia("(prefers-color-scheme: dark)")` on first visit before React mounts.
- **OS Theme Sync:** `initSystemThemeSync()` in `frontend/src/lib/theme.js` follows system theme changes whenever the user hasn't saved an explicit preference.
- **Chart Theming:** Recharts `<Tooltip>` uses CSS token variables (`--chart-tooltip-bg`, `--chart-tooltip-text`, `--border-color`) and `.recharts-cartesian-grid` uses `--chart-grid`.

---

## 3. Selective Glassmorphism Guidelines

Defined in `frontend/src/index.css` and exposed via `<GlassCard />` (`frontend/src/components/ui/GlassCard.jsx`):

- `.cf-glass`: Translucent surface (`--glass-bg`), `backdrop-filter: blur(14px) saturate(160%)`, fine semi-transparent border (`--glass-border`), and top specular highlight (`--glass-highlight`).
- `.cf-glass-strong`: Higher-opacity frosted panel for floating overlays: Modals, Command Palette (`Ctrl+K`), Authentication cards, Guest Join card, Toasts, and AI Campus Assistant dialog.
- `.cf-glass-navy`: Deep navy translucent surface for hero product preview and the floating `DEMO ENVIRONMENT — SAMPLE DATA` pill.
- **Graceful Fallback:** `@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))` falls back cleanly to solid `--surface-card` / `#02324D`.
- **Restraint Rule:** Dense data tables, form inputs, and long text panels remain solid `--surface-card` for maximum readability and GPU efficiency.

---

## 4. Typography System

- **Display / Headings:** `Plus Jakarta Sans` (`--font-display`, tight `-0.02em` letter spacing).
- **Body / Interface / Tables:** `Inter` (`--font-sans`, `1.55` line height).
- **Numeric KPIs & Reference IDs:** `tabular-nums` / `font-mono` (`CF-2026-000001`, `#D003`, live wait timers).

---

## 5. Rich Motion System (`frontend/src/lib/motion.js`)

Wrapped globally in `<MotionConfig reducedMotion="user">` in `frontend/src/App.jsx` plus CSS `@media (prefers-reduced-motion: reduce)` safeguard:
- **Easing:** `EASE_STANDARD = [0.22, 1, 0.36, 1]`, `EASE_EMPHASIS = [0.16, 1, 0.3, 1]`, `SPRING_SNAPPY`.
- **Presets:** `fadeIn`, `fadeUp`, `fadeDown`, `scaleIn`, `slideInRight`, `slideInLeft`, `pageTransition`, `tabTransition`, `staggerContainer`, `staggerItem`, `modalBackdrop`, `modalPanel`, `messageEntrance`, `cardHover`, `buttonTap`.
- **Ambient Motion:** `.cf-orb` soft background drift strictly behind hero content (`pointer-events-none`, `aria-hidden="true"`).

---

## 6. Shared Component Library (`frontend/src/components/ui/`)

| Component | Purpose |
| --- | --- |
| `Button`, `IconButton` | Tactile actions with loading spinner, `active:scale-[0.985]`, and accessible focus rings |
| `Card`, `CardHeader`, `StatCard`, `GlassCard` | Standard data cards, KPI cards with `AnimatedCounter` & `hint`/`subtext`, and selective glass panels |
| `Badge` | Semantic status pills with optional live pulsing dot |
| `Modal`, `ConfirmDialog` | Glassmorphic dialogs with Escape-key dismiss and ARIA `dialog` semantics |
| `CommandPalette` | `Ctrl+K` / `Cmd+K` keyboard-navigable role-scoped workspace switcher |
| `AnimatedCounter` | Smooth `requestAnimationFrame` counter respecting `prefers-reduced-motion` |
| `ProgressIndicator` | Animated ARIA `progressbar` (queue progress, document readiness) |
| `SearchBar`, `Avatar` | Standardized clearable search input and user initial badge |
| `Skeleton`, `CardSkeleton`, `TableSkeleton`, `PageLoader` | Shimmer loading placeholders preventing blank screens |
| `EmptyState`, `ErrorState`, `PageHeader` | Consistent empty, recoverable error, and page-header layouts |

---

## 7. Responsive Breakpoints & Accessibility

- **Breakpoints:** Mobile (`360px`–`639px`), Tablet (`768px`), Laptop (`1280px`), Desktop (`1440px+`), with `overflow-x: clip`, mobile slide-out sidebar drawer, responsive table wrappers, and full-width mobile chatbot dialog.
- **Accessibility:** Semantic landmarks (`main`, `nav`, `aside`, `header`, `footer`), visible `#F36621` `:focus-visible` outlines, `aria-live="polite"` on AI Assistant messages, `role="dialog"` / `aria-modal="true"` on modals/drawers, and text labels paired with every colour status indicator.
