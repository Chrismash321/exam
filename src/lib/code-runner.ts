import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from "child_process";
import { existsSync } from "fs";
import fs from "fs/promises";
import os from "os";
import path from "path";

export type CodeLanguage = "javascript" | "python" | "java";

export type SupportedLanguage = CodeLanguage;

export type CodeTest = {
  name: string;
  stdin?: string;
  expectedStdout: string;
};

export type RunResult = {
  stdout: string;
  stderr: string;
  timedOut: boolean;
  exitCode: number | null;
};

export type TestRunSummary = {
  passed: number;
  total: number;
  results: Array<{
    name: string;
    passed: boolean;
    stdout: string;
    stderr: string;
    expectedStdout: string;
  }>;
};

const TIMEOUT_MS = Number(process.env.CODE_RUN_TIMEOUT_MS || 10000);

function truncate(s: string, max = 8000) {
  return s.length > max ? `${s.slice(0, max)}\n…[truncated]` : s;
}

function commandExists(cmd: string): boolean {
  // cross-platform: which on unix, where on windows
  const finder = process.platform === "win32" ? "where" : "which";
  const r = spawnSync(finder, [cmd], { stdio: "ignore" });
  return r.status === 0;
}

let cachedJavaTools: { javac: string; java: string } | null | undefined;
function javaTools(): { javac: string; java: string } | null {
  if (cachedJavaTools !== undefined) return cachedJavaTools;

  // 1) JAVA_HOME wins
  const home = process.env.JAVA_HOME;
  if (home && existsSync(path.join(home, "bin", "javac"))) {
    cachedJavaTools = {
      javac: path.join(home, "bin", "javac"),
      java: path.join(home, "bin", "java"),
    };
    return cachedJavaTools;
  }

  // 2) well-known Linux + macOS JVM locations (Render, Ubuntu, macOS, etc.)
  const candidates = [
    "/Library/Java/JavaVirtualMachines/jdk-17.jdk/Contents/Home",
    "/Library/Java/JavaVirtualMachines/jdk-21.jdk/Contents/Home",
    "/Library/Java/JavaVirtualMachines/jdk-11.jdk/Contents/Home",
    "/usr/lib/jvm/java-17-openjdk-amd64",
    "/usr/lib/jvm/default-java",
    "/usr/lib/jvm/java-17-openjdk",
    "/usr/lib/jvm/java-21-openjdk-amd64",
    "/usr/local/lib/jvm/java-17-openjdk-amd64",
    "/opt/java/openjdk",
  ];

  for (const c of candidates) {
    if (existsSync(path.join(c, "bin", "javac"))) {
      cachedJavaTools = {
        javac: path.join(c, "bin", "javac"),
        java: path.join(c, "bin", "java"),
      };
      return cachedJavaTools;
    }
  }

  // 3) fallback: javac already on PATH (Render Docker with JDK, Homebrew, SDKMAN, etc.)
  if (commandExists("javac") && commandExists("java")) {
    cachedJavaTools = { javac: "javac", java: "java" };
    return cachedJavaTools;
  }

  cachedJavaTools = null;
  return cachedJavaTools;
}

async function runProcess(
  command: string,
  args: string[],
  stdin = "",
  cwd?: string
): Promise<RunResult> {
  return new Promise((resolve) => {
    let child: ChildProcessWithoutNullStreams;
    try {
      child = spawn(command, args, {
        cwd,
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          NODE_ENV: process.env.NODE_ENV,
          JAVA_HOME: process.env.JAVA_HOME,
        },
        stdio: ["pipe", "pipe", "pipe"],
      });
    } catch (err) {
      resolve({
        stdout: "",
        stderr: err instanceof Error ? err.message : String(err),
        timedOut: false,
        exitCode: 1,
      });
      return;
    }

    let stdout = "";
    let stderr = "";
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, TIMEOUT_MS);

    child.stdout.on("data", (d: Buffer) => {
      stdout += d.toString();
      if (stdout.length > 20000) child.kill("SIGKILL");
    });
    child.stderr.on("data", (d: Buffer) => {
      stderr += d.toString();
      if (stderr.length > 20000) child.kill("SIGKILL");
    });

    child.on("error", (err: Error) => {
      clearTimeout(timer);
      resolve({
        stdout: "",
        stderr: err.message,
        timedOut,
        exitCode: 1,
      });
    });

    child.on("close", (code: number | null) => {
      clearTimeout(timer);
      resolve({
        stdout: truncate(stdout),
        stderr: truncate(stderr),
        timedOut,
        exitCode: code,
      });
    });

    if (stdin) child.stdin.write(stdin);
    child.stdin.end();
  });
}

export const JAVA_STARTER = `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        // TODO: read input and print the result
        // Example: read two integers and print their sum
        // int a = sc.nextInt();
        // int b = sc.nextInt();
        // System.out.println(a + b);
    }
}
`;

async function executeJava(code: string, stdin: string, dir: string): Promise<RunResult> {
  const tools = javaTools();
  if (!tools) {
    return {
      stdout: "",
      stderr:
        "Java is not available on this server. Install a JDK (e.g. JDK 17) and set JAVA_HOME, then re-run.",
      timedOut: false,
      exitCode: 1,
    };
  }

  const file = path.join(dir, "Main.java");
  await fs.writeFile(file, code, "utf8");

  const compile = await runProcess(tools.javac, [file], "", dir);
  if (compile.exitCode !== 0) {
    return {
      stdout: "",
      stderr: truncate(`Compile error:\n${compile.stderr || compile.stdout}`),
      timedOut: compile.timedOut,
      exitCode: compile.exitCode,
    };
  }

  return runProcess(tools.java, ["-cp", dir, "Main"], stdin, dir);
}

function pythonCmd(): string | null {
  if (commandExists("python3")) return "python3";
  if (commandExists("python")) return "python";
  return null;
}

export async function executeCode(
  language: CodeLanguage,
  code: string,
  stdin = ""
): Promise<RunResult> {
  if (code.length > 50000) {
    return {
      stdout: "",
      stderr: "Code too long (max 50KB).",
      timedOut: false,
      exitCode: 1,
    };
  }

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "examforge-"));
  try {
    if (language === "javascript") {
      const file = path.join(dir, "main.js");
      await fs.writeFile(file, code, "utf8");
      // Must await before finally deletes the temp folder.
      return await runProcess("node", [file], stdin, dir);
    }

    if (language === "java") {
      return await executeJava(code, stdin, dir);
    }

    const py = pythonCmd();
    if (!py) {
      return {
        stdout: "",
        stderr: "Python is not available on this server.",
        timedOut: false,
        exitCode: 1,
      };
    }
    const file = path.join(dir, "main.py");
    await fs.writeFile(file, code, "utf8");
    return await runProcess(py, [file], stdin, dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

export async function runTests(
  language: CodeLanguage,
  code: string,
  tests: CodeTest[]
): Promise<TestRunSummary> {
  const results = [];
  let passed = 0;
  for (const test of tests) {
    const run = await executeCode(language, code, test.stdin || "");
    const actual = (run.stdout || "").replace(/\r\n/g, "\n").trimEnd();
    const expected = (test.expectedStdout || "").replace(/\r\n/g, "\n").trimEnd();
    const ok = !run.timedOut && run.exitCode === 0 && actual === expected;
    if (ok) passed += 1;
    results.push({
      name: test.name,
      passed: ok,
      stdout: run.stdout,
      stderr: run.timedOut ? "Timed out" : run.stderr,
      expectedStdout: test.expectedStdout,
    });
  }
  return { passed, total: tests.length, results };
}
