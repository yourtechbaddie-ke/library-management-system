import { Injectable } from '@nestjs/common';
import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { Firestore, getFirestore } from 'firebase-admin/firestore';

@Injectable()
export class FirebaseService {
  private firestore?: Firestore;

  get db(): Firestore {
    if (this.firestore) return this.firestore;
    const projectId = process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT ||
      (process.env.FIRESTORE_EMULATOR_HOST ? 'demo-library' : undefined);
    if (!projectId) throw new Error('FIREBASE_PROJECT_ID must be configured before using Firestore.');

    const appName = 'midnight-library-api';
    const existing = getApps().find((app) => app.name === appName);
    if (existing) {
      this.firestore = getFirestore(existing);
      return this.firestore;
    }

    const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    const options = rawServiceAccount
      ? { credential: cert(JSON.parse(rawServiceAccount)), projectId }
      : process.env.FIRESTORE_EMULATOR_HOST
        ? { projectId }
        : { credential: applicationDefault(), projectId };

    const app = initializeApp(options, appName);
    this.firestore = getFirestore(app);
    return this.firestore;
  }

  async checkConnection(): Promise<void> {
    await this.db.collection('_system').doc('health-check').get();
  }
}