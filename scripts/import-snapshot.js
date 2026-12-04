require('dotenv').config();

const fs = require('fs');
const path = require('path');
const { PostgresStore, COLLECTIONS } = require('../db/postgres-store');

function collectionCounts(data) {
  return Object.fromEntries(
    COLLECTIONS.map(collection => [collection.key, data[collection.key].length])
  );
}

async function main() {
  const sourcePath = process.argv[2];
  if (!sourcePath || !process.argv.includes('--confirm-authoritative')) {
    throw new Error(
      'Usage: node scripts/import-snapshot.js <verified-export.json> --confirm-authoritative'
    );
  }

  const connectionString = process.env.DATABASE_URL_UNPOOLED;
  if (!connectionString) {
    throw new Error('DATABASE_URL_UNPOOLED is required to import a snapshot.');
  }

  const resolvedSource = path.resolve(sourcePath);
  const source = JSON.parse(fs.readFileSync(resolvedSource, 'utf8'));
  for (const collection of COLLECTIONS) {
    if (!Array.isArray(source[collection.key])) {
      throw new TypeError(`Snapshot is missing the "${collection.key}" collection.`);
    }
  }
  if (source.admins.length === 0) {
    throw new Error('Refusing to import a snapshot with no admin accounts.');
  }

  const store = new PostgresStore(connectionString, { max: 1 });
  try {
    const existing = await store.load();
    const existingCount = collectionCounts(existing.data);
    if (Object.values(existingCount).some(count => count > 0)) {
      throw new Error('Refusing to overwrite a non-empty PostgreSQL database.');
    }

    await store.save(source, existing.revision);
    console.log('Imported verified snapshot collection counts:', collectionCounts(source));
  } finally {
    await store.close();
  }
}

main().catch(error => {
  console.error('Snapshot import failed:', error.message);
  process.exitCode = 1;
});
