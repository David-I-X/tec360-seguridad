#!/bin/bash
# ==============================================================================
# Deploy Idempotente de Traccar 6.6 en Perla (10.0.1.56) vía Rose Diamond (Bastión)
# Uso desde Rose Diamond:
#   bash deploy-perla.sh [ruta_staging_traccar] [ruta_llave_perla]
# ==============================================================================

set -euo pipefail

STAGE_DIR="${1:-/opt/tec360-seguridad/TRACCAR}"
PERLA_KEY="${2:-$STAGE_DIR/ssh-key-perla.key}"
PERLA_HOST="ubuntu@10.0.1.56"
PERLA_IP="10.0.1.56"
ROSE_PRIVATE_IP="10.0.0.180"
GPS_PORTS="5001,5002,5004,5006,5011,5013,5015,5016,5020,5023,5027,5055"

echo "🔧 [1/4] Configurando reenvío IP y NAT (DNAT/MASQUERADE) en Rose Diamond..."
if ! sysctl -n net.ipv4.ip_forward | grep -q '^1$'; then
  echo "net.ipv4.ip_forward=1" | sudo tee /etc/sysctl.d/99-tec360-forward.conf >/dev/null
  sudo sysctl -w net.ipv4.ip_forward=1 >/dev/null
fi

add_nat_rule() {
  local chain="$1"
  shift
  if ! sudo iptables -t nat -C "$chain" "$@" 2>/dev/null; then
    sudo iptables -t nat -A "$chain" "$@"
  fi
}

add_nat_rule PREROUTING -p tcp -m multiport --dports "$GPS_PORTS" -j DNAT --to-destination "$PERLA_IP"
add_nat_rule PREROUTING -p udp -m multiport --dports "$GPS_PORTS" -j DNAT --to-destination "$PERLA_IP"
add_nat_rule POSTROUTING -d "$PERLA_IP" -j MASQUERADE

if ! sudo iptables -C FORWARD -d "$PERLA_IP" -p tcp -m multiport --dports "$GPS_PORTS" -j ACCEPT 2>/dev/null; then
  sudo iptables -I FORWARD -d "$PERLA_IP" -p tcp -m multiport --dports "$GPS_PORTS" -j ACCEPT
fi
if ! sudo iptables -C FORWARD -d "$PERLA_IP" -p udp -m multiport --dports "$GPS_PORTS" -j ACCEPT 2>/dev/null; then
  sudo iptables -I FORWARD -d "$PERLA_IP" -p udp -m multiport --dports "$GPS_PORTS" -j ACCEPT
fi
if ! sudo iptables -C FORWARD -s "$PERLA_IP" -m state --state RELATED,ESTABLISHED -j ACCEPT 2>/dev/null; then
  sudo iptables -I FORWARD -s "$PERLA_IP" -m state --state RELATED,ESTABLISHED -j ACCEPT
fi

if command -v netfilter-persistent >/dev/null 2>&1; then
  sudo netfilter-persistent save >/dev/null || true
fi

echo "🔑 [2/4] Verificando llave SSH hacia Perla ($PERLA_HOST)..."
TMP_KEY="/tmp/tec360-perla.key"
cp "$PERLA_KEY" "$TMP_KEY"
tr -d '\r' < "$TMP_KEY" > "${TMP_KEY}.lf" && mv "${TMP_KEY}.lf" "$TMP_KEY"
chmod 600 "$TMP_KEY"

KNOWN_HOSTS_FILE="${PERLA_KNOWN_HOSTS:-$HOME/.ssh/known_hosts}"
if [ ! -f "$KNOWN_HOSTS_FILE" ] || ! grep -q "$PERLA_IP" "$KNOWN_HOSTS_FILE" 2>/dev/null; then
  echo "❌ Falta la huella SSH verificada de $PERLA_IP en $KNOWN_HOSTS_FILE (agrégala antes con ssh-keyscan verificado)."
  exit 1
fi

SSH_OPTS="-i $TMP_KEY -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$KNOWN_HOSTS_FILE -o ConnectTimeout=10"

echo "📦 [3/4] Copiando manifiestos TRACCAR a /opt/traccar-server/ en Perla..."
ssh $SSH_OPTS "$PERLA_HOST" "sudo mkdir -p /opt/traccar-server && sudo chown -R ubuntu:ubuntu /opt/traccar-server"

for fname in docker-compose.yml traccar.xml .env.example setup-oci-perla.sh; do
  tr -d '\r' < "$STAGE_DIR/$fname" > "/tmp/$fname"
  scp -i "$TMP_KEY" -o StrictHostKeyChecking=yes -o "UserKnownHostsFile=$KNOWN_HOSTS_FILE" "/tmp/$fname" "$PERLA_HOST:/opt/traccar-server/$fname"
  rm -f "/tmp/$fname"
done

WEBHOOK_SECRET=""
if [ -f /opt/tec360-seguridad/.env.production ]; then
  WEBHOOK_SECRET=$(grep '^TRACCAR_WEBHOOK_SECRET=' /opt/tec360-seguridad/.env.production 2>/dev/null | cut -d'=' -f2- | tr -d '\r"' || true)
fi

if [ -z "$WEBHOOK_SECRET" ]; then
  echo "❌ TRACCAR_WEBHOOK_SECRET no está definido en /opt/tec360-seguridad/.env.production; abortando."
  rm -f "$TMP_KEY"
  exit 1
fi

echo "🚀 [4/4] Aprovisionando Docker/firewall y levantando Traccar en Perla..."
ssh $SSH_OPTS "$PERLA_HOST" bash -s -- "$WEBHOOK_SECRET" "$ROSE_PRIVATE_IP" <<'REMOTE_SCRIPT'
set -euo pipefail
WEBHOOK_SECRET="${1:?TRACCAR_WEBHOOK_SECRET requerido}"
ROSE_PRIVATE_IP="${2:-10.0.0.180}"
export NEEDRESTART_MODE=a

cd /opt/traccar-server
if ! command -v docker >/dev/null 2>&1; then
  bash /opt/traccar-server/setup-oci-perla.sh
else
  # Asegurar sysctl y reglas firewall (INPUT + DOCKER-USER) aunque Docker ya estuviera instalado
  GPS_PORTS="5001,5002,5004,5006,5011,5013,5015,5016,5020,5023,5027,5055"
  sudo iptables -C INPUT -s "${ROSE_PRIVATE_IP:-10.0.0.180}/32" -p tcp --dport 8082 -j ACCEPT 2>/dev/null || sudo iptables -I INPUT -s "${ROSE_PRIVATE_IP:-10.0.0.180}/32" -p tcp --dport 8082 -j ACCEPT
  sudo iptables -N DOCKER-USER 2>/dev/null || true
  sudo iptables -C DOCKER-USER -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN 2>/dev/null || sudo iptables -I DOCKER-USER 1 -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN
  sudo iptables -C DOCKER-USER -s "${ROSE_PRIVATE_IP:-10.0.0.180}/32" -p tcp --dport 8082 -j RETURN 2>/dev/null || sudo iptables -I DOCKER-USER 2 -s "${ROSE_PRIVATE_IP:-10.0.0.180}/32" -p tcp --dport 8082 -j RETURN
  sudo iptables -C DOCKER-USER -p tcp --dport 8082 -j DROP 2>/dev/null || sudo iptables -I DOCKER-USER 3 -p tcp --dport 8082 -j DROP
  sudo iptables -C INPUT -p tcp -m multiport --dports "$GPS_PORTS" -j ACCEPT 2>/dev/null || sudo iptables -I INPUT -p tcp -m multiport --dports "$GPS_PORTS" -j ACCEPT
  sudo iptables -C INPUT -p udp -m multiport --dports "$GPS_PORTS" -j ACCEPT 2>/dev/null || sudo iptables -I INPUT -p udp -m multiport --dports "$GPS_PORTS" -j ACCEPT
  if command -v netfilter-persistent >/dev/null 2>&1; then
    sudo netfilter-persistent save >/dev/null || true
  fi
fi

if [ ! -f /opt/traccar-server/.env ]; then
  cp /opt/traccar-server/.env.example /opt/traccar-server/.env
  RAND_DB_PWD=$(openssl rand -hex 20)
  sed -i "s|CAMBIAR_CONTRASENA_SEGURA_TRACCAR_2026|$RAND_DB_PWD|g" /opt/traccar-server/.env
  if [ -n "$WEBHOOK_SECRET" ]; then
    sed -i "s|CAMBIAR_SECRETO_WEBHOOK_TRACCAR_2026|$WEBHOOK_SECRET|g" /opt/traccar-server/.env
  else
    RAND_WH_SEC=$(openssl rand -hex 24)
    sed -i "s|CAMBIAR_SECRETO_WEBHOOK_TRACCAR_2026|$RAND_WH_SEC|g" /opt/traccar-server/.env
  fi
  sed -i "s|10.0.0.180|$ROSE_PRIVATE_IP|g" /opt/traccar-server/.env
fi

sudo docker compose up -d
DB_PWD=$(grep '^TRACCAR_DB_PASSWORD=' /opt/traccar-server/.env | cut -d'=' -f2- | tr -d '\r"')
printf '%s\n' "SELECT format('ALTER USER traccar WITH PASSWORD %L', :'db_pwd') \gexec" | sudo docker exec -i traccar_db psql -U traccar -d traccar -v ON_ERROR_STOP=1 -v db_pwd="$DB_PWD" >/dev/null
sudo docker restart traccar_server >/dev/null
sudo docker compose ps
REMOTE_SCRIPT

rm -f "$TMP_KEY"

echo "🩺 Verificando API REST de Traccar en http://$PERLA_IP:8082/api/server..."
for i in $(seq 1 15); do
  CODE=$(curl -s -o /dev/null -w "%{http_code}" "http://$PERLA_IP:8082/api/server" || echo "000")
  if [ "$CODE" = "200" ]; then
    echo "✅ Traccar 6.6 en Perla respondiendo HTTP 200 en http://$PERLA_IP:8082/api/server"
    exit 0
  fi
  echo "⏳ Esperando arranque de Traccar ($i/15 - HTTP $CODE)..."
  sleep 3
done

echo "❌ Traccar no respondió HTTP 200 tras 45s. Revisa 'sudo docker compose logs' en Perla."
exit 1
