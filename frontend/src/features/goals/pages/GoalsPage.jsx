import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Plus,
  Search,
  Target,
  X,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/features/auth";
import { useI18n } from "@/shared/i18n/i18nContext";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  PageContainer,
  PageHeader,
  SegmentedControl,
  Spinner,
} from "@/shared/components";
import { useUrlFilters } from "@/shared/hooks/useUrlFilters";
import { formatMoney } from "@/shared/lib/formatMoney";
import { formatPlural } from "@/shared/lib/formatPlural";
import CancelGoalModal from "../components/CancelGoalModal";
import GoalCard from "../components/GoalCard";
import GoalContributeModal from "../components/GoalContributeModal";
import GoalDetailModal from "../components/GoalDetailModal";
import GoalFormModal from "../components/GoalFormModal";
import { goalErrorMessage } from "../errorMessages";
import { useGoals } from "../hooks";

const URL_DEFAULTS = {
  status: "all",
};

function parseTimestamp(value) {
  if (!value) return null;
  const ts = Date.parse(value);
  return Number.isFinite(ts) ? ts : null;
}

function compareByTimeDesc(aVal, bVal) {
  const aTs = parseTimestamp(aVal);
  const bTs = parseTimestamp(bVal);
  if (aTs !== null && bTs !== null) return bTs - aTs;
  if (aTs !== null) return -1;
  if (bTs !== null) return 1;
  return 0;
}

function compareActiveGoals(a, b) {
  const aDeadline = parseTimestamp(a.deadline);
  const bDeadline = parseTimestamp(b.deadline);
  if (aDeadline !== null && bDeadline !== null && aDeadline !== bDeadline) {
    return aDeadline - bDeadline;
  }
  if (aDeadline !== null && bDeadline === null) return -1;
  if (aDeadline === null && bDeadline !== null) return 1;
  return compareByTimeDesc(
    a.updated_at || a.created_at,
    b.updated_at || b.created_at
  );
}

function compareAchievedGoals(a, b) {
  const byAchieved = compareByTimeDesc(
    a.achieved_at || a.updated_at || a.created_at,
    b.achieved_at || b.updated_at || b.created_at
  );
  if (byAchieved !== 0) return byAchieved;
  return compareActiveGoals(a, b);
}

function compareCancelledGoals(a, b) {
  const byCancelled = compareByTimeDesc(
    a.cancelled_at || a.updated_at || a.created_at,
    b.cancelled_at || b.updated_at || b.created_at
  );
  if (byCancelled !== 0) return byCancelled;
  return compareActiveGoals(a, b);
}

export default function GoalsPage() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const isEn = lang === "en";
  const currency = user?.default_currency ?? "VND";

  const statusTabs = useMemo(
    () => [
      { value: "all", label: isEn ? "All" : "Tất cả" },
      { value: "active", label: isEn ? "Active" : "Đang tích lũy" },
      { value: "achieved", label: isEn ? "Achieved" : "Đã hoàn thành" },
      { value: "cancelled", label: isEn ? "Cancelled" : "Đã hủy" },
    ],
    [isEn]
  );

  const [filters, setFilters] = useUrlFilters(URL_DEFAULTS);
  const statusFilter = filters.status || "all";

  const [formState, setFormState] = useState(null); // null | { goal: Goal | null }
  const [contributingGoal, setContributingGoal] = useState(null);
  const [detailGoalId, setDetailGoalId] = useState(null);
  const [cancellingGoal, setCancellingGoal] = useState(null);
  const [successBanner, setSuccessBanner] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showCancelled, setShowCancelled] = useState(false);

  const queryParams = useMemo(
    () => ({
      status: statusFilter === "all" ? undefined : statusFilter,
    }),
    [statusFilter]
  );

  const {
    data: goals = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useGoals(queryParams);

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredGoals = useMemo(() => {
    const base = !normalizedSearch
      ? goals
      : goals.filter((g) =>
          String(g.name ?? "").toLowerCase().includes(normalizedSearch)
        );

    if (statusFilter === "active") return base.toSorted(compareActiveGoals);
    if (statusFilter === "achieved") return base.toSorted(compareAchievedGoals);
    if (statusFilter === "cancelled") return base.toSorted(compareCancelledGoals);
    return base;
  }, [goals, normalizedSearch, statusFilter]);

  const groupedGoals = useMemo(() => {
    const active = [];
    const achieved = [];
    const cancelled = [];

    for (let i = 0; i < filteredGoals.length; i += 1) {
      const g = filteredGoals[i];
      if (g.status === "achieved") {
        achieved.push(g);
      } else if (g.status === "cancelled") {
        cancelled.push(g);
      } else {
        active.push(g);
      }
    }

    active.sort(compareActiveGoals);
    achieved.sort(compareAchievedGoals);
    cancelled.sort(compareCancelledGoals);

    return { active, achieved, cancelled };
  }, [filteredGoals]);

  function renderGoalCard(goal, horizontal = false) {
    return (
      <div
        key={goal.id}
        className={
          horizontal
            ? "w-[320px] shrink-0 snap-start sm:w-[360px] xl:w-[385px]"
            : undefined
        }
      >
        <GoalCard
          goal={goal}
          currency={currency}
          onContribute={(g) => {
            setSuccessBanner("");
            setContributingGoal(g);
          }}
          onViewDetail={(g) => setDetailGoalId(g.id)}
          onEdit={(g) => setFormState({ goal: g })}
          onCancel={(g) => setCancellingGoal(g)}
        />
      </div>
    );
  }

  function renderGoalRow(list) {
    return (
      <div className="goal-scroll-row flex snap-x snap-mandatory gap-5 overflow-x-auto pb-3">
        {list.map((goal) => renderGoalCard(goal, true))}
      </div>
    );
  }

  function renderGoalGrid(list) {
    return (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-5">
        {list.map((goal) => renderGoalCard(goal, false))}
      </div>
    );
  }

  return (
    <PageContainer as="section" className="space-y-6">
      <PageHeader
        title={isEn ? "Goals" : "Mục tiêu"}
        subtitle={
          isEn
            ? "Plan long-term savings, track monthly target contributions, and fund from wallets."
            : "Lập kế hoạch tích lũy dài hạn, theo dõi mức cần góp mỗi tháng và trích quỹ từ ví."
        }
        actions={
          <Button
            onClick={() => {
              setSuccessBanner("");
              setFormState({ goal: null });
            }}
          >
            <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
            <span>{isEn ? "New goal" : "Tạo mục tiêu mới"}</span>
          </Button>
        }
        tabs={
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl
              ariaLabel={isEn ? "Filter goal status" : "Lọc trạng thái mục tiêu"}
              size="sm"
              options={statusTabs}
              value={statusFilter}
              onChange={(val) => setFilters({ status: val })}
            />

            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isEn ? "Search by goal name…" : "Tra cứu theo tên mục tiêu…"}
                aria-label={isEn ? "Search by goal name" : "Tra cứu theo tên mục tiêu"}
                className="h-9 w-full rounded-none border border-border bg-surface pl-9 pr-8 text-[13px] text-ink-primary placeholder:text-ink-muted transition-colors focus:border-border-focus focus:bg-shell focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label={isEn ? "Clear search" : "Xóa từ khóa tìm kiếm"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-0.5 text-ink-muted transition-colors hover:bg-brand-100 hover:text-ink-primary"
                >
                  <X className="size-3.5" strokeWidth={2} />
                </button>
              )}
            </div>
          </div>
        }
        meta={
          <span className="rounded-none border border-border bg-brand-50 px-3.5 py-1.5 text-xs text-ink-secondary">
            {isEn ? "Default currency:" : "Tiền tệ mặc định:"}{" "}
            <strong className="font-mono font-semibold text-ink-primary">
              {currency}
            </strong>
          </span>
        }
      />

      {successBanner && (
        <p className="rounded-none border border-income-border border-l-4 border-l-income bg-income-bg px-4 py-3 text-[13px] font-medium text-income">
          {successBanner}
        </p>
      )}

      {isLoading && (
        <Spinner label={isEn ? "Loading goals…" : "Đang tải danh sách mục tiêu…"} />
      )}

      {isError && (
        <ErrorState
          message={goalErrorMessage(error)}
          onRetry={() => refetch()}
        />
      )}

      {!isLoading && !isError && goals.length === 0 && (
        <EmptyState
          text={
            statusFilter === "all"
              ? isEn
                ? "You don't have any savings goals yet."
                : "Bạn chưa có mục tiêu tiết kiệm nào."
              : isEn
                ? "No goals found for this status."
                : "Không có mục tiêu nào ở trạng thái đã chọn."
          }
          action={
            (statusFilter === "all" || statusFilter === "active") && (
              <Button onClick={() => setFormState({ goal: null })}>
                <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                <span>{isEn ? "Create first goal" : "Tạo mục tiêu đầu tiên"}</span>
              </Button>
            )
          }
        />
      )}

      {!isLoading && !isError && goals.length > 0 && filteredGoals.length === 0 && (
        <EmptyState
          text={
            isEn
              ? `No goals matching "${searchQuery.trim()}".`
              : `Không tìm thấy mục tiêu nào khớp với "${searchQuery.trim()}".`
          }
          action={
            <Button variant="secondary" onClick={() => setSearchQuery("")}>
              {isEn ? "Clear search" : "Xóa tìm kiếm"}
            </Button>
          }
        />
      )}

      {!isLoading && !isError && filteredGoals.length > 0 && statusFilter === "all" && (
        <div className="space-y-8">
          {/* Hàng 1: Mục tiêu đang hoàn thành (Đang tích lũy) */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex size-8 items-center justify-center rounded-none border border-brand-border bg-brand-100 text-brand-700"
                  aria-hidden="true"
                >
                  <Target className="size-4" strokeWidth={2} />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-ink-primary">
                    {isEn ? "In Progress (Active)" : "Đang hoàn thành (Đang tích lũy)"}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    {isEn
                      ? "Goals currently being funded"
                      : "Các mục tiêu đang trong quá trình góp quỹ"}
                  </p>
                </div>
              </div>
              <Badge variant="brand">
                {formatPlural(
                  groupedGoals.active.length,
                  { enOne: "goal", enOther: "goals", vi: "mục tiêu" },
                  lang
                )}
              </Badge>
            </div>

            {groupedGoals.active.length > 0 ? (
              renderGoalRow(groupedGoals.active)
            ) : (
              <EmptyState
                icon={<Target className="size-5" strokeWidth={1.75} />}
                text={
                  isEn
                    ? "No active savings goals right now."
                    : "Chưa có mục tiêu nào đang tích lũy."
                }
                action={
                  <Button
                    size="sm"
                    onClick={() => {
                      setSuccessBanner("");
                      setFormState({ goal: null });
                    }}
                  >
                    <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                    <span>{isEn ? "Create goal" : "Tạo mục tiêu mới"}</span>
                  </Button>
                }
              />
            )}
          </div>

          {/* Hàng 2: Mục tiêu đã hoàn thành */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex size-8 items-center justify-center rounded-none border border-income-border bg-income-bg text-income"
                  aria-hidden="true"
                >
                  <CheckCircle2 className="size-4" strokeWidth={2} />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-ink-primary">
                    {isEn ? "Achieved" : "Đã hoàn thành"}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    {isEn
                      ? "Goals that reached 100% of their target"
                      : "Các mục tiêu đã đạt 100% số tiền đề ra"}
                  </p>
                </div>
              </div>
              <Badge variant="income">
                {formatPlural(
                  groupedGoals.achieved.length,
                  { enOne: "goal", enOther: "goals", vi: "mục tiêu" },
                  lang
                )}
              </Badge>
            </div>

            {groupedGoals.achieved.length > 0 ? (
              renderGoalRow(groupedGoals.achieved)
            ) : (
              <p className="rounded-none border border-dashed border-border bg-surface/60 px-4 py-4 text-[13px] text-ink-secondary">
                {isEn ? "No achieved goals yet." : "Chưa có mục tiêu nào đã hoàn thành."}
              </p>
            )}
          </div>

          {/* Hàng 3: Mục tiêu bị hủy (thu gọn mặc định) */}
          {groupedGoals.cancelled.length > 0 && (
            <div className="space-y-3.5 border-t border-border-soft pt-5">
              <button
                type="button"
                onClick={() => setShowCancelled((v) => !v)}
                aria-expanded={showCancelled}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-none border border-border-soft bg-surface px-4 py-3 text-left transition-colors hover:border-border hover:bg-brand-50/40"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex size-7 items-center justify-center rounded-none border border-border-soft bg-surface-subtle text-ink-muted"
                    aria-hidden="true"
                  >
                    <XCircle className="size-4" strokeWidth={2} />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold text-ink-secondary">
                      {isEn ? "Cancelled goals" : "Mục tiêu đã hủy"}
                    </h2>
                    <p className="text-xs text-ink-muted">
                      {showCancelled
                        ? isEn
                          ? "Click to hide discontinued goals"
                          : "Nhấn để thu gọn các mục tiêu đã ngừng"
                        : isEn
                          ? "Collapsed by default — click to view discontinued goals"
                          : "Thu gọn mặc định — nhấn để xem các mục tiêu đã ngừng"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="neutral">
                    {formatPlural(
                      groupedGoals.cancelled.length,
                      { enOne: "goal", enOther: "goals", vi: "mục tiêu" },
                      lang
                    )}
                  </Badge>
                  {showCancelled ? (
                    <ChevronDown className="size-4 text-ink-muted" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="size-4 text-ink-muted" aria-hidden="true" />
                  )}
                </div>
              </button>

              {showCancelled && renderGoalRow(groupedGoals.cancelled)}
            </div>
          )}
        </div>
      )}

      {!isLoading && !isError && filteredGoals.length > 0 && statusFilter !== "all" && (
        renderGoalGrid(filteredGoals)
      )}

      {formState && (
        <GoalFormModal
          goal={formState.goal}
          currency={currency}
          onClose={() => setFormState(null)}
        />
      )}

      {contributingGoal && (
        <GoalContributeModal
          goal={contributingGoal}
          currency={currency}
          onClose={() => setContributingGoal(null)}
          onContributed={(res) => {
            if (res.goal?.status === "achieved") {
              setSuccessBanner(
                isEn
                  ? `Congratulations! You reached 100% of "${res.goal.name}"!`
                  : `Chúc mừng! Bạn đã hoàn thành 100% mục tiêu "${res.goal.name}"!`
              );
            } else {
              setSuccessBanner(
                isEn
                  ? `Contributed ${formatMoney(res.contribution?.amount, currency)} to "${res.goal?.name}".`
                  : `Đã góp ${formatMoney(res.contribution?.amount, currency)} vào mục tiêu "${res.goal?.name}".`
              );
            }
          }}
        />
      )}

      {detailGoalId && (
        <GoalDetailModal
          goalId={detailGoalId}
          currency={currency}
          onClose={() => setDetailGoalId(null)}
        />
      )}

      {cancellingGoal && (
        <CancelGoalModal
          goal={cancellingGoal}
          currency={currency}
          onClose={() => setCancellingGoal(null)}
        />
      )}
    </PageContainer>
  );
}
