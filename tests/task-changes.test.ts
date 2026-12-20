import assert from 'node:assert/strict';
import test from 'node:test';
import type { Task } from '../src/types';
import { removalIds, taskPatch } from '../src/lib/taskChanges';

const task: Task = {
  id: 'travel', name: 'Travel', parentId: null, deadline: null, createdAt: '2026-12-30',
  updatedAt: '2026-12-31', completedAt: '2026-12-31', completed: true,
  importance: 5, duration: 30, effort: 3, appreciation: 5,
};

test('a rename preserves a concurrent duration edit, including zero', () => {
  const name = { name: 'Trip', duration: 30 };
  const time = { name: 'Travel', duration: 0 };
  for (const [first, second] of [[name, time], [time, name]]) {
    const current = { ...task, ...first };
    const saved = { ...current, ...taskPatch(current, task, second) };
    assert.equal(saved.name, 'Trip');
    assert.equal(saved.duration, 0);
  }
  assert.throws(() => taskPatch({ ...task, name: 'Work' }, task, name));
  assert.throws(() => taskPatch(undefined, task, name));
});

test('history retains unseen descendants, edited tasks and their ancestors', () => {
  const child = { ...task, id: 'flight', parentId: task.id };
  const added = { ...child, id: 'ticket', parentId: child.id };
  const seen = [task, child];
  assert.deepEqual(removalIds([...seen, added], seen, 'history'), []);
  assert.deepEqual(removalIds([task, { ...child, name: 'Train' }], seen, 'history'), []);
  assert.throws(() => removalIds([...seen, added], seen, { root: task.id }));
  assert.deepEqual(removalIds(seen, seen, 'history').sort(), ['flight', 'travel']);
});
