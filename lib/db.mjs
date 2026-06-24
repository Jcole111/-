import pg from 'pg';

let pool;

export function requireDatabaseUrl() {
  if (!process.env.DATABASE_URL) {
    const error = new Error('DATABASE_URL is required for persistent enterprise features');
    error.code = 'DATABASE_URL_MISSING';
    throw error;
  }
  return process.env.DATABASE_URL;
}

export function getPool() {
  if (!pool) {
    pool = new pg.Pool({
      connectionString: requireDatabaseUrl(),
      ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false }
    });
  }
  return pool;
}

export async function query(text, params = []) {
  return getPool().query(text, params);
}

export async function withTransaction(callback) {
  const client = await getPool().connect();
  try {
    await client.query('begin');
    const result = await callback(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}

export function resetPoolForTests() {
  pool = undefined;
}
