"""
Suite TDD (Codework) para Auditoría y Remediación de CI/CD — Tec360 Seguridad.

Verifica de forma determinista y sin depender de Docker ni de loopback sockets:
1. Validez YAML de workflows (.github/workflows/*), docker-compose.prod.yml y .github/dependabot.yml.
2. Compuertas CI (workflow_call, concurrency, permissions, timeout-minutes, ruff app/+tests/, tsc, mobile-check).
3. Despliegue seguro en deploy.yml (needs ci-gate, sin QEMU en ARM, scopes Buildx, rollback con :rollback,
   permisos 10001:10001 en uploads, nginx -t previo, healthcheck --resolve tec-360.tech:443:127.0.0.1).
4. Seguridad e integridad en deploy-mobile.yml, db-admin.yml y dependabot.yml.
5. Hardening de backend/Dockerfile (UID/GID 10001) y docker-compose.prod.yml (rotación logs, healthchecks).
6. Portabilidad de LocalStorageBackend (UPLOAD_DIR / ENVIRONMENT=test en POSIX).
"""
import os
import sys
from pathlib import Path

import yaml

ROOT_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


def _load_yaml(rel_path: str) -> dict:
    path = ROOT_DIR / rel_path
    assert path.exists(), f"Falta archivo YAML requerido: {rel_path}"
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    assert isinstance(data, dict), f"Contenido YAML inválido en {rel_path}"
    return data


def _workflow_triggers(wf: dict) -> dict:
    triggers = wf.get("on") if "on" in wf else wf.get(True)
    assert isinstance(triggers, dict), "El workflow debe definir 'on:' como mapeo"
    return triggers


def test_all_cicd_yaml_files_parse_cleanly():
    for rel in (
        ".github/workflows/ci.yml",
        ".github/workflows/deploy.yml",
        ".github/workflows/deploy-mobile.yml",
        ".github/workflows/db-admin.yml",
        "docker-compose.prod.yml",
        ".github/dependabot.yml",
    ):
        _load_yaml(rel)


def test_ci_workflow_gates_concurrency_permissions_and_versions():
    ci = _load_yaml(".github/workflows/ci.yml")
    triggers = _workflow_triggers(ci)

    assert "workflow_call" in triggers
    wc_inputs = triggers["workflow_call"].get("inputs", {})
    assert "run-builds" in wc_inputs
    assert "run-e2e" in wc_inputs
    assert wc_inputs["run-builds"].get("type") == "string"
    assert wc_inputs["run-e2e"].get("type") == "string"

    assert ci.get("permissions", {}).get("contents") == "read"
    assert ci.get("concurrency", {}).get("cancel-in-progress") is True

    raw_ci = (ROOT_DIR / ".github/workflows/ci.yml").read_text(encoding="utf-8")
    assert "github.event_name != 'workflow_call'" not in raw_ci

    jobs = ci.get("jobs", {})
    assert "!= 'false'" in str(jobs["backend-build"].get("if", ""))
    assert "!= 'false'" in str(jobs["frontend-e2e"].get("if", ""))
    assert "!= 'false'" in str(jobs["frontend-build"].get("if", ""))
    assert "mobile-check" in jobs
    for job_name, job in jobs.items():
        assert isinstance(job.get("timeout-minutes"), int) and job["timeout-minutes"] > 0, (
            f"Job '{job_name}' en ci.yml debe definir timeout-minutes"
        )

    # backend-lint debe validar app/ y tests/
    lint_runs = " ".join(s.get("run", "") for s in jobs["backend-lint"]["steps"])
    assert "ruff check app/ tests/" in lint_runs

    # backend-test debe usar pip cache
    py_steps = [s for s in jobs["backend-test"]["steps"] if str(s.get("uses", "")).startswith("actions/setup-python")]
    assert py_steps and py_steps[0].get("with", {}).get("cache") == "pip"

    # frontend-lint debe alinear Node 24 y correr tsc + eslint
    fe_node = [s for s in jobs["frontend-lint"]["steps"] if str(s.get("uses", "")).startswith("actions/setup-node")]
    assert fe_node and str(fe_node[0].get("with", {}).get("node-version")) == "24"
    fe_runs = "\n".join(s.get("run", "") for s in jobs["frontend-lint"]["steps"])
    assert "tsc --noEmit" in fe_runs
    assert "eslint src/" in fe_runs

    # mobile-check debe ejecutar tsc --noEmit
    mob_runs = "\n".join(s.get("run", "") for s in jobs["mobile-check"]["steps"])
    assert "tsc --noEmit" in mob_runs


def test_deploy_workflow_ci_gate_real_rollback_permissions_and_healthcheck():
    deploy = _load_yaml(".github/workflows/deploy.yml")

    assert deploy.get("permissions", {}).get("contents") == "read"
    conc = deploy.get("concurrency", {})
    assert conc.get("group") == "deploy-production"
    assert conc.get("cancel-in-progress") is False

    jobs = deploy.get("jobs", {})
    assert "ci-gate" in jobs
    assert jobs["ci-gate"].get("uses") == "./.github/workflows/ci.yml"
    assert jobs["ci-gate"].get("with", {}).get("run-builds") == "false"
    assert jobs["ci-gate"].get("with", {}).get("run-e2e") == "false"

    build_job = jobs["build-and-push"]
    assert isinstance(build_job.get("timeout-minutes"), int) and build_job["timeout-minutes"] > 0
    needs = build_job.get("needs")
    assert needs == "ci-gate" or (isinstance(needs, list) and "ci-gate" in needs)

    build_uses = [str(s.get("uses", "")) for s in build_job.get("steps", [])]
    assert not any("setup-qemu-action" in u for u in build_uses), (
        "No usar setup-qemu-action redundante en runner nativo ubuntu-24.04-arm"
    )

    build_steps_text = yaml.safe_dump(build_job.get("steps", []))
    assert "scope=backend" in build_steps_text
    assert "scope=frontend" in build_steps_text

    dep_job = jobs["deploy"]
    assert isinstance(dep_job.get("timeout-minutes"), int) and dep_job["timeout-minutes"] > 0
    assert dep_job.get("permissions", {}).get("contents") == "read"
    assert dep_job.get("permissions", {}).get("packages") == "read"

    ssh_steps = [s for s in dep_job.get("steps", []) if "appleboy/ssh-action" in str(s.get("uses", ""))]
    assert ssh_steps
    script = ssh_steps[0]["with"]["script"]
    assert ":rollback" in script
    assert "10001:10001" in script
    assert "nginx -t" in script
    assert "--resolve tec-360.tech:443:127.0.0.1" in script
    assert "https://tec-360.tech/api/health" in script
    assert "https://tec-360.tech/" in script


def test_deploy_mobile_and_db_admin_and_dependabot():
    mob = _load_yaml(".github/workflows/deploy-mobile.yml")
    assert mob.get("concurrency", {}).get("cancel-in-progress") is False
    mob_job = mob["jobs"]["mobile-ci"]
    assert isinstance(mob_job.get("timeout-minutes"), int) and mob_job["timeout-minutes"] > 0

    node_steps = [s for s in mob_job["steps"] if str(s.get("uses", "")).startswith("actions/setup-node")]
    assert node_steps and str(node_steps[0].get("with", {}).get("node-version")) == "22"

    step_runs = [s.get("run", "") for s in mob_job["steps"]]
    tsc_idx = next((i for i, r in enumerate(step_runs) if "tsc --noEmit" in r), None)
    ota_idx = next((i for i, r in enumerate(step_runs) if "eas update" in r), None)
    bld_idx = next((i for i, r in enumerate(step_runs) if "eas build" in r), None)
    assert tsc_idx is not None and ota_idx is not None and bld_idx is not None
    assert tsc_idx < ota_idx and tsc_idx < bld_idx
    assert "--channel preview" in step_runs[ota_idx]
    assert "--platform android" in step_runs[ota_idx]

    raw_mob = (ROOT_DIR / ".github/workflows/deploy-mobile.yml").read_text(encoding="utf-8")
    assert "sha256sum" in raw_mob

    dba = _load_yaml(".github/workflows/db-admin.yml")
    assert dba.get("permissions", {}).get("contents") == "read"
    assert dba.get("concurrency", {}).get("cancel-in-progress") is False
    dba_job = dba["jobs"]["run-sql"]
    assert isinstance(dba_job.get("timeout-minutes"), int) and dba_job["timeout-minutes"] <= 10
    dba_step = dba_job["steps"][0]
    assert "ACTOR" in dba_step.get("env", {})
    assert "ACTOR" in dba_step["with"].get("envs", "")
    assert "ACTOR" in dba_step["with"].get("script", "")

    dep_bot = _load_yaml(".github/dependabot.yml")
    assert dep_bot.get("version") == 2
    updates = dep_bot.get("updates", [])
    pairs = {(u.get("package-ecosystem"), u.get("directory")) for u in updates}
    assert ("github-actions", "/") in pairs
    assert ("pip", "/backend") in pairs
    assert ("npm", "/frontend") in pairs
    assert ("npm", "/mobile") in pairs
    assert ("docker", "/backend") in pairs
    assert ("docker", "/frontend") in pairs


def test_backend_dockerfile_and_compose_prod_hardening():
    dockerfile = (ROOT_DIR / "backend/Dockerfile").read_text(encoding="utf-8")
    assert "--gid 10001" in dockerfile
    assert "--uid 10001" in dockerfile
    assert "/opt/tec360-seguridad/uploads/_private/topups" in dockerfile
    assert "/opt/tec360-seguridad/uploads/_private/documents" in dockerfile
    assert "USER appuser" in dockerfile
    assert "--access-logfile" not in dockerfile

    compose = _load_yaml("docker-compose.prod.yml")
    services = compose["services"]

    for svc_name in ("db", "backend", "frontend", "nginx", "certbot"):
        log_cfg = services[svc_name].get("logging", {})
        assert log_cfg.get("driver") == "json-file", f"Falta logging json-file en {svc_name}"
        assert log_cfg.get("options", {}).get("max-size") == "10m"
        assert str(log_cfg.get("options", {}).get("max-file")) == "3"

    backend_env = "\n".join(services["backend"].get("environment", []))
    assert "TRACCAR_API_TOKEN" in backend_env

    assert services["frontend"]["depends_on"]["backend"]["condition"] == "service_healthy"
    assert "healthcheck" in services["nginx"]
    assert services["certbot"].get("restart") == "unless-stopped"
    assert "nginx_cache" in compose.get("volumes", {})


def test_local_storage_backend_portable_in_test_and_upload_dir(monkeypatch, tmp_path):
    from app.core.config import settings
    from app.services.storage_service import LocalStorageBackend

    # 1. Respeta UPLOAD_DIR explícito
    custom_dir = tmp_path / "custom_uploads"
    monkeypatch.setenv("UPLOAD_DIR", str(custom_dir))
    backend_custom = LocalStorageBackend()
    assert backend_custom.BASE_DIR == str(custom_dir)
    assert custom_dir.exists()

    # 2. En Linux/POSIX con ENVIRONMENT=test y sin UPLOAD_DIR usa cwd/uploads en lugar de /opt/...
    monkeypatch.delenv("UPLOAD_DIR", raising=False)
    monkeypatch.setattr(os, "name", "posix")
    monkeypatch.setattr(settings, "ENVIRONMENT", "test")
    monkeypatch.chdir(tmp_path)

    backend_test = LocalStorageBackend()
    assert backend_test.BASE_DIR == os.path.join(str(tmp_path), "uploads")
    assert (tmp_path / "uploads").exists()


def _run_coro_sync(coro):
    """Drives pure async service methods without creating OS event-loop sockets."""
    try:
        while True:
            coro.send(None)
    except StopIteration as exc:
        return exc.value
    except Exception:
        coro.close()
        raise


def test_ci_does_not_inject_dummy_twilio_credentials():
    ci = _load_yaml(".github/workflows/ci.yml")
    test_env = ci["jobs"]["backend-test"].get("env", {})
    for key in ("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_PHONE_NUMBER"):
        assert key not in test_env, f"ci.yml no debe enmascarar SMSService con {key} dummy"


def test_deploy_ensures_firebase_credentials_permissions_and_smoke_check():
    deploy = _load_yaml(".github/workflows/deploy.yml")
    ssh_steps = [
        s for s in deploy["jobs"]["deploy"]["steps"]
        if "appleboy/ssh-action" in str(s.get("uses", ""))
    ]
    assert ssh_steps
    script = ssh_steps[0]["with"]["script"]
    assert "backend/credentials/firebase-credentials.json" in script
    assert "10001" in script and "640" in script
    assert "firebase_service.is_configured()" in script


def test_sms_service_optional_safe_and_no_prod_otp_leak(monkeypatch, caplog):
    import logging
    from app.core.config import settings
    from app.services.sms_service import SMSService

    monkeypatch.setattr(settings, "TWILIO_ACCOUNT_SID", None)
    monkeypatch.setattr(settings, "TWILIO_AUTH_TOKEN", None)
    monkeypatch.setattr(settings, "TWILIO_PHONE_NUMBER", None)

    svc = SMSService()
    assert svc.client is None

    # Simular caso de borde: env vars presentes pero Twilio Client falló en __init__
    monkeypatch.setattr(settings, "TWILIO_ACCOUNT_SID", "AC_broken")
    monkeypatch.setattr(settings, "TWILIO_AUTH_TOKEN", "tok_broken")
    monkeypatch.setattr(settings, "TWILIO_PHONE_NUMBER", "+15005550006")
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")

    caplog.clear()
    with caplog.at_level(logging.INFO):
        assert _run_coro_sync(svc.send_otp("+573001112233", "987654")) is False
        assert _run_coro_sync(svc.send_welcome("+573001112233", "Ana")) is False
        assert _run_coro_sync(svc.send_custom_sms("+573001112233", "Mensaje secreto")) is False

    joined = caplog.text
    assert "987654" not in joined
    assert "Mensaje secreto" not in joined
    assert "+573001112233" not in joined
    assert "skipped" in joined


def test_gps_suite_is_isolated_without_global_metadata_mutation():
    gps_src = (ROOT_DIR / "backend/tests/test_gps.py").read_text(encoding="utf-8")
    assert "settings.DATABASE_URL" not in gps_src
    assert "tbl.delete()" not in gps_src
    assert "col.type =" not in gps_src
    assert "seed_quiz_questions" not in gps_src


def test_web_tech_photo_upload_normalizes_jpg_and_api_401_no_deadlock():
    tech_page = (ROOT_DIR / "frontend/src/app/tecnicos/servicio/[id]/page.tsx").read_text(encoding="utf-8")
    assert "${stage}.jpg" in tech_page
    assert "galleryInputRef" in tech_page
    assert "orva_pending_photo_" in tech_page
    assert "sessionStorage" in tech_page

    web_api = (ROOT_DIR / "frontend/src/lib/api.ts").read_text(encoding="utf-8")
    assert "onRefreshFailed" in web_api
    assert "return await fetch(endpointUrl" in web_api


def test_web_auth_recaptcha_reset_and_no_prod_legacy_otp_fallback():
    fb_src = (ROOT_DIR / "frontend/src/lib/firebase.ts").read_text(encoding="utf-8")
    assert "export function resetRecaptcha" in fb_src
    assert 'container.innerHTML = ""' in fb_src
    assert 'document.createElement("div")' in fb_src

    phone_src = (ROOT_DIR / "frontend/src/app/auth/phone/page.tsx").read_text(encoding="utf-8")
    assert 'resetRecaptcha("recaptcha-container")' in phone_src

    verify_src = (ROOT_DIR / "frontend/src/app/auth/verify/page.tsx").read_text(encoding="utf-8")
    assert 'data.code !== "123456"' not in verify_src
    assert "recaptcha-verify-container" in verify_src
    assert "resetRecaptcha" in verify_src



