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

function sifreOzetiOlustur(sifre) {
  const tuz = crypto.randomBytes(16).toString('hex');
  const ozet = crypto.scryptSync(String(sifre), tuz, 64).toString('hex');
  return `scrypt:${tuz}:${ozet}`;
}

function sifreDogrula(sifre, saklanan) {
  if (!saklanan) return false;
  if (saklanan.startsWith('scrypt:')) {
    const [, tuz, beklenen] = saklanan.split(':');
    if (!tuz || !beklenen) return false;
    const gercek = crypto.scryptSync(String(sifre), tuz, 64);
    const hedef = Buffer.from(beklenen, 'hex');
    return gercek.length === hedef.length && crypto.timingSafeEqual(gercek, hedef);
  }
  // Eski kayıtlar (SHA-256) ve örnek verilerdeki düz metin ("hash_123" gibi) ile uyumluluk
  return saklanan === sha256(sifre) || saklanan === sifre;
}

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const intParam = (v) => {
  if (v == null) return null;
  const s = String(v).trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number.parseInt(s, 10);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};

function parsePuan(raw) {
  if (raw === '' || raw == null) return { ok: true, value: null };
  const puan = Number(raw);
  if (!Number.isFinite(puan) || puan < 0.5 || puan > 5 || puan * 2 !== Math.round(puan * 2)) {
    return { ok: false, hata: 'Puan 0.5 ile 5.0 arasında, yarım puan adımlarıyla olmalı.' };
  }
  return { ok: true, value: puan };
}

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
                       FROM Kullanicilar WHERE KullaniciAdi = @ad`, { ad: kullaniciAdi.trim() });
  if (!k || !sifreDogrula(sifre, k.SifreHash)) {
    return res.status(401).json({ hata: 'Kullanıcı adı veya şifre hatalı.' });
  }
  delete k.SifreHash;
  req.session.kullanici = k;
  res.json(k);
}));

app.post('/api/kayit', wrap(async (req, res) => {
  const { kullaniciAdi, eposta, telefon, sifre } = req.body || {};
  const ad = (kullaniciAdi || '').trim();
  const mail = (eposta || '').trim() || null;
  const tel = (telefon || '').trim() || null;
  if (!ad || !sifre) return res.status(400).json({ hata: 'Kullanıcı adı ve şifre gerekli.' });
  if (String(sifre).length < 4) return res.status(400).json({ hata: 'Şifre en az 4 karakter olmalı.' });
  if (!mail && !tel) return res.status(400).json({ hata: 'E-posta veya telefon numarasından en az biri gerekli.' });
  const [k] = await q(`INSERT INTO Kullanicilar (KullaniciAdi, Eposta, TelefonNo, SifreHash)
                       OUTPUT INSERTED.KullaniciID, INSERTED.KullaniciAdi, INSERTED.Eposta,
                              INSERTED.TelefonNo, INSERTED.Rol
                       VALUES (@ad, @eposta, @tel, @hash)`,
  { ad, eposta: mail, tel, hash: sifreOzetiOlustur(sifre) });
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
  const siralama = {
    yeni: 'f.VizyonYili DESC, f.Baslik',
    eski: 'f.VizyonYili ASC, f.Baslik',
    puan: 'ISNULL(AVG(g.Puan), 0) DESC, COUNT(g.GunlukID) DESC, f.Baslik',
    populer: 'COUNT(g.GunlukID) DESC, ISNULL(AVG(g.Puan), 0) DESC, f.Baslik',
    ad: 'f.Baslik ASC',
  }[req.query.sirala] || 'f.VizyonYili DESC, f.Baslik';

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
    ORDER BY ${siralama}`, { ara, tur });
  res.json(rows);
}));

app.get('/api/filmler/:id', wrap(async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return res.status(400).json({ hata: 'Geçersiz film numarası.' });
  const [film] = await q(`SELECT f.FilmID, f.Baslik, f.OrijinalBaslik, f.VizyonYili, f.SureDakika, f.Ozet, f.AfisURL,
                                 (SELECT CAST(AVG(g.Puan) AS DECIMAL(3,2)) FROM IzlemeGunlugu g WHERE g.FilmID = f.FilmID) AS OrtalamaPuan,
                                 (SELECT COUNT(*) FROM IzlemeGunlugu g WHERE g.FilmID = f.FilmID) AS KayitSayisi
                          FROM Filmler f WHERE f.FilmID = @id`, { id });
  if (!film) return res.status(404).json({ hata: 'Film bulunamadı.' });
  const ben = benId(req);
  const [turler, kadro, incelemeler, izlenecek] = await Promise.all([
    q(`SELECT t.TurID, t.TurAdi FROM FilmTurleri ft JOIN Turler t ON t.TurID = ft.TurID
       WHERE ft.FilmID = @id ORDER BY t.TurAdi`, { id }),
    q(`SELECT fk.KadroID, k.KisiID, k.AdSoyad, fk.RolTipi, fk.KarakterAdi FROM FilmKadrosu fk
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

// ---------- kişiler ----------
app.get('/api/kisiler/:id', wrap(async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return res.status(400).json({ hata: 'Geçersiz kişi numarası.' });
  const [kisi] = await q(`SELECT KisiID, AdSoyad, DogumTarihi, Ulke FROM Kisiler WHERE KisiID = @id`, { id });
  if (!kisi) return res.status(404).json({ hata: 'Kişi bulunamadı.' });
  kisi.filmler = await q(`
    SELECT f.FilmID, f.Baslik, f.VizyonYili, f.AfisURL, fk.RolTipi, fk.KarakterAdi,
           (SELECT CAST(AVG(g.Puan) AS DECIMAL(3,2)) FROM IzlemeGunlugu g WHERE g.FilmID = f.FilmID) AS OrtalamaPuan
    FROM FilmKadrosu fk
    JOIN Filmler f ON f.FilmID = fk.FilmID
    WHERE fk.KisiID = @id
    ORDER BY f.VizyonYili DESC, f.Baslik`, { id });
  res.json(kisi);
}));

// ---------- günlük & beğeniler ----------
app.post('/api/filmler/:id/gunluk', girisGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return res.status(400).json({ hata: 'Geçersiz film numarası.' });
  const { izlenmeTarihi, puan: rawPuan, inceleme } = req.body || {};
  const puanKontrol = parsePuan(rawPuan);
  if (!puanKontrol.ok) return res.status(400).json({ hata: puanKontrol.hata });
  await q(`INSERT INTO IzlemeGunlugu (KullaniciID, FilmID, IzlenmeTarihi, Puan, IncelemeMetni)
           VALUES (@ben, @id, @tarih, @puan, @inceleme)`,
  {
    ben: benId(req),
    id,
    tarih: izlenmeTarihi || new Date().toISOString().slice(0, 10),
    puan: puanKontrol.value,
    inceleme: (inceleme || '').trim() || null,
  });
  // İzlenen film izlenecekler listesindeyse çıkar
  await q('DELETE FROM IzleneceklerListesi WHERE KullaniciID = @ben AND FilmID = @id', { ben: benId(req), id });
  res.status(201).json({ ok: true });
}));

app.put('/api/gunluk/:id', girisGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return res.status(400).json({ hata: 'Geçersiz kayıt numarası.' });
  const { izlenmeTarihi, puan: rawPuan, inceleme } = req.body || {};
  const puanKontrol = parsePuan(rawPuan);
  if (!puanKontrol.ok) return res.status(400).json({ hata: puanKontrol.hata });
  const [mevcut] = await q('SELECT GunlukID FROM IzlemeGunlugu WHERE GunlukID = @id AND KullaniciID = @ben', { id, ben: benId(req) });
  if (!mevcut) return res.status(404).json({ hata: 'Günlük kaydı bulunamadı veya size ait değil.' });
  await q(`UPDATE IzlemeGunlugu
           SET IzlenmeTarihi = COALESCE(@tarih, IzlenmeTarihi),
               Puan = @puan,
               IncelemeMetni = @inceleme
           WHERE GunlukID = @id AND KullaniciID = @ben`,
  {
    id,
    ben: benId(req),
    tarih: izlenmeTarihi || null,
    puan: puanKontrol.value,
    inceleme: (inceleme || '').trim() || null,
  });
  res.json({ ok: true });
}));

app.delete('/api/gunluk/:id', girisGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return res.status(400).json({ hata: 'Geçersiz kayıt numarası.' });
  await transaction(async (tq) => {
    await tq('DELETE FROM IncelemeBegenileri WHERE GunlukID = @id AND EXISTS (SELECT 1 FROM IzlemeGunlugu WHERE GunlukID = @id AND KullaniciID = @ben)', { id, ben: benId(req) });
    await tq('DELETE FROM IzlemeGunlugu WHERE GunlukID = @id AND KullaniciID = @ben', { id, ben: benId(req) });
  });
  res.json({ ok: true });
}));

app.post('/api/gunluk/:id/begeni', girisGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return res.status(400).json({ hata: 'Geçersiz kayıt numarası.' });
  const ben = benId(req);
  const [r] = await q(`
    IF EXISTS (SELECT 1 FROM IncelemeBegenileri WHERE KullaniciID = @ben AND GunlukID = @id)
      BEGIN DELETE FROM IncelemeBegenileri WHERE KullaniciID = @ben AND GunlukID = @id; SELECT 0 AS Begendi; END
    ELSE
      BEGIN INSERT INTO IncelemeBegenileri (KullaniciID, GunlukID) VALUES (@ben, @id); SELECT 1 AS Begendi; END`, { ben, id });
  res.json(r);
}));

app.post('/api/filmler/:id/izlenecek', girisGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return res.status(400).json({ hata: 'Geçersiz film numarası.' });
  const ben = benId(req);
  const [r] = await q(`
    IF EXISTS (SELECT 1 FROM IzleneceklerListesi WHERE KullaniciID = @ben AND FilmID = @id)
      BEGIN DELETE FROM IzleneceklerListesi WHERE KullaniciID = @ben AND FilmID = @id; SELECT 0 AS Listede; END
    ELSE
      BEGIN INSERT INTO IzleneceklerListesi (KullaniciID, FilmID) VALUES (@ben, @id); SELECT 1 AS Listede; END`, { ben, id });
  res.json(r);
}));

// ---------- profil & kullanıcılar ----------
app.get('/api/profil', girisGerekli, wrap(async (req, res) => {
  const ben = benId(req);
  const [gunluk, izlenecekler, listeler, skorlar] = await Promise.all([
    q(`SELECT g.GunlukID, g.FilmID, f.Baslik, f.VizyonYili, f.AfisURL, g.IzlenmeTarihi, g.Puan, g.IncelemeMetni
       FROM IzlemeGunlugu g JOIN Filmler f ON f.FilmID = g.FilmID
       WHERE g.KullaniciID = @ben ORDER BY g.IzlenmeTarihi DESC, g.GunlukID DESC`, { ben }),
    q(`SELECT i.FilmID, f.Baslik, f.VizyonYili, f.AfisURL, i.EklenmeTarihi FROM IzleneceklerListesi i
       JOIN Filmler f ON f.FilmID = i.FilmID WHERE i.KullaniciID = @ben ORDER BY i.EklenmeTarihi DESC`, { ben }),
    q(`SELECT l.ListeID, l.ListeAdi, l.Aciklama, l.HerkeseAcikMi,
              (SELECT COUNT(*) FROM ListeFilmleri lf WHERE lf.ListeID = l.ListeID) AS FilmSayisi
       FROM Listeler l WHERE l.KullaniciID = @ben ORDER BY l.OlusturmaTarihi DESC`, { ben }),
    q(`SELECT s.TestID, t.Baslik, s.Puan, s.TamamlanmaTarihi FROM OyunSkorlari s
       JOIN Testler t ON t.TestID = s.TestID WHERE s.KullaniciID = @ben ORDER BY s.TamamlanmaTarihi DESC`, { ben }),
  ]);
  res.json({ kullanici: req.session.kullanici, gunluk, izlenecekler, listeler, skorlar });
}));

app.get('/api/kullanicilar/:id', wrap(async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return res.status(400).json({ hata: 'Geçersiz kullanıcı numarası.' });
  const [kullanici] = await q(`SELECT KullaniciID, KullaniciAdi, Rol, KayitTarihi
                               FROM Kullanicilar WHERE KullaniciID = @id`, { id });
  if (!kullanici) return res.status(404).json({ hata: 'Kullanıcı bulunamadı.' });
  const ben = benId(req);
  const [[istatistik], gunluk, listeler] = await Promise.all([
    q(`SELECT COUNT(*) AS IzlenenSayisi,
              CAST(AVG(Puan) AS DECIMAL(3,2)) AS OrtalamaPuan
       FROM IzlemeGunlugu WHERE KullaniciID = @id`, { id }),
    q(`SELECT TOP 20 g.GunlukID, g.FilmID, f.Baslik, f.VizyonYili, f.AfisURL, g.IzlenmeTarihi, g.Puan, g.IncelemeMetni
       FROM IzlemeGunlugu g JOIN Filmler f ON f.FilmID = g.FilmID
       WHERE g.KullaniciID = @id ORDER BY g.IzlenmeTarihi DESC, g.GunlukID DESC`, { id }),
    q(`SELECT l.ListeID, l.ListeAdi, l.Aciklama, l.HerkeseAcikMi,
              (SELECT COUNT(*) FROM ListeFilmleri lf WHERE lf.ListeID = l.ListeID) AS FilmSayisi
       FROM Listeler l
       WHERE l.KullaniciID = @id AND (l.HerkeseAcikMi = 1 OR l.KullaniciID = @ben)
       ORDER BY l.OlusturmaTarihi DESC`, { id, ben }),
  ]);
  res.json({ kullanici, istatistik, gunluk, listeler });
}));

// ---------- listeler ----------
app.get('/api/listeler', wrap(async (req, res) => {
  res.json(await q(`
    SELECT l.ListeID, l.ListeAdi, l.Aciklama, l.HerkeseAcikMi, l.OlusturmaTarihi, l.KullaniciID, u.KullaniciAdi,
           (SELECT COUNT(*) FROM ListeFilmleri lf WHERE lf.ListeID = l.ListeID) AS FilmSayisi,
           (SELECT STRING_AGG(AfisURL, '|') FROM (
             SELECT TOP 4 f.AfisURL FROM ListeFilmleri lf JOIN Filmler f ON f.FilmID = lf.FilmID
             WHERE lf.ListeID = l.ListeID AND f.AfisURL IS NOT NULL
             ORDER BY ISNULL(lf.SiraNo, 2147483647), f.Baslik
           ) x) AS Afisler
    FROM Listeler l JOIN Kullanicilar u ON u.KullaniciID = l.KullaniciID
    WHERE l.HerkeseAcikMi = 1 OR l.KullaniciID = @ben
    ORDER BY l.OlusturmaTarihi DESC`, { ben: benId(req) }));
}));

app.get('/api/listeler/:id', wrap(async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return res.status(400).json({ hata: 'Geçersiz liste numarası.' });
  const [liste] = await q(`SELECT l.*, u.KullaniciAdi FROM Listeler l JOIN Kullanicilar u ON u.KullaniciID = l.KullaniciID
                           WHERE l.ListeID = @id AND (l.HerkeseAcikMi = 1 OR l.KullaniciID = @ben)`, { id, ben: benId(req) });
  if (!liste) return res.status(404).json({ hata: 'Liste bulunamadı.' });
  liste.filmler = await q(`SELECT lf.SiraNo, f.FilmID, f.Baslik, f.VizyonYili, f.AfisURL FROM ListeFilmleri lf
                           JOIN Filmler f ON f.FilmID = lf.FilmID WHERE lf.ListeID = @id
                           ORDER BY ISNULL(lf.SiraNo, 2147483647), f.Baslik`, { id });
  res.json(liste);
}));

app.post('/api/listeler', girisGerekli, wrap(async (req, res) => {
  const { listeAdi, aciklama, herkeseAcik } = req.body || {};
  const ad = (listeAdi || '').trim();
  if (!ad) return res.status(400).json({ hata: 'Liste adı gerekli.' });
  const [l] = await q(`INSERT INTO Listeler (KullaniciID, ListeAdi, Aciklama, HerkeseAcikMi)
                       OUTPUT INSERTED.ListeID VALUES (@ben, @ad, @aciklama, @acik)`,
  { ben: benId(req), ad, aciklama: (aciklama || '').trim() || null, acik: herkeseAcik ? 1 : 0 });
  res.status(201).json(l);
}));

app.put('/api/listeler/:id', girisGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return res.status(400).json({ hata: 'Geçersiz liste numarası.' });
  const { listeAdi, aciklama, herkeseAcik } = req.body || {};
  const ad = (listeAdi || '').trim();
  if (!ad) return res.status(400).json({ hata: 'Liste adı gerekli.' });
  const [sahip] = await q('SELECT 1 AS Var FROM Listeler WHERE ListeID = @id AND KullaniciID = @ben', { id, ben: benId(req) });
  if (!sahip) return res.status(403).json({ hata: 'Bu liste size ait değil.' });
  await q(`UPDATE Listeler SET ListeAdi = @ad, Aciklama = @aciklama, HerkeseAcikMi = @acik
           WHERE ListeID = @id AND KullaniciID = @ben`,
  { id, ben: benId(req), ad, aciklama: (aciklama || '').trim() || null, acik: herkeseAcik ? 1 : 0 });
  res.json({ ok: true });
}));

app.post('/api/listeler/:id/filmler', girisGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  const filmId = intParam(req.body?.filmId);
  if (!id || !filmId) return res.status(400).json({ hata: 'Geçersiz liste veya film numarası.' });
  const [sahip] = await q('SELECT 1 AS Var FROM Listeler WHERE ListeID = @id AND KullaniciID = @ben', { id, ben: benId(req) });
  if (!sahip) return res.status(403).json({ hata: 'Bu liste size ait değil.' });
  const [varMi] = await q('SELECT 1 AS Var FROM ListeFilmleri WHERE ListeID = @id AND FilmID = @filmId', { id, filmId });
  if (varMi) return res.status(400).json({ hata: 'Bu film zaten bu listede.' });
  await q(`INSERT INTO ListeFilmleri (ListeID, FilmID, SiraNo)
           SELECT @id, @filmId, ISNULL(MAX(SiraNo), 0) + 1 FROM ListeFilmleri WHERE ListeID = @id`, { id, filmId });
  res.status(201).json({ ok: true });
}));

app.delete('/api/listeler/:id/filmler/:filmId', girisGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  const filmId = intParam(req.params.filmId);
  if (!id || !filmId) return res.status(400).json({ hata: 'Geçersiz liste veya film numarası.' });
  await q(`DELETE lf FROM ListeFilmleri lf JOIN Listeler l ON l.ListeID = lf.ListeID
           WHERE lf.ListeID = @id AND lf.FilmID = @filmId AND l.KullaniciID = @ben`,
  { id, filmId, ben: benId(req) });
  res.json({ ok: true });
}));

app.delete('/api/listeler/:id', girisGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return res.status(400).json({ hata: 'Geçersiz liste numarası.' });
  const ben = benId(req);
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
  if (!id) return res.status(400).json({ hata: 'Geçersiz test numarası.' });
  const [test] = await q(`SELECT t.TestID, t.Baslik, t.TestTuru, t.Durum, u.KullaniciAdi AS Olusturan
                          FROM Testler t JOIN Kullanicilar u ON u.KullaniciID = t.OlusturanKullaniciID
                          WHERE t.TestID = @id AND (t.Durum = 'Yayinda' OR @admin = 1)`,
  { id, admin: req.session.kullanici?.Rol === 'Admin' ? 1 : 0 });
  if (!test) return res.status(404).json({ hata: 'Test bulunamadı.' });
  // Doğru cevap istemciye gönderilmez
  test.sorular = await q(`SELECT SoruID, SoruMetni, SecenekA, SecenekB, SecenekC, SecenekD
                          FROM TestSorulari WHERE TestID = @id ORDER BY SoruID`, { id });
  test.skorlar = await q(`SELECT TOP 10 u.KullaniciID, u.KullaniciAdi,
                                 MAX(s.Puan) AS Puan,
                                 MAX(s.TamamlanmaTarihi) AS TamamlanmaTarihi
                          FROM OyunSkorlari s
                          JOIN Kullanicilar u ON u.KullaniciID = s.KullaniciID
                          WHERE s.TestID = @id
                          GROUP BY u.KullaniciID, u.KullaniciAdi
                          ORDER BY MAX(s.Puan) DESC, MAX(s.TamamlanmaTarihi) ASC`, { id });
  res.json(test);
}));

app.post('/api/testler/:id/coz', wrap(async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return res.status(400).json({ hata: 'Geçersiz test numarası.' });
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
  const ad = (baslik || '').trim();
  if (!ad || !['Oyuncu5Yapim', 'EnIyiFilm', 'GenelQuiz'].includes(testTuru)) {
    return res.status(400).json({ hata: 'Başlık ve geçerli bir test türü gerekli.' });
  }
  const temiz = (Array.isArray(sorular) ? sorular : [])
    .map((s) => ({
      soruMetni: (s.soruMetni || '').trim(),
      a: (s.a || '').trim(),
      b: (s.b || '').trim(),
      c: (s.c || '').trim(),
      d: (s.d || '').trim(),
      dogru: s.dogru,
    }))
    .filter((s) => s.soruMetni && s.a && s.b && s.c && s.d && /^[ABCD]$/.test(s.dogru));
  if (!temiz.length) {
    return res.status(400).json({ hata: 'En az 1 eksiksiz soru (metin ve 4 şık) girmelisiniz.' });
  }
  const testId = await transaction(async (tq) => {
    const [t] = await tq(`INSERT INTO Testler (OlusturanKullaniciID, Baslik, TestTuru)
                          OUTPUT INSERTED.TestID VALUES (@ben, @baslik, @tur)`, { ben: benId(req), baslik: ad, tur: testTuru });
    for (const s of temiz) {
      await tq(`INSERT INTO TestSorulari (TestID, SoruMetni, SecenekA, SecenekB, SecenekC, SecenekD, DogruCevap)
                VALUES (@t, @m, @a, @b, @c, @d, @dogru)`, { t: t.TestID, m: s.soruMetni, a: s.a, b: s.b, c: s.c, d: s.d, dogru: s.dogru });
    }
    return t.TestID;
  });
  res.status(201).json({ TestID: testId, soruSayisi: temiz.length });
}));

// ---------- yönetici ----------
async function filmTurleriniGuncelle(tq, filmId, turIdleri) {
  await tq('DELETE FROM FilmTurleri WHERE FilmID = @f', { f: filmId });
  const benzersizTurler = [...new Set((turIdleri || []).map(intParam).filter(Boolean))];
  for (const turId of benzersizTurler) {
    await tq('INSERT INTO FilmTurleri (FilmID, TurID) VALUES (@f, @t)', { f: filmId, t: turId });
  }
}

app.get('/api/admin/ozet', girisGerekli, adminGerekli, wrap(async (req, res) => {
  const [ozet] = await q(`
    SELECT (SELECT COUNT(*) FROM Filmler) AS FilmSayisi,
           (SELECT COUNT(*) FROM Kullanicilar) AS KullaniciSayisi,
           (SELECT COUNT(*) FROM IzlemeGunlugu) AS GunlukSayisi,
           (SELECT COUNT(*) FROM Testler WHERE Durum = 'OnayBekliyor') AS BekleyenTestSayisi,
           (SELECT COUNT(*) FROM Kisiler) AS KisiSayisi,
           (SELECT COUNT(*) FROM Turler) AS TurSayisi`);
  res.json(ozet);
}));

app.get('/api/admin/testler', girisGerekli, adminGerekli, wrap(async (req, res) => {
  res.json(await q(`
    SELECT t.TestID, t.Baslik, t.TestTuru, t.Durum, t.OlusturmaTarihi, u.KullaniciAdi AS Olusturan,
           (SELECT COUNT(*) FROM TestSorulari s WHERE s.TestID = t.TestID) AS SoruSayisi
    FROM Testler t JOIN Kullanicilar u ON u.KullaniciID = t.OlusturanKullaniciID
    ORDER BY CASE t.Durum WHEN 'OnayBekliyor' THEN 0 ELSE 1 END, t.OlusturmaTarihi DESC`));
}));

app.post('/api/admin/testler/:id/karar', girisGerekli, adminGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  const durum = req.body?.durum;
  if (!id || !['Yayinda', 'Reddedildi'].includes(durum)) return res.status(400).json({ hata: 'Geçersiz istek.' });
  if (durum === 'Yayinda') {
    const [soru] = await q('SELECT COUNT(*) AS Sayi FROM TestSorulari WHERE TestID = @id', { id });
    if (!soru || soru.Sayi === 0) return res.status(400).json({ hata: 'Sorusu olmayan test yayına alınamaz.' });
  }
  await q(`UPDATE Testler SET Durum = @durum, OnaylayanAdminID = @ben WHERE TestID = @id`,
    { durum, ben: benId(req), id });
  res.json({ ok: true });
}));

app.post('/api/admin/filmler', girisGerekli, adminGerekli, wrap(async (req, res) => {
  const { baslik, orijinalBaslik, vizyonYili, sureDakika, ozet, afisUrl, turIdleri } = req.body || {};
  const ad = (baslik || '').trim();
  const yil = intParam(vizyonYili);
  if (!ad || !yil) return res.status(400).json({ hata: 'Başlık ve geçerli bir vizyon yılı gerekli.' });
  const filmId = await transaction(async (tq) => {
    const [f] = await tq(`INSERT INTO Filmler (Baslik, OrijinalBaslik, VizyonYili, SureDakika, Ozet, AfisURL)
                          OUTPUT INSERTED.FilmID VALUES (@b, @ob, @y, @s, @o, @a)`,
    {
      b: ad,
      ob: (orijinalBaslik || '').trim() || null,
      y: yil,
      s: intParam(sureDakika),
      o: (ozet || '').trim() || null,
      a: (afisUrl || '').trim() || null,
    });
    await filmTurleriniGuncelle(tq, f.FilmID, turIdleri);
    return f.FilmID;
  });
  res.status(201).json({ FilmID: filmId });
}));

app.put('/api/admin/filmler/:id', girisGerekli, adminGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  const { baslik, orijinalBaslik, vizyonYili, sureDakika, ozet, afisUrl, turIdleri } = req.body || {};
  const ad = (baslik || '').trim();
  const yil = intParam(vizyonYili);
  if (!id || !ad || !yil) return res.status(400).json({ hata: 'Geçerli film numarası, başlık ve vizyon yılı gerekli.' });
  const guncellendi = await transaction(async (tq) => {
    const [mevcut] = await tq('SELECT FilmID FROM Filmler WHERE FilmID = @id', { id });
    if (!mevcut) return false;
    await tq(`UPDATE Filmler
              SET Baslik = @b, OrijinalBaslik = @ob, VizyonYili = @y,
                  SureDakika = @s, Ozet = @o, AfisURL = @a
              WHERE FilmID = @id`,
    {
      id,
      b: ad,
      ob: (orijinalBaslik || '').trim() || null,
      y: yil,
      s: intParam(sureDakika),
      o: (ozet || '').trim() || null,
      a: (afisUrl || '').trim() || null,
    });
    await filmTurleriniGuncelle(tq, id, turIdleri);
    return true;
  });
  if (!guncellendi) return res.status(404).json({ hata: 'Film bulunamadı.' });
  res.json({ ok: true });
}));

app.delete('/api/admin/filmler/:id', girisGerekli, adminGerekli, wrap(async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return res.status(400).json({ hata: 'Geçersiz film numarası.' });
  await transaction(async (tq) => {
    await tq('DELETE b FROM IncelemeBegenileri b JOIN IzlemeGunlugu g ON g.GunlukID = b.GunlukID WHERE g.FilmID = @id', { id });
    await tq('DELETE FROM IzlemeGunlugu WHERE FilmID = @id', { id });
    await tq('DELETE FROM IzleneceklerListesi WHERE FilmID = @id', { id });
    await tq('DELETE FROM ListeFilmleri WHERE FilmID = @id', { id });
    await tq('DELETE FROM FilmTurleri WHERE FilmID = @id', { id });
    await tq('DELETE FROM FilmKadrosu WHERE FilmID = @id', { id });
    await tq('DELETE FROM Filmler WHERE FilmID = @id', { id });
  });
  res.json({ ok: true });
}));

app.get('/api/admin/kisiler', girisGerekli, adminGerekli, wrap(async (req, res) => {
  res.json(await q('SELECT KisiID, AdSoyad, DogumTarihi, Ulke FROM Kisiler ORDER BY AdSoyad'));
}));

app.post('/api/admin/kisiler', girisGerekli, adminGerekli, wrap(async (req, res) => {
  const { adSoyad, dogumTarihi, ulke } = req.body || {};
  const ad = (adSoyad || '').trim();
  if (!ad) return res.status(400).json({ hata: 'Ad soyad gerekli.' });
  const [k] = await q(`INSERT INTO Kisiler (AdSoyad, DogumTarihi, Ulke)
                       OUTPUT INSERTED.KisiID, INSERTED.AdSoyad
                       VALUES (@ad, @dt, @ulke)`,
  { ad, dt: dogumTarihi || null, ulke: (ulke || '').trim() || null });
  res.status(201).json(k);
}));

app.post('/api/admin/filmler/:id/kadro', girisGerekli, adminGerekli, wrap(async (req, res) => {
  const filmId = intParam(req.params.id);
  const kisiId = intParam(req.body?.kisiId);
  const rolTipi = req.body?.rolTipi;
  const karakterAdi = (req.body?.karakterAdi || '').trim() || null;
  if (!filmId || !kisiId || !['Yonetmen', 'Oyuncu'].includes(rolTipi)) {
    return res.status(400).json({ hata: 'Geçerli film, kişi ve rol tipi (Yonetmen/Oyuncu) gerekli.' });
  }
  const [r] = await q(`INSERT INTO FilmKadrosu (FilmID, KisiID, RolTipi, KarakterAdi)
                       OUTPUT INSERTED.KadroID
                       VALUES (@filmId, @kisiId, @rolTipi, @karakter)`,
  { filmId, kisiId, rolTipi, karakter: rolTipi === 'Oyuncu' ? karakterAdi : null });
  res.status(201).json(r);
}));

app.delete('/api/admin/filmler/:id/kadro/:kadroId', girisGerekli, adminGerekli, wrap(async (req, res) => {
  const filmId = intParam(req.params.id);
  const kadroId = intParam(req.params.kadroId);
  if (!filmId || !kadroId) return res.status(400).json({ hata: 'Geçersiz numara.' });
  await q('DELETE FROM FilmKadrosu WHERE KadroID = @kadroId AND FilmID = @filmId', { kadroId, filmId });
  res.json({ ok: true });
}));

app.post('/api/admin/turler', girisGerekli, adminGerekli, wrap(async (req, res) => {
  const turAdi = (req.body?.turAdi || '').trim();
  if (!turAdi) return res.status(400).json({ hata: 'Tür adı gerekli.' });
  const [t] = await q('INSERT INTO Turler (TurAdi) OUTPUT INSERTED.TurID, INSERTED.TurAdi VALUES (@ad)', { ad: turAdi });
  res.status(201).json(t);
}));

// ---------- hata yakalama ----------
app.use('/api', (req, res) => res.status(404).json({ hata: 'Bulunamadı.' }));
app.use((err, req, res, _next) => {
  console.error('[HATA]', err.message);
  const sqlHata = {
    2627: 'Bu kayıt zaten var (benzersizlik kısıtı).',
    2601: 'Bu kayıt zaten var (benzersizlik kısıtı).',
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
