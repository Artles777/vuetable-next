import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const pages = new Set(["index.html", "example.html"]);
const assets = /^\.build\/example\.(?:js|css)$/;
const types = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8" };
const root = resolve(".");
const server = createServer(async (request, response) => {
  const send = (status, body, headers = {}) => {
    response.writeHead(status, { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store", ...headers });
    response.end(request.method === "HEAD" ? undefined : body);
  };
  if (!["GET", "HEAD"].includes(request.method)) return send(405, "Method not allowed", { Allow: "GET, HEAD" });
  let filename;
  try {
    filename = decodeURIComponent(request.url.split("?")[0]).replace(/^\//, "") || "index.html";
  } catch {
    return send(404, "Not found");
  }
  if (!pages.has(filename) && !assets.test(filename)) return send(404, "Not found");
  try {
    const body = await readFile(resolve(root, filename));
    send(200, body, { "Content-Type": types[filename.split(".").pop()] });
  } catch {
    send(404, "Not found");
  }
});
server.listen(Number(process.env.PORT || 3000), "0.0.0.0", () => {
  console.log(`Demo ready on port ${server.address().port}. Edit the sources, then refresh the preview.`);
});
