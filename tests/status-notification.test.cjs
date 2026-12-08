const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = readFileSync(join(__dirname, "..", "js", "board", "board_taskService.js"), "utf8")
  .replace(/^import .*;\r?$/gm, "")
  .replace(/^export /gm, "");
const firebaseSource = readFileSync(join(__dirname, "..", "js", "shared", "firebase.js"), "utf8")
  .replace(/^import .*;\r?$/gm, "")
  .replace(/^export /gm, "");
const settled = () => new Promise((resolve) => setImmediate(resolve));

function setup({ hostname = "join.julian-hergert.de", write = async () => {}, response = { ok: true } } = {}) {
  const calls = { requests: [], errors: [] };
  const context = {
    location: { hostname },
    URLSearchParams,
    putUserData: write,
    deleteData: async () => {},
    fetch: async (url, options) => {
      calls.requests.push({ url, options });
      if (response instanceof Error) throw response;
      return response;
    },
    console: { error: (error) => calls.errors.push(error) },
  };
  vm.runInNewContext(`${source}\nglobalThis.service = { setTasks, moveTask };`, context);
  const columns = [{ path: "to_do" }, { path: "in_progress" }];
  const task = { id: "1", status: "to_do", sourcePath: "tasks", creatorEmail: "person@example.com",
    creatorName: "Person", title: "Test request" };
  context.service.setTasks([task]);
  return { ...context.service, task, columns, calls };
}

test("sends a structured cloud notification only after a successful move", async () => {
  let finishWrite;
  const app = setup({ write: () => new Promise((resolve) => { finishWrite = resolve; }) });
  const move = app.moveTask("1", "in_progress", app.columns);
  assert.equal(app.calls.requests.length, 0);
  finishWrite();
  await move;
  await settled();
  const [request] = app.calls.requests;
  assert.equal(request.url, "https://join-hergert.app.n8n.cloud/webhook/join-status");
  assert.equal(request.options.mode, "cors");
  assert.deepEqual(Object.fromEntries(request.options.body), {
    creatorEmail: "person@example.com", creatorName: "Person", title: "Test request",
    previousStatus: "to_do", newStatus: "in_progress",
  });
});

test("keeps local notifications local and skips unchanged or creatorless tasks", async () => {
  const local = setup({ hostname: "localhost", response: { ok: false, status: 0 } });
  await local.moveTask("1", "in_progress", local.columns);
  await settled();
  assert.equal(local.calls.requests[0].url, "http://localhost:5678/webhook/join-status");
  assert.equal(local.calls.requests[0].options.mode, "no-cors");
  assert.equal(local.calls.errors.length, 0);

  const app = setup();
  await app.moveTask("1", "to_do", app.columns);
  app.task.creatorEmail = "";
  await app.moveTask("1", "in_progress", app.columns);
  assert.equal(app.calls.requests.length, 0);
});

test("logs notification failures without failing a persisted move", async () => {
  for (const response of [{ ok: false, status: 503 }, new Error("offline")]) {
    const app = setup({ response });
    const result = await app.moveTask("1", "in_progress", app.columns);
    await settled();
    assert.equal(result.newPath, "in_progress");
    assert.equal(app.calls.errors.length, 1);
  }
});

test("does not notify and restores the local task when persistence fails", async () => {
  const app = setup({ write: async () => { throw new Error("write failed"); } });
  assert.equal(await app.moveTask("1", "in_progress", app.columns), null);
  assert.equal(app.task.status, "to_do");
  assert.equal(app.task.sourcePath, "tasks");
  assert.equal(app.calls.requests.length, 0);
  assert.equal(app.calls.errors.length, 1);
});

test("Firebase rejects unsuccessful writes and deletes before changing the cache", async () => {
  let cacheWrites = 0;
  const context = {
    BASE_URL: "https://example.test/",
    fetch: async () => ({ ok: false, status: 403 }),
    localStorage: { getItem: () => null, setItem: () => { cacheWrites++; }, removeItem: () => { cacheWrites++; } },
  };
  vm.runInNewContext(`${firebaseSource}\nglobalThis.firebase = { putUserData, deleteData };`, context);
  await assert.rejects(context.firebase.putUserData("tasks/1", { status: "done" }), /status 403/);
  await assert.rejects(context.firebase.deleteData("to_do/1"), /status 403/);
  assert.equal(cacheWrites, 0);
});
