import firebaseConfig from '../../firebase-applet-config.json';

export class BackendHttpError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'BackendHttpError';
  }
}

export type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { nullValue: null }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

export type FirestoreDocument = {
  name?: string;
  fields?: Record<string, FirestoreValue>;
  createTime?: string;
  updateTime?: string;
};

export type FirestoreWrite = {
  update?: {
    name: string;
    fields: Record<string, FirestoreValue>;
  };
  delete?: string;
  updateMask?: { fieldPaths: string[] };
  currentDocument?: { exists: boolean };
  updateTransforms?: Array<{
    fieldPath: string;
    setToServerValue: 'REQUEST_TIME';
  }>;
};

export type VerifiedIdentity = {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
};

const API_KEY = firebaseConfig.apiKey;
const PROJECT_ID = firebaseConfig.projectId;
const DATABASE_ID = firebaseConfig.firestoreDatabaseId || '(default)';

export function firestoreRootPath(): string {
  return `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents`;
}

export function firestoreDocName(docPath: string): string {
  const clean = docPath.replace(/^\/+/, '');
  return `${firestoreRootPath()}/${clean}`;
}

function firestoreRestBase(): string {
  return `https://firestore.googleapis.com/v1/${firestoreRootPath()}`;
}

export function encodeFirestoreValue(value: unknown): FirestoreValue {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    if (Number.isInteger(value)) return { integerValue: String(value) };
    return { doubleValue: value };
  }
  if (typeof value === 'string') return { stringValue: value };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map((item) => encodeFirestoreValue(item)) } };
  }
  if (typeof value === 'object') {
    return {
      mapValue: {
        fields: encodeFirestoreFields(value as Record<string, unknown>),
      },
    };
  }
  return { stringValue: String(value) };
}

export function encodeFirestoreFields(obj: Record<string, unknown>): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined) continue;
    fields[key] = encodeFirestoreValue(val);
  }
  return fields;
}

export function decodeFirestoreValue(val?: FirestoreValue): unknown {
  if (!val) return null;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values ?? []).map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields ?? {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return null;
}

export function decodeFirestoreDocument(doc: FirestoreDocument): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  out.id = doc.name?.split('/').pop() ?? '';
  for (const [k, v] of Object.entries(doc.fields ?? {})) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

function mapFirebaseErrorStatus(status: number, message: string): number {
  const upper = message.toUpperCase();
  if (upper.includes('PERMISSION_DENIED')) return 403;
  if (upper.includes('UNAUTHENTICATED') || upper.includes('INVALID_ID_TOKEN') || upper.includes('TOKEN_EXPIRED')) {
    return 401;
  }
  if (upper.includes('NOT_FOUND') || upper.includes('EMAIL_NOT_FOUND')) return 404;
  if (upper.includes('ALREADY_EXISTS') || upper.includes('EMAIL_EXISTS') || upper.includes('FAILED_PRECONDITION')) {
    return 409;
  }
  if (upper.includes('INVALID_PASSWORD') || upper.includes('INVALID_LOGIN_CREDENTIALS')) return 401;
  if (upper.includes('WEAK_PASSWORD') || upper.includes('INVALID_EMAIL') || upper.includes('INVALID_ARGUMENT')) {
    return 400;
  }
  if (upper.includes('OPERATION_NOT_ALLOWED')) return 400;
  return status >= 400 && status < 600 ? status : 500;
}

function mapAuthErrorMessage(rawMessage: string): string {
  const upper = rawMessage.toUpperCase();
  if (
    upper.includes('INVALID_LOGIN_CREDENTIALS') ||
    upper.includes('INVALID_PASSWORD') ||
    upper.includes('EMAIL_NOT_FOUND')
  ) {
    return 'Invalid email address or password.';
  }
  if (upper.includes('EMAIL_EXISTS')) {
    return 'An account with this email address already exists.';
  }
  if (upper.includes('WEAK_PASSWORD')) {
    return 'Password should be at least 6 characters (use 8+ characters for strong security).';
  }
  if (upper.includes('OPERATION_NOT_ALLOWED')) {
    return 'Email/password sign-in is disabled in Firebase Authentication. Use Continue with Google.';
  }
  if (upper.includes('TOKEN_EXPIRED') || upper.includes('INVALID_ID_TOKEN')) {
    return 'Your session has expired. Please sign in again.';
  }
  return rawMessage || 'Authentication request failed.';
}

async function parseFirestoreError(response: Response, fallback: string): Promise<BackendHttpError> {
  const body = (await response.json().catch(() => null)) as
    | { error?: { message?: string; status?: string } }
    | Array<{ error?: { message?: string; status?: string } }>
    | null;
  const errObj = Array.isArray(body) ? body[0]?.error : body?.error;
  const msg = errObj?.message || errObj?.status || fallback;
  return new BackendHttpError(msg, mapFirebaseErrorStatus(response.status, msg));
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedIdentity> {
  if (!idToken) throw new BackendHttpError('Authentication required.', 401);
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(API_KEY)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ idToken }),
      signal: AbortSignal.timeout(7000),
      cache: 'no-store',
    },
  );
  const data = (await res.json().catch(() => null)) as {
    users?: Array<{
      localId: string;
      email?: string;
      emailVerified?: boolean;
      displayName?: string;
    }>;
    error?: { message?: string };
  } | null;

  const user = data?.users?.[0];
  if (!res.ok || !user?.localId) {
    const rawMsg = data?.error?.message || 'INVALID_ID_TOKEN';
    throw new BackendHttpError(mapAuthErrorMessage(rawMsg), 401);
  }
  return {
    uid: user.localId,
    email: (user.email || '').toLowerCase(),
    emailVerified: Boolean(user.emailVerified),
    displayName: user.displayName || user.email?.split('@')[0] || 'Library Member',
  };
}

export async function firebaseSignInWithPassword(email: string, password: string): Promise<{
  idToken: string;
  identity: VerifiedIdentity;
}> {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(API_KEY)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: email.trim(), password, returnSecureToken: true }),
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    },
  );
  const data = (await res.json().catch(() => null)) as {
    idToken?: string;
    localId?: string;
    email?: string;
    displayName?: string;
    error?: { message?: string };
  } | null;

  if (!res.ok || !data?.idToken || !data?.localId) {
    const rawMsg = data?.error?.message || 'INVALID_LOGIN_CREDENTIALS';
    throw new BackendHttpError(
      mapAuthErrorMessage(rawMsg),
      mapFirebaseErrorStatus(res.status, rawMsg),
    );
  }

  const identity = await verifyFirebaseIdToken(data.idToken);
  return { idToken: data.idToken, identity };
}

export async function firebaseSignUpWithPassword(
  name: string,
  email: string,
  password: string,
): Promise<{ idToken: string; identity: VerifiedIdentity }> {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(API_KEY)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: email.trim(), password, returnSecureToken: true }),
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    },
  );
  const data = (await res.json().catch(() => null)) as {
    idToken?: string;
    localId?: string;
    email?: string;
    error?: { message?: string };
  } | null;

  if (!res.ok || !data?.idToken || !data?.localId) {
    const rawMsg = data?.error?.message || 'Registration failed.';
    throw new BackendHttpError(
      mapAuthErrorMessage(rawMsg),
      mapFirebaseErrorStatus(res.status, rawMsg),
    );
  }

  let currentToken = data.idToken;
  const cleanName = name.trim().slice(0, 120);
  if (cleanName) {
    const updateRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:update?key=${encodeURIComponent(API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          idToken: currentToken,
          displayName: cleanName,
          returnSecureToken: true,
        }),
        signal: AbortSignal.timeout(7000),
        cache: 'no-store',
      },
    );
    const updated = (await updateRes.json().catch(() => null)) as { idToken?: string } | null;
    if (updated?.idToken) currentToken = updated.idToken;
  }

  const identity = await verifyFirebaseIdToken(currentToken);
  if (cleanName) identity.displayName = cleanName;
  return { idToken: currentToken, identity };
}

export async function firestoreGetDoc(
  docPath: string,
  idToken?: string | null,
): Promise<Record<string, unknown> | null> {
  const clean = docPath.replace(/^\/+/, '');
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;

  const res = await fetch(`${firestoreRestBase()}/${clean}?key=${encodeURIComponent(API_KEY)}`, {
    headers,
    signal: AbortSignal.timeout(7000),
    cache: 'no-store',
  });
  if (res.status === 404) return null;
  if (!res.ok) throw await parseFirestoreError(res, 'Could not fetch document.');
  const doc = (await res.json()) as FirestoreDocument;
  if (!doc.fields) return null;
  return decodeFirestoreDocument(doc);
}

export async function firestoreRunQuery(
  structuredQuery: Record<string, unknown>,
  idToken?: string | null,
  parentSubpath?: string,
): Promise<Array<Record<string, unknown>>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;

  const base = parentSubpath
    ? `${firestoreRestBase()}/${parentSubpath.replace(/^\/+/, '')}`
    : firestoreRestBase();

  const res = await fetch(`${base}:runQuery?key=${encodeURIComponent(API_KEY)}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ structuredQuery }),
    signal: AbortSignal.timeout(8000),
    cache: 'no-store',
  });
  if (!res.ok) throw await parseFirestoreError(res, 'Could not query collection.');
  const payload = (await res.json()) as Array<{ document?: FirestoreDocument }>;
  return payload
    .map((entry) => entry.document)
    .filter((doc): doc is FirestoreDocument => Boolean(doc?.fields))
    .map((doc) => decodeFirestoreDocument(doc));
}

export async function firestoreCommit(
  writes: FirestoreWrite[],
  idToken: string,
): Promise<void> {
  if (!writes.length) return;
  const res = await fetch(`${firestoreRestBase()}:commit?key=${encodeURIComponent(API_KEY)}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ writes }),
    signal: AbortSignal.timeout(10000),
    cache: 'no-store',
  });
  if (!res.ok) throw await parseFirestoreError(res, 'Database write failed.');
}
