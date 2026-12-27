
import { randomUUID } from "node:crypto";

import {
  acquireLock,
  releaseLock,
  renewLock
} from "../repositories/redis-lock.repository.js";

import {
  DistributedLockError,
  RedisError
} from "../errors/service-errors.js";

const LOCK_TTL_MS = 30_000;
const RENEW_INTERVAL_MS = 10_000;
const RETRY_DELAY_MS = 100;
const MAX_RETRIES = 100;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withDistributedLock<T>(
  key: string,
  task: () => Promise<T>
): Promise<T> {
  const lockKey = `lock:${key}`;
  const token = randomUUID();

  let acquired = false;
let redisUnavailable = false;

for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
  try {
    acquired = await acquireLock(lockKey, token, LOCK_TTL_MS);

    if (acquired) break;

  } catch (error) {
    if (error instanceof RedisError) {
      redisUnavailable = true;
      break;
    }

    throw error;
  }

  await sleep(RETRY_DELAY_MS);
}

if (redisUnavailable) {
  return task();
}

if (!acquired) {
  throw new DistributedLockError(
    `Could not acquire lock for key: ${key}`
  );
}

  let renewalError: DistributedLockError | null = null;
  let renewalInProgress = Promise.resolve();

  const renewalTimer = setInterval(() => {
    renewalInProgress = renewalInProgress.then(async () => {
      if (renewalError) return;

      const renewed = await renewLock(
        lockKey,
        token,
        LOCK_TTL_MS
      );

      if (!renewed) {
        renewalError = new DistributedLockError(
          "Distributed lock ownership lost"
        );
      }
    }).catch(() => {
      renewalError = new DistributedLockError(
        "Distributed lock renewal failed"
      );
    });
  }, RENEW_INTERVAL_MS);

  try {
    const result = await task();

    await renewalInProgress;

    if (renewalError) {
      throw renewalError;
    }

    return result;
  } finally {
    clearInterval(renewalTimer);

    await renewalInProgress;

    await releaseLock(lockKey, token);
  }
}
