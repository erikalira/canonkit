#!/usr/bin/env bash
# Instala o broker de credenciais. Rode como root, depois de revisar. Idempotente.
#   sudo broker/setup.sh --key CAMINHO.pem   instala (e MOVE a chave para o broker)
#   sudo broker/setup.sh                     atualiza código e política, mantendo a chave
#   sudo broker/setup.sh --key NOVA.pem      rotaciona a chave
#   sudo broker/setup.sh --uninstall         remove (a auditoria fica)
#   broker/setup.sh --dry-run [...]          mostra o que faria; não precisa de root
# Recusa um usuário que consegue virar root (sudo, docker, lxd, interop do WSL), salvo
# com --allow-weak-isolation. Rode a partir de uma cópia de root (ver README).
set -euo pipefail
PATH=/usr/sbin:/usr/bin:/sbin:/bin
umask 022

APP_ID=6456636
INSTALLATION_ID=199175138
OWNER=erikalira

LIB=/usr/local/lib/factory-broker
ETC=/etc/factory-broker
UNITS=/etc/systemd/system
SRC=$(cd -- "$(dirname -- "$(readlink -f -- "$0")")" && pwd)

key="" config="$SRC/../config.json" factory_user=${SUDO_USER:-} dry=0 uninstall=0 check=1 weak=0

die() { printf 'erro: %s\n' "$*" >&2; exit 1; }
warn() { printf 'AVISO: %s\n' "$*" >&2; }
run() {
  if ((dry)); then
    printf '+'; printf ' %q' "$@"; printf '\n'
  else
    "$@"
  fi
}

while (($#)); do
  case $1 in
    --key) key=${2:?--key exige um caminho}; shift ;;
    --config) config=${2:?--config exige um caminho}; shift ;;
    --user) factory_user=${2:?--user exige um nome}; shift ;;
    --dry-run) dry=1 ;;
    --uninstall) uninstall=1 ;;
    --no-check) check=0 ;;
    --allow-weak-isolation) weak=1 ;;
    *) die "opção desconhecida: $1" ;;
  esac
  shift
done

((dry)) || ((EUID == 0)) || die "rode com sudo"

if ((uninstall)); then
  run systemctl disable --now factory-broker.socket || true
  run systemctl stop factory-broker.service || true
  run rm -f "$UNITS/factory-broker.socket" "$UNITS/factory-broker.service"
  run systemctl daemon-reload
  run rm -rf "$LIB" "$ETC" /var/lib/factory-broker
  run userdel factory-broker || true
  run groupdel factory-client || true
  echo "Removido. A auditoria ficou em /var/log/factory-broker/."
  echo "Revogue também a chave na página da App (Private keys > Delete) ou suspenda a instalação."
  exit 0
fi

[[ -n $factory_user ]] || die "informe --user (o usuário que roda a fábrica)"
[[ $factory_user != root ]] || die "a fábrica não pode rodar como root"
id "$factory_user" >/dev/null 2>&1 || die "usuário inexistente: $factory_user"
for tool in python3 openssl git systemctl useradd usermod groupadd install runuser; do
  command -v "$tool" >/dev/null || die "dependência ausente: $tool"
done
if ! python3 -I "$SRC/factory_broker.py" host-check "$factory_user"; then
  ((weak)) || die "a chave não ficaria protegida. Corrija, ou assuma o risco com --allow-weak-isolation"
  warn "seguindo com isolamento fraco (--allow-weak-isolation)"
fi
if [[ ! -d /run/systemd/system ]]; then
  ((dry)) || die "systemd não está ativo. No WSL: em /etc/wsl.conf, [boot] systemd=true; depois, no Windows, wsl --shutdown"
  warn "systemd não está ativo"
fi
[[ -f $config ]] || die "config.json não encontrado: $config"

if [[ -n $key ]]; then
  [[ -f $key && ! -L $key ]] || die "a chave deve ser um arquivo comum: $key"
  # valida sem imprimir nada da chave
  ((dry)) || openssl pkey -in "$key" -noout >/dev/null 2>&1 || die "o arquivo não é uma chave privada válida"
elif [[ ! -f $ETC/app.pem ]] && ((!dry)); then
  die "primeira instalação: informe --key CAMINHO.pem"
fi

id factory-broker >/dev/null 2>&1 ||
  run useradd --system --user-group --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin factory-broker
getent group factory-client >/dev/null || run groupadd --system factory-client
run usermod -aG factory-client "$factory_user"

run install -d -o root -g root -m 0755 "$LIB" "$ETC"
run install -o root -g root -m 0755 "$SRC/factory_broker.py" "$LIB/"
run install -o root -g root -m 0644 "$SRC/factory-broker.socket" "$SRC/factory-broker.service" "$UNITS/"
# só acrescenta repositórios (write=false) e caminhos protegidos; nunca afrouxa a política
run python3 -I "$LIB/factory_broker.py" merge-policy "$config" "$ETC/policy.json" "$APP_ID" "$INSTALLATION_ID" "$OWNER"

if [[ -n $key ]]; then
  run install -o factory-broker -g factory-broker -m 0400 "$key" "$ETC/app.pem"
  run rm -f -- "$key"
  echo "A chave foi movida para $ETC/app.pem. Apague as outras cópias (Downloads do Windows, lixeira)."
fi

run systemctl daemon-reload
run systemctl enable factory-broker.socket
run systemctl restart factory-broker.socket
run systemctl try-restart factory-broker.service

if grep -rqs NOPASSWD /etc/sudoers /etc/sudoers.d; then
  warn "há regra NOPASSWD no sudoers: confira se vale para $factory_user"
fi

if ((check)); then
  run runuser -u factory-broker -- python3 -I "$LIB/factory_broker.py" check ||
    warn "a verificação da App falhou; corrija e rode de novo"
fi
echo "Pronto. Tudo está em dry-run. Encerre a sessão (no Windows: wsl --shutdown) para o grupo"
echo "factory-client valer, rode './run.sh --doctor' e siga o README para habilitar escritas."
