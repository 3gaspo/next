import { Task, UserSettings, AuthState } from '../types';

import type { Removal } from '../lib/taskChanges';

export interface IAuthProvider {
  onAuthStateChanged: (callback: (state: AuthState) => void) => () => void;
  signIn: (email: string, pass: string) => Promise<void>;
  signUp: (email: string, pass: string) => Promise<void>;
  resetPassword?: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export interface IDataProvider {
  getTasks: (uid: string) => Promise<Task[]>;
  addTask: (uid: string, task: Omit<Task, 'id'>) => Promise<string>;
  updateTask: (uid: string, taskId: string, updates: Partial<Task>, original: Task) => Promise<void>;
  removeTasks: (uid: string, viewed: Task[], mode: Removal) => Promise<void>;

  getSettings: (uid: string) => Promise<UserSettings | null>;
  saveSettings: (uid: string, settings: UserSettings) => Promise<void>;
}
