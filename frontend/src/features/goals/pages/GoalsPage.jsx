import { useMemo, useState } from "react";
import { useAuth } from "@/features/auth";
import { Button, EmptyState, ErrorState, Spinner } from "@/shared/components";
import { useUrlFilters } from "@/shared/hooks/useUrlFilters";
import { formatMoney } from "@/shared/lib/formatMoney";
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

const STATUS_TABS = [
  { value: "all", label: "Tất cả" },
  { value: "active", label: "Đang tích lũy" },
  { value: "achieved", label: "Đã hoàn thành" },
  { value: "cancelled", label: "Đã hủy" },
];

export default function GoalsPage() {
  const { user } = useAuth();
  const currency = user?.default_currency ?? "VND";

  const [filters, setFilters] = useUrlFilters(URL_DEFAULTS);
  const statusFilter = filters.status || "all";

  const [formState, setFormState] = useState(null); // null | { goal: Goal | null }
  const [contributingGoal, setContributingGoal] = useState(null);
  const [detailGoalId, setDetailGoalId] = useState(null);
  const [cancellingGoal, setCancellingGoal] = useState(null);
  const [successBanner, setSuccessBanner] = useState("");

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

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-ink-primary">
            Mục tiêu tiết kiệm
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Lập kế hoạch tích lũy dài hạn, theo dõi mức cần góp hàng tháng và trích quỹ
            nguyên tử từ ví cá nhân.
          </p>
        </div>

        <Button
          onClick={() => {
            setSuccessBanner("");
            setFormState({ goal: null });
          }}
        >
          + Tạo mục tiêu mới
        </Button>
      </header>

      {successBanner && (
        <p className="rounded-lg border border-income-border bg-income-soft px-3.5 py-2.5 text-xs font-medium text-income">
          {successBanner}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setFilters({ status: tab.value })}
              className={[
                "inline-flex h-7 cursor-pointer items-center rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                statusFilter === tab.value
                  ? "bg-brand-soft text-brand"
                  : "text-ink-secondary hover:bg-surface-hover hover:text-ink-primary",
              ].join(" ")}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <p className="text-xs text-ink-muted">
          Đơn vị tính theo tiền tệ mặc định: <strong>{currency}</strong>
        </p>
      </div>

      {isLoading && <Spinner label="Đang tải danh sách mục tiêu..." />}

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
              ? "Bạn chưa có mục tiêu tiết kiệm nào."
              : "Không có mục tiêu nào ở trạng thái đã chọn."
          }
          action={
            (statusFilter === "all" || statusFilter === "active") && (
              <Button onClick={() => setFormState({ goal: null })}>
                Tạo mục tiêu đầu tiên
              </Button>
            )
          }
        />
      )}

      {!isLoading && !isError && goals.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {goals.map((goal) => (
            <GoalCard
              key={goal.id}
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
          ))}
        </div>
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
                `Chúc mừng! Bạn đã hoàn thành 100% mục tiêu "${res.goal.name}"!`
              );
            } else {
              setSuccessBanner(
                `Đã góp ${formatMoney(res.contribution?.amount, currency)} vào mục tiêu "${res.goal?.name}".`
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
    </section>
  );
}
