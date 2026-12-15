"""
TDD Suite — Zero-Cost Nginx Cache & Official Elephant-Goldfish Model (EGM) Integration under Codework.
Valida los 5 Criterios de Aceptación (CA-1 a CA-5):
CA-1: Zona TEC360_CACHE en Nginx y volumen docker persistente nginx_cache.
CA-2: Mapas de bypass estricto para Authorization, cookies de sesión y rutas privadas.
CA-3: Microcaching de catálogo (30s), landing (10m), estáticos inmutables y preservación de security headers.
CA-4: Instalación íntegra del plugin oficial google/elephant-goldfish-model (v0.1.1).
CA-5: Persona egm-brand-visual, estándar tec360-brand-standard.md e integración en brandingwork.
"""
import json
import subprocess
import sys
from pathlib import Path


ROOT_DIR = Path(__file__).resolve().parent.parent.parent


def test_ca1_nginx_cache_zone_and_docker_compose_volume():
    """CA-1: Declaración de proxy_cache_path con RSC key y volumen nginx_cache."""
    nginx_conf = (ROOT_DIR / "nginx" / "nginx.conf").read_text(encoding="utf-8")
    compose_prod = (ROOT_DIR / "docker-compose.prod.yml").read_text(encoding="utf-8")

    # Directivas de zona en Nginx
    assert "proxy_cache_path /var/cache/nginx" in nginx_conf
    assert "keys_zone=TEC360_CACHE:10m" in nginx_conf
    assert "max_size=1g" in nginx_conf
    assert "inactive=60m" in nginx_conf
    assert "use_temp_path=off" in nginx_conf

    # Clave de caché RSC-Aware para Next.js 15
    assert 'proxy_cache_key "$scheme$request_method$host$request_uri$http_rsc"' in nginx_conf

    # Volumen persistente en docker-compose.prod.yml
    assert "nginx_cache:/var/cache/nginx" in compose_prod
    assert "nginx_cache:" in compose_prod.split("volumes:")[-1]


def test_ca2_nginx_strict_session_and_private_route_bypass_maps():
    """CA-2: Mapeos para omitir caché en sesiones autenticadas, tokens y rutas privadas."""
    nginx_conf = (ROOT_DIR / "nginx" / "nginx.conf").read_text(encoding="utf-8")

    # Mapeo de cabecera Authorization
    assert "map $http_authorization $auth_bypass" in nginx_conf
    # Mapeo de cookies de sesión
    assert "map $http_cookie $cookie_bypass" in nginx_conf
    # Mapeo de rutas privadas (admin, tecnico, taller, servicios, perfil, auth, etc.)
    assert "map $request_uri $uri_bypass" in nginx_conf
    assert "admin|tecnico|taller|servicios|perfil|vehiculos|auth|register" in nginx_conf
    # Mapeo unificado $skip_cache
    assert "map \"$auth_bypass:$cookie_bypass:$uri_bypass\" $skip_cache" in nginx_conf


def test_ca3_nginx_locations_microcaching_and_security_headers():
    """CA-3: Microcaching de catálogo, landing page, assets estáticos y preservación de cabeceras."""
    nginx_conf = (ROOT_DIR / "nginx" / "nginx.conf").read_text(encoding="utf-8")

    # Microcaching en endpoints públicos (/api/organizations/public-list y /api/courses)
    assert "location ~ ^/api/(organizations/public-list|courses)" in nginx_conf
    assert "proxy_cache_valid 200 30s" in nginx_conf

    # Landing Page y Vistas Públicas en location /
    assert "proxy_cache TEC360_CACHE" in nginx_conf
    assert "proxy_cache_valid 200 10m" in nginx_conf
    assert "proxy_cache_use_stale" in nginx_conf
    assert "proxy_cache_background_update on" in nginx_conf
    assert "proxy_cache_lock on" in nginx_conf
    assert "add_header X-Cache-Status $upstream_cache_status always;" in nginx_conf

    # Next.js Static Assets
    assert "max-age=31536000, immutable" in nginx_conf

    # Uploads
    assert "etag on;" in nginx_conf
    assert "stale-while-revalidate=43200" in nginx_conf

    # Service Worker nunca en caché
    assert "proxy_no_cache 1;" in nginx_conf
    assert "proxy_cache_bypass 1;" in nginx_conf
    assert "no-cache, no-store, must-revalidate" in nginx_conf

    # Preservación de cabeceras de seguridad dentro de bloques con add_header
    assert 'add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;' in nginx_conf
    assert 'add_header X-Frame-Options "SAMEORIGIN" always;' in nginx_conf
    assert 'add_header X-Content-Type-Options "nosniff" always;' in nginx_conf


def test_ca4_official_egm_plugin_installation():
    """CA-4: Existencia e integridad del plugin oficial google/elephant-goldfish-model (v0.1.1)."""
    workspace_plugin_dir = ROOT_DIR / ".agents" / "plugins" / "egm"
    global_plugin_dir = Path.home() / ".gemini" / "config" / "plugins" / "egm"

    assert workspace_plugin_dir.exists(), "El plugin oficial no está copiado en .agents/plugins/egm"
    assert (workspace_plugin_dir / "plugin.json").exists()

    manifest = json.loads((workspace_plugin_dir / "plugin.json").read_text(encoding="utf-8"))
    assert manifest.get("name") == "egm"
    assert manifest.get("version") == "0.1.1"

    # Verificar 7 skills oficiales en el plugin
    expected_skills = [
        "egm-brainstorm",
        "egm-draft",
        "egm-review",
        "egm-review-loop",
        "egm-resolve",
        "egm-drift-report",
        "egm-bootstrap",
    ]
    for skill_name in expected_skills:
        skill_file = workspace_plugin_dir / "skills" / skill_name / "SKILL.md"
        assert skill_file.exists(), f"Skill {skill_name} falta en el plugin oficial"

    # Verificar agentes oficiales
    expected_agents = [
        "synthesizer.md",
        "design_critic.md",
        "structural.md",
        "style.md",
        "comprehension.md",
        "implementation_readiness.md",
        "zoom_out.md",
        "codebase_details.md",
        "inventive_catalyst.md",
    ]
    for agent_file in expected_agents:
        assert (workspace_plugin_dir / "agents" / agent_file).exists(), f"Agente {agent_file} falta en agents/"

    # La instalación global (~/.gemini) es específica de la máquina del
    # desarrollador; en CI no existe y no debe romper el gate.
    if global_plugin_dir.exists():
        assert (global_plugin_dir / "plugin.json").exists()


def test_ca5_tec360_brand_visual_critic_and_brandingwork_integration():
    """CA-5: Persona egm-brand-visual, estándar tec360-brand-standard y pipeline brandingwork."""
    workspace_plugin_dir = ROOT_DIR / ".agents" / "plugins" / "egm"
    brandingwork_skill = (ROOT_DIR / ".agents" / "skills" / "brandingwork" / "SKILL.md").read_text(encoding="utf-8")
    brandingwork_rule = (ROOT_DIR / ".agents" / "rules" / "brandingwork.md").read_text(encoding="utf-8")

    # Persona Goldfish para Tec360
    critic_agent = workspace_plugin_dir / "agents" / "brand_visual_critic.md"
    assert critic_agent.exists(), "Falta brand_visual_critic.md en agents/"
    critic_content = critic_agent.read_text(encoding="utf-8")
    assert "name: egm-brand-visual" in critic_content
    assert "Strict Read-Only Protocol" in critic_content
    assert "Stateless Mindset" in critic_content

    # Estándar oficial de marca Tec360
    brand_standard = workspace_plugin_dir / "resources" / "document_standards" / "tec360-brand-standard.md"
    assert brand_standard.exists(), "Falta tec360-brand-standard.md en document_standards/"
    std_content = brand_standard.read_text(encoding="utf-8")
    assert "Rule 1: Logo Integrity" in std_content
    assert "Rule 2: WCAG 2.2 AA Contrast" in std_content
    assert "Rule 3: Three-Voice Typography" in std_content
    assert "Rule 4: Spatial Grid & Three Service Lines" in std_content

    # Integración en SKILL.md de brandingwork
    assert "egm-review-loop" in brandingwork_skill
    assert "egm-resolve" in brandingwork_skill
    assert "egm-drift-report" in brandingwork_skill
    assert "egm-brand-visual" in brandingwork_skill

    # Integración en regla brandingwork.md
    assert "egm-review-loop" in brandingwork_rule
    assert "egm-drift-report" in brandingwork_rule


def test_ca6_googlechrome_modern_web_guidance_and_brandingwork_integration():
    """CA-6: Plugin/skill oficial GoogleChrome/modern-web-guidance e integración completa en brandingwork y EGM."""
    plugin_dir = ROOT_DIR / ".agents" / "plugins" / "modern-web-guidance"
    skill_dir = ROOT_DIR / ".agents" / "skills" / "modern-web-guidance"
    brandingwork_skill = (ROOT_DIR / ".agents" / "skills" / "brandingwork" / "SKILL.md").read_text(encoding="utf-8")
    portable_skill = (ROOT_DIR / "portable-skills" / "brandingwork" / "SKILL.md").read_text(encoding="utf-8")
    brandingwork_rule = (ROOT_DIR / ".agents" / "rules" / "brandingwork.md").read_text(encoding="utf-8")
    brand_standard = (
        ROOT_DIR / ".agents" / "plugins" / "egm" / "resources" / "document_standards" / "tec360-brand-standard.md"
    ).read_text(encoding="utf-8")
    critic_agent = (ROOT_DIR / ".agents" / "plugins" / "egm" / "agents" / "brand_visual_critic.md").read_text(
        encoding="utf-8"
    )

    plugin_manifest = json.loads((plugin_dir / "plugin.json").read_text(encoding="utf-8"))
    assert plugin_manifest.get("name") == "modern-web-guidance"
    assert plugin_manifest.get("version") == "1.0.1"

    assert (skill_dir / "SKILL.md").exists()
    assert (skill_dir / "modern-web.mjs").exists()
    assert (skill_dir / "gen" / "guides.json").exists()

    for skill_text in (brandingwork_skill, portable_skill):
        assert "modern-web-guidance" in skill_text
        assert "search" in skill_text
        assert "retrieve" in skill_text
        assert "legacy-scan" in skill_text
        assert "### Modern Web Guidance" in skill_text

    assert "modern-web-guidance" in brandingwork_rule
    assert "Rule 5: Modern Web Platform" in brand_standard
    assert "Rule 5: Modern Web Platform" in critic_agent


def test_ca7_unslop_skill_bilingual_scanner_and_brandingwork_desaturation(tmp_path):
    """CA-7: Núcleo magro de unslop, soporte bilingüe EN/ES, guardrails Tec360 y des-saturación v4.0."""
    unslop_dir = ROOT_DIR / ".agents" / "skills" / "unslop"
    scanner_script = unslop_dir / "scripts" / "banned_phrase_scan.py"
    preservation_script = unslop_dir / "scripts" / "validate_preservation.py"

    assert (unslop_dir / "SKILL.md").exists()
    assert (unslop_dir / "references" / "core-contract.md").exists()
    assert (unslop_dir / "presets" / "crisp-human.md").exists()
    assert (unslop_dir / "references" / "packs" / "pack-es-tec360-ui.md").exists()
    assert scanner_script.exists()
    assert preservation_script.exists()

    # Evitar bloat de evals/ y plans/ del repo upstream dentro del workspace
    assert not (unslop_dir / "evals").exists()
    assert not (unslop_dir / "plans").exists()

    # 1) Texto en español con slop IA y términos prohibidos de marca debe ser detectado (sin declinar por idioma)
    slop_es = (
        "En el mundo actual, no es solo un GPS, es una solución integral de vanguardia "
        "con técnicos del SENA y TELEMETRÍA & SEGURIDAD para su flota corporativa."
    )
    res_slop = subprocess.run(
        [sys.executable, str(scanner_script)],
        input=slop_es.encode("utf-8"),
        capture_output=True,
        check=False,
    )
    assert res_slop.returncode == 1
    data_slop = json.loads(res_slop.stdout.decode("utf-8"))
    assert not data_slop.get("non_english", False)
    detected_phrases = {v["phrase"] for v in data_slop["violations"]}
    for expected in (
        "en el mundo actual",
        "no es solo",
        "solución integral de vanguardia",
        "sena",
        "telemetría & seguridad",
    ):
        assert expected in detected_phrases

    # 2) Copy limpio v4.0 de Tec360 en español debe pasar sin violaciones ni rechazo por idioma
    clean_es = (
        "Rastreo satelital Traccar cada 10 segundos y reacción en campo 24/7 "
        "con técnicos certificados. LAT 6.2088° N · LON 75.5671° W."
    )
    res_clean = subprocess.run(
        [sys.executable, str(scanner_script)],
        input=clean_es.encode("utf-8"),
        capture_output=True,
        check=False,
    )
    assert res_clean.returncode == 0
    data_clean = json.loads(res_clean.stdout.decode("utf-8"))
    assert not data_clean.get("non_english", False)
    assert data_clean["total_violations"] == 0

    # 3) validate_preservation.py verifica cifras y coordenadas críticas
    orig_file = tmp_path / "original.txt"
    trans_file = tmp_path / "transformed.txt"
    orig_file.write_text(
        "Cobertura en 10 segundos con técnicos certificados en $150,000 COP.",
        encoding="utf-8",
    )
    trans_file.write_text(
        "Reporte cada 10 segundos por técnicos certificados desde $150,000 COP.",
        encoding="utf-8",
    )
    res_pres = subprocess.run(
        [sys.executable, str(preservation_script), "--strict", str(orig_file), str(trans_file)],
        capture_output=True,
        check=False,
    )
    assert res_pres.returncode == 0
    assert json.loads(res_pres.stdout.decode("utf-8"))["passed"] is True

    # 4) Integración de unslop y des-saturación en brandingwork + sincronización v4.0
    brandingwork_skill = (ROOT_DIR / ".agents" / "skills" / "brandingwork" / "SKILL.md").read_text(encoding="utf-8")
    portable_skill = (ROOT_DIR / "portable-skills" / "brandingwork" / "SKILL.md").read_text(encoding="utf-8")
    brandingwork_rule = (ROOT_DIR / ".agents" / "rules" / "brandingwork.md").read_text(encoding="utf-8")
    brand_standard = (
        ROOT_DIR / ".agents" / "plugins" / "egm" / "resources" / "document_standards" / "tec360-brand-standard.md"
    ).read_text(encoding="utf-8")
    brand_guidelines = (ROOT_DIR / ".agents" / "skills" / "brand-guidelines" / "SKILL.md").read_text(encoding="utf-8")
    brand_style = (ROOT_DIR / ".agents" / "skills" / "brand-style-agent" / "SKILL.md").read_text(encoding="utf-8")

    for doc in (brandingwork_skill, portable_skill, brandingwork_rule, brand_standard):
        assert "unslop" in doc
        assert "banned_phrase_scan.py" in doc

    assert "únicamente a `egm-brand-visual`" in brandingwork_skill
    assert "#0B0B0D" in brand_guidelines and "#5A29E4" in brand_guidelines
    assert "#050810" not in brand_guidelines and "#00F0FF" not in brand_guidelines
    assert "#0B0B0D" in brand_style and "#E2E8F0" in brand_style
    assert "auroras de seda" not in brand_style.lower()


def test_ca8_cloudflare_security_audit_and_securitywork_pipeline(tmp_path):
    """CA-8: Skill oficial cloudflare/security-audit-skill, validadores Windows/POSIX y flujo securitywork."""
    from urllib.parse import quote

    audit_dir = ROOT_DIR / ".agents" / "skills" / "security-audit"
    required_core = [
        "SKILL.md",
        "RECONNAISSANCE.md",
        "HUNTING.md",
        "ATTACK-CLASSES.md",
        "VALIDATION-AND-REPORTING.md",
        "report-schema.json",
        "validate-coverage-ledger.cjs",
        "validate-coverage-ledger.test.cjs",
        "validate-findings.cjs",
        "validate-findings.test.cjs",
    ]
    companions = [
        "AI-AND-LLM.md",
        "CLIENT-SIDE.md",
        "CLOUD-AND-DEPLOYMENT.md",
        "DATA-ISOLATION-AND-LIFECYCLE.md",
        "DESKTOP-MOBILE-AND-LOCAL-IPC.md",
        "MEMORY-SAFETY-AND-BINARY.md",
        "PROTOCOLS-RPC-AND-MESSAGING.md",
        "RESOURCE-EXHAUSTION-AND-AVAILABILITY.md",
        "SUPPLY-CHAIN-AND-RELEASE.md",
        "WEB-PROTOCOL-AND-AUTH.md",
    ]
    for name in required_core + companions:
        assert (audit_dir / name).exists(), f"Falta {name} en .agents/skills/security-audit/"

    # 1) Suites de tests oficiales de Cloudflare en Node.js (con soporte win32 habilitado)
    for test_file in ("validate-coverage-ledger.test.cjs", "validate-findings.test.cjs"):
        res_node_test = subprocess.run(
            ["node", str(audit_dir / test_file)],
            capture_output=True,
            text=True,
            encoding="utf-8",
            check=False,
        )
        assert res_node_test.returncode == 0, res_node_test.stdout + res_node_test.stderr

    # 2) Validación CLI real sobre coverage-ledger.json y findings.json válidos
    canonical_refs = {
        "surface": "backend/app/api/credits.py#POST /credits/topups",
        "boundary": "backend/app/services/topup_service.py#require_owner",
        "subsystem": "backend/credits",
        "attack_class": "DATA-ISOLATION-AND-LIFECYCLE.md#Tenant and owner isolation",
    }
    coverage_id = "::".join(
        quote(canonical_refs[field], safe="-._~")
        for field in ("surface", "boundary", "subsystem", "attack_class")
    )
    ledger_payload = [
        {
            "coverage_id": coverage_id,
            "canonical_refs": canonical_refs,
            "surface": "Topup request endpoint",
            "boundary": "Workshop owner/manager authorization",
            "subsystem": "Credits API",
            "attack_class": "Tenant isolation",
            "starting_paths": ["backend/app/api/credits.py", "backend/app/services/topup_service.py"],
            "ordinary_attack_class_block": "ATTACK-CLASSES.md#Access control",
            "selected_companion_blocks": ["DATA-ISOLATION-AND-LIFECYCLE.md#Tenant and owner isolation"],
            "excluded_blocks": [{"block": "MEMORY-SAFETY-AND-BINARY.md#Buffer bounds", "reason": "Pure Python target."}],
            "prior_status": "new",
            "attempts": [],
            "wave": 1,
            "status": "planned",
            "agent_id": None,
            "reviewed_paths": [],
            "local_checks": [],
            "result_fingerprints": [],
            "unresolved": [],
        }
    ]
    ledger_file = tmp_path / "coverage-ledger.json"
    ledger_file.write_text(json.dumps(ledger_payload), encoding="utf-8")

    res_ledger = subprocess.run(
        ["node", str(audit_dir / "validate-coverage-ledger.cjs"), str(ledger_file)],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=False,
    )
    assert res_ledger.returncode == 0, res_ledger.stderr
    assert "PASS: 1 coverage units valid" in res_ledger.stdout

    findings_payload = [
        {
            "verdict": "confirmed",
            "fingerprint": "backend-credits-idor-example",
            "title": "Workshop recharge boundary check",
            "description": "A workshop technician attempts to initiate a workshop recharge without owner role.",
            "root_cause": "Missing role validation on target workshop topup entrypoint.",
            "intended_behavior": "Only workshop owners or managers can create workshop topups.",
            "trace": [
                {
                    "kind": "entrypoint",
                    "file": "backend/app/api/credits.py",
                    "line": 120,
                    "scope": "create_topup_request",
                    "description": "Receives authenticated technician topup payload.",
                },
                {
                    "kind": "sink",
                    "file": "backend/app/services/topup_service.py",
                    "line": 85,
                    "scope": "validate_workshop_actor",
                    "description": "Applies role boundary check.",
                },
            ],
            "evidence": [
                {
                    "file": "backend/app/services/topup_service.py",
                    "line": 85,
                    "description": "Authorization decision point verified against role matrix.",
                }
            ],
            "conditions": [],
            "execution": {
                "attacker_perspective": "Authenticated workshop technician member.",
                "payloads": ["{" "\"amount_cop\": 50000}"],
                "instructions": ["Invoke local FastAPI TestClient in offline test suite."],
                "observed_result": "Rejected cleanly when role guard is active.",
            },
            "remediation": {"strategy": "Enforce owner or manager role at topup service entry."},
            "severity": {
                "likelihood": {"score": "low", "reason": "Requires authenticated member account."},
                "impact": {"score": "medium", "reason": "Unauthorized balance request initiation."},
                "overall_severity": "low",
            },
            "confidence": {"score": "high", "reason": "Verified via unit test harness."},
        }
    ]
    findings_file = tmp_path / "findings.json"
    findings_file.write_text(json.dumps(findings_payload), encoding="utf-8")

    res_findings = subprocess.run(
        ["node", str(audit_dir / "validate-findings.cjs"), str(findings_file)],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=False,
    )
    assert res_findings.returncode == 0, res_findings.stderr
    assert "PASS: 1 findings valid" in res_findings.stdout

    # 3) Verificar skills, reglas, AGENTS.md, .gitignore y paquete portable de securitywork
    sec_skill = (ROOT_DIR / ".agents" / "skills" / "securitywork" / "SKILL.md").read_text(encoding="utf-8")
    sec_rule = (ROOT_DIR / ".agents" / "rules" / "securitywork.md").read_text(encoding="utf-8")
    portable_sec = (ROOT_DIR / "portable-skills" / "securitywork" / "SKILL.md").read_text(encoding="utf-8")
    portable_readme = (ROOT_DIR / "portable-skills" / "securitywork" / "README.md").read_text(encoding="utf-8")
    agents_md = (ROOT_DIR / "AGENTS.md").read_text(encoding="utf-8")
    gitignore_txt = (ROOT_DIR / ".gitignore").read_text(encoding="utf-8")

    for content in (sec_skill, sec_rule, portable_sec):
        assert "security-audit" in content
        assert "validate-coverage-ledger.cjs" in content
        assert "validate-findings.cjs" in content
        assert "needs_validation" in content
        assert "GO" in content

    assert "securitywork" in portable_readme
    assert "Securitywork Pipeline" in agents_md
    assert ".security-audit/" in gitignore_txt


def test_ca7_nginx_https_www_canonical_redirect_to_root_domain():
    """CA-7: HTTPS en www.tec-360.tech redirige con 301 fijo a tec-360.tech sin reflejar $host."""
    nginx_conf = (ROOT_DIR / "nginx" / "nginx.conf").read_text(encoding="utf-8")

    # Bloque HTTPS dedicado exclusivamente a www.tec-360.tech -> 301 tec-360.tech
    assert "server_name www.tec-360.tech;" in nginx_conf
    assert "server_name tec-360.tech;" in nginx_conf
    assert "server_name tec-360.tech www.tec-360.tech;\n\n        # --- SSL Certificates ---" not in nginx_conf
    assert "return 301 https://tec-360.tech$request_uri;" in nginx_conf
    assert "https://$host$request_uri" not in nginx_conf


def test_ca8_nginx_ignores_nextjs_year_smaxage_and_deploy_purges_cache():
    """CA-8: Nginx ignora s-maxage=31536000 de Next.js en HTML público y deploy.yml purga /var/cache/nginx."""
    nginx_conf = (ROOT_DIR / "nginx" / "nginx.conf").read_text(encoding="utf-8")
    deploy_yml = (ROOT_DIR / ".github" / "workflows" / "deploy.yml").read_text(encoding="utf-8")

    # Extraer el bloque HTTPS location / { ... } para verificar directivas dentro del bloque exacto
    location_root = nginx_conf.rsplit("location / {", maxsplit=1)[1]
    assert "proxy_ignore_headers Cache-Control;" in location_root
    assert "proxy_hide_header Cache-Control;" in location_root
    assert 'add_header Cache-Control "public, max-age=0, must-revalidate" always;' in location_root

    # El despliegue debe limpiar /var/cache/nginx/* antes de levantar nginx actualizado
    assert "rm -rf /var/cache/nginx/*" in deploy_yml

