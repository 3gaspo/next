import { appStorage, guestUser, isGuestSession } from '@3gaspo/app-ui/guestSession';
import { IAuthProvider, IDataProvider } from './interfaces';
import { DEFAULT_DARK_MODE } from '@3gaspo/app-ui/themePreference';
import { Task, UserSettings, AuthState, DEFAULT_PRIORITY_SETTINGS } from '../types';

import { conflict, removalIds, taskPatch, type Removal } from '../lib/taskChanges';

const TASKS_KEY = 'next_local_tasks';
const SETTINGS_KEY = 'next_local_settings';
const AUTH_KEY = 'next_local_auth';

export class LocalAuthProvider implements IAuthProvider {
  onAuthStateChanged(callback: (state: AuthState) => void) {
    if (isGuestSession) {
      callback({ user: guestUser, loading: false });
      return () => {};
    }
    const signedOut = appStorage.getItem('next_local_signed_out') === 'true';
    const stored = appStorage.getItem(AUTH_KEY);
    
    let user = null;
    if (!signedOut) {
      if (stored) {
        user = JSON.parse(stored);
      } else {
        user = { uid: 'local-dev-user', email: 'dev@next.app' };
        appStorage.setItem(AUTH_KEY, JSON.stringify(user));
      }
    }
    
    // Simulate async
    setTimeout(() => {
      callback({ user, loading: false });
    }, 100);
    
    return () => {};
  }
  async signIn(email: string, _pass: string) {
    appStorage.removeItem('next_local_signed_out');
    appStorage.setItem(AUTH_KEY, JSON.stringify({ uid: 'local-dev-user', email }));
    window.location.reload();
  }
  async signUp(email: string, _pass: string) {
    appStorage.removeItem('next_local_signed_out');
    appStorage.setItem(AUTH_KEY, JSON.stringify({ uid: 'local-dev-user', email }));
    window.location.reload();
  }
  async signOut() {
    appStorage.setItem('next_local_signed_out', 'true');
    appStorage.removeItem(AUTH_KEY);
    window.location.reload();
  }
}

export class LocalDataProvider implements IDataProvider {
  private readTasks(): Task[] {
    return JSON.parse(appStorage.getItem(TASKS_KEY) ?? '[]');
  }

  private async mutate<T>(operation: (tasks: Task[]) => T): Promise<T> {
    const write = () => {
      const tasks = this.readTasks();
      const result = operation(tasks);
      appStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
      return result;
    };
    const locks = globalThis.window?.navigator?.locks;
    return locks && !isGuestSession ? locks.request(TASKS_KEY, write) : write();
  }

  async getTasks(_uid: string): Promise<Task[]> {
    return this.readTasks();
  }

  async addTask(_uid: string, task: Omit<Task, 'id'>): Promise<string> {
    return this.mutate(tasks => {
      if (task.parentId && !tasks.some(t => t.id === task.parentId)) conflict();
      const id = Math.random().toString(36).substr(2, 9);
      tasks.push({ ...task, id });
      return id;
    });
  }

  async updateTask(_uid: string, taskId: string, updates: Partial<Task>, original: Task): Promise<void> {
    await this.mutate(tasks => {
      const current = tasks.find(t => t.id === taskId);
      if (!current) conflict();
      Object.assign(current, taskPatch(current, original, updates));
    });
  }

  async removeTasks(_uid: string, viewed: Task[], mode: Removal): Promise<void> {
    await this.mutate(tasks => {
      const ids = new Set(removalIds(tasks, viewed, mode));
      for (let i = tasks.length - 1; i >= 0; --i) if (ids.has(tasks[i].id)) tasks.splice(i, 1);
    });
  }

  async getSettings(_uid: string): Promise<UserSettings | null> {
    const stored = appStorage.getItem(SETTINGS_KEY);
    return stored ? JSON.parse(stored) : { priority: DEFAULT_PRIORITY_SETTINGS, darkMode: DEFAULT_DARK_MODE, showScores: false };
  }

  async saveSettings(_uid: string, settings: UserSettings): Promise<void> {
    appStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }
}
