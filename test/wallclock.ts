/**
 * Global setup that bounds a vitest run by wall-clock time.
 *
 * A test stuck in a synchronous loop blocks its worker, so vitest's
 * per-test timeout never fires and the run holds its cores until someone
 * kills it. This timer lives in the main process, which stays responsive,
 * and kills the whole process tree once the limit passes.
 *
 * The limit is RAZORSHELL_TEST_LIMIT_MS milliseconds, ten minutes by default.
 */
import { execFileSync } from "node:child_process";

const defaultLimitMs = 10 * 60 * 1000;

/** The run's limit in milliseconds, from the environment or the default. */
export function limitMs(env: NodeJS.ProcessEnv): number {
  const parsed = Number(env.RAZORSHELL_TEST_LIMIT_MS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : defaultLimitMs;
}

function killTree(pid: number): void {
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

export default function setup(): () => void {
  const limit = limitMs(process.env);
  const timer = setTimeout(() => {
    console.error(`vitest run exceeded ${limit} ms; killing its process tree`);
    killTree(process.pid);
  }, limit);
  timer.unref();
  return () => clearTimeout(timer);
}
