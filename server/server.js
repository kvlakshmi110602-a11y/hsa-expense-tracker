// Zero-dependency Node.js REST API. Sample data only, in-memory (resets on restart).
const http = require("http");
const fs = require("fs");
const path = require("path");
const { createStore } = require("../lib/hsa");

const store = createStore();
const PORT = process.env.PORT || 3023;

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body, null, 2));
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (chunk) => { data += chunk; });
    req.on("end", () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch { resolve(null); }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const { pathname } = url;

  if (req.method === "GET" && pathname === "/") {
    res.writeHead(200, { "Content-Type": "text/html" });
    return res.end(fs.readFileSync(path.join(__dirname, "..", "public", "index.html"), "utf8"));
  }
  if (req.method === "GET" && pathname === "/api/health") return sendJson(res, 200, { ok: true, sampleDataOnly: true });
  if (req.method === "GET" && pathname === "/api/summary") return sendJson(res, 200, store.summary());
  if (req.method === "GET" && pathname === "/api/expenses") {
    const expenses = store.list({
      status: url.searchParams.get("status") || undefined,
      category: url.searchParams.get("category") || undefined,
      query: url.searchParams.get("q") || undefined,
      sort: url.searchParams.get("sort") || "date-desc",
    });
    return sendJson(res, 200, { count: expenses.length, expenses });
  }
  const idMatch = pathname.match(/^\/api\/expenses\/([\w-]+)$/);
  if (req.method === "GET" && idMatch) {
    const expense = store.get(idMatch[1]);
    return expense ? sendJson(res, 200, expense) : sendJson(res, 404, { error: "Expense not found" });
  }
  if (req.method === "POST" && pathname === "/api/expenses") {
    const body = await readBody(req);
    if (body === null) return sendJson(res, 400, { error: "Body must be valid JSON" });
    const result = store.add(body);
    return result.errors ? sendJson(res, 400, { errors: result.errors }) : sendJson(res, 201, result.expense);
  }
  const transitionMatch = pathname.match(/^\/api\/expenses\/([\w-]+)\/transition$/);
  if (req.method === "POST" && transitionMatch) {
    const body = await readBody(req);
    if (body === null) return sendJson(res, 400, { error: "Body must be valid JSON" });
    const result = store.transition(transitionMatch[1], body.action, { reason: body.reason });
    if (result.notFound) return sendJson(res, 404, { error: result.error });
    return result.error ? sendJson(res, 400, { error: result.error }) : sendJson(res, 200, result.expense);
  }
  return sendJson(res, 404, { error: "Not found" });
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`HSA Expense Tracker (sample data) at http://localhost:${PORT}`));
}
module.exports = server;
