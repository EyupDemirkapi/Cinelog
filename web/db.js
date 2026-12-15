// SQL Server bağlantısı (mssql paketi, arka planda "tedious" sürücüsü)
require('dotenv').config();
const sql = require('mssql');
const { execFileSync } = require('child_process');

function calisanSqlOrnekleriniBul() {
  if (process.platform !== 'win32') return [];

  try {
    const script = "Get-CimInstance Win32_Service | Where-Object { $_.State -eq 'Running' -and ($_.Name -eq 'MSSQLSERVER' -or $_.Name -like 'MSSQL$*') } | Select-Object -ExpandProperty Name";
    const cikti = execFileSync('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
      '-Command', script,
    ], { encoding: 'utf8', timeout: 5000, windowsHide: true });

    return cikti
      .split(/\r?\n/)
      .map((satir) => satir.trim())
      .filter(Boolean)
      .map((ad) => ad === 'MSSQLSERVER' ? 'MSSQLSERVER' : ad.split('$')[1])
      .filter(Boolean);
  } catch (_) {
    return [];
  }
}

const autoDiscover = process.env.DB_AUTO_DISCOVER !== 'false';
const localHost = !process.env.DB_SERVER || ['localhost', '127.0.0.1', '.'].includes(String(process.env.DB_SERVER).trim().toLowerCase());
let runningInstances = [];
let discoveredInstance = null;

if (autoDiscover && localHost) {
  runningInstances = calisanSqlOrnekleriniBul();

  // Varsayılan örnek önce; yalnızca adlandırılmış örnek kalmışsa onu kullan.
  if (!runningInstances.includes('MSSQLSERVER') && runningInstances.length > 0) {
    discoveredInstance = runningInstances[0];
  }
}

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

// Sabit port; otomatik keşif; açıkça tanımlanan örnek sırasıyla kullanılır.
if (process.env.DB_PORT) {
  config.port = Number(process.env.DB_PORT);
} else if (runningInstances.length > 0) {
  if (discoveredInstance) config.options.instanceName = discoveredInstance;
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
