#!/bin/sh
# Database and notebook files into ./backups. Keeps the last 14 copies.
set -eu
umask 077
cd "$(dirname "$0")/.."
mkdir -p backups
stamp=$(date +%Y%m%d-%H%M%S)
# The database goes first: files it mentions stay on disk for at least a day.
docker compose exec -T db pg_dump -U smartboard -Fc smartboard > "backups/$stamp.dump.part"
docker compose exec -T app tar -C /data -cf - . > "backups/$stamp.files.tar.part"
mv "backups/$stamp.dump.part" "backups/$stamp.dump"
mv "backups/$stamp.files.tar.part" "backups/$stamp.files.tar"
for kind in dump files.tar; do
  ls -1t backups/*."$kind" | tail -n +15 | while read -r old; do rm -f -- "$old"; done
done
echo "backups/$stamp"
