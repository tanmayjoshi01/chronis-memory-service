import { existsSync, copyFileSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const envPath = path.join(root, ".env");
const envExample = path.join(root, ".env.example");

function run(command, args, options = {}) {
    const invocation = process.platform === "win32"
        ? {
            command: process.env.ComSpec || "cmd.exe",
            args: ["/d", "/s", "/c", [command, ...args].join(" ")]
        }
        : { command, args };
    const result = spawnSync(invocation.command, invocation.args, {
        cwd: root,
        stdio: "inherit",
        ...options
    });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`${command} exited with status ${result.status}.`);
}

async function waitFor(url, timeoutMs = 30_000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        try {
            const response = await fetch(url);
            if (response.ok) return;
        } catch {
            // The process may still be starting.
        }
        await new Promise(resolve => setTimeout(resolve, 300));
    }
    throw new Error(`Timed out waiting for ${url}.`);
}

async function startApplication() {
    const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
    let backendAlive = false;
    let frontendAlive = false;
    try {
        const backendHealth = await fetch("http://127.0.0.1:5000/health/live");
        backendAlive = backendHealth.ok;
    } catch {}
    try {
        const frontendHealth = await fetch("http://localhost:5173/");
        frontendAlive = frontendHealth.ok;
    } catch {}

    const children = [];
    if (!backendAlive) {
        children.push(process.platform === "win32"
            ? spawn(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", "npm.cmd run dev:server"], { cwd: root, stdio: "inherit" })
            : spawn(npmCommand, ["run", "dev:server"], { cwd: root, stdio: "inherit" }));
    } else {
        console.log("Reusing existing backend at http://127.0.0.1:5000.");
    }
    if (!frontendAlive) {
        children.push(process.platform === "win32"
            ? spawn(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", "npm.cmd run dev:web"], { cwd: root, stdio: "inherit" })
            : spawn(npmCommand, ["run", "dev:web"], { cwd: root, stdio: "inherit" }));
    } else {
        console.log("Reusing existing frontend at http://localhost:5173.");
    }

    await waitFor("http://127.0.0.1:5000/health/live");
    await waitFor("http://localhost:5173/");
    console.log("Chronis is running:");
    console.log("- Backend: http://127.0.0.1:5000");
    console.log("- Frontend: http://localhost:5173");

    let stopping = false;
    const stop = () => {
        if (stopping) return;
        stopping = true;
        for (const child of children) {
            if (!child.killed) child.kill();
        }
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
    await new Promise(resolve => {
        if (children.length === 0) {
            resolve(undefined);
            return;
        }
        let remaining = children.length;
        for (const child of children) {
            child.once("exit", () => {
                remaining -= 1;
                if (remaining === 0) resolve(undefined);
            });
        }
    });
}

try {
    run(process.platform === "win32" ? "node" : "node", ["--version"]);
    run(process.platform === "win32" ? "npm.cmd" : "npm", ["--version"]);

    run(process.platform === "win32" ? "npm.cmd" : "npm", ["install"]);

    if (!existsSync(envPath)) {
        if (!existsSync(envExample)) throw new Error(".env.example is missing.");
        copyFileSync(envExample, envPath);
        console.log("Created .env from .env.example. Replace example secrets before non-local use.");
    } else {
        console.log("Preserved existing .env.");
    }

    const docker = spawnSync(
        process.platform === "win32" ? "docker.exe" : "docker",
        ["compose", "version"],
        { stdio: "ignore" }
    );
    if (!docker.error && docker.status === 0) {
        run(process.platform === "win32" ? "docker.exe" : "docker", ["compose", "up", "-d", "db"]);
    } else {
        console.log("Docker Compose was not detected. Use an available PostgreSQL instance and DATABASE_URL.");
    }

    run(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "db:migrate", "-w", "@chronis/server"]);
    run(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "seed"]);
    await startApplication();
} catch (error) {
    console.error(error instanceof Error ? error.message : "Setup failed.");
    process.exitCode = 1;
}
