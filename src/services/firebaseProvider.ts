import { initializeApp, getApps } from 'firebase/app';
import { isGuestSession } from '@3gaspo/app-ui/guestSession';
import { clearAccountOnboarding, startAccountOnboarding } from '@3gaspo/app-ui/accountOnboarding';
import { 
  getAuth, 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  sendPasswordResetEmail,
  signOut 
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  doc, 
  getDocs, 
  getDoc,
  setDoc,
  runTransaction,
  getDocsFromServer,
  type Transaction,
} from 'firebase/firestore';
import { conflict, removalIds, taskPatch, type Removal } from '../lib/taskChanges';
import { IAuthProvider, IDataProvider } from './interfaces';
import { Task, UserSettings, AuthState } from '../types';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseReady = !isGuestSession && !!(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.storageBucket &&
  firebaseConfig.messagingSenderId &&
  firebaseConfig.appId
);

let app: any;
let auth: any;
let db: any;

if (firebaseReady) {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  auth = getAuth(app);
  db = getFirestore(app);
}

export class FirebaseAuthProvider implements IAuthProvider {
  onAuthStateChanged(callback: (state: AuthState) => void) {
    if (!firebaseReady) return () => {};
    return onAuthStateChanged(auth, (user) => {
      callback({
        user: user ? { uid: user.uid, email: user.email } : null,
        loading: false,
      });
    }, () => callback({ user: null, loading: false, error: true }));
  }
  async signIn(email: string, pass: string) {
    await signInWithEmailAndPassword(auth, email, pass);
  }
  async signUp(email: string, pass: string) {
    const { user } = await createUserWithEmailAndPassword(auth, email, pass);
    startAccountOnboarding(user.uid);
  }
  resetPassword = (email: string) => sendPasswordResetEmail(auth, email);
  async signOut() {
    await signOut(auth);
    clearAccountOnboarding();
  }
}

export class FirebaseDataProvider implements IDataProvider {
  // Every mutation touches this document. A child added while the tree is
  // being checked invalidates the transaction, including a previously unseen ID.
  private mutateTree(uid: string, operation: (tx: Transaction) => Promise<void>) {
    const ref = doc(db, 'users', uid, 'settings', 'taskTree');
    return runTransaction(db, async tx => {
      const version = (await tx.get(ref)).data()?.revision ?? 0;
      await operation(tx);
      tx.set(ref, { revision: version + 1 });
    });
  }

  async getTasks(uid: string): Promise<Task[]> {
    const tasksCol = collection(db, 'users', uid, 'tasks');
    const snapshot = await getDocs(tasksCol);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Task));
  }

  async addTask(uid: string, task: Omit<Task, 'id'>): Promise<string> {
    const ref = doc(collection(db, 'users', uid, 'tasks'));
    await this.mutateTree(uid, async tx => {
      if (task.parentId && !(await tx.get(doc(db, 'users', uid, 'tasks', task.parentId))).exists()) conflict();
      tx.set(ref, task);
    });
    return ref.id;
  }

  async updateTask(uid: string, taskId: string, updates: Partial<Task>, original: Task): Promise<void> {
    const ref = doc(db, 'users', uid, 'tasks', taskId);
    await this.mutateTree(uid, async tx => {
      const saved = await tx.get(ref);
      if (!saved.exists()) conflict();
      const patch = taskPatch({ ...saved.data(), id: taskId } as Task, original, updates);
      if (Object.keys(patch).length) tx.update(ref, patch);
    });
  }

  async removeTasks(uid: string, viewed: Task[], mode: Removal): Promise<void> {
    const tasks = collection(db, 'users', uid, 'tasks');
    let more = true;
    while (more) {
      await this.mutateTree(uid, async tx => {
        const snapshot = await getDocsFromServer(tasks);
        const current = snapshot.docs.map(d => ({ ...d.data(), id: d.id } as Task));
        const ids = new Set(removalIds(current, viewed, mode));
        // Large histories are pruned from the leaves. Never split a parent
        // from a child that will only be removed by a later transaction.
        more = ids.size > 400;
        if (more) {
          const parents = new Set(current.map(t => t.parentId));
          for (const id of ids) if (parents.has(id)) ids.delete(id);
          if (!ids.size) conflict();
        }
        const refs = [...ids].slice(0, 400).map(id => doc(db, 'users', uid, 'tasks', id));
        const originals = new Map(current.map(t => [t.id, t]));
        const fresh = await Promise.all(refs.map(ref => tx.get(ref)));
        for (const row of fresh) {
          if (!row.exists() || row.data().updatedAt !== originals.get(row.id)?.updatedAt) conflict();
        }
        refs.forEach(ref => tx.delete(ref));
      });
    }
  }

  async getSettings(uid: string): Promise<UserSettings | null> {
    const docRef = doc(db, 'users', uid, 'settings', 'main');
    const snapshot = await getDoc(docRef);
    return snapshot.exists() ? snapshot.data() as UserSettings : null;
  }

  async saveSettings(uid: string, settings: UserSettings): Promise<void> {
    const docRef = doc(db, 'users', uid, 'settings', 'main');
    await setDoc(docRef, settings);
  }
}
