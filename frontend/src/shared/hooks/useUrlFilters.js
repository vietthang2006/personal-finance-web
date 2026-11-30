import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Quản lý trạng thái bộ lọc đồng bộ trên URL query string (?status=active&page=1...).
 * Bỏ qua các giá trị rỗng / trùng giá trị mặc định để URL luôn gọn sạch.
 */
export function useUrlFilters(defaults = {}) {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(() => {
    const result = { ...defaults };
    for (const key of Object.keys(defaults)) {
      const raw = searchParams.get(key);
      if (raw !== null) {
        result[key] = raw;
      }
    }
    return result;
  }, [searchParams, defaults]);

  const setFilters = useCallback(
    (updater, { replace = true } = {}) => {
      setSearchParams(
        (prev) => {
          const current = { ...defaults };
          for (const key of Object.keys(defaults)) {
            const raw = prev.get(key);
            if (raw !== null) current[key] = raw;
          }

          const patch =
            typeof updater === "function" ? updater(current) : updater;
          const merged = { ...current, ...patch };

          const next = new URLSearchParams(prev);
          for (const key of Object.keys(defaults)) {
            const val = merged[key];
            const defVal = defaults[key];
            if (
              val === undefined ||
              val === null ||
              val === "" ||
              String(val) === String(defVal)
            ) {
              next.delete(key);
            } else {
              next.set(key, String(val));
            }
          }
          return next;
        },
        { replace }
      );
    },
    [defaults, setSearchParams]
  );

  const resetFilters = useCallback(
    (preserveKeys = []) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const key of Object.keys(defaults)) {
            if (!preserveKeys.includes(key)) {
              next.delete(key);
            }
          }
          return next;
        },
        { replace: true }
      );
    },
    [defaults, setSearchParams]
  );

  return [filters, setFilters, resetFilters];
}
