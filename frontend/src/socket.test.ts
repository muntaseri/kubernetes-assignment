import { describe, expect, it } from 'vitest';
import { wsUrl } from './socket';

describe('wsUrl', () => {
  it('preserves the page port when building the WebSocket URL', () => {
    expect(wsUrl({ protocol: 'http:', host: 'localhost:30080' })).toBe('ws://localhost:30080/ws');
  });
});
