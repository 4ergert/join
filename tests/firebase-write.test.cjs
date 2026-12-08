const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function source(path) {
  return readFileSync(join(__dirname, "..", path), "utf8")
    .replace(/^import[\s\S]*?from\s+["'][^"']+["'];\r?\n/gm, "")
    .replace(/^export /gm, "");
}

function setupFirebase(response) {
  const entries = new Map([
    ["join-cache:contacts", JSON.stringify({ 0: { id: 1, name: "Original" } })],
    ["join-cache:contacts/0", JSON.stringify({ id: 1, name: "Original" })],
  ]);
  const contactsList = [{ id: 1, name: "Original" }];
  const context = {
    BASE_URL: "https://example.test/",
    contactsList,
    extractIDs: () => 2,
    insertNewContactData: () => ({ name: "New" }),
    editCurrentContactData: () => ({ id: 1, name: "Changed" }),
    fetch: async () => {
      if (response instanceof Error) throw response;
      return response;
    },
    localStorage: {
      getItem: (key) => entries.get(key) ?? null,
      setItem: (key, value) => entries.set(key, value),
      removeItem: (key) => entries.delete(key),
    },
  };
  vm.runInNewContext(`${source("js/shared/firebase.js")}\nglobalThis.api = { putNewData, putEditData, putUserData, deleteData };`, context);
  return { api: context.api, entries, contactsList };
}

test("failed Firebase writes leave contact state and cache unchanged", async () => {
  for (const response of [{ ok: false, status: 403 }, new Error("offline")]) {
    for (const operation of [
      (api) => api.putNewData("/contacts/", 0),
      (api) => api.putEditData("/contacts/", 0),
      (api) => api.putUserData("/contacts/0", { name: "Changed" }),
      (api) => api.deleteData("/contacts/0"),
    ]) {
      const { api, entries, contactsList } = setupFirebase(response);
      const before = [...entries];
      await assert.rejects(operation(api), /403|offline/);
      assert.deepEqual([...entries], before);
      assert.deepEqual(contactsList, [{ id: 1, name: "Original" }]);
    }
  }
});

test("successful contact PUTs update the cache and contacts list", async () => {
  const { api, entries, contactsList } = setupFirebase({ ok: true });
  assert.equal(await api.putEditData("/contacts/", 0), 1);
  assert.equal(contactsList[0].name, "Changed");
  assert.equal(JSON.parse(entries.get("join-cache:contacts/0")).name, "Changed");
  assert.equal(JSON.parse(entries.get("join-cache:contacts"))[0].name, "Changed");
  assert.equal(await api.putNewData("/contacts/", 0), 2);
  assert.equal(contactsList[1].name, "New");
  assert.equal(JSON.parse(entries.get("join-cache:contacts/1")).name, "New");
  assert.equal(JSON.parse(entries.get("join-cache:contacts"))[1].name, "New");
});

test("successful PATCH and DELETE keep cached records in sync", async () => {
  const { api, entries } = setupFirebase({ ok: true, json: async () => null });
  await api.putUserData("/contacts/0", { name: "Changed" });
  assert.equal(JSON.parse(entries.get("join-cache:contacts/0")).name, "Changed");
  assert.equal(JSON.parse(entries.get("join-cache:contacts"))[0].name, "Changed");
  await api.deleteData("/contacts/0");
  assert.equal(entries.has("join-cache:contacts/0"), false);
  assert.equal(JSON.parse(entries.get("join-cache:contacts"))[0], undefined);
});

test("subtask state changes only after the write succeeds", async () => {
  let write = async () => { throw new Error("write failed"); };
  const context = { location: { hostname: "localhost" }, putUserData: (...args) => write(...args) };
  vm.runInNewContext(`${source("js/board/board_taskService.js")}\nglobalThis.api = { setTasks, toggleSubtask };`, context);
  const task = { id: "1", status: "to_do", sourcePath: "tasks", subtasks: [{ title: "Work", done: false }] };
  context.api.setTasks([task]);
  await assert.rejects(context.api.toggleSubtask("1", 0), /write failed/);
  assert.equal(task.subtasks[0].done, false);
  write = async () => {};
  await context.api.toggleSubtask("1", 0);
  assert.equal(task.subtasks[0].done, true);
  assert.equal(task.doneSubtasks, 1);
});

test("failed subtask writes restore the checkbox and log the error", async () => {
  const errors = [];
  const task = { id: "1", subtasks: [{ done: false }] };
  const context = {
    window: {},
    getTasks: () => [task],
    createAddTaskFormTemplate: () => "",
    toggleSubtask: async () => { throw new Error("write failed"); },
    console: { error: (...args) => errors.push(args) },
  };
  vm.runInNewContext(source("js/board/board_overlayController.js"), context);
  const checkbox = { checked: true, disabled: false };
  checkbox.closest = () => ({ querySelectorAll: () => [checkbox] });
  await context.window.toggleSubtask("1", 0, checkbox);
  assert.equal(checkbox.checked, false);
  assert.equal(checkbox.disabled, false);
  assert.equal(errors.length, 1);
});

test("subtask checkboxes are disabled while a write is pending", async () => {
  let finishWrite;
  const context = {
    window: {},
    toggleSubtask: () => new Promise((resolve) => { finishWrite = resolve; }),
    createAddTaskFormTemplate: () => "",
    getTasks: () => [],
    console,
  };
  vm.runInNewContext(source("js/board/board_overlayController.js"), context);
  const boxes = [{ disabled: false }, { disabled: false }];
  boxes[0].closest = () => ({ querySelectorAll: () => boxes });
  const pending = context.window.toggleSubtask("1", 0, boxes[0]);
  assert.ok(boxes.every((box) => box.disabled));
  finishWrite();
  await pending;
  assert.ok(boxes.every((box) => !box.disabled));
});
