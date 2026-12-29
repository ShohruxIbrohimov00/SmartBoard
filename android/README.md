# Android ilova

Ilova saytni Chrome dvigatelida, manzil satrisiz ochadi (Trusted Web Activity). Sayt yangilansa, ilovani qayta yig‘ish shart emas. Mikrofon va kameraga ruxsatni Chrome so‘raydi. Android 7 va undan yangi, qurilmada yangilangan Chrome kerak. Loyiha hali Android Studio’da yig‘ib sinalmagan.

1. Avval sayt domen va HTTPS bilan ishlab tursin (`deploy/README.md`).
2. `gradle.properties` ichida `smartboardHost` ga domenni yozing, `https://` siz.
3. Android Studio’da shu `android` papkasini oching.
4. **Build → Generate Signed App Bundle or APK → APK → Create new** orqali kalit yarating. Shu oynada `release` ni tanlab, APK yig‘ing.
5. Kalit izini oling va SHA256 qatorini serverdagi `.env` ga `ANDROID_CERT_SHA256` qilib yozing. Keyin `docker compose up -d`.

```text
keytool -list -v -keystore smartboard.jks
```

6. `https://DOMEN/.well-known/assetlinks.json` ochilishini tekshiring, so‘ng APK’ni planshetga o‘rnating. Yuqorida manzil satri ko‘rinsa, domen yoki iz mos emas.

**Kalit fayli va parolini yo‘qotmang.** Ularsiz o‘rnatilgan ilovani yangilab bo‘lmaydi. Ikki joyda zaxiralang, Gitga qo‘shmang.

Har yangi APK uchun `app/build.gradle` ichida `versionCode` ni oshiring.

Buyruq satridan yig‘ish uchun shu papkada `keystore.properties` yarating (Gitga tushmaydi):

```text
storeFile=smartboard.jks
storePassword=...
keyAlias=smartboard
keyPassword=...
```

Google Play uchun APK emas, AAB kerak. Play ilovani o‘z kaliti bilan qayta imzolaydi, shuning uchun Play Console’dagi SHA-256 ni ham `ANDROID_CERT_SHA256` ga vergul bilan qo‘shing.
