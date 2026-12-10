# Cinelog Web Uygulaması

CinelogDB veri tabanı (SQL Server) üzerinde çalışan, tarayıcıdan kullanılan web uygulaması.

- **Sunucu:** Node.js + Express
- **Veri tabanı bağlantısı:** `mssql` paketi (SQL Server için resmî Node.js sürücüsü *tedious* kullanır)
- **Arayüz:** HTML + CSS + saf JavaScript (`public/` klasörü)

```
Tarayıcı  ──HTTP──>  Node.js (server.js)  ──TDS/TCP──>  SQL Server (SQLEXPRESS02 / CinelogDB)
 public/                 /api/... uçları                    14 tablo
```

Tarayıcı SQL Server'a doğrudan bağlanamaz. Sorguları her zaman Node.js sunucusu çalıştırır, sonucu JSON olarak tarayıcıya gönderir.

## Özellikler

| Sayfa | Kullanılan tablolar | SQL işlemleri |
|---|---|---|
| Filmler (arama, türe göre filtre) | Filmler, FilmTurleri, Turler, IzlemeGunlugu | SELECT, JOIN, LIKE, AVG, STRING_AGG |
| Film detayı, kadro, incelemeler | Filmler, FilmKadrosu, Kisiler, IzlemeGunlugu | SELECT |
| Günlüğe ekleme / silme, beğeni | IzlemeGunlugu, IncelemeBegenileri | INSERT, DELETE |
| İzlenecekler | IzleneceklerListesi | INSERT, DELETE |
| Listeler (oluştur, film ekle/çıkar, sil) | Listeler, ListeFilmleri | INSERT, DELETE |
| Testler (çöz, skor tablosu, öner) | Testler, TestSorulari, OyunSkorlari | SELECT, INSERT (transaction) |
| Yönetim (testi yayına al/reddet, film ekle) | Testler, Filmler, FilmTurleri | UPDATE, INSERT |
| Giriş / kayıt | Kullanicilar | SELECT, INSERT |

Bütün sorgular `@parametre` ile gönderilir, bu yüzden SQL injection riski yoktur.

---

## Kurulum

### Adım 1: Node.js'i kurun
<https://nodejs.org> adresinden **LTS** sürümünü indirip kurun. Kurulumdan sonra yeni bir terminal açıp kontrol edin:
```
node -v
npm -v
```

### Adım 2: SQL Server'da uygulama kullanıcısını oluşturun
Node.js'in `mssql` paketi kullanıcı adı ve şifreyle bağlanır. Bu yüzden SQL Server Authentication açık olmalıdır.

1. SSMS'i açıp her zamanki gibi bağlanın (**Windows Authentication**).
2. Object Explorer'da en üstteki sunucu adına sağ tıklayın ve **Properties > Security** bölümünü açın.
3. **Server authentication** ayarını **SQL Server and Windows Authentication mode** yapıp **OK**'a basın.
4. Sunucu adına tekrar sağ tıklayıp **Restart** seçin. Ayarın geçerli olması için bu adım gerekir.
5. `sql/uygulama_kullanicisi.sql` dosyasını SSMS'te açıp çalıştırın (F5). Bu betik `cinelog_app` adında, yalnızca okuma/yazma yetkisi olan bir kullanıcı oluşturur.

> Kontrol etmek için SSMS'te **Connect** deyin, **Authentication** olarak *SQL Server Authentication* seçin ve `cinelog_app` / `Cinelog.2026!` ile giriş yapın. Bağlanabiliyorsanız bu adım tamamdır.

### Adım 3: TCP/IP'yi açın
SQL Server Express kurulduğunda ağ bağlantısı (TCP/IP) kapalı gelir. Node.js ise TCP üzerinden bağlanır.

1. Başlat menüsünde **SQL Server Configuration Manager** uygulamasını açın. Listede yoksa `Win + R` tuşlarına basıp `SQLServerManager17.msc` yazın.
2. **SQL Server Network Configuration > Protocols for SQLEXPRESS02** bölümüne gidin, **TCP/IP** satırına sağ tıklayıp **Enable** seçin.
3. Bağlantı yöntemi için iki seçenek var. **B seçeneği daha sorunsuzdur.**

**A) Örnek adıyla bağlanma** (`.env` içinde `DB_INSTANCE=SQLEXPRESS02`)
- **SQL Server Services** bölümünde **SQL Server Browser** servisine sağ tıklayın. **Properties > Service** sekmesinde Start Mode'u *Automatic* yapın ve servisi **Start** ile başlatın.

**B) Sabit portla bağlanma** (`.env` içinde `DB_PORT=1433`)
- **TCP/IP**'ye çift tıklayıp **IP Addresses** sekmesini açın. En alttaki **IPAll** bölümünde:
  - **TCP Dynamic Ports** kutusunu boşaltın.
  - **TCP Port** kutusuna `1433` yazın.
- `.env` dosyasında `DB_INSTANCE` satırının başına `#` koyun ve `DB_PORT=1433` satırının başındaki `#`'i silin.

4. **SQL Server Services > SQL Server (SQLEXPRESS02)** servisine sağ tıklayıp **Restart** seçin.

### Adım 4: Uygulamayı çalıştırın
Bu klasörde (`Cinelog/web`) bir terminal açın. VS Code'da **Terminal > New Terminal** ile açabilirsiniz.

```
copy .env.example .env      (Dosya zaten varsa bu adımı atlayın)
npm install                 (Yalnızca ilk seferde gerekir)
npm run test-db             (Bağlantı testi: "BAŞARILI ✔" yazmalı)
npm start
```
Ardından tarayıcıda **http://localhost:3000** adresini açın.

**Örnek giriş bilgileri:** Örnek verilerdeki kullanıcıların şifresi, `SifreHash` sütunundaki değerin kendisidir.
- Yönetici: `eyup_d` / `hash_123`
- Üye: `emre_arslan` / `hash_456`

Uygulamadan yeni kayıt olan kullanıcıların şifreleri SHA-256 ile özetlenip saklanır.

---

## Sık karşılaşılan hatalar (`npm run test-db` çıktısı)

| Hata | Sebep | Çözüm |
|---|---|---|
| `ELOGIN` – Login failed for user 'cinelog_app' | Mixed mode açık değil, sunucu yeniden başlatılmadı ya da şifre yanlış | Adım 2'yi tekrarlayın ve sunucuyu Restart edin |
| `ETIMEOUT` / `ESOCKET` | TCP/IP kapalı veya port yanlış | Adım 3. Servisi yeniden başlatmayı unutmayın |
| `EINSTLOOKUP` – instance bulunamadı | SQL Server Browser kapalı | Adım 3-A'daki servisi başlatın veya 3-B'deki sabit portu kullanın |
| Cannot open database "CinelogDB" | Veri tabanı adı farklı veya kullanıcı eşlenmemiş | `.env` içindeki `DB_NAME` değerini kontrol edin, `uygulama_kullanicisi.sql` betiğini yeniden çalıştırın |
| Kayıt olurken "Bu kayıt zaten var" | Mevcut veri tabanında `Eposta`/`TelefonNo` üzerinde düz UNIQUE kısıtı var. Bu kısıt yalnızca bir NULL değere izin verir | Kayıtta hem e-posta hem telefon girin ya da veri tabanını Ödev 3 betiğiyle (filtreli UNIQUE index) yeniden oluşturun |

> Veri tabanını Ödev 3 betiğiyle (`CinelogDB_Odev3.sql`) yeniden oluşturursanız `sql/uygulama_kullanicisi.sql` betiğini tekrar çalıştırın. Veri tabanı silindiğinde içindeki kullanıcı eşlemesi de silinir.

## Dosya yapısı
```
web/
├─ server.js            API uçları (/api/...) ve SQL sorguları
├─ db.js                SQL Server bağlantı havuzu, parametreli sorgu ve transaction yardımcıları
├─ test-baglanti.js     npm run test-db
├─ .env.example         bağlantı ayarları şablonu (.env git'e eklenmez)
├─ sql/uygulama_kullanicisi.sql
└─ public/              index.html, app.js, style.css (arayüz)
```
