const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const script = readFileSync(join(__dirname, "..", "js", "pages", "legal_notice.js"), "utf8");

function setup({ user = null, userName = null, legalPage = true } = {}) {
  const classes = new Set(legalPage ? ["legal_page", "legal_public"] : []);
  const badge = { textContent: "G" };
  const storage = { user, userName };
  let storageListener;
  const context = {
    document: {
      body: { classList: {
        contains: (name) => classes.has(name),
        toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name),
      } },
      getElementById: () => badge,
    },
    localStorage: { getItem: (key) => storage[key] },
    window: { addEventListener: (event, listener) => { storageListener = listener; } },
  };
  vm.runInNewContext(script, context);
  return { classes, badge, storage, storageListener, init: () => context.initLegalNotice() };
}

test("keeps the legal pages public after logout, even with a stored name", () => {
  const page = setup({ userName: "Jane Doe" });
  assert.equal(page.classes.has("legal_public"), true);
});

test("shows member navigation for logged-in and guest sessions", async () => {
  for (const [user, userName, initials] of [
    ["123", "Jane Doe", "JD"],
    ["123", "Jane", "JA"],
    ["guest", "Guest", "G"],
  ]) {
    const page = setup({ user, userName });
    await page.init();
    assert.equal(page.classes.has("legal_public"), false);
    assert.equal(page.badge.textContent, initials);
  }
});

test("initializes safely without a stored name", async () => {
  const page = setup();
  await page.init();
  assert.equal(page.badge.textContent, "G");
});

test("hides navigation when a session is logged out in another tab", () => {
  const page = setup({ user: "123", userName: "Jane Doe" });
  page.storage.user = null;
  page.storageListener({ key: "user" });
  assert.equal(page.classes.has("legal_public"), true);
});
