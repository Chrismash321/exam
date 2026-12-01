import { spawn } from "child_process";
import fs from "fs/promises";
import os from "os";
import path from "path";

async function run() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "t-"));
  const file = path.join(dir, "main.py");
  await fs.writeFile(
    file,
    "a, b = map(int, input().split())\nprint(a * b)\n"
  );
  const child = spawn("python3", [file], { stdio: ["pipe", "pipe", "pipe"] });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (d) => (stdout += d.toString()));
  child.stderr.on("data", (d) => (stderr += d.toString()));
  child.stdin.write("3 4\n");
  child.stdin.end();
  const code = await new Promise((resolve) => child.on("close", resolve));
  console.log({ code, stdout: JSON.stringify(stdout), stderr });
  await fs.rm(dir, { recursive: true, force: true });
}

run();
