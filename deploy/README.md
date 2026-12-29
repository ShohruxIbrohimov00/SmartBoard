# Serverga joylash

Kerak: Ubuntu 24.04 o‘rnatilgan VPS (boshlash uchun 2 yadro, 4 GB RAM), domen va Telegram bot tokeni. Trafik eng katta xarajat bo‘ladi, cheksiz yoki arzon trafikli tarif tanlang.

1. Domenning A yozuvini server IP manziliga yo‘naltiring. 80 va 443 portlar ochiq bo‘lsin.
2. Serverga Docker o‘rnating: https://docs.docker.com/engine/install/ubuntu/
3. Loyihani serverga ko‘chiring va papkasida sozlamalarni to‘ldiring.

```bash
cp .env.example .env
chmod 600 .env
openssl rand -hex 24   # POSTGRES_PASSWORD uchun
nano .env
docker compose up -d --build
docker compose logs -f app
```

Jurnalda `bot @... is running` chiqsa, `https://DOMEN` ni oching. HTTPS sertifikatini Caddy o‘zi oladi va yangilaydi. BotFather ichida `/setmenubutton` orqali shu manzilni bot menyusiga ham qo‘yish mumkin.

Bitta tokenni ikkita joyda ishlatmang. Kompyuterda sinash uchun alohida bot oching.

## Kundalik ishlar

```bash
docker compose exec app python manage.py list
docker compose exec app python manage.py grant @username 30 "Naqd to‘lov"
docker compose up -d --build        # yangi versiya, darslar o‘zi qayta ulanadi
docker compose ps
```

POSTGRES_PASSWORD faqat birinchi ishga tushirishda bazaga yoziladi. Keyin .env ichida o‘zgartirsangiz, server bazaga ulana olmaydi.

## Zaxira nusxa

```bash
sh deploy/backup.sh
crontab -e
# 0 3 * * * cd /srv/smartboard && sh deploy/backup.sh >> backups/log.txt 2>&1
```

`backups` papkasida oxirgi 14 nusxa qoladi. Server buzilsa ular ham yo‘qoladi, shuning uchun nusxalarni muntazam boshqa joyga ko‘chiring. Ularda ustozlarning ismi va daftarlari bor, himoyalangan joyda saqlang. Tiklash:

```bash
sh deploy/restore.sh backups/20270101-030000
```

Tiklashni haqiqiy ustozlar kelishidan oldin bir marta sinab ko‘ring.
