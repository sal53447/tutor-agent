// A promise concurrency limiter: at most `max` calls of the returned function run at once;
// the rest wait in call order (FIFO). Each call settles exactly as its `fn` does.
export function limiter(max) {
  let active = 0;
  const waiting = [];
  return async function lim(fn) {
    if (active >= max) await new Promise(resolve => waiting.push(resolve));
    else active++;
    try {
      return await fn();
    } finally {
      const next = waiting.shift();
      if (next) next(); // hand the slot straight to the next waiter
      else active--;
    }
  };
}
