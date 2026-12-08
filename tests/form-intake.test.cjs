const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const collector = JSON.parse(readFileSync(join(__dirname, "..", "n8n", "issue_collector_main.json"), "utf8"));
const node = (name) => collector.nodes.find((entry) => entry.name === name);
const successors = (name, output = 0) =>
  (collector.connections[name]?.main[output] || []).map((entry) => entry.node);

function validate(body) {
  const code = node("Validate form").parameters.jsCode;
  return vm.runInNewContext(`(function () { ${code} })()`, { $json: { body } })[0].json;
}

function evaluate(expression, json, editFields) {
  const source = expression.slice(3, -2);
  return vm.runInNewContext(source, {
    $json: json,
    $: (name) => {
      assert.equal(name, "Edit Fields");
      return { first: () => ({ json: editFields }) };
    },
  });
}

test("validates and normalizes structured form data", () => {
  const result = validate({
    name: "  Synthetic User  ", email: "  Synthetic@Example.com ",
    subject: " A request ", message: " Message ",
  });
  assert.equal(result.name, "Synthetic User");
  assert.equal(result.email, "synthetic@example.com");
  assert.equal(result.subject, "A request");
  assert.equal(result.message, "Message");
  for (const body of [
    { name: "", email: "a@example.com", subject: "x", message: "x" },
    { name: "A", email: "invalid", subject: "x", message: "x" },
    { name: "A", email: "a@example.com", subject: "x", message: "x".repeat(5001) },
  ]) {
    assert.throws(() => validate(body), /Invalid request field/);
  }
});

test("keeps the form sender separate from direct email sender", () => {
  const fields = node("Edit Fields").parameters.assignments.assignments;
  const taskFields = node("Prepare board task").parameters.assignments.assignments;
  for (const [input, expectedName, expectedEmail] of [
    [{ source: "form", name: "Form User", email: "form@example.com" }, "Form User", "form@example.com"],
    [{ from: "Direct User <direct@example.com>", replyTo: "reply@example.com" }, "Direct User", "direct@example.com"],
  ]) {
    const edit = {};
    for (const key of ["creatorName", "creatorEmail"]) {
      edit[key] = evaluate(fields.find((entry) => entry.name === key).value, input);
      assert.equal(evaluate(taskFields.find((entry) => entry.name === key).value, {}, edit), edit[key]);
    }
    assert.equal(edit.creatorName, expectedName);
    assert.equal(edit.creatorEmail, expectedEmail);
  }
});

test("acknowledges forms only after storage and preserves manual-review paths", () => {
  assert.deepEqual(successors("Form intake"), ["Validate form"]);
  assert.deepEqual(successors("Validate form"), ["Save form request"]);
  assert.deepEqual(successors("Save form request"), ["Restore form context"]);
  assert.deepEqual(successors("Restore form context"), ["Confirm form receipt"]);
  assert.deepEqual(successors("Confirm form receipt"), ["Edit Fields"]);
  assert.deepEqual(successors("available ticket spot?", 1), ["Form on limit?"]);
  assert.deepEqual(successors("Classify inquiry", 1), ["Form on error?"]);
  assert.deepEqual(successors("HTTP Request", 1), ["Form on error?"]);
  assert.deepEqual(successors("Form on limit?"), ["Mark limit for review"]);
  assert.deepEqual(successors("Form on error?"), ["Mark error for review"]);
});
