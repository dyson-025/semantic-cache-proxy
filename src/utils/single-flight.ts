const inFlightRequests = new Map<string, Promise<unknown>>();

export async function singleFlight<T>(
  key: string,
  task: () => Promise<T>
): Promise<T> {
  const existingRequest = inFlightRequests.get(key);

  if (existingRequest) {
    return existingRequest as Promise<T>;
  }

  const request = task();

  inFlightRequests.set(key, request);

  try {
    return await request;
  } finally {
    inFlightRequests.delete(key);
  }
}
