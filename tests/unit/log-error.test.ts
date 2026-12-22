import { afterEach, describe, expect, it, vi } from 'vitest';
import { loggedFallback, logServerError } from '../../src/lib/log-error';

const output = vi.spyOn(console, 'error').mockImplementation(() => {});
afterEach(() => output.mockClear());

describe('logServerError', () => {
  it('logs scope, name and code but never the message', () => {
    logServerError('clinical.evidence', Object.assign(new Error('Key (name)=(Anvar aka) already exists'), { code: '23505' }));
    const line = String(output.mock.calls[0]?.[0]);
    expect(JSON.parse(line)).toMatchObject({ level: 'error', scope: 'clinical.evidence', name: 'Error', code: '23505' });
    expect(line).not.toContain('Anvar');
  });

  it('ignores Next.js control-flow errors', () => {
    logServerError('page', Object.assign(new Error('NEXT_REDIRECT'), { digest: 'NEXT_REDIRECT;replace;/' }));
    expect(output).not.toHaveBeenCalled();
  });

  it('returns the fallback after logging', async () => {
    await expect(Promise.reject(new TypeError('x')).catch(loggedFallback('page.activity', null))).resolves.toBeNull();
    expect(output).toHaveBeenCalledOnce();
  });
});
