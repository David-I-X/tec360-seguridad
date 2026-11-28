"""
Semilla inicial de catálogo GPS multimarca, planes SIM (Colombia) y planes de suscripción.
"""
import json
import logging
from sqlmodel import Session, select

from app.models.gps import (
    GpsDeviceModel,
    GpsPlan,
    IdFormatRule,
    SimPlan,
)

logger = logging.getLogger(__name__)

GT06_TEMPLATES = [
    {"step": 1, "title": "Configurar APN del operador", "cmd": "APN,{apn},{apn_user},{apn_pass}#"},
    {"step": 2, "title": "Apuntar al servidor Tec360", "cmd": "SERVER,1,{server_dns},{port},0#"},
    {"step": 3, "title": "Fijar zona horaria UTC 0 (obligatorio)", "cmd": "GMT,E,0,0#"},
    {"step": 4, "title": "Intervalo de reporte (20s mov / 30min quieto)", "cmd": "TIMER,20,1800#"},
    {"step": 5, "title": "Habilitar transmisión GPRS", "cmd": "GPRSSET#"},
]

COBAN_TEMPLATES = [
    {"step": 1, "title": "Inicializar equipo", "cmd": "begin{password}"},
    {"step": 2, "title": "Configurar APN del operador", "cmd": "apn{password} {apn}"},
    {"step": 3, "title": "Apuntar a IP pública Tec360", "cmd": "adminip{password} {server_ip} {port}"},
    {"step": 4, "title": "Fijar zona horaria UTC 0 (obligatorio)", "cmd": "time zone{password} 0"},
    {"step": 5, "title": "Activar modo GPRS", "cmd": "gprs{password}"},
    {"step": 6, "title": "Intervalo de reporte", "cmd": "fix020s030m***n{password}"},
]

SINOTRACK_H02_TEMPLATES = [
    {"step": 1, "title": "Configurar APN del operador", "cmd": "803{password} {apn} {apn_user} {apn_pass}"},
    {"step": 2, "title": "Apuntar a IP pública Tec360", "cmd": "804{password} {server_ip} {port}"},
    {"step": 3, "title": "Fijar zona horaria UTC 0 (obligatorio)", "cmd": "896{password}E00"},
    {"step": 4, "title": "Activar modo GPRS", "cmd": "710{password}"},
    {"step": 5, "title": "Intervalo de reporte cada 20s", "cmd": "805{password} 20"},
]

TELTONIKA_TEMPLATES = [
    {
        "step": 1,
        "title": "Configurar APN, servidor Tec360 y protocolo TCP",
        "cmd": "{password}setparam 2001:{apn};2002:{apn_user};2003:{apn_pass};2004:{server_dns};2005:{port};2006:0",
    },
]

SUNTECH_TEMPLATES = [
    {
        "step": 1,
        "title": "Configurar red APN y servidor Tec360",
        "cmd": "ST300NTW;{id};02;1;{apn};{apn_user};{apn_pass};{server_ip};{port};;;0",
    },
]

INITIAL_DEVICE_MODELS = [
    {
        "brand": "Jimi IoT / Protrack",
        "model": "VT08F (4G)",
        "traccar_protocol": "gt06",
        "port": 5023,
        "network_type": "4G",
        "id_format_rule": IdFormatRule.full_15.value,
        "default_device_password": "",
        "supports_dns": True,
        "sms_setup_templates": GT06_TEMPLATES,
        "cmd_engine_stop_sms": "RELAY,1#",
        "cmd_engine_resume_sms": "RELAY,0#",
        "is_generic": False,
    },
    {
        "brand": "Jimi IoT / Protrack",
        "model": "VT05S",
        "traccar_protocol": "gt06",
        "port": 5023,
        "network_type": "2G",
        "id_format_rule": IdFormatRule.full_15.value,
        "default_device_password": "",
        "supports_dns": True,
        "sms_setup_templates": GT06_TEMPLATES,
        "cmd_engine_stop_sms": "RELAY,1#",
        "cmd_engine_resume_sms": "RELAY,0#",
        "is_generic": False,
    },
    {
        "brand": "Jimi IoT / Concox",
        "model": "JM-VL03 (4G)",
        "traccar_protocol": "gt06",
        "port": 5023,
        "network_type": "4G",
        "id_format_rule": IdFormatRule.full_15.value,
        "default_device_password": "",
        "supports_dns": True,
        "sms_setup_templates": GT06_TEMPLATES,
        "cmd_engine_stop_sms": "RELAY,1#",
        "cmd_engine_resume_sms": "RELAY,0#",
        "is_generic": False,
    },
    {
        "brand": "Concox / Wanway",
        "model": "GT06N / WeTrack2",
        "traccar_protocol": "gt06",
        "port": 5023,
        "network_type": "2G",
        "id_format_rule": IdFormatRule.full_15.value,
        "default_device_password": "",
        "supports_dns": True,
        "sms_setup_templates": GT06_TEMPLATES,
        "cmd_engine_stop_sms": "RELAY,1#",
        "cmd_engine_resume_sms": "RELAY,0#",
        "is_generic": False,
    },
    {
        "brand": "Coban",
        "model": "TK103 / TK303 / TK403",
        "traccar_protocol": "gps103",
        "port": 5001,
        "network_type": "2G",
        "id_format_rule": IdFormatRule.full_15.value,
        "default_device_password": "123456",
        "supports_dns": False,
        "sms_setup_templates": COBAN_TEMPLATES,
        "cmd_engine_stop_sms": "stop{password}",
        "cmd_engine_resume_sms": "resume{password}",
        "is_generic": False,
    },
    {
        "brand": "Sinotrack",
        "model": "ST-901 / ST-902 / ST-907 (H02)",
        "traccar_protocol": "h02",
        "port": 5013,
        "network_type": "2G",
        "id_format_rule": IdFormatRule.sinotrack_10.value,
        "default_device_password": "0000",
        "supports_dns": False,
        "sms_setup_templates": SINOTRACK_H02_TEMPLATES,
        "cmd_engine_stop_sms": "940{password}",
        "cmd_engine_resume_sms": "941{password}",
        "is_generic": False,
    },
    {
        "brand": "Sinotrack",
        "model": "ST-901 4G / J16 (JT808)",
        "traccar_protocol": "jt808",
        "port": 5015,
        "network_type": "4G",
        "id_format_rule": IdFormatRule.last_11.value,
        "default_device_password": "0000",
        "supports_dns": True,
        "sms_setup_templates": [
            {"step": 1, "title": "Configurar APN del operador", "cmd": "APN,{apn}#"},
            {"step": 2, "title": "Apuntar al servidor Tec360 JT808", "cmd": "SERVER,1,{server_dns},{port},0#"},
            {"step": 3, "title": "Fijar zona horaria UTC 0", "cmd": "GMT,E,0,0#"},
        ],
        "cmd_engine_stop_sms": "940{password}",
        "cmd_engine_resume_sms": "941{password}",
        "is_generic": False,
    },
    {
        "brand": "Teltonika",
        "model": "FMB920 / FMC920 / FMC130 (4G)",
        "traccar_protocol": "teltonika",
        "port": 5027,
        "network_type": "4G",
        "id_format_rule": IdFormatRule.full_15.value,
        "default_device_password": "  ",
        "supports_dns": True,
        "sms_setup_templates": TELTONIKA_TEMPLATES,
        "cmd_engine_stop_sms": "{password}setdigout 1",
        "cmd_engine_resume_sms": "{password}setdigout 0",
        "is_generic": False,
    },
    {
        "brand": "Suntech",
        "model": "ST310U / ST340 / ST4310",
        "traccar_protocol": "suntech",
        "port": 5011,
        "network_type": "4G",
        "id_format_rule": IdFormatRule.full_15.value,
        "default_device_password": "",
        "supports_dns": False,
        "sms_setup_templates": SUNTECH_TEMPLATES,
        "cmd_engine_stop_sms": "ST300CMD;{id};02;Enable1",
        "cmd_engine_resume_sms": "ST300CMD;{id};02;Disable1",
        "is_generic": False,
    },
    {
        "brand": "Queclink",
        "model": "GV55 / GV300 / GL300",
        "traccar_protocol": "gl200",
        "port": 5004,
        "network_type": "4G",
        "id_format_rule": IdFormatRule.full_15.value,
        "default_device_password": "gv55",
        "supports_dns": True,
        "sms_setup_templates": [
            {
                "step": 1,
                "title": "Configurar portador GPRS y servidor Tec360",
                "cmd": "AT+GTBSI={password},{apn},{apn_user},{apn_pass},,,,FFFF$",
            },
            {
                "step": 2,
                "title": "Apuntar servidor Tec360",
                "cmd": "AT+GTSRI={password},3,,1,{server_dns},{port},,,0,0,0,0,,,,FFFF$",
            },
        ],
        "cmd_engine_stop_sms": "AT+GTOUT={password},1,,,0,0,0,0,0,0,,FFFF$",
        "cmd_engine_resume_sms": "AT+GTOUT={password},0,,,0,0,0,0,0,0,,FFFF$",
        "is_generic": False,
    },
    {
        "brand": "Meitrack",
        "model": "MVT380 / T366 / T399",
        "traccar_protocol": "meitrack",
        "port": 5020,
        "network_type": "4G",
        "id_format_rule": IdFormatRule.full_15.value,
        "default_device_password": "0000",
        "supports_dns": False,
        "sms_setup_templates": [
            {
                "step": 1,
                "title": "Configurar GPRS y servidor Tec360",
                "cmd": "{password},A21,2,{server_ip},{port},{apn},{apn_user},{apn_pass}",
            },
            {"step": 2, "title": "Fijar zona horaria UTC 0", "cmd": "{password},B36,0"},
        ],
        "cmd_engine_stop_sms": "{password},C01,0,12222",
        "cmd_engine_resume_sms": "{password},C01,0,02222",
        "is_generic": False,
    },
    {
        "brand": "Genérico",
        "model": "Protocolo GT06 (Puerto 5023)",
        "traccar_protocol": "gt06",
        "port": 5023,
        "network_type": "4G",
        "id_format_rule": IdFormatRule.full_15.value,
        "default_device_password": "",
        "supports_dns": True,
        "sms_setup_templates": GT06_TEMPLATES,
        "cmd_engine_stop_sms": "RELAY,1#",
        "cmd_engine_resume_sms": "RELAY,0#",
        "is_generic": True,
    },
    {
        "brand": "Genérico",
        "model": "Protocolo Coban GPS103 (Puerto 5001)",
        "traccar_protocol": "gps103",
        "port": 5001,
        "network_type": "2G",
        "id_format_rule": IdFormatRule.full_15.value,
        "default_device_password": "123456",
        "supports_dns": False,
        "sms_setup_templates": COBAN_TEMPLATES,
        "cmd_engine_stop_sms": "stop{password}",
        "cmd_engine_resume_sms": "resume{password}",
        "is_generic": True,
    },
    {
        "brand": "Genérico",
        "model": "Protocolo Sinotrack H02 (Puerto 5013)",
        "traccar_protocol": "h02",
        "port": 5013,
        "network_type": "2G",
        "id_format_rule": IdFormatRule.sinotrack_10.value,
        "default_device_password": "0000",
        "supports_dns": False,
        "sms_setup_templates": SINOTRACK_H02_TEMPLATES,
        "cmd_engine_stop_sms": "940{password}",
        "cmd_engine_resume_sms": "941{password}",
        "is_generic": True,
    },
    {
        "brand": "Traccar Client",
        "model": "App Celular / Pruebas OsmAnd (Puerto 5055)",
        "traccar_protocol": "osmand",
        "port": 5055,
        "network_type": "4G",
        "id_format_rule": IdFormatRule.full_15.value,
        "default_device_password": "",
        "supports_dns": True,
        "sms_setup_templates": [
            {
                "step": 1,
                "title": "Configurar URL en App Traccar Client",
                "cmd": "http://{server_dns}:{port}/?id={id}",
            }
        ],
        "cmd_engine_stop_sms": "",
        "cmd_engine_resume_sms": "",
        "is_generic": True,
    },
]

INITIAL_SIM_PLANS = [
    {
        "operator": "Claro",
        "package_name": "Datos GPS 30 días (Claro Prepago / M2M)",
        "recharge_cost_cop": 7000.0,
        "validity_days": 30,
        "apn": "internet.comcel.com.co",
        "apn_user": "",
        "apn_pass": "",
    },
    {
        "operator": "Movistar",
        "package_name": "Datos GPS 30 días (Movistar Prepago)",
        "recharge_cost_cop": 7000.0,
        "validity_days": 30,
        "apn": "internet.movistar.com.co",
        "apn_user": "movistar",
        "apn_pass": "movistar",
    },
    {
        "operator": "Tigo",
        "package_name": "Datos GPS 30 días (Tigo Prepago)",
        "recharge_cost_cop": 7000.0,
        "validity_days": 30,
        "apn": "web.colombiamovil.com.co",
        "apn_user": "",
        "apn_pass": "",
    },
    {
        "operator": "WOM",
        "package_name": "Datos GPS 30 días (WOM Prepago)",
        "recharge_cost_cop": 6500.0,
        "validity_days": 30,
        "apn": "internet",
        "apn_user": "",
        "apn_pass": "",
    },
]

INITIAL_GPS_PLANS = [
    {
        "code": "monthly",
        "name": "Plan Mensual Tec360 GPS",
        "months": 1,
        "tec360_margin_cop": 15000.0,
        "discount_pct": 0.0,
    },
    {
        "code": "quarterly",
        "name": "Plan Trimestral Tec360 GPS",
        "months": 3,
        "tec360_margin_cop": 40000.0,
        "discount_pct": 11.0,
    },
    {
        "code": "annual",
        "name": "Plan Anual Tec360 GPS (2 meses gratis)",
        "months": 12,
        "tec360_margin_cop": 145000.0,
        "discount_pct": 19.0,
    },
]


def seed_gps_catalog(session: Session) -> None:
    """Siembra idempotentemente modelos GPS, planes SIM y planes de suscripción."""
    try:
        for item in INITIAL_DEVICE_MODELS:
            existing = session.exec(
                select(GpsDeviceModel).where(
                    GpsDeviceModel.brand == item["brand"],
                    GpsDeviceModel.model == item["model"],
                )
            ).first()
            if not existing:
                session.add(
                    GpsDeviceModel(
                        brand=item["brand"],
                        model=item["model"],
                        traccar_protocol=item["traccar_protocol"],
                        port=item["port"],
                        network_type=item["network_type"],
                        id_format_rule=item["id_format_rule"],
                        default_device_password=item["default_device_password"],
                        supports_dns=item["supports_dns"],
                        sms_setup_templates=json.dumps(item["sms_setup_templates"], ensure_ascii=False),
                        cmd_engine_stop_sms=item["cmd_engine_stop_sms"],
                        cmd_engine_resume_sms=item["cmd_engine_resume_sms"],
                        is_generic=item["is_generic"],
                    )
                )

        for sim in INITIAL_SIM_PLANS:
            existing = session.exec(
                select(SimPlan).where(
                    SimPlan.operator == sim["operator"],
                    SimPlan.package_name == sim["package_name"],
                )
            ).first()
            if not existing:
                session.add(SimPlan(**sim))

        for plan in INITIAL_GPS_PLANS:
            existing = session.exec(
                select(GpsPlan).where(GpsPlan.code == plan["code"])
            ).first()
            if not existing:
                session.add(GpsPlan(**plan))

        session.commit()
        logger.info("Catálogo GPS (modelos, SIMs y planes) verificado/sembrado.")
    except Exception as e:
        logger.error(f"Error al sembrar catálogo GPS: {e}", exc_info=True)
        session.rollback()
