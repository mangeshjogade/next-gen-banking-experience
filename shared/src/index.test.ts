import { describe, expect, it } from 'vitest';
import { version } from './index.js';

describe('shared', () => {
  it('exports a version constant', () => {
    expect(version).toBe('0.0.0');
  });
});
