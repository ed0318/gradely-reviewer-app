import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, OfflineError, RequestCancelledError } from '../errors';

vi.mock('../client', () => ({ requestResult: vi.fn() }));

const { requestResult } = await import('../client');
const { canReachServer } = await import('../serverReachability');

beforeEach(() => vi.clearAllMocks());

describe('canReachServer', () => {
  it('asks the public app-version list with a short timeout and says yes when it answers', async () => {
    vi.mocked(requestResult).mockResolvedValue({});
    const controller = new AbortController();
    expect(await canReachServer(controller.signal)).toBe(true);
    expect(requestResult).toHaveBeenCalledWith('/app/version', { isPublic: true, signal: controller.signal, timeoutMs: 10_000 });
  });

  it('says no when no answer came, whether unreachable or timed out', async () => {
    vi.mocked(requestResult).mockRejectedValueOnce(new OfflineError('unreachable'));
    expect(await canReachServer()).toBe(false);
    vi.mocked(requestResult).mockRejectedValueOnce(new OfflineError('timeout'));
    expect(await canReachServer()).toBe(false);
  });

  it('says no when the caller aborted', async () => {
    vi.mocked(requestResult).mockRejectedValue(new RequestCancelledError());
    expect(await canReachServer()).toBe(false);
  });

  it('says yes when the server answered with an error, since it was reached', async () => {
    vi.mocked(requestResult).mockRejectedValue(new ApiError(500, 'server_error', 'Oops'));
    expect(await canReachServer()).toBe(true);
  });
});
