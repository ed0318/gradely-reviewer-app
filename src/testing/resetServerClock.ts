import { beforeEach } from 'vitest';
import { resetServerClock } from '@/lib/serverClock';

/**
 * Every test starts with the app's clock as at a fresh launch: it keeps an
 * anchor in memory, and a test that sets the system time earlier than the one
 * before would otherwise be held at the later time (a clock never goes back).
 */
beforeEach(() => resetServerClock());
