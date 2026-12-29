#!/bin/sh
# deploy/restore.sh backups/20270101-030000
# Replaces the current database and files with a backup.
set -eu
cd "$(dirname "$0")/.."
copy=${1:?"Zaxira nomini yozing, masalan backups/20270101-030000"}
test -s "$copy.dump" && test -s "$copy.files.tar"
printf 'Hozirgi baza va fayllar almashtiriladi. Davom etish uchun "ha" yozing: '
read -r answer
test "$answer" = ha
docker compose stop app
docker compose exec -T db pg_restore -U smartboard -d smartboard --clean --if-exists --single-transaction < "$copy.dump"
docker compose run --rm -T --no-deps app tar -C /data -xf - < "$copy.files.tar"
docker compose start app
