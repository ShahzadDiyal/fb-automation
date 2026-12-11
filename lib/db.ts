import mysql from "mysql2/promise";

/**
 * Durable storage on Hostinger MySQL (DATABASE_URL env).
 *
 * The hosted app's filesystem is reset on every redeploy, so the JSON
 * store file and uploaded images cannot live on disk alone — connected
 * Facebook IDs (each with its own saved token/session), Pages, queue,
 * history and media must survive redeploys. When DATABASE_URL is set:
 *   poster_store  — one row holding the whole store JSON
 *   poster_files  — uploaded image bytes by filename
 * When it is not set (local dev), everything stays file-based as before.
 */

let pool: mysql.Pool | null = null;
let tablesReady: Promise<void> | null = null;

export function dbEnabled(): boolean {
  return Boolean((process.env.DATABASE_URL || "").trim());
}

function getPool(): mysql.Pool {
  if (!pool) {
    pool = mysql.createPool({
      uri: process.env.DATABASE_URL!.trim(),
      waitForConnections: true,
      connectionLimit: 5,
      maxAllowedPacket: 64 * 1024 * 1024,
    });
  }
  return pool;
}

function ensureTables(): Promise<void> {
  if (!tablesReady) {
    tablesReady = (async () => {
      const db = getPool();
      await db.query(
        "CREATE TABLE IF NOT EXISTS poster_store (" +
          "id TINYINT NOT NULL PRIMARY KEY, " +
          "data LONGTEXT NOT NULL, " +
          "updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP)"
      );
      await db.query(
        "CREATE TABLE IF NOT EXISTS poster_files (" +
          "filename VARCHAR(255) NOT NULL PRIMARY KEY, " +
          "data LONGBLOB NOT NULL)"
      );
    })().catch((e) => {
      tablesReady = null;
      throw e;
    });
  }
  return tablesReady;
}

export async function loadStoreJson(): Promise<string | null> {
  await ensureTables();
  const [rows] = await getPool().query("SELECT data FROM poster_store WHERE id = 1");
  const row = (rows as { data: string }[])[0];
  return row ? row.data : null;
}

export async function saveStoreJson(json: string): Promise<void> {
  await ensureTables();
  await getPool().query(
    "INSERT INTO poster_store (id, data) VALUES (1, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)",
    [json]
  );
}

export async function saveFileBytes(filename: string, bytes: Buffer): Promise<void> {
  await ensureTables();
  await getPool().query(
    "INSERT INTO poster_files (filename, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)",
    [filename, bytes]
  );
}

export async function loadFileBytes(filename: string): Promise<Buffer | null> {
  await ensureTables();
  const [rows] = await getPool().query("SELECT data FROM poster_files WHERE filename = ?", [
    filename,
  ]);
  const row = (rows as { data: Buffer }[])[0];
  return row ? Buffer.from(row.data) : null;
}

export async function deleteFileBytes(filename: string): Promise<void> {
  await ensureTables();
  await getPool().query("DELETE FROM poster_files WHERE filename = ?", [filename]);
}
