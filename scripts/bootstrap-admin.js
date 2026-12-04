const { Client } = require('pg');
const { v4: uuidv4 } = require('uuid');
const { hashPassword } = require('../auth/passwords');
const { COLLECTIONS } = require('../db/postgres-store');

function parseDirectNeonUrl(connectionString) {
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('A valid direct Neon connection URL is required.');
  }

  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('The database URL must use the PostgreSQL protocol.');
  }
  if (!url.hostname.endsWith('.neon.tech')) {
    throw new Error('The database URL must point to a Neon host.');
  }
  if (url.hostname.toLowerCase().includes('-pooler')) {
    throw new Error('Use the direct, non-pooled Neon connection URL.');
  }
  return url;
}

function assertEmptyCounts(counts) {
  const nonEmpty = Object.entries(counts).filter(([, count]) => count !== 0);
  if (nonEmpty.length > 0) {
    throw new Error('Refusing to bootstrap because the target database is not empty.');
  }
}

function normalizeAdminEmail(email) {
  if (typeof email !== 'string') {
    throw new Error('A valid superadmin email address is required.');
  }
  const normalized = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('A valid superadmin email address is required.');
  }
  return normalized;
}

function confirmMainBranch(hostname) {
  return new Promise(resolve => {
    process.stdout.write(
      `Target Neon host: ${hostname}\n` +
      'Confirm this is the empty main branch by typing MAIN: '
    );
    process.stdin.setEncoding('utf8');
    process.stdin.once('data', answer => resolve(answer.trim() === 'MAIN'));
  });
}

async function createFirstAdmin(connectionString, email, name, password, confirmation) {
  const url = parseDirectNeonUrl(connectionString);
  const normalizedEmail = normalizeAdminEmail(email);
  if (!confirmation) {
    throw new Error('Main-branch confirmation was not provided.');
  }
  if (typeof name !== 'string' || !name.trim()) {
    throw new Error('A non-empty admin display name is required.');
  }
  if (typeof password !== 'string' || password.length < 12) {
    throw new Error('Choose an admin password with at least 12 characters.');
  }

  const client = new Client({
    connectionString,
    application_name: 'locovend-first-admin-bootstrap'
  });
  await client.connect();

  let transactionOpen = false;
  try {
    await client.query('BEGIN');
    transactionOpen = true;

    const meta = await client.query(
      'SELECT revision FROM locovend_meta WHERE key = $1 FOR UPDATE',
      ['primary']
    );
    if (meta.rowCount !== 1) {
      throw new Error('The database schema is missing its primary metadata row.');
    }

    const counts = {};
    for (const collection of COLLECTIONS) {
      const result = await client.query(`SELECT count(*)::int AS count FROM ${collection.table}`);
      counts[collection.key] = result.rows[0].count;
    }
    assertEmptyCounts(counts);

    const credentials = await hashPassword(password);
    const admin = {
      id: `adm_${uuidv4().substring(0, 8)}`,
      name: name.trim(),
      email: normalizedEmail,
      ...credentials,
      role: 'SuperAdmin',
      isSuperAdmin: true,
      isDeletable: false,
      isEditable: false,
      createdAt: Date.now(),
      lastLoginAt: null
    };

    await client.query(
      'INSERT INTO admins (id, position, record) VALUES ($1, $2, $3::jsonb)',
      [admin.id, 0, JSON.stringify(admin)]
    );
    const nextRevision = await client.query(
      'UPDATE locovend_meta SET revision = revision + 1 WHERE key = $1 AND revision = $2',
      ['primary', Number(meta.rows[0].revision)]
    );
    if (nextRevision.rowCount !== 1) {
      throw new Error('Database revision changed; refusing to create the admin.');
    }

    await client.query('COMMIT');
    transactionOpen = false;
    return { email: admin.email, host: url.hostname };
  } catch (error) {
    if (transactionOpen) await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

async function main() {
  const connectionString = process.env.ADMIN_BOOTSTRAP_DATABASE_URL;
  const email = process.env.ADMIN_BOOTSTRAP_EMAIL;
  const name = process.env.ADMIN_BOOTSTRAP_NAME;
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;
  if (!connectionString || !email || !name || !password) {
    throw new Error('Run scripts\\bootstrap-admin.ps1 to enter the required values securely.');
  }
  const url = parseDirectNeonUrl(connectionString);
  const confirmed = await confirmMainBranch(url.hostname);
  if (!confirmed) {
    throw new Error('Main-branch confirmation did not match.');
  }

  const result = await createFirstAdmin(connectionString, email, name, password, true);
  console.log(`Created the first superadmin for ${result.email} on ${result.host}.`);
}

if (require.main === module) {
  main().catch(error => {
    const safeMessage = error.message.replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[redacted database URL]');
    console.error('First-admin bootstrap failed:', safeMessage);
    process.exitCode = 1;
  });
}

module.exports = {
  parseDirectNeonUrl,
  normalizeAdminEmail,
  assertEmptyCounts,
  createFirstAdmin
};
