#!/bin/bash
# ==============================================================================
# Traccar — Script de Aprovisionamiento para Instancia Perla (Subred Privada OCI)
# Ubuntu 24.04 LTS ARM64 (aarch64)
# ==============================================================================

set -e

echo "🚀 Iniciando configuración de Perla (Traccar 6.6 en OCI)..."

# 1. Actualización del sistema y tuning de sockets para miles de GPS simultáneos
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get upgrade -y
sudo apt-get install -y ca-certificates curl gnupg lsb-release iptables-persistent

cat <<'EOF' | sudo tee /etc/sysctl.d/99-traccar-tuning.conf
net.core.somaxconn = 4096
net.ipv4.tcp_max_syn_backlog = 4096
net.ipv4.tcp_keepalive_time = 60
net.ipv4.tcp_keepalive_intvl = 15
net.ipv4.tcp_keepalive_probes = 4
EOF
sudo sysctl --system

# 2. Firewall: solo 8082 desde Rose Diamond en INPUT y DOCKER-USER + SSH desde subred OCI + los 12 puertos GPS homologados
sudo iptables -C INPUT -s 10.0.0.0/16 -p tcp --dport 22 -j ACCEPT 2>/dev/null || sudo iptables -I INPUT -s 10.0.0.0/16 -p tcp --dport 22 -j ACCEPT
sudo iptables -C INPUT -s 10.0.0.180/32 -p tcp --dport 8082 -j ACCEPT 2>/dev/null || sudo iptables -I INPUT -s 10.0.0.180/32 -p tcp --dport 8082 -j ACCEPT

# Reglas en cadena DOCKER-USER para bloquear acceso directo a puerto 8082 publicado por Docker fuera de Rose Diamond (10.0.0.180)
sudo iptables -N DOCKER-USER 2>/dev/null || true
sudo iptables -C DOCKER-USER -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN 2>/dev/null || sudo iptables -I DOCKER-USER 1 -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN
sudo iptables -C DOCKER-USER -s 10.0.0.180/32 -p tcp --dport 8082 -j RETURN 2>/dev/null || sudo iptables -I DOCKER-USER 2 -s 10.0.0.180/32 -p tcp --dport 8082 -j RETURN
sudo iptables -C DOCKER-USER -p tcp --dport 8082 -j DROP 2>/dev/null || sudo iptables -I DOCKER-USER 3 -p tcp --dport 8082 -j DROP

GPS_PORTS="5001,5002,5004,5006,5011,5013,5015,5016,5020,5023,5027,5055"
sudo iptables -C INPUT -p tcp -m multiport --dports "$GPS_PORTS" -j ACCEPT 2>/dev/null || sudo iptables -I INPUT -p tcp -m multiport --dports "$GPS_PORTS" -j ACCEPT
sudo iptables -C INPUT -p udp -m multiport --dports "$GPS_PORTS" -j ACCEPT 2>/dev/null || sudo iptables -I INPUT -p udp -m multiport --dports "$GPS_PORTS" -j ACCEPT
sudo netfilter-persistent save

# 3. Instalar Docker
if ! command -v docker &> /dev/null; then
    curl -fsSL https://get.docker.com -o get-docker.sh
    sudo sh get-docker.sh
    rm get-docker.sh
fi

sudo usermod -aG docker ubuntu

# 4. Directorio de Traccar
sudo mkdir -p /opt/traccar-server
sudo chown -R ubuntu:docker /opt/traccar-server
sudo chmod -R 775 /opt/traccar-server

echo "✅ Perla configurada con éxito."
echo ""
echo "📌 IMPORTANTE — Ejecutar en Rose Diamond (10.0.0.180 / 157.137.224.103) para reenviar los 12 puertos GPS a Perla (10.0.1.56):"
echo "  sudo sysctl -w net.ipv4.ip_forward=1"
echo "  sudo iptables -t nat -A PREROUTING -p tcp -m multiport --dports $GPS_PORTS -j DNAT --to-destination 10.0.1.56"
echo "  sudo iptables -t nat -A PREROUTING -p udp -m multiport --dports $GPS_PORTS -j DNAT --to-destination 10.0.1.56"
echo "  sudo iptables -t nat -A POSTROUTING -d 10.0.1.56 -j MASQUERADE"
echo "  sudo netfilter-persistent save"
