// Bağlantıyı tek başına denemek için:  npm run test-db
const { q, getPool, describeConfig } = require('./db');

(async () => {
  const c = describeConfig();
  console.log(`Bağlanılıyor: ${c.sunucu} / ${c.veritabani} (kullanıcı: ${c.kullanici || '-'}) ...`);
  try {
    const [r] = await q(`SELECT @@SERVERNAME AS Sunucu, DB_NAME() AS Veritabani,
                                (SELECT COUNT(*) FROM Filmler) AS FilmSayisi`);
    console.log('BAŞARILI ✔', r);
  } catch (err) {
    console.error('BAĞLANTI HATASI ✘', err.code || '', '-', err.message);
    const ipucu = {
      ELOGIN: 'Kullanıcı adı/şifre yanlış ya da SQL Server Authentication (Mixed Mode) açık değil. README > Adım 2.',
      ESOCKET: 'Sunucuya ulaşılamadı. TCP/IP kapalı olabilir veya port yanlış. README > Adım 3.',
      ETIMEOUT: 'Zaman aşımı. TCP/IP ve port ayarlarını kontrol edin. README > Adım 3.',
      EINSTLOOKUP: 'Örnek adı bulunamadı. SQL Server Browser servisi kapalı olabilir; .env içinde DB_PORT=1433 kullanın. README > Adım 3.',
    }[err.code];
    if (ipucu) console.error('İpucu:', ipucu);
    process.exitCode = 1;
  } finally {
    try { (await getPool()).close(); } catch (_) { /* yoksay */ }
  }
})();
