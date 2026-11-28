import ipaddress
from fastapi import Request
from slowapi import Limiter
from slowapi.util import get_remote_address


_TRUSTED_PROXY_NETWORKS = (
    ipaddress.ip_network("127.0.0.0/8"),
    ipaddress.ip_network("::1/128"),
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("172.16.0.0/12"),
    ipaddress.ip_network("192.168.0.0/16"),
)


def get_trusted_client_ip(request: Request) -> str:
    """
    Lee X-Real-IP o el primer salto de X-Forwarded-For únicamente cuando el peer directo
    pertenece a loopback o redes RFC1918 privadas (reverse proxy Nginx en Docker); de lo
    contrario retorna la IP directa.
    """
    remote = get_remote_address(request) or "127.0.0.1"
    try:
        peer_ip = ipaddress.ip_address(remote)
        if isinstance(peer_ip, ipaddress.IPv6Address) and peer_ip.ipv4_mapped:
            peer_ip = peer_ip.ipv4_mapped
        if any(peer_ip in net for net in _TRUSTED_PROXY_NETWORKS):
            x_real_ip = (request.headers.get("x-real-ip") or "").strip()
            if x_real_ip:
                return x_real_ip
            xff = (request.headers.get("x-forwarded-for") or "").strip()
            if xff:
                return xff.split(",")[0].strip()
    except ValueError:
        pass
    return remote


# Shared limiter instance with per-client IP extraction and default rate limit
limiter = Limiter(key_func=get_trusted_client_ip, default_limits=["60/minute"])
