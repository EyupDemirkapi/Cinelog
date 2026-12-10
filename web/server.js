require('dotenv').config();
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const { q, transaction, describeConfig } = require('./db');

const app = express();
app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || 'cinelog-gelistirme-anahtari',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 8 },
}));
app.use(express.static(path.join(__dirname, 'public')));

// ---------- yardımcılar ----------
const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const intParam = (v) => { const n = Number.parseInt(v, 10); return Number.isFinite(n) ? n : null; };

function girisGerekli(req, res, next) {
  if (!req.session.kullanici) return res.status(401).json({ hata: 'Bu işlem için giriş yapmalısınız.' });
  next();
}
function adminGerekli(req, res, next) {
  if (req.session.kullanici?.Rol !== 'Admin') return res.status(403).json({ hata: 'Bu işlem yalnızca yöneticiler içindir.' });
  next();
}
const benId = (req) => req.session.kullanici?.KullaniciID ?? null;

// ---------- sağlık / bağlantı testi ----------
app.get('/api/saglik', wrap(async (req, res) => {
  const [bilgi] = await q(`SELECT DB_NAME() AS Veritabani, @@SERVERNAME AS Sunucu,
                                  (SELECT COUNT(*) FROM Filmler) AS FilmSayisi,
                                  (SELECT COUNT(*) FROM Kullanicilar) AS KullaniciSayisi`);
  res.json({ durum: 'bagli', ...bilgi });
}));

// ---------- oturum ----------
app.post('/api/giris', wrap(async (req, res) => {
  const { kullaniciAdi, sifre } = req.body || {};
  if (!kullaniciAdi || !sifre) return res.status(400).json({ hata: 'Kullanıcı adı ve şifre gerekli.' });
  const [k] = await q(`SELECT KullaniciID, KullaniciAdi, Eposta, TelefonNo, Rol, SifreHash
                       FROM Kullanicilar WHERE KullaniciAdi = @ad`, { ad: kullaniciAdi });
  // Örnek verilerdeki şifreler düz metin ("hash_123" gibi); yeni kayıtlar SHA-256 ile saklanır.
  if (!k || (k.SifreHash !== sha256(sifre) && k.SifreHash !== sifre)) {
    return res.status(401).json({ hata: 'Kullanıcı adı veya şifre hatalı.' });
  }
  delete k.SifreHash;
  req.session.kullanici = k;
  res.json(k);
}));

app.post('/api/kayit', wrap(async (req, res) => {
  const { kullaniciAdi, eposta, telefon, sifre } = req.body || {};
  if (!kullaniciAdi || !sifre) return res.status(400).json({ hata: 'Kullanıcı adı ve şifre gerekli.' });
  if (!eposta && !telefon) return res.status(400).json({ hata: 'E-posta veya telefon numarasından en az biri gerekli.' });
  const [k] = await q(`INSERT INTO Kullanicilar (KullaniciAdi, Eposta, TelefonNo, SifreHash)
                       OUTPUT INSERTED.KullaniciID, INSERTED.KullaniciAdi, INSERTED.Eposta,
                              INSERTED.TelefonNo, INSERTED.Rol
                       VALUES (@ad, @eposta, @tel, @hash)`,
  { ad: kullaniciAdi, eposta: eposta || null, tel: telefon || null, hash: sha256(sifre) });
  req.session.kullanici = k;
  res.status(201).json(k);
}));

app.post('/api/cikis', (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get('/api/ben', (req, res) => res.json(req.session.kullanici || null));

// ---------- filmler ----------
app.get('/api/turler', wrap(async (req, res) => {
  res.json(await q('SELECT TurID, TurAdi FROM Turler ORDER BY TurAdi'));
}));

app.get('/api/filmler', wrap(async (req, res) => {
  const ara = (req.query.ara || '').trim();
  const tur = intParam(req.query.tur);
  const rows = await q(`
    SELECT f.FilmID, f.Baslik, f.OrijinalBaslik, f.VizyonYili, f.SureDakika, f.AfisURL,
           CAST(AVG(g.Puan) AS DECIMAL(3,2)) AS OrtalamaPuan,
           COUNT(g.GunlukID) AS KayitSayisi,
           (SELECT STRING_AGG(t.TurAdi, ', ') FROM FilmTurleri ft JOIN Turler t ON t.TurID = ft.TurID
             WHERE ft.FilmID = f.FilmID) AS Turler
    FROM Filmler f
    LEFT JOIN IzlemeGunlugu g ON g.FilmID = f.FilmID
    WHERE (@ara = N'' OR f.Baslik LIKE N'%' + @ara + N'%' OR f.OrijinalBaslik LIKE N'%' + @ara + N'%')
      AND (@tur IS NULL OR EXISTS (SELECT 1 FROM FilmTurleri ft WHERE ft.FilmID = f.FilmID AND ft.TurID = @tur))
    GROUP BY f.FilmID, f.Baslik, f.OrijinalBaslik, f.VizyonYili, f.SureDakika, f.AfisURL
    ORDER BY f.VizyonYili DESC, f.Baslik`, { ara, tur });
  res.json(rows);
}));

app.get('/api/filmler/:id', wrap(async (req, res) => {
  const id = intParam(req.params.id);
  const [film] = await q(`SELECT f.FilmID, f.Baslik, f.OrijinalBaslik, f.VizyonYili, f.SureDakika, f.Ozet, f.AfisURL,
                                 (SELECT CAST(AVG(g.Puan) AS DECIMAL(3,2)) FROM IzlemeGunlugu g WHERE g.FilmID = f.FilmID) AS OrtalamaPuan,
                                 (SELECT COUNT(*) FROM IzlemeGunlugu g WHERE g.FilmID = f.FilmID) AS KayitSayisi
                          FROM Filmler f WHERE f.FilmID = @id`, { id });
  if (!film) return res.status(404).json({ hata: 'Film bulunamadı.' });
  const ben = benId(req);
  const [turler, kadro, incelemeler, izlenecek] = await Promise.all([
    q(`SELECT t.TurID, t.TurAdi FROM FilmTurleri ft JOIN Turler t ON t.TurID = ft.TurID
       WHERE ft.FilmID = @id ORDER BY t.TurAdi`, { id }),
    q(`SELECT k.KisiID, k.AdSoyad, fk.RolTipi, fk.KarakterAdi FROM FilmKadrosu fk
       JOIN Kisiler k ON k.KisiID = fk.KisiID WHERE fk.FilmID = @id
       ORDER BY CASE fk.RolTipi WHEN 'Yonetmen' THEN 0 ELSE 1 END, k.AdSoyad`, { id }),
    q(`SELECT g.GunlukID, g.KullaniciID, u.KullaniciAdi, g.IzlenmeTarihi, g.Puan, g.IncelemeMetni,
              (SELECT COUNT(*) FROM IncelemeBegenileri b WHERE b.GunlukID = g.GunlukID) AS BegeniSayisi,
              CASE WHEN EXISTS (SELECT 1 FROM IncelemeBegenileri b
                                WHERE b.GunlukID = g.GunlukID AND b.KullaniciID = @ben) THEN 1 ELSE 0 END AS BegendimMi
       FROM IzlemeGunlugu g JOIN Kullanicilar u ON u.KullaniciID = g.KullaniciID
       WHERE g.FilmID = @id ORDER BY g.IzlenmeTarihi DESC, g.GunlukID DESC`, { id, ben }),
    q(`SELECT 1 AS Var FROM IzleneceklerListesi WHERE KullaniciID = @ben AND FilmID = @id`, { id, ben }),
  ]);
  res.json({ ...film, turler, kadro, incelemeler, izlenecekteMi: izlenecek.length > 0 });
}));

// İzleme günlüğüne kayıt (puan + inceleme)
app.post('/api/filmler/:id/gunluk', girisGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  let { izlenmeTarihi, puan, inceleme } = req.body || {};
  puan = puan === '' || puan == null ? null : Number(puan);
  if (puan != null && (puan < 0.5 || puan > 5 || puan * 2 !== Math.round(puan * 2))) {
    return res.status(400).json({ hata: 'Puan 0.5 ile 5.0 arasında, yarım puan adımlarıyla olmalı.' });
  }
  await q(`INSERT INTO IzlemeGunlugu (KullaniciID, FilmID, IzlenmeTarihi, Puan, IncelemeMetni)
           VALUES (@ben, @id, @tarih, @puan, @inceleme)`,
  { ben: benId(req), id, tarih: izlenmeTarihi || new Date().toISOString().slice(0, 10), puan, inceleme: inceleme || null });
  // İzlenen film izlenecekler listesindeyse çıkar
  await q('DELETE FROM IzleneceklerListesi WHERE KullaniciID = @ben AND FilmID = @id', { ben: benId(req), id });
  res.status(201).json({ ok: true });
}));

app.delete('/api/gunluk/:id', girisGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  await transaction(async (tq) => {
    await tq('DELETE FROM IncelemeBegenileri WHERE GunlukID = @id AND EXISTS (SELECT 1 FROM IzlemeGunlugu WHERE GunlukID = @id AND KullaniciID = @ben)', { id, ben: benId(req) });
    await tq('DELETE FROM IzlemeGunlugu WHERE GunlukID = @id AND KullaniciID = @ben', { id, ben: benId(req) });
  });
  res.json({ ok: true });
}));

app.post('/api/gunluk/:id/begeni', girisGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id); const ben = benId(req);
  const [r] = await q(`
    IF EXISTS (SELECT 1 FROM IncelemeBegenileri WHERE KullaniciID = @ben AND GunlukID = @id)
      BEGIN DELETE FROM IncelemeBegenileri WHERE KullaniciID = @ben AND GunlukID = @id; SELECT 0 AS Begendi; END
    ELSE
      BEGIN INSERT INTO IncelemeBegenileri (KullaniciID, GunlukID) VALUES (@ben, @id); SELECT 1 AS Begendi; END`, { ben, id });
  res.json(r);
}));

app.post('/api/filmler/:id/izlenecek', girisGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id); const ben = benId(req);
  const [r] = await q(`
    IF EXISTS (SELECT 1 FROM IzleneceklerListesi WHERE KullaniciID = @ben AND FilmID = @id)
      BEGIN DELETE FROM IzleneceklerListesi WHERE KullaniciID = @ben AND FilmID = @id; SELECT 0 AS Listede; END
    ELSE
      BEGIN INSERT INTO IzleneceklerListesi (KullaniciID, FilmID) VALUES (@ben, @id); SELECT 1 AS Listede; END`, { ben, id });
  res.json(r);
}));

// ---------- profil ----------
app.get('/api/profil', girisGerekli, wrap(async (req, res) => {
  const ben = benId(req);
  const [gunluk, izlenecekler, listeler, skorlar] = await Promise.all([
    q(`SELECT g.GunlukID, g.FilmID, f.Baslik, g.IzlenmeTarihi, g.Puan, g.IncelemeMetni
       FROM IzlemeGunlugu g JOIN Filmler f ON f.FilmID = g.FilmID
       WHERE g.KullaniciID = @ben ORDER BY g.IzlenmeTarihi DESC`, { ben }),
    q(`SELECT i.FilmID, f.Baslik, f.VizyonYili, i.EklenmeTarihi FROM IzleneceklerListesi i
       JOIN Filmler f ON f.FilmID = i.FilmID WHERE i.KullaniciID = @ben ORDER BY i.EklenmeTarihi DESC`, { ben }),
    q(`SELECT ListeID, ListeAdi, HerkeseAcikMi FROM Listeler WHERE KullaniciID = @ben ORDER BY OlusturmaTarihi DESC`, { ben }),
    q(`SELECT s.TestID, t.Baslik, s.Puan, s.TamamlanmaTarihi FROM OyunSkorlari s
       JOIN Testler t ON t.TestID = s.TestID WHERE s.KullaniciID = @ben ORDER BY s.TamamlanmaTarihi DESC`, { ben }),
  ]);
  res.json({ kullanici: req.session.kullanici, gunluk, izlenecekler, listeler, skorlar });
}));

// ---------- listeler ----------
app.get('/api/listeler', wrap(async (req, res) => {
  res.json(await q(`
    SELECT l.ListeID, l.ListeAdi, l.Aciklama, l.HerkeseAcikMi, l.OlusturmaTarihi, l.KullaniciID, u.KullaniciAdi,
           (SELECT COUNT(*) FROM ListeFilmleri lf WHERE lf.ListeID = l.ListeID) AS FilmSayisi
    FROM Listeler l JOIN Kullanicilar u ON u.KullaniciID = l.KullaniciID
    WHERE l.HerkeseAcikMi = 1 OR l.KullaniciID = @ben
    ORDER BY l.OlusturmaTarihi DESC`, { ben: benId(req) }));
}));

app.get('/api/listeler/:id', wrap(async (req, res) => {
  const id = intParam(req.params.id);
  const [liste] = await q(`SELECT l.*, u.KullaniciAdi FROM Listeler l JOIN Kullanicilar u ON u.KullaniciID = l.KullaniciID
                           WHERE l.ListeID = @id AND (l.HerkeseAcikMi = 1 OR l.KullaniciID = @ben)`, { id, ben: benId(req) });
  if (!liste) return res.status(404).json({ hata: 'Liste bulunamadı.' });
  liste.filmler = await q(`SELECT lf.SiraNo, f.FilmID, f.Baslik, f.VizyonYili FROM ListeFilmleri lf
                           JOIN Filmler f ON f.FilmID = lf.FilmID WHERE lf.ListeID = @id
                           ORDER BY ISNULL(lf.SiraNo, 2147483647), f.Baslik`, { id });
  res.json(liste);
}));

app.post('/api/listeler', girisGerekli, wrap(async (req, res) => {
  const { listeAdi, aciklama, herkeseAcik } = req.body || {};
  if (!listeAdi) return res.status(400).json({ hata: 'Liste adı gerekli.' });
  const [l] = await q(`INSERT INTO Listeler (KullaniciID, ListeAdi, Aciklama, HerkeseAcikMi)
                       OUTPUT INSERTED.ListeID VALUES (@ben, @ad, @aciklama, @acik)`,
  { ben: benId(req), ad: listeAdi, aciklama: aciklama || null, acik: herkeseAcik ? 1 : 0 });
  res.status(201).json(l);
}));

app.post('/api/listeler/:id/filmler', girisGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id); const filmId = intParam(req.body?.filmId);
  const [sahip] = await q('SELECT 1 AS Var FROM Listeler WHERE ListeID = @id AND KullaniciID = @ben', { id, ben: benId(req) });
  if (!sahip) return res.status(403).json({ hata: 'Bu liste size ait değil.' });
  await q(`INSERT INTO ListeFilmleri (ListeID, FilmID, SiraNo)
           SELECT @id, @filmId, ISNULL(MAX(SiraNo), 0) + 1 FROM ListeFilmleri WHERE ListeID = @id`, { id, filmId });
  res.status(201).json({ ok: true });
}));

app.delete('/api/listeler/:id/filmler/:filmId', girisGerekli, wrap(async (req, res) => {
  await q(`DELETE lf FROM ListeFilmleri lf JOIN Listeler l ON l.ListeID = lf.ListeID
           WHERE lf.ListeID = @id AND lf.FilmID = @filmId AND l.KullaniciID = @ben`,
  { id: intParam(req.params.id), filmId: intParam(req.params.filmId), ben: benId(req) });
  res.json({ ok: true });
}));

app.delete('/api/listeler/:id', girisGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id); const ben = benId(req);
  await transaction(async (tq) => {
    await tq('DELETE lf FROM ListeFilmleri lf JOIN Listeler l ON l.ListeID = lf.ListeID WHERE l.ListeID = @id AND l.KullaniciID = @ben', { id, ben });
    await tq('DELETE FROM Listeler WHERE ListeID = @id AND KullaniciID = @ben', { id, ben });
  });
  res.json({ ok: true });
}));

// ---------- testler ----------
app.get('/api/testler', wrap(async (req, res) => {
  res.json(await q(`
    SELECT t.TestID, t.Baslik, t.TestTuru, u.KullaniciAdi AS Olusturan,
           (SELECT COUNT(*) FROM TestSorulari s WHERE s.TestID = t.TestID) AS SoruSayisi,
           (SELECT MAX(Puan) FROM OyunSkorlari o WHERE o.TestID = t.TestID) AS EnYuksekPuan
    FROM Testler t JOIN Kullanicilar u ON u.KullaniciID = t.OlusturanKullaniciID
    WHERE t.Durum = 'Yayinda' ORDER BY t.OlusturmaTarihi DESC`));
}));

app.get('/api/testler/:id', wrap(async (req, res) => {
  const id = intParam(req.params.id);
  const [test] = await q(`SELECT TestID, Baslik, TestTuru, Durum FROM Testler
                          WHERE TestID = @id AND (Durum = 'Yayinda' OR @admin = 1)`,
  { id, admin: req.session.kullanici?.Rol === 'Admin' ? 1 : 0 });
  if (!test) return res.status(404).json({ hata: 'Test bulunamadı.' });
  // Doğru cevap istemciye gönderilmez
  test.sorular = await q(`SELECT SoruID, SoruMetni, SecenekA, SecenekB, SecenekC, SecenekD
                          FROM TestSorulari WHERE TestID = @id ORDER BY SoruID`, { id });
  test.skorlar = await q(`SELECT TOP 10 u.KullaniciAdi, s.Puan, s.TamamlanmaTarihi FROM OyunSkorlari s
                          JOIN Kullanicilar u ON u.KullaniciID = s.KullaniciID WHERE s.TestID = @id
                          ORDER BY s.Puan DESC, s.TamamlanmaTarihi`, { id });
  res.json(test);
}));

app.post('/api/testler/:id/coz', wrap(async (req, res) => {
  const id = intParam(req.params.id);
  const cevaplar = req.body?.cevaplar || {};
  const sorular = await q(`SELECT s.SoruID, s.DogruCevap FROM TestSorulari s JOIN Testler t ON t.TestID = s.TestID
                           WHERE s.TestID = @id AND t.Durum = 'Yayinda'`, { id });
  if (!sorular.length) return res.status(404).json({ hata: 'Test bulunamadı veya sorusu yok.' });
  const dogruSayisi = sorular.filter((s) => cevaplar[s.SoruID] === s.DogruCevap).length;
  const puan = Math.round((dogruSayisi * 100) / sorular.length);
  // Misafirler testi çözebilir ama skor yalnızca giriş yapanlar için kaydedilir
  if (benId(req)) {
    await q('INSERT INTO OyunSkorlari (KullaniciID, TestID, Puan) VALUES (@ben, @id, @puan)', { ben: benId(req), id, puan });
  }
  const dogrular = Object.fromEntries(sorular.map((s) => [s.SoruID, s.DogruCevap]));
  res.json({ puan, dogruSayisi, toplam: sorular.length, kaydedildi: !!benId(req), dogrular });
}));

// Kullanıcı test önerisi: Testler + TestSorulari tek transaction'da
app.post('/api/testler', girisGerekli, wrap(async (req, res) => {
  const { baslik, testTuru, sorular } = req.body || {};
  if (!baslik || !['Oyuncu5Yapim', 'EnIyiFilm', 'GenelQuiz'].includes(testTuru)) {
    return res.status(400).json({ hata: 'Başlık ve geçerli bir test türü gerekli.' });
  }
  const temiz = (Array.isArray(sorular) ? sorular : []).filter((s) => s.soruMetni && s.a && s.b && s.c && s.d && /^[ABCD]$/.test(s.dogru));
  const testId = await transaction(async (tq) => {
    const [t] = await tq(`INSERT INTO Testler (OlusturanKullaniciID, Baslik, TestTuru)
                          OUTPUT INSERTED.TestID VALUES (@ben, @baslik, @tur)`, { ben: benId(req), baslik, tur: testTuru });
    for (const s of temiz) {
      await tq(`INSERT INTO TestSorulari (TestID, SoruMetni, SecenekA, SecenekB, SecenekC, SecenekD, DogruCevap)
                VALUES (@t, @m, @a, @b, @c, @d, @dogru)`, { t: t.TestID, m: s.soruMetni, a: s.a, b: s.b, c: s.c, d: s.d, dogru: s.dogru });
    }
    return t.TestID;
  });
  res.status(201).json({ TestID: testId, soruSayisi: temiz.length });
}));

// ---------- yönetici ----------
app.get('/api/admin/testler', girisGerekli, adminGerekli, wrap(async (req, res) => {
  res.json(await q(`
    SELECT t.TestID, t.Baslik, t.TestTuru, t.Durum, t.OlusturmaTarihi, u.KullaniciAdi AS Olusturan,
           (SELECT COUNT(*) FROM TestSorulari s WHERE s.TestID = t.TestID) AS SoruSayisi
    FROM Testler t JOIN Kullanicilar u ON u.KullaniciID = t.OlusturanKullaniciID
    ORDER BY CASE t.Durum WHEN 'OnayBekliyor' THEN 0 ELSE 1 END, t.OlusturmaTarihi DESC`));
}));

app.post('/api/admin/testler/:id/karar', girisGerekli, adminGerekli, wrap(async (req, res) => {
  const durum = req.body?.durum;
  if (!['Yayinda', 'Reddedildi'].includes(durum)) return res.status(400).json({ hata: 'Geçersiz durum.' });
  await q(`UPDATE Testler SET Durum = @durum, OnaylayanAdminID = @ben WHERE TestID = @id`,
    { durum, ben: benId(req), id: intParam(req.params.id) });
  res.json({ ok: true });
}));

app.post('/api/admin/filmler', girisGerekli, adminGerekli, wrap(async (req, res) => {
  const { baslik, orijinalBaslik, vizyonYili, sureDakika, ozet, turIdleri } = req.body || {};
  if (!baslik || !intParam(vizyonYili)) return res.status(400).json({ hata: 'Başlık ve vizyon yılı gerekli.' });
  const filmId = await transaction(async (tq) => {
    const [f] = await tq(`INSERT INTO Filmler (Baslik, OrijinalBaslik, VizyonYili, SureDakika, Ozet)
                          OUTPUT INSERTED.FilmID VALUES (@b, @ob, @y, @s, @o)`,
    { b: baslik, ob: orijinalBaslik || null, y: intParam(vizyonYili), s: intParam(sureDakika), o: ozet || null });
    for (const turId of (turIdleri || []).map(intParam).filter(Boolean)) {
      await tq('INSERT INTO FilmTurleri (FilmID, TurID) VALUES (@f, @t)', { f: f.FilmID, t: turId });
    }
    return f.FilmID;
  });
  res.status(201).json({ FilmID: filmId });
}));

// ---------- hata yakalama ----------
app.use('/api', (req, res) => res.status(404).json({ hata: 'Bulunamadı.' }));
app.use((err, req, res, _next) => {
  console.error('[HATA]', err.message);
  const sqlHata = {
    2627: 'Bu kayıt zaten var (benzersizlik kısıtı). Kullanıcı adı, e-posta veya telefon başka bir hesapta kullanılıyor olabilir.',
    2601: 'Bu kayıt zaten var (benzersizlik kısıtı). Kullanıcı adı, e-posta veya telefon başka bir hesapta kullanılıyor olabilir.',
    547: 'İşlem bir kısıtı ihlal ediyor (yabancı anahtar veya CHECK).',
  }[err.number];
  if (sqlHata) return res.status(400).json({ hata: sqlHata, ayrinti: err.message });
  if (err.code === 'ESOCKET' || err.code === 'ELOGIN' || err.code === 'ETIMEOUT' || err.code === 'EINSTLOOKUP') {
    return res.status(503).json({ hata: 'Veri tabanına bağlanılamadı.', ayrinti: err.message, kod: err.code });
  }
  res.status(500).json({ hata: 'Sunucu hatası.', ayrinti: err.message });
});

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => {
  const c = describeConfig();
  console.log(`Cinelog çalışıyor:  http://localhost:${PORT}`);
  console.log(`Veri tabanı hedefi: ${c.sunucu} / ${c.veritabani} (kullanıcı: ${c.kullanici || '-'})`);
});
