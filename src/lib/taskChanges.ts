import type { Task } from '../types';
import { getCompletedHistoryIds, getDescendants } from './tree';

export function conflict(): never {
  throw new Error('This task changed elsewhere. Reopen it before trying again.');
}

export function taskPatch(current: Task | undefined, base: Task, changes: Partial<Task>): Partial<Task> {
  if (!current || current.id !== base.id) conflict();
  const patch: Partial<Task> = {};
  const scores = ['importance', 'duration', 'effort', 'appreciation'] as const;
  const converting = changes.isFolder !== undefined && changes.isFolder !== !!base.isFolder;
  if (converting && scores.some(k => current[k] !== base[k])) conflict();
  for (const key of Object.keys(changes) as (keyof Task)[]) {
    if (key === 'id' || key === 'updatedAt' || changes[key] === base[key] || changes[key] === current[key]) continue;
    if (key === 'isFolder' && changes.isFolder === !!base.isFolder) continue;
    if (current[key] !== base[key]) conflict();
    if (scores.some(k => k === key) && !!base.isFolder !== !!current.isFolder) conflict();
    Object.assign(patch, { [key]: changes[key] });
  }
  if (Object.keys(patch).length) patch.updatedAt = changes.updatedAt ?? new Date().toISOString();
  return patch;
}

export type Removal = 'history' | 'reset' | { root: string };

export function removalIds(current: Task[], viewed: Task[], mode: Removal) {
  const versions = new Map(viewed.map(task => [task.id, task]));
  const unchanged = (task: Task) => {
    const before = versions.get(task.id);
    // Two changes can have the same timestamp. Ignore only the computed score.
    const keys = new Set([...Object.keys(task), ...Object.keys(before ?? {})] as (keyof Task)[]);
    return before && [...keys].every(key => key === 'priorityScore' || before[key] === task[key]);
  };
  if (mode === 'history') {
    // Treat unseen or modified nodes as active, so their ancestors also survive.
    return getCompletedHistoryIds(current.map(t => unchanged(t) ? t : { ...t, completed: false }));
  }
  if (mode === 'reset') {
    if (current.some(t => !unchanged(t))) conflict();
    return current.map(t => t.id);
  }
  const root = current.find(t => t.id === mode.root);
  if (!root) return [];
  const subtree = [root, ...getDescendants(root.id, current)];
  if (subtree.some(t => !unchanged(t))) conflict();
  return subtree.map(t => t.id);
}
