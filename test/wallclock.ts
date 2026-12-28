/**
 * Global setup that bounds a single vitest run by wall-clock time.
 *
 * A test stuck in a synchronous loop blocks its worker, so vitest's
 * per-test timeout never fires and the run holds its cores until someone
 * kills it. This timer lives in the main process, which stays responsive,
 * and kills the whole process tree once the limit passes.
 *
 * The clock covers the whole vitest process, not only the project that
 * registers it: `vitest run` over every project (as `pnpm check` and CI do)
 * is bounded as one run. A watch session is not bounded, since it is meant
 * to stay open while idle.
 *
 * The limit is RAZORSHELL_TEST_LIMIT_MS milliseconds, ten minutes by default.
 */
import { execFileSync } from "node:child_process";
import type { TestProject } from "vitest/node";

const defaultLimitMs = 10 * 60 * 1000;

/** The run's limit in milliseconds: a positive number from the environment, else the default. */
export function limitMs(env: NodeJS.ProcessEnv): number {
  const parsed = Number(env.RAZORSHELL_TEST_LIMIT_MS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : defaultLimitMs;
}

/**
 * Starts the clock unless the session watches; returns the teardown that
 * stops it. `kill` runs once the limit passes.
 */
export function arm(watch: boolean, env: NodeJS.ProcessEnv, kill: (limit: number) => void): () => void {
  if (watch) return () => {};
  const limit = limitMs(env);
  const timer = setTimeout(() => kill(limit), limit);
  timer.unref();
  return () => clearTimeout(timer);
}

function killTree(limit: number): void {
  console.error(`vitest run exceeded ${limit} ms; killing its process tree`);
  const pid = process.pid;
  if (process.platform === "win32") {
    execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"]);
  } else {
    try {
      execFileSync("pkill", ["-KILL", "-P", String(pid)]);
    } finally {
      process.kill(pid, "SIGKILL");
    }
  }
}

export default function setup(project: TestProject): () => void {
  return arm(project.vitest.config.watch, process.env, killTree);
}
