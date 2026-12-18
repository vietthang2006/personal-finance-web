import pytest

from app.core.config import Settings
from app.main import create_app


def test_settings_cors_origins_parses_csv_and_json_and_rejects_wildcard(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    default_cfg = Settings(
        secret_key="unit-test-secret-key-at-least-32-chars",
    )
    assert default_cfg.cors_origins == ["http://localhost:5173", "http://127.0.0.1:5173"]

    csv_cfg = Settings(
        secret_key="unit-test-secret-key-at-least-32-chars",
        cors_origins="https://finp.example.com, http://localhost:8080",
    )
    assert csv_cfg.cors_origins == ["https://finp.example.com", "http://localhost:8080"]

    json_cfg = Settings(
        secret_key="unit-test-secret-key-at-least-32-chars",
        cors_origins='["https://app.finp.example.com"]',
    )
    assert json_cfg.cors_origins == ["https://app.finp.example.com"]

    monkeypatch.setenv("CORS_ORIGINS", "https://env.finp.example.com, , http://localhost:8080 ")
    env_csv_cfg = Settings(secret_key="unit-test-secret-key-at-least-32-chars")
    assert env_csv_cfg.cors_origins == ["https://env.finp.example.com", "http://localhost:8080"]

    monkeypatch.setenv("CORS_ORIGINS", '["https://json-env.finp.example.com"]')
    env_json_cfg = Settings(secret_key="unit-test-secret-key-at-least-32-chars")
    assert env_json_cfg.cors_origins == ["https://json-env.finp.example.com"]
    monkeypatch.delenv("CORS_ORIGINS")

    with pytest.raises(ValueError, match="wildcard"):
        Settings(
            secret_key="unit-test-secret-key-at-least-32-chars",
            cors_origins=["*"],
        )

    with pytest.raises(ValueError, match="wildcard"):
        Settings(
            secret_key="unit-test-secret-key-at-least-32-chars",
            cors_origins="https://finp.example.com, *",
        )


def test_create_app_uses_configured_cors_origins() -> None:
    from fastapi.testclient import TestClient

    app = create_app(debug=False, cors_origins=["https://finp.example.com"])

    @app.get("/health")
    def _health() -> dict[str, str]:
        return {"status": "ok"}

    client = TestClient(app)
    ok_resp = client.options(
        "/api/v1/auth/login",
        headers={"Origin": "https://finp.example.com", "Access-Control-Request-Method": "POST"},
    )
    bad_resp = client.get("/health", headers={"Origin": "https://evil.example.com"})
    assert ok_resp.headers.get("access-control-allow-origin") == "https://finp.example.com"
    assert bad_resp.headers.get("access-control-allow-origin") is None
