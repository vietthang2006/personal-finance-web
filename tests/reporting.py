from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timezone
import json
from pathlib import Path
import subprocess
from typing import Any

import pytest
from sqlalchemy.engine import make_url

ROOT_DIR = Path(__file__).resolve().parents[1]
RESULT_DIR = ROOT_DIR / "tests" / "result"

PYRAMID_MARKERS = ("unit", "integration", "system", "acceptance")
M4_MARKERS = (
    "backend",
    "frontend",
    "requires_db",
    "authz",
    "rollback",
    "concurrency",
    "e2e",
    "uat",
    "frontend_gap",
)
PENTEST_MARKERS = tuple(f"pentest_{i:02d}" for i in range(1, 19))
OWASP_MARKERS = tuple(f"owasp_a{i:02d}" for i in range(1, 11))
ALL_TRACKED_MARKERS = PYRAMID_MARKERS + M4_MARKERS + PENTEST_MARKERS + OWASP_MARKERS

SCOPE_LABELS: tuple[tuple[str, str], ...] = (
    ("tests/unit/backend", "Thư mục `tests/unit/backend/`"),
    ("tests/unit/frontend", "Thư mục `tests/unit/frontend/`"),
    ("tests/integration", "Thư mục `tests/integration/`"),
    ("tests/system", "Thư mục `tests/system/`"),
    ("tests/acceptance", "Thư mục `tests/acceptance/`"),
)

PYRAMID_SECTION_TITLES: tuple[tuple[str, str], ...] = (
    ("unit", "2.1. Unit Tests (Backend & Frontend Contracts)"),
    ("integration", "2.2. Integration Tests trên PostgreSQL (`pfw_test`)"),
    ("system", "2.3. System E2E & Frontend Contract/Build Tests"),
    ("acceptance", "2.4. Acceptance — UAT & 18 Nhóm Pentest"),
)


@dataclass
class TestCaseRecord:
    nodeid: str
    file_path: str
    name: str
    scope: str
    markers: list[str] = field(default_factory=list)
    status: str = "UNKNOWN"
    failed_phase: str | None = None
    setup_duration: float = 0.0
    call_duration: float = 0.0
    teardown_duration: float = 0.0
    started_at: str | None = None
    finished_at: str | None = None
    detail: str = ""
    traceback_excerpt: str = ""

    @property
    def duration(self) -> float:
        return self.setup_duration + self.call_duration + self.teardown_duration


def _normalize_rel_path(raw_path: Path | str) -> str:
    path_obj = Path(raw_path)
    try:
        return path_obj.resolve().relative_to(ROOT_DIR.resolve()).as_posix()
    except ValueError:
        return path_obj.as_posix()


def _detect_scope(rel_path: str) -> str:
    for prefix, _ in SCOPE_LABELS:
        if rel_path.startswith(prefix):
            return prefix
    return "other"


def _format_duration(seconds: float) -> str:
    if seconds < 1.0:
        return f"{seconds * 1000:.0f}ms"
    return f"{seconds:.2f}s"


def _extract_failure_summary(report: pytest.TestReport) -> tuple[str, str]:
    text = (report.longreprtext or "").strip()
    if not text:
        return ("", "")
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    e_lines = [line[2:].strip() for line in lines if line.startswith("E ")]
    concise = ""
    for candidate in e_lines:
        if not candidate.startswith(("assert ", "+ ", "- ", "...")):
            concise = candidate
            break
    if not concise and e_lines:
        concise = e_lines[0]
    if not concise:
        concise = lines[-1]
    concise = concise.replace("|", "\\|")
    if len(concise) > 220:
        concise = concise[:217] + "..."
    excerpt_lines = text.splitlines()[-25:]
    return (concise, "\n".join(excerpt_lines))


def _extract_skip_reason(report: pytest.TestReport) -> str:
    longrepr = report.longrepr
    if isinstance(longrepr, tuple) and len(longrepr) >= 3:
        reason = str(longrepr[2]).removeprefix("Skipped:").strip()
        return reason or "Skipped"
    text = (report.longreprtext or "").strip()
    return text.splitlines()[-1] if text else "Skipped"


def _git_info() -> tuple[str, str]:
    def _run(args: list[str]) -> str:
        try:
            proc = subprocess.run(
                args,
                cwd=ROOT_DIR,
                capture_output=True,
                text=True,
                timeout=3,
                check=False,
            )
            if proc.returncode == 0:
                return proc.stdout.strip()
        except Exception:
            pass
        return "N/A"

    branch = _run(["git", "rev-parse", "--abbrev-ref", "HEAD"])
    commit = _run(["git", "rev-parse", "--short", "HEAD"])
    return branch, commit


def _masked_db_url(raw_url: str | None) -> str:
    if not raw_url:
        return "N/A"
    try:
        return make_url(raw_url).render_as_string(hide_password=True)
    except Exception:
        return "configured"


class TestResultCollector:
    """Collects per-test timings, markers, and outcomes to generate `tests/result/` reports."""

    def __init__(self, db_url: str | None = None) -> None:
        self.db_url = db_url
        self.started_at: datetime = datetime.now().astimezone()
        self.started_at_utc: datetime = self.started_at.astimezone(timezone.utc)
        self.finished_at: datetime | None = None
        self.finished_at_utc: datetime | None = None
        self.items_by_nodeid: dict[str, pytest.Item] = {}
        self.ordered_nodeids: list[str] = []
        self.deselected_nodeids: list[str] = []
        self.records: dict[str, TestCaseRecord] = {}
        self.warnings_count: int = 0
        self.generated_files: list[Path] = []

    def ensure_record(self, nodeid: str, fspath: str | Path | None = None) -> TestCaseRecord:
        if nodeid not in self.records:
            rel_path = _normalize_rel_path(fspath or nodeid.split("::", 1)[0])
            test_name = nodeid.split("::", 1)[1] if "::" in nodeid else nodeid
            self.records[nodeid] = TestCaseRecord(
                nodeid=nodeid,
                file_path=rel_path,
                name=test_name,
                scope=_detect_scope(rel_path),
            )
            if nodeid not in self.ordered_nodeids:
                self.ordered_nodeids.append(nodeid)
        return self.records[nodeid]

    def on_items_collected(self, items: list[pytest.Item]) -> None:
        self.ordered_nodeids = []
        self.items_by_nodeid = {}
        for item in items:
            self.items_by_nodeid[item.nodeid] = item
            self.ensure_record(item.nodeid, item.path)

    def on_deselected(self, items: list[pytest.Item]) -> None:
        for item in items:
            if item.nodeid not in self.deselected_nodeids:
                self.deselected_nodeids.append(item.nodeid)

    def sync_item_markers(self) -> None:
        tracked = set(ALL_TRACKED_MARKERS)
        for nodeid, item in self.items_by_nodeid.items():
            rec = self.ensure_record(nodeid, item.path)
            marker_names = {m.name for m in item.iter_markers()}
            rec.markers = [name for name in ALL_TRACKED_MARKERS if name in marker_names]
            for extra in sorted(marker_names - tracked - {"parametrize", "usefixtures", "filterwarnings"}):
                rec.markers.append(extra)

    def on_logstart(self, nodeid: str, location: tuple[str, int | None, str]) -> None:
        rec = self.ensure_record(nodeid, location[0])
        rec.started_at = datetime.now().astimezone().strftime("%Y-%m-%d %H:%M:%S %z")

    def on_logreport(self, report: pytest.TestReport) -> None:
        fspath = report.location[0] if report.location else report.nodeid.split("::", 1)[0]
        rec = self.ensure_record(report.nodeid, fspath)

        if report.when == "setup":
            rec.setup_duration += float(report.duration)
            if report.skipped:
                if hasattr(report, "wasxfail"):
                    rec.status = "XFAIL"
                    rec.detail = str(getattr(report, "wasxfail", "")) or "Expected failure"
                else:
                    rec.status = "SKIPPED"
                    rec.detail = _extract_skip_reason(report)
            elif report.failed:
                rec.status = "ERROR"
                rec.failed_phase = "setup"
                concise, excerpt = _extract_failure_summary(report)
                rec.detail = concise
                rec.traceback_excerpt = excerpt
        elif report.when == "call":
            rec.call_duration += float(report.duration)
            if report.skipped:
                if hasattr(report, "wasxfail"):
                    rec.status = "XFAIL"
                    rec.detail = str(getattr(report, "wasxfail", "")) or "Expected failure"
                else:
                    rec.status = "SKIPPED"
                    rec.detail = _extract_skip_reason(report)
            elif report.failed:
                rec.status = "FAILED"
                rec.failed_phase = "call"
                concise, excerpt = _extract_failure_summary(report)
                rec.detail = concise
                rec.traceback_excerpt = excerpt
            elif report.passed:
                if hasattr(report, "wasxfail"):
                    rec.status = "XPASS"
                    rec.detail = str(getattr(report, "wasxfail", "")) or "Unexpected pass"
                else:
                    rec.status = "PASSED"
        elif report.when == "teardown":
            rec.teardown_duration += float(report.duration)
            if report.failed and rec.status not in ("FAILED", "ERROR"):
                rec.status = "ERROR"
                rec.failed_phase = "teardown"
                concise, excerpt = _extract_failure_summary(report)
                rec.detail = concise
                rec.traceback_excerpt = excerpt

    def on_logfinish(self, nodeid: str, location: tuple[str, int | None, str]) -> None:
        rec = self.ensure_record(nodeid, location[0])
        rec.finished_at = datetime.now().astimezone().strftime("%Y-%m-%d %H:%M:%S %z")

    def finalize_and_write(self, session: pytest.Session, exitstatus: int) -> list[Path]:
        self.sync_item_markers()
        self.finished_at = datetime.now().astimezone()
        self.finished_at_utc = self.finished_at.astimezone(timezone.utc)

        RESULT_DIR.mkdir(parents=True, exist_ok=True)
        stamp = self.finished_at.strftime("%Y-%m-%d_%H-%M-%S")

        ordered_records = [self.records[nid] for nid in self.ordered_nodeids if nid in self.records]
        md_content = self._render_markdown(session, exitstatus, ordered_records)
        json_payload = self._build_json_payload(session, exitstatus, ordered_records)

        md_stamped = RESULT_DIR / f"test-report-{stamp}.md"
        md_latest = RESULT_DIR / "test-report-latest.md"
        json_stamped = RESULT_DIR / f"test-summary-{stamp}.json"
        json_latest = RESULT_DIR / "test-summary-latest.json"

        md_stamped.write_text(md_content, encoding="utf-8")
        md_latest.write_text(md_content, encoding="utf-8")
        json_text = json.dumps(json_payload, ensure_ascii=False, indent=2)
        json_stamped.write_text(json_text, encoding="utf-8")
        json_latest.write_text(json_text, encoding="utf-8")

        self.generated_files = [md_stamped, md_latest, json_stamped, json_latest]
        return self.generated_files

    def _summarize_group(self, records: list[TestCaseRecord]) -> dict[str, Any]:
        passed = sum(1 for r in records if r.status == "PASSED")
        failed = sum(1 for r in records if r.status in ("FAILED", "ERROR"))
        skipped = sum(1 for r in records if r.status in ("SKIPPED", "XFAIL", "XPASS"))
        duration = sum(r.duration for r in records)
        return {
            "total": len(records),
            "passed": passed,
            "failed": failed,
            "skipped": skipped,
            "duration_seconds": round(duration, 4),
        }

    def _marker_stats(self, records: list[TestCaseRecord], markers: tuple[str, ...]) -> list[tuple[str, dict[str, Any]]]:
        result: list[tuple[str, dict[str, Any]]] = []
        for marker in markers:
            matched = [r for r in records if marker in r.markers]
            if matched:
                result.append((marker, self._summarize_group(matched)))
        return result

    def _build_json_payload(
        self,
        session: pytest.Session,
        exitstatus: int,
        records: list[TestCaseRecord],
    ) -> dict[str, Any]:
        assert self.finished_at is not None and self.finished_at_utc is not None
        branch, commit = _git_info()
        total_elapsed = (self.finished_at - self.started_at).total_seconds()
        markexpr = getattr(session.config.option, "markexpr", "") or ""
        keyword = getattr(session.config.option, "keyword", "") or ""

        scopes: dict[str, Any] = {}
        for prefix, _ in SCOPE_LABELS:
            scoped = [r for r in records if r.scope == prefix]
            scopes[prefix] = self._summarize_group(scoped)

        return {
            "started_at": self.started_at.isoformat(),
            "finished_at": self.finished_at.isoformat(),
            "started_at_utc": self.started_at_utc.isoformat(),
            "finished_at_utc": self.finished_at_utc.isoformat(),
            "duration_seconds": round(total_elapsed, 4),
            "exitstatus": exitstatus,
            "overall_status": "PASSED" if exitstatus == 0 else "FAILED",
            "git_branch": branch,
            "git_commit": commit,
            "database_url": _masked_db_url(self.db_url),
            "filters": {
                "markexpr": markexpr,
                "keyword": keyword,
                "invocation_args": list(session.config.invocation_params.args),
            },
            "warnings_count": self.warnings_count,
            "deselected_count": len(self.deselected_nodeids),
            "summary": self._summarize_group(records),
            "scopes": scopes,
            "markers": {
                marker: stats for marker, stats in self._marker_stats(records, ALL_TRACKED_MARKERS)
            },
            "tests": [
                {
                    "nodeid": r.nodeid,
                    "file": r.file_path,
                    "name": r.name,
                    "scope": r.scope,
                    "markers": r.markers,
                    "status": r.status,
                    "failed_phase": r.failed_phase,
                    "duration_seconds": round(r.duration, 4),
                    "started_at": r.started_at,
                    "finished_at": r.finished_at,
                    "detail": r.detail,
                }
                for r in records
            ],
        }

    def _render_markdown(
        self,
        session: pytest.Session,
        exitstatus: int,
        records: list[TestCaseRecord],
    ) -> str:
        assert self.finished_at is not None and self.finished_at_utc is not None
        branch, commit = _git_info()
        total_elapsed = (self.finished_at - self.started_at).total_seconds()
        markexpr = getattr(session.config.option, "markexpr", "") or "(tất cả)"
        keyword = getattr(session.config.option, "keyword", "") or "(tất cả)"
        inv_args = " ".join(session.config.invocation_params.args) or "(mặc định)"

        overall = self._summarize_group(records)
        status_label = "ĐẠT (PASS)" if exitstatus == 0 else f"CÓ LỖI (EXIT {exitstatus})"

        lines: list[str] = [
            "# Báo cáo Kết quả Kiểm thử Tự động (`tests/result/`)",
            "",
            f"- **Thời gian bắt đầu:** {self.started_at.strftime('%Y-%m-%d %H:%M:%S %z')} (UTC: {self.started_at_utc.strftime('%Y-%m-%d %H:%M:%S UTC')})",
            f"- **Thời gian kết thúc:** {self.finished_at.strftime('%Y-%m-%d %H:%M:%S %z')} (UTC: {self.finished_at_utc.strftime('%Y-%m-%d %H:%M:%S UTC')})",
            f"- **Tổng thời lượng:** `{total_elapsed:.2f}s`",
            f"- **Kết quả phiên chạy:** **{status_label}**",
            f"- **Nhánh Git / Commit:** `{branch}` (`{commit}`)",
            f"- **Cơ sở dữ liệu test:** `{_masked_db_url(self.db_url)}`",
            f"- **Lệnh thực thi:** `pytest {inv_args}`",
            f"- **Bộ lọc:** `-m` = `{markexpr}` | `-k` = `{keyword}` | Bị loại (`deselected`): **{len(self.deselected_nodeids)}** | Cảnh báo (`warnings`): **{self.warnings_count}**",
            "- **Nguyên tắc kiểm thử:** Nghiêm ngặt — **không** nới lỏng assertion, **không** bỏ qua lỗi (`skip`/`xfail`) để làm giả kết quả xanh.",
            "",
            "---",
            "",
            "## 1. Tổng quan kết quả chạy mới nhất",
            "",
            "| Phạm vi | Tổng | Đạt (PASS) | Lỗi (FAIL/ERROR) | Bỏ qua (SKIP/XFAIL) | Thời gian |",
            "|---|---:|---:|---:|---:|---:|",
            (
                f"| **`pytest` (Phiên hiện tại)** | **{overall['total']}** | **{overall['passed']}** | "
                f"**{overall['failed']}** | **{overall['skipped']}** | **`{overall['duration_seconds']:.2f}s`** |"
            ),
        ]

        for prefix, label in SCOPE_LABELS:
            scoped = [r for r in records if r.scope == prefix]
            if not scoped:
                continue
            s = self._summarize_group(scoped)
            lines.append(
                f"| └─ {label} | {s['total']} | {s['passed']} | {s['failed']} | {s['skipped']} | `{s['duration_seconds']:.2f}s` |"
            )

        other_records = [r for r in records if r.scope == "other"]
        if other_records:
            s = self._summarize_group(other_records)
            lines.append(
                f"| └─ Khác | {s['total']} | {s['passed']} | {s['failed']} | {s['skipped']} | `{s['duration_seconds']:.2f}s` |"
            )

        lines.extend(["", "### Phân bố Test Markers (`pytest`)", ""])

        def _format_marker_line(title: str, group: tuple[str, ...]) -> None:
            stats_list = self._marker_stats(records, group)
            if not stats_list:
                lines.append(f"- **{title}:** *(không có ca nào được chọn)*")
                return
            parts = []
            for marker, st in stats_list:
                if st["failed"] > 0:
                    parts.append(f"`{marker}` ({st['total']}: {st['passed']} pass, {st['failed']} fail)")
                elif st["skipped"] > 0:
                    parts.append(f"`{marker}` ({st['total']}: {st['passed']} pass, {st['skipped']} skip)")
                else:
                    parts.append(f"`{marker}` ({st['total']})")
            lines.append(f"- **{title}:** " + ", ".join(parts) + ".")

        _format_marker_line("Pyramid levels", PYRAMID_MARKERS)
        _format_marker_line("Nhóm chuyên môn / M4", M4_MARKERS)
        _format_marker_line("18 nhóm Pentest", PENTEST_MARKERS)
        _format_marker_line("OWASP Top 10 (2025)", OWASP_MARKERS)

        lines.extend(["", "---", "", "## 2. Những trường hợp ĐÃ TEST & ĐẠT (`PASSED`)", ""])
        passed_records = [r for r in records if r.status == "PASSED"]
        if not passed_records:
            lines.append("*Không có ca kiểm thử nào đạt trong phiên này.*")
        else:
            assigned: set[str] = set()
            for marker, section_title in PYRAMID_SECTION_TITLES:
                sec_items = [
                    r for r in passed_records if marker in r.markers and r.nodeid not in assigned
                ]
                if not sec_items:
                    continue
                for r in sec_items:
                    assigned.add(r.nodeid)
                lines.append(f"### {section_title} (`{len(sec_items)} PASSED`)")
                lines.extend(self._render_passed_by_file(sec_items))
                lines.append("")

            remaining_passed = [r for r in passed_records if r.nodeid not in assigned]
            if remaining_passed:
                lines.append(f"### 2.5. Các ca đạt khác (`{len(remaining_passed)} PASSED`)")
                lines.extend(self._render_passed_by_file(remaining_passed))
                lines.append("")

        lines.extend(["---", "", "## 3. Những trường hợp TEST GẶP LỖI / KHÔNG ĐẠT (`FAILED` / `ERROR`)", ""])
        failed_records = [r for r in records if r.status in ("FAILED", "ERROR")]
        if not failed_records:
            lines.append("Không có ca kiểm thử nào gặp lỗi trong phiên chạy này.")
        else:
            lines.extend([
                "| STT | Markers | Tệp & Ca test | Giai đoạn | Thời gian | Chi tiết lỗi quan sát được |",
                "|---:|---|---|---|---:|---|",
            ])
            for idx, r in enumerate(failed_records, start=1):
                marker_str = ", ".join(f"`{m}`" for m in r.markers[:4]) or "—"
                phase = r.failed_phase or "call"
                lines.append(
                    f"| {idx} | {marker_str} | `{r.nodeid}` | `{phase}` | `{_format_duration(r.duration)}` | {r.detail or 'Xem chi tiết bên dưới'} |"
                )
            lines.extend(["", "### Chi tiết traceback các ca lỗi", ""])
            for idx, r in enumerate(failed_records, start=1):
                if not r.traceback_excerpt:
                    continue
                lines.append(f"#### {idx}. `{r.nodeid}` ({r.status} @ `{r.failed_phase or 'call'}`)")
                lines.append("```text")
                lines.append(r.traceback_excerpt)
                lines.append("```")
                lines.append("")

        lines.extend(["---", "", "## 4. Những trường hợp BỎ QUA / BỊ LỌC (`SKIPPED` / `XFAIL` / `DESELECTED`)", ""])
        skipped_records = [r for r in records if r.status in ("SKIPPED", "XFAIL", "XPASS")]
        if not skipped_records and not self.deselected_nodeids:
            lines.append("Không có ca kiểm thử nào bị bỏ qua hoặc bị lọc.")
        else:
            if skipped_records:
                lines.extend([
                    "| Trạng thái | Tệp & Ca test | Thời gian | Lý do |",
                    "|---|---|---:|---|",
                ])
                for r in skipped_records:
                    reason = (r.detail or "—").replace("|", "\\|")
                    lines.append(f"| `{r.status}` | `{r.nodeid}` | `{_format_duration(r.duration)}` | {reason} |")
                lines.append("")
            if self.deselected_nodeids:
                lines.append(f"- **Số ca bị lọc bởi `-m`/`-k` (`deselected`):** **{len(self.deselected_nodeids)}** ca.")
                lines.append("")

        lines.extend([
            "---",
            "",
            "## 5. Tệp đầu ra sinh tự động trong `tests/result/`",
            "",
            "- `tests/result/test-report-latest.md` — Báo cáo Markdown mới nhất.",
            f"- `tests/result/test-report-{self.finished_at.strftime('%Y-%m-%d_%H-%M-%S')}.md` — Bản lưu theo thời gian phiên chạy.",
            "- `tests/result/test-summary-latest.json` & `tests/result/test-summary-<timestamp>.json` — Dữ liệu JSON chi tiết từng ca test.",
            "- `tests/result/junit.xml` — Báo cáo chuẩn JUnit XML.",
            "- `tests/result/pytest.log` — Nhật ký thực thi có timestamp từng dòng.",
            "",
        ])
        return "\n".join(lines)

    def _render_passed_by_file(self, items: list[TestCaseRecord]) -> list[str]:
        by_file: dict[str, list[TestCaseRecord]] = defaultdict(list)
        for rec in items:
            by_file[rec.file_path].append(rec)

        out: list[str] = []
        for file_path, file_items in by_file.items():
            file_dur = sum(r.duration for r in file_items)
            out.append(f"- **`{file_path}`** — `{len(file_items)} PASSED` (`{_format_duration(file_dur)}`)")
            for r in file_items:
                markers_tag = f" [{', '.join(r.markers[:4])}]" if r.markers else ""
                ts = f" @ {r.finished_at}" if r.finished_at else ""
                out.append(f"  - `{r.name}` (`{_format_duration(r.duration)}`{ts}){markers_tag}")
        return out
