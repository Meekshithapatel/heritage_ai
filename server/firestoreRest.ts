import { getFirebaseConfig } from './auth.ts';
import type { SavedInscription } from '../src/types/heritage.ts';

function firestoreBaseUrl(): string {
  const { projectId, firestoreDatabaseId } = getFirebaseConfig();
  const dbId = firestoreDatabaseId || '(default)';
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}/documents`;
}

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } }
  | { nullValue: null };

function toFirestoreValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function fromFirestoreValue(val: FirestoreValue | undefined): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return val.doubleValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((v) => fromFirestoreValue(v));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function docToInscription(doc: { name?: string; fields?: Record<string, FirestoreValue> }): SavedInscription | null {
  if (!doc.fields) return null;
  const obj: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields)) {
    obj[k] = fromFirestoreValue(v);
  }
  return obj as unknown as SavedInscription;
}

export async function listUserInscriptionsRest(
  idToken: string,
  ownerId: string,
): Promise<SavedInscription[]> {
  const { projectId, firestoreDatabaseId } = getFirebaseConfig();
  const dbId = firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}/documents:runQuery`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'inscriptions' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'ownerId' },
            op: 'EQUAL',
            value: { stringValue: ownerId },
          },
        },
        limit: 50,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore query error (${res.status}): ${errText}`);
  }

  const rows = (await res.json()) as Array<{ document?: { name?: string; fields?: Record<string, FirestoreValue> } }>;
  return rows
    .map((row) => (row.document ? docToInscription(row.document) : null))
    .filter((item): item is SavedInscription => item !== null);
}

export async function saveInscriptionRest(
  idToken: string,
  inscription: Omit<SavedInscription, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const base = firestoreBaseUrl();
  const nowIso = new Date().toISOString();
  const payload = {
    ...inscription,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(payload)) {
    if (v === undefined) continue;
    if (k === 'createdAt' || k === 'updatedAt') {
      fields[k] = { timestampValue: String(v) };
    } else {
      fields[k] = toFirestoreValue(v);
    }
  }

  const res = await fetch(`${base}/inscriptions/${encodeURIComponent(inscription.id)}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore save error (${res.status}): ${errText}`);
  }
}

export async function deleteInscriptionRest(idToken: string, inscriptionId: string): Promise<void> {
  const base = firestoreBaseUrl();
  const res = await fetch(`${base}/inscriptions/${encodeURIComponent(inscriptionId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore delete error (${res.status}): ${errText}`);
  }
}
