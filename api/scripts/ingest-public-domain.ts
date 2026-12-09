import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { runOpenLibraryFirestoreIngestion } from '../src/catalog/open-library-ingestion.service';

async function main() {
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  if (!projectId) {
    throw new Error(
      'Set FIREBASE_PROJECT_ID (and either FIRESTORE_EMULATOR_HOST or FIREBASE_SERVICE_ACCOUNT_JSON) before running ingestion.',
    );
  }

  const targetCount = Math.max(50, Number(process.env.INGEST_TARGET_COUNT || '60') || 60);
  const copies = Math.max(1, Number(process.env.INGEST_DEFAULT_COPIES || '2') || 2);
  const search = process.env.INGEST_SEARCH?.trim() || undefined;
  const databaseId = process.env.FIRESTORE_DATABASE_ID?.trim();

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const options = raw
    ? { credential: cert(JSON.parse(raw)), projectId }
    : { credential: applicationDefault(), projectId };
  const app = getApps()[0] || initializeApp(options);
  const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);

  process.stdout.write(
    `Fetching at least ${targetCount} copyright-free books live from Open Library...\n`,
  );

  const summary = await runOpenLibraryFirestoreIngestion(db, {
    targetCount,
    copies,
    search,
    createdBy: 'cli-ingestion-utility',
  });

  process.stdout.write(
    `Open Library ingestion complete: fetched=${summary.fetched}, created=${summary.created}, skipped=${summary.skipped}\n`,
  );

  await app.delete();
}

main().catch((error) => {
  process.stderr.write((error instanceof Error ? error.message : String(error)) + '\n');
  process.exitCode = 1;
});
