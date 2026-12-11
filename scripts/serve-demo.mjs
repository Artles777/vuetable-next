import assert from "node:assert/strict";
import { prepareDndArchive } from "./prepare-dnd.mjs";
import { spawn } from "node:child_process";
import { closeSync, constants, fstatSync, mkdtempSync, openSync, readFileSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const runtimeNames = ["vue-2.6", "vue-2.7", "vue-3"];
const contentTypes = {
  "index.html": "text/html; charset=utf-8",
  "browser.js": "text/javascript; charset=utf-8",
  "browser.css": "text/css; charset=utf-8",
  "themes.html": "text/html; charset=utf-8",
  "themes.js": "text/javascript; charset=utf-8",
  "themes.css": "text/css; charset=utf-8",
  "dnd.html": "text/html; charset=utf-8",
  "dnd.js": "text/javascript; charset=utf-8",
  "dnd.css": "text/css; charset=utf-8",
  "factory-showcase.html": "text/html; charset=utf-8",
  "factory-showcase.js": "text/javascript; charset=utf-8",
  "factory-showcase.css": "text/css; charset=utf-8"
};

export function parsePort (args, environment) {
  let value = environment.PORT ?? "8000";
  let supplied = false;
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    assert.ok(!supplied && (argument === "--port" || argument.startsWith("--port=")), "Use only one --port argument");
    value = argument === "--port" ? args[++index] : argument.slice("--port=".length);
    supplied = true;
  }
  assert.ok(typeof value === "string" && /^\d+$/.test(value), "The demo port must be an integer from 1 to 65535");
  const port = Number(value);
  assert.ok(Number.isSafeInteger(port) && port >= 1 && port <= 65535, "The demo port must be an integer from 1 to 65535");
  return port;
}

export function loadManifest (path, ownedRoot) {
  const manifest = JSON.parse(readFileSync(path, "utf8"));
  assert.ok(manifest?.schemaVersion === 1 && typeof manifest.packageVersion === "string" && manifest.packageVersion.length > 0, "Invalid demo manifest metadata");
  assert.ok(Array.isArray(manifest.consumers) && manifest.consumers.length === runtimeNames.length, "Invalid demo manifest runtimes");
  const canonicalRoot = realpathSync(ownedRoot);
  const consumers = new Map();
  const directories = new Set();
  for (const consumer of manifest.consumers) {
    assert.ok(consumer && runtimeNames.includes(consumer.name) && !consumers.has(consumer.name), "Invalid demo manifest runtime name");
    assert.ok(typeof consumer.version === "string" && /^\d+\.\d+\.\d+$/.test(consumer.version) && consumer.version.startsWith(`${consumer.name.slice(4)}.`), "Invalid demo manifest Vue version");
    assert.ok(typeof consumer.directory === "string" && isAbsolute(consumer.directory), "Invalid demo directory");
    const directory = realpathSync(consumer.directory);
    const location = relative(canonicalRoot, directory);
    assert.ok(location && !location.startsWith("..") && !isAbsolute(location) && !directories.has(directory), "Invalid demo directory outside owned temporary root");
    directories.add(directory);
    consumers.set(consumer.name, { ...consumer, directory });
  }
  return { packageVersion: manifest.packageVersion, consumers };
}

export function createDemoHandler (getManifest) {
  return (request, response) => {
    const headers = { "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" };
    const send = (status, body, extra = {}) => {
      response.writeHead(status, { ...headers, "Content-Type": "text/plain; charset=utf-8", ...extra });
      response.end(request.method === "HEAD" ? undefined : body);
    };
    if (!["GET", "HEAD"].includes(request.method)) return send(405, "Method not allowed", { Allow: "GET, HEAD" });
    const manifest = getManifest();
    if (!manifest) return send(503, "Preparing and verifying fresh Vue consumers. Please wait.");
    let pathname;
    try {
      pathname = decodeURIComponent(request.url.split("?")[0]);
    } catch {
      return send(404, "Not found");
    }
    if (pathname === "/") return send(302, "Open the Vue 3 showcase", { Location: "/vue-3/" });
    if (runtimeNames.some(name => pathname === `/${name}`)) return send(302, "Open showcase", { Location: `${pathname}/` });
    if (runtimeNames.some(name => pathname === `/${name}/themes`)) return send(302, "Open theme playground", { Location: `${pathname}/` });
    if (runtimeNames.some(name => pathname === `/${name}/dnd`)) return send(302, "Open drag-and-drop playground", { Location: `${pathname}/` });
    if (pathname === "/vue-3/factory") return send(302, "Open factory playground", { Location: "/vue-3/factory/" });
    const factory = /^\/vue-3\/factory\/(index\.html|factory-showcase\.js|factory-showcase\.css)?$/.exec(pathname);
    const themes = /^\/(vue-2\.6|vue-2\.7|vue-3)\/themes\/(index\.html|themes\.js|themes\.css)?$/.exec(pathname);
    const dnd = /^\/(vue-2\.6|vue-2\.7|vue-3)\/dnd\/(index\.html|dnd\.js|dnd\.css)?$/.exec(pathname);
    const match = /^\/(vue-2\.6|vue-2\.7|vue-3)\/(index\.html|browser\.js|browser\.css)?$/.exec(pathname);
    if (!match && !factory && !themes && !dnd) return send(404, "Not found");
    const consumer = manifest.consumers.get(factory ? "vue-3" : dnd ? dnd[1] : themes ? themes[1] : match[1]);
    if (!consumer) return send(404, "Not found");
    const asset = factory ? (!factory[1] || factory[1] === "index.html" ? "factory-showcase.html" : factory[1])
      : dnd ? (!dnd[2] || dnd[2] === "index.html" ? "dnd.html" : dnd[2])
        : themes ? (!themes[2] || themes[2] === "index.html" ? "themes.html" : themes[2]) : match[2] || "index.html";
    let descriptor;
    try {
      descriptor = openSync(join(consumer.directory, asset), constants.O_RDONLY | constants.O_NOFOLLOW);
      if (!fstatSync(descriptor).isFile()) return send(404, "Not found");
      const body = request.method === "HEAD" ? undefined : readFileSync(descriptor);
      return send(200, body, { "Content-Type": contentTypes[asset] });
    } catch {
      return send(404, "Not found");
    } finally {
      if (descriptor !== undefined) closeSync(descriptor);
    }
  };
}

async function runDemo () {
  const port = parsePort(process.argv.slice(2), process.env);
  let manifest = null;
  const server = createServer(createDemoHandler(() => manifest));
  await new Promise((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(port, "127.0.0.1", () => {
      server.removeListener("error", rejectListen);
      resolveListen();
    });
  }).catch(error => {
    if (error.code === "EADDRINUSE") throw new Error(`Port ${port} is occupied. No build was started. Choose PORT or --port; no other server was stopped.`);
    throw error;
  });
  let temporaryRoot;
  let child;
  let signal;
  const stop = received => {
    signal = received;
    if (child?.pid) {
      try {
        if (process.platform === "win32") child.kill(received);
        else process.kill(-child.pid, received);
      } catch (error) {
        if (error.code !== "ESRCH") console.error(error.message);
      }
    }
    server.close();
  };
  const interrupt = () => stop("SIGINT");
  const terminate = () => stop("SIGTERM");
  process.on("SIGINT", interrupt);
  process.on("SIGTERM", terminate);
  const run = (command, args, environment = process.env) => new Promise((resolveChild, rejectChild) => {
    if (signal) return rejectChild(new Error("Demo startup interrupted"));
    child = spawn(command, args, { cwd: root, env: environment, stdio: "inherit", detached: process.platform !== "win32" });
    child.once("error", rejectChild);
    child.once("close", (code, exitSignal) => {
      child = undefined;
      if (code === 0 && !signal) resolveChild();
      else rejectChild(new Error(`${command} failed (${exitSignal || code})`));
    });
  });
  try {
    temporaryRoot = mkdtempSync(join(tmpdir(), "vuetable-demo-"));
    const manifestPath = join(temporaryRoot, "consumers.json");
    console.log(`Reserved http://127.0.0.1:${port}; packing the library and verifying all three Vue runtimes…`);
    await run("npm", ["pack", "--pack-destination", temporaryRoot]);
    const archives = readdirSync(temporaryRoot).filter(filename => filename.endsWith(".tgz"));
    assert.equal(archives.length, 1, "Expected exactly one freshly packed archive");
    const addonArchive = prepareDndArchive(temporaryRoot);
    await run(process.execPath, [join(root, "scripts/verify-consumers.mjs"), join(temporaryRoot, archives[0]), addonArchive], {
      ...process.env,
      VUETABLE_DEMO_MANIFEST: manifestPath
    });
    manifest = loadManifest(manifestPath, temporaryRoot);
    console.log(`\nvuetable-next ${manifest.packageVersion} with the DnD addon — two packed archives, three verified applications:`);
    for (const consumer of manifest.consumers.values()) {
      console.log(`  Vue ${consumer.version}: http://127.0.0.1:${port}/${consumer.name}/`);
    }
    console.log(`  Vue 3 factory playground: http://127.0.0.1:${port}/vue-3/factory/`);
    console.log("\nShowcase theme is application CSS, not the library default. Press Ctrl+C to stop and remove this run's temporary files.");
    await new Promise(resolveClose => server.once("close", resolveClose));
  } catch (error) {
    if (!signal) throw error;
  } finally {
    server.closeAllConnections();
    await new Promise(resolveClose => server.close(resolveClose));
    if (temporaryRoot) rmSync(temporaryRoot, { recursive: true, force: true });
    process.removeListener("SIGINT", interrupt);
    process.removeListener("SIGTERM", terminate);
    if (signal) process.exitCode = signal === "SIGINT" ? 130 : 143;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runDemo().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
