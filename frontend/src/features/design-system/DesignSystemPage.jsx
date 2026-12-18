import { useState } from "react";
import { Check, Eye, EyeOff, Plus, Sparkles, Trash2, TrendingUp } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DateText,
  Drawer,
  EmptyState,
  Input,
  Money,
  PageContainer,
  PageHeader,
  ProgressBar,
  RadialGauge,
  RowActionsMenu,
  SegmentedControl,
  Select,
  SkeletonKpiCard,
  Sparkline,
  ThemeLangControls,
  Tooltip,
} from "@/shared/components";
import { useBalancePrivacy } from "@/shared/context/BalancePrivacyContext";
import { useToast } from "@/shared/context/ToastContext";
import { CATEGORY_PALETTE } from "@/shared/lib/categoryColors";

export default function DesignSystemPage() {
  const { hidden, toggleHidden } = useBalancePrivacy();
  const { pushToast } = useToast();
  const [seg, setSeg] = useState("monthly");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <div className="min-h-screen bg-canvas py-10 px-4 sm:px-8">
      <PageContainer className="space-y-10">
        <PageHeader
          title="FINP Design System"
          subtitle="Calm Wealth, Alive Data — Aurora Ink (Dark) & Warm Paper (Light) visual language and component primitives."
          actions={
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="secondary" size="sm" onClick={toggleHidden}>
                {hidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                <span>{hidden ? "Show balances" : "Hide balances (******)"}</span>
              </Button>
              <ThemeLangControls />
            </div>
          }
        />

        {/* Color & Surface Tokens */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-ink-primary">
            1. Surfaces, Semantics & Category Palette
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {[
              { name: "Canvas", cls: "bg-canvas border-border" },
              { name: "Surface 1", cls: "bg-surface-1 border-border" },
              { name: "Surface 2", cls: "bg-surface-2 border-border" },
              { name: "Surface 3", cls: "bg-surface-3 border-border" },
              { name: "Aurora", cls: "bg-brand-gradient border-transparent text-[#061310]" },
              { name: "Aurora Mesh", cls: "bg-aurora-header border-border text-white" },
            ].map((s) => (
              <div
                key={s.name}
                className={`flex h-20 items-end rounded-[14px] border p-3 text-xs font-semibold ${s.cls}`}
              >
                {s.name}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {CATEGORY_PALETTE.map((c) => (
              <span
                key={c.key}
                style={{ backgroundColor: c.bg, borderColor: c.border, color: c.hex }}
                className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold"
              >
                <span className="size-2 rounded-full" style={{ backgroundColor: c.hex }} />
                {c.key}
              </span>
            ))}
          </div>
        </section>

        {/* Typography & Money */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-ink-primary">
            2. Typography, Money & DateText
          </h2>
          <Card className="space-y-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                Net Worth Display (Be Vietnam Pro + Tabular Money)
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-4">
                <Money
                  value={1248560000}
                  currency="VND"
                  animate
                  className="text-4xl font-bold tracking-tight text-ink-primary sm:text-5xl"
                />
                <Money
                  value={18450000}
                  currency="VND"
                  showSign
                  signedColor
                  className="text-lg font-semibold"
                />
                <Money
                  value={-4250000}
                  currency="VND"
                  showSign
                  signedColor
                  className="text-lg font-semibold"
                />
              </div>
              <p className="mt-2 text-xs text-ink-muted">
                Updated: <DateText value={new Date().toISOString()} variant="datetime" />
              </p>
            </div>
          </Card>
        </section>

        {/* Buttons, Badges, Controls */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-ink-primary">
            3. Buttons, Badges, Progress & Interactive Primitives
          </h2>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card className="space-y-4">
              <div className="flex flex-wrap gap-2.5">
                <Button variant="primary">
                  <Plus className="size-4" />
                  Primary Aurora
                </Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="danger">Danger</Button>
                <Button variant="primary" loading>
                  Loading
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="income" icon={<Check />}>On track</Badge>
                <Badge variant="expense" icon={<TrendingUp />}>Overspend</Badge>
                <Badge variant="warning">Near limit</Badge>
                <Badge variant="brand" icon={<Sparkles />}>Aurora</Badge>
                <Badge variant="neutral">Not configured</Badge>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <SegmentedControl
                  value={seg}
                  onChange={setSeg}
                  options={[
                    { value: "monthly", label: "Monthly" },
                    { value: "quarterly", label: "Quarterly", count: 4 },
                    { value: "yearly", label: "Yearly", muted: true },
                  ]}
                />
                <Tooltip content="Compact actions menu">
                  <RowActionsMenu
                    items={[
                      { key: "toast", label: "Trigger Undo Toast", onClick: () => pushToast({ message: "Transaction deleted", variant: "warning", undoLabel: "Undo", onUndo: () => pushToast({ message: "Restored!", variant: "success" }) }) },
                      { key: "drawer", label: "Open Drawer", onClick: () => setDrawerOpen(true) },
                      { key: "delete", label: "Delete Item", icon: Trash2, danger: true, onClick: () => setConfirmOpen(true) },
                    ]}
                  />
                </Tooltip>
              </div>
            </Card>

            <Card className="space-y-5">
              <div className="space-y-2">
                <div className="flex justify-between text-xs text-ink-secondary">
                  <span>Budget pace bar (68% used · pace marker at 55%)</span>
                  <span className="font-mono">68%</span>
                </div>
                <ProgressBar value={68} status="warning" paceMarker={55} paceLabel="Expected spend by today: 55%" />
              </div>
              <div className="flex flex-wrap items-center gap-6">
                <RadialGauge value={74} label="used" status="brand" size={96} />
                <RadialGauge value={100} label="done" status="income" size={96} />
                <Sparkline data={[12, 18, 15, 24, 29, 26, 35, 42]} tone="aurora" width={140} height={44} />
              </div>
            </Card>
          </div>
        </section>

        {/* Form & Feedback */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <Input label="Budget Name" placeholder="Monthly Essentials" hint="Used across reports and notifications." />
            <Select label="Currency" defaultValue="VND">
              <option value="VND">VND — Vietnamese Dong</option>
              <option value="USD">USD — US Dollar</option>
            </Select>
          </Card>
          <div className="space-y-4">
            <SkeletonKpiCard />
            <EmptyState
              text="No active items yet"
              description="Create your first entry to start tracking live cashflow."
              action={
                <Button size="sm" onClick={() => setDrawerOpen(true)}>
                  Open Slide-over Drawer
                </Button>
              }
            />
          </div>
        </section>

        <Drawer
          open={drawerOpen}
          title="Slide-over Drawer"
          subtitle="Glassmorphism elevation for contextual details without leaving the page."
          onClose={() => setDrawerOpen(false)}
        >
          <p className="text-sm text-ink-secondary">
            Used for Account details, Transaction inspector, and Mobile quick-add sheets.
          </p>
        </Drawer>

        {confirmOpen && (
          <ConfirmDialog
            title="Delete demo item?"
            description="This illustrates the destructive confirmation guard."
            consequence="Deleted records cannot be recovered after the undo window expires."
            confirmText="DELETE"
            confirmLabel="Delete permanently"
            onConfirm={() => {
              setConfirmOpen(false);
              pushToast({
                message: "Item deleted",
                variant: "warning",
                undoLabel: "Undo",
                onUndo: () => pushToast({ message: "Action undone", variant: "success" }),
              });
            }}
            onClose={() => setConfirmOpen(false)}
          />
        )}
      </PageContainer>
    </div>
  );
}
