const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const script = readFileSync(join(__dirname, "..", "js", "pages", "stakeholder.js"), "utf8");

function setup({ limitPage = false, response = { used: 0, limit: 10 } } = {}) {
  const elements = {
    quota_status: { textContent: "", replaceChildren(...children) {
      this.textContent = children.map((child) => typeof child === "string" ? child : child.textContent).join("");
    } },
    limit_notice: { hidden: true },
    limit_description: { hidden: true },
  };
  const calls = { redirects: [], errors: [], fetches: 0 };
  const document = {
    body: { classList: { contains: () => limitPage } },
    hidden: false,
    getElementById: (id) => elements[id],
    createElement: () => ({ textContent: "" }),
    addEventListener: (event, callback) => { calls[event] = callback; },
  };
  const context = {
    document,
    window: { location: { replace: (url) => calls.redirects.push(url) } },
    console: { error: (...args) => calls.errors.push(args) },
    AbortSignal,
    setInterval: (callback) => { calls.interval = callback; },
    fetch: async () => {
      calls.fetches++;
      if (response instanceof Error) throw response;
      return { ok: true, json: async () => response };
    },
  };
  vm.runInNewContext(script, context);
  return { calls, document, elements, setResponse: (value) => { response = value; } };
}

const settled = () => new Promise((resolve) => setImmediate(resolve));

test("shows the current count below the limit", async () => {
  for (const used of [0, 9]) {
    const app = setup({ response: { used, limit: 10 } });
    await settled();
    assert.equal(app.elements.quota_status.textContent, `${used} of 10 requests used today`);
    assert.deepEqual(app.calls.redirects, []);
  }
});

test("redirects at or above the limit and shows the limit page", async () => {
  for (const used of [10, 11]) {
    const app = setup({ response: { used, limit: 10 } });
    await settled();
    assert.deepEqual(app.calls.redirects, ["./stakeholder_limit_reached.html"]);
  }
  const app = setup({ limitPage: true, response: { used: 10, limit: 10 } });
  await settled();
  assert.equal(app.elements.limit_notice.hidden, false);
  assert.equal(app.elements.limit_description.hidden, false);
});

test("returns to the normal page after the counter resets", async () => {
  const app = setup({ limitPage: true });
  await settled();
  assert.deepEqual(app.calls.redirects, ["./stakeholder.html"]);
});

test("reports failed or invalid responses and can recover", async () => {
  const app = setup({ limitPage: true, response: new Error("offline") });
  await settled();
  assert.match(app.elements.quota_status.textContent, /unavailable/);
  assert.equal(app.elements.limit_notice.hidden, true);
  assert.deepEqual(app.calls.redirects, []);
  assert.equal(app.calls.errors.length, 1);

  app.setResponse({ used: "10", limit: 10 });
  app.calls.interval();
  await settled();
  assert.equal(app.calls.errors.length, 2);
  assert.deepEqual(app.calls.redirects, []);

  app.setResponse({ used: 10, limit: 10 });
  app.calls.interval();
  await settled();
  assert.equal(app.elements.quota_status.textContent, "10 of 10 requests used today");
  assert.equal(app.elements.limit_notice.hidden, false);
});

test("refreshes visible pages but not hidden pages", async () => {
  const app = setup();
  await settled();
  app.document.hidden = true;
  app.calls.interval();
  assert.equal(app.calls.fetches, 1);
  app.document.hidden = false;
  app.setResponse({ used: 10, limit: 10 });
  app.calls.visibilitychange();
  await settled();
  assert.deepEqual(app.calls.redirects, ["./stakeholder_limit_reached.html"]);
});

test("quota workflow returns only a valid count and rejects ambiguous rows", () => {
  const workflow = JSON.parse(readFileSync(join(__dirname, "..", "n8n", "daily_quota.json"), "utf8"));
  const code = workflow.nodes.find((node) => node.type === "n8n-nodes-base.code").parameters.jsCode;
  const run = (rows) => vm.runInNewContext(`(function () { ${code} })()`, {
    $input: { all: () => rows.map((row) => ({ json: row })) },
  });
  assert.equal(run([{}])[0].json.used, 0);
  assert.equal(run([{ used: 10, extra: "not exposed" }])[0].json.used, 10);
  assert.deepEqual(Object.keys(run([{ used: 10 }])[0].json).sort(), ["limit", "used"]);
  assert.throws(() => run([{ used: -1 }]), /Invalid quota count/);
  assert.throws(() => run([{ used: 1 }, { used: 2 }]), /at most one quota row/);
});
