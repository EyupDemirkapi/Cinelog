// SQL Server bağlantısı (mssql paketi, arka planda "tedious" sürücüsü)
require('dotenv').config();
const sql = require('mssql');

const config = {
  server: process.env.DB_SERVER || 'localhost',
  database: process.env.DB_NAME || 'CinelogDB',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',   // yerel SQL Express için false yeterli
    trustServerCertificate: true,                 // yerel sertifikaya güven
  },
  pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
};

// Adlandırılmış örnek (ör. SQLEXPRESS02) VEYA sabit port: ikisinden biri kullanılır
if (process.env.DB_PORT) {
  config.port = Number(process.env.DB_PORT);
} else if (process.env.DB_INSTANCE) {
  config.options.instanceName = process.env.DB_INSTANCE;
}

let poolPromise = null;

function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(config).connect().catch((err) => {
      poolPromise = null; // bir sonraki istekte yeniden denensin
      throw err;
    });
  }
  return poolPromise;
}

/**
 * Parametreli sorgu çalıştırır. SQL injection'a karşı değerler her zaman
 * @parametre olarak gönderilir, metne asla eklenmez.
 *   q('SELECT * FROM Filmler WHERE FilmID = @id', { id: 3 })
 */
async function q(text, params = {}, tx = null) {
  const request = tx ? new sql.Request(tx) : (await getPool()).request();
  for (const [name, value] of Object.entries(params)) {
    request.input(name, value === undefined ? null : value);
  }
  const result = await request.query(text);
  return result.recordset || [];
}

/** Birden fazla sorguyu tek bir transaction içinde çalıştırır. */
async function transaction(work) {
  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const out = await work((text, params) => q(text, params, tx));
    await tx.commit();
    return out;
  } catch (err) {
    try { await tx.rollback(); } catch (_) { /* yoksay */ }
    throw err;
  }
}

function describeConfig() {
  const target = config.port
    ? `${config.server}:${config.port}`
    : config.options.instanceName
      ? `${config.server}\\${config.options.instanceName}`
      : config.server;
  return { sunucu: target, veritabani: config.database, kullanici: config.user };
}

module.exports = { sql, q, transaction, getPool, describeConfig };
