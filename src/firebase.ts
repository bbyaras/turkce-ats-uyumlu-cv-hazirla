import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  BLUEPRINT_LIMITS,
  sanitizeCloudAnalysisPayload,
  type ContactSubject,
} from './engine/accountValidation';
import type { SavedAnalysisSession } from './engine/sessionHistory';
import type { JobInputMode } from './engine/jobUrlFetcher';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  targetRole: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CloudAnalysisSummary {
  id: string;
  ownerId: string;
  sourceLabel: string;
  fileExt: 'pdf' | 'docx' | 'md' | 'txt';
  cvText: string;
  jobInputMode: JobInputMode;
  jobText: string;
  jobUrl: string;
  jobPreview: string;
  score: number;
  hasJobMatch: boolean;
  jobMatchPercent: number;
  updatedAtIso: string;
}

export async function signInWithGooglePopup(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function fetchUserProfile(uid: string): Promise<UserProfileRecord | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfileRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserProfile(
  user: User,
  input: { displayName: string; targetRole: string },
): Promise<UserProfileRecord> {
  const path = `users/${user.uid}`;
  const cleanName = (input.displayName.trim() || user.displayName || 'Kullanıcı').slice(
    0,
    BLUEPRINT_LIMITS.displayNameMax,
  );
  const cleanRole = input.targetRole.trim().slice(0, BLUEPRINT_LIMITS.targetRoleMax);
  const cleanEmail = (user.email ?? '').trim().slice(0, BLUEPRINT_LIMITS.emailMax);
  const cleanPhoto = (user.photoURL ?? '').trim().slice(0, BLUEPRINT_LIMITS.photoUrlMax);

  const payload = {
    uid: user.uid,
    displayName: cleanName,
    email: cleanEmail,
    photoURL: cleanPhoto,
    targetRole: cleanRole,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', user.uid), payload);
    return {
      uid: user.uid,
      displayName: cleanName,
      email: cleanEmail,
      photoURL: cleanPhoto,
      targetRole: cleanRole,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  input: { displayName: string; targetRole: string; photoURL?: string },
): Promise<void> {
  const path = `users/${uid}`;
  const cleanName = input.displayName.trim().slice(0, BLUEPRINT_LIMITS.displayNameMax);
  const cleanRole = input.targetRole.trim().slice(0, BLUEPRINT_LIMITS.targetRoleMax);
  const payload: Record<string, unknown> = {
    displayName: cleanName,
    targetRole: cleanRole,
    updatedAt: serverTimestamp(),
  };
  if (typeof input.photoURL === 'string') {
    payload.photoURL = input.photoURL.trim().slice(0, BLUEPRINT_LIMITS.photoUrlMax);
  }
  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncAnalysisSessionToCloud(
  uid: string,
  session: SavedAnalysisSession,
): Promise<void> {
  const safeId = session.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, BLUEPRINT_LIMITS.idMaxLength);
  const path = `users/${uid}/analyses/${safeId}`;
  const sanitized = sanitizeCloudAnalysisPayload({
    ownerId: uid,
    sourceLabel: session.sourceLabel,
    fileExt: session.fileExt,
    cvText: session.cvText,
    jobInputMode: session.jobInputMode,
    jobText: session.jobText,
    jobUrl: session.jobUrl,
    jobPreview: session.jobPreview,
    score: session.score,
    jobMatchPercent: session.jobMatchPercent,
  });

  try {
    const ref = doc(db, 'users', uid, 'analyses', safeId);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        sourceLabel: sanitized.sourceLabel,
        fileExt: sanitized.fileExt,
        cvText: sanitized.cvText,
        jobInputMode: sanitized.jobInputMode,
        jobText: sanitized.jobText,
        jobUrl: sanitized.jobUrl,
        jobPreview: sanitized.jobPreview,
        score: sanitized.score,
        hasJobMatch: sanitized.hasJobMatch,
        jobMatchPercent: sanitized.jobMatchPercent,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCloudAnalyses(uid: string): Promise<CloudAnalysisSummary[]> {
  const path = `users/${uid}/analyses`;
  try {
    const q = query(
      collection(db, 'users', uid, 'analyses'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(3),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.updatedAt as Timestamp | undefined;
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        sourceLabel: String(data.sourceLabel ?? 'CV'),
        fileExt: (data.fileExt ?? 'md') as 'pdf' | 'docx' | 'md' | 'txt',
        cvText: String(data.cvText ?? ''),
        jobInputMode: (data.jobInputMode === 'link' ? 'link' : 'content') as JobInputMode,
        jobText: String(data.jobText ?? ''),
        jobUrl: String(data.jobUrl ?? ''),
        jobPreview: String(data.jobPreview ?? ''),
        score: Number(data.score ?? 0),
        hasJobMatch: Boolean(data.hasJobMatch),
        jobMatchPercent: Number(data.jobMatchPercent ?? 0),
        updatedAtIso: ts && typeof ts.toDate === 'function' ? ts.toDate().toISOString() : new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteCloudAnalysis(uid: string, analysisId: string): Promise<void> {
  const safeId = analysisId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, BLUEPRINT_LIMITS.idMaxLength);
  const path = `users/${uid}/analyses/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'analyses', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitContactMessageToCloud(
  uid: string,
  input: {
    name: string;
    email: string;
    subject: ContactSubject;
    message: string;
  },
): Promise<string> {
  const messageId = `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${uid}/contactMessages/${messageId}`;
  const payload = {
    ownerId: uid,
    name: input.name.trim().slice(0, BLUEPRINT_LIMITS.contactNameMax),
    email: input.email.trim().slice(0, BLUEPRINT_LIMITS.emailMax),
    subject: input.subject,
    message: input.message.trim().slice(0, BLUEPRINT_LIMITS.contactMessageMax),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'contactMessages', messageId), payload);
    return messageId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
