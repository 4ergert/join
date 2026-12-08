const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function read(relativePath) {
  return readFileSync(join(__dirname, "..", relativePath), "utf8");
}

function loadTemplate(file, exports, extra = {}) {
  const helper = read("js/shared/html.js").replace(/^export /gm, "");
  const template = read(file)
    .replace(/^import[\s\S]*?from\s+["'][^"']+["'];\r?\n/gm, "")
    .replace(/^export /gm, "");
  const context = {
    window: { BOARD_COLUMNS: [{ path: "to_do" }, { path: "done" }] },
    getContactInitials: (name) => name,
    formatDate: (value) => value || "",
    generateAssigneesContent: () => "",
    generateSubtasksContent: () => "",
    ...extra,
  };
  vm.runInNewContext(`${helper}\n${template}\nglobalThis.result = { ${exports.join(", ")} };`, context);
  return context.result;
}

const card = loadTemplate("js/template/board_card_template.js", ["generateTaskHTML", "generateSingleAvatar"]);
const overlay = loadTemplate("js/template/board_overlay_template.js", [
  "generateTaskOverlay", "generateSubtask", "getAssigneeTemplate",
]);
const addTask = loadTemplate("js/template/add_task_template.js", [
  "createSubtaskItem", "createEditableSubtaskItem", "createAssigneeOption", "createSelectedAssigneeAvatar",
], { getContactColor: () => "#123456" });
const payload = `<img src=x onerror="alert('x')"> & text`;
const escaped = "&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt; &amp; text";

test("renders task content as text in cards and overlays", () => {
  const task = { id: "task-1", status: "to_do", title: payload, description: payload,
    type: payload, priority: payload, dueDate: payload, categoryClass: "user", priorityIcon: "",
    avatarHTML: "", creatorEmail: "" };
  for (const html of [card.generateTaskHTML(task), overlay.generateTaskOverlay(task)]) {
    assert.ok(html.includes(escaped));
    assert.ok(!html.includes("<img src=x"));
    assert.equal((html.match(/&lt;img src=x/g) || []).length >= 3, true);
  }
  assert.ok(card.generateTaskHTML({ ...task, title: "R&D < 3", description: "" }).includes("R&amp;D &lt; 3"));
});

test("escapes subtasks and assignee names in display and edit views", () => {
  for (const html of [
    overlay.generateSubtask({ id: "task-1" }, { title: payload }, 0),
    overlay.getAssigneeTemplate({ name: payload }, false),
    card.generateSingleAvatar({ name: payload }),
    addTask.createSubtaskItem({ title: payload }, 0),
    addTask.createEditableSubtaskItem({ title: payload }, 0),
    addTask.createAssigneeOption({ name: payload, id: "1" }),
    addTask.createSelectedAssigneeAvatar({ name: payload }),
  ]) {
    assert.ok(html.includes(escaped));
    assert.ok(!html.includes("<img src=x"));
  }
});

test("preserves task IDs as data in inline handlers, including quotes and backslashes", () => {
  const id = `id'"); alert(1); //\\<&"`;
  const html = card.generateTaskHTML({ id, status: "to_do", title: "", categoryClass: "user",
    priorityIcon: "", avatarHTML: "" });
  const handler = html.match(/onclick="([^"]*)"/)[1]
    .replaceAll("&quot;", '"').replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
  let actual;
  vm.runInNewContext(handler, { event: {}, handleTaskCardClick: (_, value) => { actual = value; } });
  assert.equal(actual, id);
  assert.ok(overlay.generateTaskOverlay({ id, status: "to_do" }).includes("&#39;"));
});

test("encodes creator address in mailto links without changing displayed text", () => {
  const html = overlay.generateTaskOverlay({ id: "1", status: "done",
    creatorEmail: 'person@example.com?subject="hello"&cc=other@example.com' });
  assert.ok(html.includes('href="mailto:person%40example.com%3Fsubject%3D%22hello%22%26cc%3Dother%40example.com"'));
  assert.ok(html.includes("person@example.com?subject=&quot;hello&quot;&amp;cc=other@example.com"));
});
