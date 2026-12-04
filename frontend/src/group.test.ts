import { describe, expect, it } from 'vitest';
import { groupByVersion } from './group';
import type { Snapshot } from './types';

describe('groupByVersion', () => {
  it('creates one group per version and retains all its pods', () => {
    const snapshot: Snapshot = {
      namespace: 'color-demo',
      target: 'http://color-backend/api/color',
      time: '2026-12-04T00:00:00Z',
      pods: [
        { name: 'backend-a', node: 'node-a', ip: '', version: 'v1', color: 'royalblue', status: 'Ready', labels: {}, hits: 1, errors: 0, ageSeconds: 1 },
        { name: 'backend-b', node: 'node-b', ip: '', version: 'v1', color: 'royalblue', status: 'Ready', labels: {}, hits: 1, errors: 0, ageSeconds: 1 },
        { name: 'backend-c', node: 'node-a', ip: '', version: 'v2', color: 'mediumseagreen', status: 'Ready', labels: {}, hits: 1, errors: 0, ageSeconds: 1 },
      ],
      traffic: {
        total: 3,
        errors: 0,
        byVersion: [
          { version: 'v1', color: 'royalblue', count: 2, errors: 0, percent: 66.7 },
          { version: 'v2', color: 'mediumseagreen', count: 1, errors: 0, percent: 33.3 },
        ],
      },
    };

    const groups = groupByVersion(snapshot);

    expect(groups.map(({ version, pods }) => [version, pods.length])).toEqual([
      ['v1', 2],
      ['v2', 1],
    ]);
  });
});
