const { Pool } = require('pg');

const COLLECTIONS = [
  { key: 'admins', table: 'admins' },
  { key: 'adminLogs', table: 'admin_logs' },
  { key: 'users', table: 'users' },
  { key: 'vendors', table: 'vendors' },
  { key: 'products', table: 'products' },
  { key: 'vendorApplications', table: 'vendor_applications' },
  { key: 'orders', table: 'orders' },
  { key: 'complaints', table: 'complaints' },
  { key: 'reports', table: 'reports' },
  { key: 'suggestions', table: 'suggestions' },
  { key: 'storeIds', table: 'store_ids' },
  { key: 'deletedUserEmails', table: 'deleted_user_emails', strings: true }
];

function normalizeCollections(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new TypeError('Database state must be an object.');
  }

  const knownCollections = new Set(COLLECTIONS.map(collection => collection.key));
  const unknownCollections = Object.keys(data).filter(key => !knownCollections.has(key));
  if (unknownCollections.length > 0) {
    throw new TypeError('Database state contains unsupported collections.');
  }

  const normalized = new Map();
  for (const collection of COLLECTIONS) {
    const records = data[collection.key];
    if (!Array.isArray(records)) {
      throw new TypeError(`Database collection "${collection.key}" must be an array.`);
    }

    if (collection.strings) {
      if (records.some(record => typeof record !== 'string')) {
        throw new TypeError(`Database collection "${collection.key}" must contain strings.`);
      }
      normalized.set(collection.key, records);
      continue;
    }

    const seenIds = new Set();
    const normalizedRecords = records.map((record, position) => {
      if (!record || typeof record !== 'object' || Array.isArray(record)) {
        throw new TypeError(`Database collection "${collection.key}" contains a non-object record at position ${position}.`);
      }
      if (typeof record.id !== 'string' && typeof record.id !== 'number') {
        throw new TypeError(`Database collection "${collection.key}" has a record without a stable id at position ${position}.`);
      }

      const id = String(record.id);
      if (!id.trim()) {
        throw new TypeError(`Database collection "${collection.key}" has an empty id at position ${position}.`);
      }
      if (seenIds.has(id)) {
        throw new TypeError(`Database collection "${collection.key}" has duplicate ids.`);
      }
      seenIds.add(id);
      return { id, position, record };
    });

    normalized.set(collection.key, normalizedRecords);
  }
  return normalized;
}

class PostgresStore {
  constructor(connectionString, options = {}) {
    if (!connectionString) {
      throw new Error('DATABASE_URL is required for PostgreSQL storage.');
    }

    this.pool = new Pool({
      connectionString,
      application_name: 'locovend-api',
      max: 5,
      ...options
    });

    this.pool.on('error', error => {
      console.error('Unexpected PostgreSQL pool error:', error.message);
    });
  }

  async load() {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');

      const metaResult = await client.query(
        'SELECT revision FROM locovend_meta WHERE key = $1',
        ['primary']
      );
      if (metaResult.rowCount !== 1) {
        throw new Error('PostgreSQL schema is missing the primary metadata row.');
      }

      const data = {};
      for (const collection of COLLECTIONS) {
        const result = await client.query(
          `SELECT ${collection.strings ? 'email' : 'record'} FROM ${collection.table} ORDER BY position ASC`
        );
        data[collection.key] = result.rows.map(row => (
          collection.strings ? row.email : row.record
        ));
      }

      await client.query('COMMIT');
      return {
        data,
        revision: Number(metaResult.rows[0].revision)
      };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  async ping() {
    await this.pool.query('SELECT 1');
  }

  async save(data, expectedRevision) {
    const normalized = normalizeCollections(data);

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const metaResult = await client.query(
        'SELECT revision FROM locovend_meta WHERE key = $1 FOR UPDATE',
        ['primary']
      );
      if (metaResult.rowCount !== 1) {
        throw new Error('PostgreSQL schema is missing the primary metadata row.');
      }

      const currentRevision = Number(metaResult.rows[0].revision);
      if (currentRevision !== expectedRevision) {
        throw new Error('Database revision conflict; refusing to overwrite newer data.');
      }

      for (const collection of COLLECTIONS) {
        await client.query(`DELETE FROM ${collection.table}`);
        const records = normalized.get(collection.key);

        if (collection.strings) {
          for (let position = 0; position < records.length; position += 1) {
            await client.query(
              'INSERT INTO deleted_user_emails (position, email) VALUES ($1, $2)',
              [position, records[position]]
            );
          }
          continue;
        }

        for (const record of records) {
          await client.query(
            `INSERT INTO ${collection.table} (id, position, record) VALUES ($1, $2, $3::jsonb)`,
            [record.id, record.position, JSON.stringify(record.record)]
          );
        }
      }

      const nextRevision = currentRevision + 1;
      await client.query(
        'UPDATE locovend_meta SET revision = $1 WHERE key = $2',
        [nextRevision, 'primary']
      );
      await client.query('COMMIT');
      return nextRevision;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  async close() {
    await this.pool.end();
  }
}

module.exports = { PostgresStore, COLLECTIONS, normalizeCollections };
