// Runs `poll` again at once while it ran something; one loop at a time.
// poll returns how many commands it ran (not skipped). maxRounds stops a runaway if a command never leaves pending.
export function createPollLoop(poll: () => Promise<number>, maxRounds = 50): () => Promise<void> {
  let busy = false;
  return async () => {
    if (busy) return;
    busy = true;
    try {
      for (let i = 0; i < maxRounds && (await poll()) > 0; i++);
    } finally {
      busy = false;
    }
  };
}
