import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getDescendantCounts } from '../src/lib/tree';
import type { Task } from '../src/types';

function task(id: string, parentId: string | null, overrides: Partial<Task> = {}): Task {
  const date = '2026-12-19T10:00:00Z';
  return {
    id, parentId, name: id, createdAt: date, updatedAt: date, deadline: null,
    completed: false, completedAt: null, importance: 5, duration: 30, effort: 3, appreciation: 5,
    ...overrides,
  };
}

test('a project reaches full progress when the only task in a subfolder is complete', () => {
  const project = task('trip', null, { isFolder: true });
  const train = task('train', project.id, { isFolder: true });
  const ticket = task('ticket', train.id);
  const tasks = [project, train, ticket];
  assert.deepEqual(getDescendantCounts(project.id, tasks), { completed: 0, total: 1 });
  ticket.completed = true;
  ticket.completedAt = ticket.updatedAt;
  assert.deepEqual(getDescendantCounts(project.id, tasks), { completed: 1, total: 1 });
  assert.deepEqual(getDescendantCounts(train.id, tasks), { completed: 1, total: 1 });
});

test('branch progress excludes empty folders, completed parents and unrelated tasks', () => {
  const done = { completed: true, completedAt: '2026-12-19T10:00:00Z' };
  const tasks = [
    task('trip', null, { isFolder: true }),
    task('empty', 'trip', { isFolder: true }),
    task('booking', 'trip', done),
    task('ticket', 'booking'),
    task('packing', 'trip', done),
    task('other', null, done),
  ];
  assert.deepEqual(getDescendantCounts('trip', tasks), { completed: 1, total: 2 });
  assert.deepEqual(getDescendantCounts('booking', tasks), { completed: 0, total: 1 });
  assert.deepEqual(getDescendantCounts('empty', tasks), { completed: 0, total: 0 });
});
