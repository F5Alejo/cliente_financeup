#!/usr/bin/env bash
# ============================================================
# FinanceUp: prende todo en este equipo (Linux o macOS)
#   base de datos -> 5 CRUD -> MID -> cliente Angular
#
# Uso (desde la carpeta cliente_financeup):
#   bash iniciar-linux.sh
#
# La primera vez:
#   - descarga los repos CRUD_FINANCEUP y MID_FINANCEUP al lado de este
#   - crea los archivos .env (pide el usuario y la clave de PostgreSQL)
#   - crea la base "financeup" con las tablas y los datos de prueba
#   - instala las dependencias del cliente (npm install)
# Las veces siguientes solo prende los servicios. Nunca borra la base.
#
# Ctrl+C apaga todo. Los registros quedan en la carpeta logs/.
# ============================================================

set -euo pipefail

RAIZ_CLIENTE="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(dirname "$RAIZ_CLIENTE")"
CRUD="$RAIZ/CRUD_FINANCEUP"
MID="$RAIZ/MID_FINANCEUP"
FRONT="$RAIZ_CLIENTE/frontend_proyecto"
LOGS="$RAIZ_CLIENTE/logs"
RAMA="${FINANCEUP_RAMA:-dev}"

REPO_CRUD="https://github.com/F5Alejo/CRUD_FINANCEUP.git"
REPO_MID="https://github.com/J-ohan/MID_FINANCEUP.git"

SERVICIOS=(auth:8081 finanzas:8082 educacion:8083 negocio:8084 soporte:8085)
PIDS=()

paso() { printf '\n\033[1;32m==> %s\033[0m\n' "$1"; }
aviso() { printf '\033[1;33m[AVISO]\033[0m %s\n' "$1"; }
falla() { printf '\033[1;31m[ERROR]\033[0m %s\n' "$1"; exit 1; }

# ------------------------------------------------------------
# 1. Programas necesarios
# ------------------------------------------------------------
paso "Revisando programas (git, go, node, npm, psql)"
for programa in git go node npm psql; do
  command -v "$programa" >/dev/null || falla "Falta '$programa'. Instálalo y vuelve a correr el script."
done
echo "Todo instalado."

# ------------------------------------------------------------
# 2. Repos del backend (al lado de cliente_financeup)
# ------------------------------------------------------------
paso "Revisando los repos del backend (rama $RAMA)"
[ -d "$CRUD/.git" ] || git clone -b "$RAMA" "$REPO_CRUD" "$CRUD"
[ -d "$MID/.git" ] || git clone -b "$RAMA" "$REPO_MID" "$MID"
echo "CRUD: $CRUD"
echo "MID:  $MID"

# ------------------------------------------------------------
# 3. Archivos .env (no se suben a git)
# ------------------------------------------------------------
paso "Revisando los archivos .env"
if [ ! -f "$CRUD/.env" ]; then
  read -rp "Usuario de PostgreSQL [postgres]: " usuario_db
  read -rsp "Clave de PostgreSQL (Enter si no tiene): " clave_db; echo
  printf 'DB_USER=%s\nDB_PASSWORD=%s\n' "${usuario_db:-postgres}" "$clave_db" > "$CRUD/.env"
  echo "Creado $CRUD/.env"
fi
if [ ! -f "$MID/.env" ]; then
  secreto="$(head -c 48 /dev/urandom | base64 | tr -d '/+=\n' | head -c 48)"
  # CODIGOS_POR_CORREO=false: nadie necesita el codigo al correo hasta llenar SMTP_USUARIO y SMTP_CLAVE
  printf 'JWT_SECRETO=%s\nCODIGOS_POR_CORREO=false\nSMTP_USUARIO=\nSMTP_CLAVE=\nGOOGLE_CLIENT_ID=\n' "$secreto" > "$MID/.env"
  echo "Creado $MID/.env (con una clave JWT nueva)"
fi

# Datos de conexion para psql, sacados del .env de los CRUD
# (sin el \r de los archivos hechos en Windows ni comillas alrededor)
valor_env() { grep -E "^$1=" "$CRUD/.env" | head -1 | cut -d= -f2- | tr -d '\r' | sed -e 's/^["'"'"']//' -e 's/["'"'"']$//'; }
DB_USER="$(valor_env DB_USER || true)"

# ------------------------------------------------------------
# 4. Base de datos (solo se crea si no existe)
# ------------------------------------------------------------
paso "Revisando la base de datos financeup"
# Primero con el usuario y la clave del .env; si no, con la cuenta local del sistema
export PGUSER="${DB_USER:-postgres}" PGPASSWORD="$(valor_env DB_PASSWORD || true)" PGHOST=localhost PGPORT=5432
if ! psql -w -d postgres -Atc "select 1" >/dev/null 2>&1; then
  unset PGUSER PGPASSWORD PGHOST
  psql -w -d postgres -Atc "select 1" >/dev/null 2>&1 \
    || falla "No pude entrar a PostgreSQL. ¿Está prendido? ¿El usuario y la clave de $CRUD/.env son correctos?"
  aviso "Entré a PostgreSQL con la cuenta local del sistema, no con la del .env. Si los CRUD no conectan, revisa $CRUD/.env"
fi

if psql -d postgres -Atc "select 1 from pg_database where datname='financeup'" | grep -q 1; then
  echo "La base ya existe: no se toca."
else
  echo "Creando la base y cargando los datos de prueba..."
  psql -d postgres -v ON_ERROR_STOP=1 -qc "CREATE DATABASE financeup WITH ENCODING = 'UTF8' TEMPLATE = template0"
  psql -d postgres -v ON_ERROR_STOP=1 -qc "ALTER DATABASE financeup SET timezone = 'UTC'"
  for archivo in 02_crear_tablas.sql 03_insertar_datos.sql 04_version_politica.sql; do
    echo "  $archivo"
    psql -d financeup -v ON_ERROR_STOP=1 -q -f "$CRUD/sql/$archivo" >/dev/null
  done
  echo "Base lista."
fi

# Scripts que se agregaron después: no borran nada y se pueden correr varias veces
# (16_borrar_cuentas_sin_confirmar.sql NO está aquí porque borra datos: se corre a mano)
for archivo in 05_permisos.sql 06_codigos_correo.sql 07_admin_correo_proyecto.sql 08_nombres_categorias.sql 09_correos_minuscula.sql 10_imagenes_cursos.sql 11_foto_productos.sql 12_quiz_lecciones.sql 13_textos_educacion.sql 14_textos_alianzas.sql 15_registro_pendiente.sql 17_versiones_politica.sql 23_leccion_video_lectura.sql 24_videos_lecciones.sql; do
  psql -d financeup -v ON_ERROR_STOP=1 -q -f "$CRUD/sql/$archivo" >/dev/null 2>&1 \
    || aviso "No se pudo aplicar $archivo. Córrelo a mano: psql -d financeup -f $CRUD/sql/$archivo"
done

# ------------------------------------------------------------
# 5. Dependencias del cliente
# ------------------------------------------------------------
if [ ! -d "$FRONT/node_modules" ]; then
  paso "Instalando dependencias del cliente (npm install, tarda unos minutos)"
  (cd "$FRONT" && npm install)
fi

# ------------------------------------------------------------
# 6. Prender los servicios
# ------------------------------------------------------------
mkdir -p "$LOGS"

# Cada servicio en su propio grupo de procesos: así Ctrl+C los apaga con sus hijos
set -m

apagar() {
  echo
  paso "Apagando los servicios"
  for pid in "${PIDS[@]}"; do
    kill -- -"$pid" 2>/dev/null || true
  done
  exit 0
}
trap apagar INT TERM

# Espera a que un puerto responda (la primera vez Go compila y tarda)
esperar_puerto() {
  local nombre="$1" puerto="$2"
  for _ in $(seq 1 180); do
    if curl -s -o /dev/null "http://localhost:$puerto/"; then
      echo "  $nombre listo en el puerto $puerto"
      return 0
    fi
    sleep 1
  done
  aviso "$nombre no respondió en el puerto $puerto. Revisa $LOGS/$nombre.log"
}

puerto_ocupado() { curl -s -o /dev/null "http://localhost:$1/"; }

paso "Prendiendo los 5 CRUD"
for servicio in "${SERVICIOS[@]}"; do
  nombre="crud_${servicio%%:*}"
  puerto="${servicio##*:}"
  if puerto_ocupado "$puerto"; then
    aviso "El puerto $puerto ya está en uso: dejo el $nombre que ya está corriendo."
    continue
  fi
  (cd "$CRUD/$nombre" && exec go run .) >"$LOGS/$nombre.log" 2>&1 &
  PIDS+=($!)
done
for servicio in "${SERVICIOS[@]}"; do
  esperar_puerto "crud_${servicio%%:*}" "${servicio##*:}"
done

paso "Prendiendo el MID (puerto 8080)"
if puerto_ocupado 8080; then
  aviso "El puerto 8080 ya está en uso: dejo el MID que ya está corriendo."
else
  (cd "$MID/api_mid" && exec go run . </dev/null) >"$LOGS/api_mid.log" 2>&1 &
  PIDS+=($!)
  esperar_puerto api_mid 8080
fi

paso "Prendiendo el cliente (puerto 4200)"
(cd "$FRONT" && exec npx ng serve --port 4200) >"$LOGS/cliente.log" 2>&1 &
PIDS+=($!)
esperar_puerto cliente 4200

cat <<FIN

============================================================
 FinanceUp está corriendo
   Página:  http://localhost:4200
   MID:     http://localhost:8080/v1/estado
   Usuarios de prueba: USUARIOS_PRUEBA.md
   Registros: $LOGS
 Ctrl+C para apagar todo.
============================================================
FIN

wait
