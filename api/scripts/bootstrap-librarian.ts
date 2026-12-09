import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import * as bcrypt from 'bcryptjs';

async function main() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const email = process.env.INITIAL_LIBRARIAN_EMAIL?.trim().toLowerCase();
  const password = process.env.INITIAL_LIBRARIAN_PASSWORD;
  const name = process.env.INITIAL_LIBRARIAN_NAME?.trim() || 'Library Administrator';
  if (!projectId || !email || !password || password.length < 12) {
    throw new Error('Set FIREBASE_PROJECT_ID, INITIAL_LIBRARIAN_EMAIL and a 12+ character INITIAL_LIBRARIAN_PASSWORD in the private environment.');
  }
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const options = raw ? { credential: cert(JSON.parse(raw)), projectId } : { credential: applicationDefault(), projectId };
  const app = getApps()[0] || initializeApp(options);
  const db = getFirestore(app);
  const users = db.collection('users');
  const existing = await users.where('email', '==', email).limit(1).get();
  const passwordHash = await bcrypt.hash(password, 12);
  if (existing.empty) {
    const ref = users.doc();
    await ref.create({ name, email, passwordHash, role: 'LIBRARIAN', createdAt: new Date().toISOString() });
    process.stdout.write('Initial librarian account created: ' + email + '\n');
  } else {
    const ref = existing.docs[0].ref;
    await ref.update({ role: 'LIBRARIAN', passwordHash });
    process.stdout.write('Existing account promoted to librarian: ' + email + '\n');
  }
  process.stdout.write('Remove INITIAL_LIBRARIAN_PASSWORD from the hosting environment after this one-time operation.\n');
  await app.delete();
}

main().catch((error) => {
  process.stderr.write((error instanceof Error ? error.message : String(error)) + '\n');
  process.exitCode = 1;
});