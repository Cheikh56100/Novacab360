#!/usr/bin/env bash
# Rejoue les migrations LCB-FT + le scénario sur une base PostgreSQL locale jetable.
# Pré-requis : psql et un PostgreSQL local accessible (ex. : PGUSER=postgres).
# Usage : PGUSER=postgres ./run-local.sh
# IMPORTANT : ce script supprime/recrée la base pilotage_lcbft_test.
set -Eeuo pipefail

cd "$(dirname "$0")"
M=../migrations
DB=pilotage_lcbft_test
PSQL=(psql -X -v ON_ERROR_STOP=1)

if ! command -v psql >/dev/null 2>&1; then
  echo "ERREUR : psql est introuvable. Installez le client PostgreSQL." >&2
  exit 127
fi

# Le script cible explicitement la base système postgres, puis une base de test dédiée.
# Aucun || true / grep ne doit neutraliser le code de retour de psql.
echo "Préparation de la base de test locale : ${DB}"
"${PSQL[@]}" -d postgres \
  -c "DROP DATABASE IF EXISTS ${DB} WITH (FORCE)" \
  -c "CREATE DATABASE ${DB}"

files=(
  00_supabase_stub.sql
  "$M/20261105_pilotage_ldm.sql"
  "$M/20261106_pilotage_ldm_admin.sql"
  "$M/20261111_pilotage_lcbft_core.sql"
  "$M/20261112_pilotage_lcbft_core_fix_audit.sql"
  "$M/20261112_pilotage_lcbft_questionnaire.sql"
  lcbft_questionnaire.scenario.sql
)

for f in "${files[@]}"; do
  echo "→ ${f}"
  "${PSQL[@]}" -q -d "$DB" -f "$f"
done

echo "SUCCÈS : migrations et scénario LCB-FT exécutés sans erreur."
