from pathlib import Path

import pytest


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    unit_backend_root = Path(__file__).resolve().parent
    for item in items:
        item_path = Path(item.path).resolve()
        if item_path.is_relative_to(unit_backend_root):
            item.add_marker(pytest.mark.backend)
            if "test_real_postgresql_concurrency_if_available" in item.nodeid:
                item.add_marker(pytest.mark.integration)
                item.add_marker(pytest.mark.requires_db)
                item.add_marker(pytest.mark.concurrency)
                item.add_marker(pytest.mark.pentest_12)
                continue

            item.add_marker(pytest.mark.unit)
            if "test_auth_security_hardening" in item.nodeid:
                item.add_marker(pytest.mark.pentest_02)
                item.add_marker(pytest.mark.pentest_04)
                item.add_marker(pytest.mark.pentest_09)
                item.add_marker(pytest.mark.pentest_11)
                item.add_marker(pytest.mark.pentest_13)
            if "test_attachment_service" in item.nodeid:
                item.add_marker(pytest.mark.pentest_07)
                item.add_marker(pytest.mark.pentest_18)
