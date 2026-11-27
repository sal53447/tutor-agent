import { describe, expect, it } from "vitest";
import { limiter } from "../scripts/lib/pool.mjs";

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

describe("limiter", () => {
  it("caps concurrency at max", async () => {
    const lim = limiter(4);
    let active = 0, peak = 0;
    await Promise.all(Array.from({ length: 10 }, () => lim(async () => {
      active++;
      peak = Math.max(peak, active);
      await sleep(10);
      active--;
    })));
    expect(peak).toBe(4);
  });

  it("returns each task's result in call order", async () => {
    const lim = limiter(4);
    expect(await Promise.all([1, 2, 3, 4, 5, 6].map(n => lim(async () => n * 2)))).toEqual([2, 4, 6, 8, 10, 12]);
  });

  it("rejection frees the slot", async () => {
    const lim = limiter(1);
    await expect(lim(() => Promise.reject(new Error("x")))).rejects.toThrow("x");
    await expect(lim(async () => "ok")).resolves.toBe("ok");
  });
});
