import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../src/testing/dom.ts";
installDom({ url: "http://localhost/" });
const { errors, AppError, ErrorInline, ErrorPage } = await import("../src/errors/index.ts");
const { createNet } = await import("../src/net/index.ts");
await import("../src/net/mock.ts");
const { h, render, Try, lazyChildren, signal } = await import("../src/index.ts");

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

test("errors: AppError normalization", () => {
  const e = AppError.from(Object.assign(new Error("nope"), { status: 403 }));
  assert.equal(e.type, "forbidden");
  assert.equal(e.code, "HTTP_403");
  assert.equal(e.retryable, false);
  const s = new AppError("x", { status: 503 });
  assert.equal(s.type, "server");
  assert.equal(s.retryable, true);
  assert.equal(AppError.from(new TypeError("Failed to fetch"), { source: "net" }).type, "network");
  assert.equal(AppError.from(new RangeError("bad")).type, "runtime");
  assert.equal(AppError.from(s), s);
  // 400 is "validation" only with field errors; a bare 400 is a plain HTTP error
  assert.equal(new AppError("x", { status: 400 }).type, "http");
  assert.equal(new AppError("x", { status: 400, context: { body: { errors: { name: "Required" } } } }).type, "validation");
  assert.equal(new AppError("x", { status: 422 }).type, "validation");
});

test("errors: capture, dedupe, rules, report hook, events", async () => {
  errors.install({ window: false, boundaries: false });
  errors.clear();
  const shown = [], reported = [];
  const offA = errors.rule({ type: "auth" }, "page");
  const offB = errors.rule((e) => e.code === "QUIET", "silent");
  const offC = errors.rule({ type: "server" }, (e) => shown.push(e.code));
  errors.report((e) => reported.push(e));
  errors.capture(new AppError("Session ended", { status: 401 }));
  assert.equal(errors.page()?.type, "auth");
  errors.capture(new AppError("boom", { status: 500 }));
  errors.capture(new AppError("boom", { status: 500 }));
  assert.deepEqual(shown, ["HTTP_500"], "same error twice: shown once");
  assert.equal(errors.list()[0].count, 2);
  errors.capture(new AppError("q", { code: "QUIET" }));
  assert.equal(errors.list()[0].shown, "silent");
  await tick();
  assert.equal(reported.length, 3);
  assert.equal(reported[0].context.body, undefined, "no response bodies in reports");
  assert.ok(!("cause" in reported[1]));
  errors.capture(new AppError("Name is required", { status: 422, context: { target: "profile", fields: { name: "required" } } }));
  assert.equal(errors.inline("profile")()?.type, "validation");
  assert.equal(errors.message(new AppError("x", { status: 503 })), "Server error. Please try again later.");
  assert.equal(errors.message(errors.inline("profile")()), "Name is required");
  offA(); offB(); offC(); errors.report(null); errors.clear();
});

test("errors: net failures, boundaries and window errors reach the collector", async () => {
  errors.install({ window: true });
  errors.clear();
  const off = errors.rule(() => true, "silent");
  const n = createNet({ retry: { count: 0 } });
  n.mock({ "GET /x": () => { throw new Error("db down"); } }, { delay: 0 });
  await assert.rejects(n.get("/x"));
  assert.equal(errors.list()[0].error.source, "net");
  assert.equal(errors.list()[0].error.status, 500);
  n.mock(false);
  const el = document.createElement("div");
  const Bad = () => { throw new Error("render failed"); };
  render(() => h(Try, { fallback: () => h("p", {}, "caught"), log: false }, lazyChildren(() => [h(Bad, {})])), el);
  await tick();
  assert.equal(el.textContent, "caught");
  assert.ok(errors.list().some((c) => c.error.source === "boundary" && c.error.message === "render failed"));
  globalThis.dispatchEvent?.(Object.assign(new Event("error"), { error: new Error("window boom") }));
  if (globalThis.dispatchEvent) assert.ok(errors.list().some((c) => c.error.source === "window"));
  off(); errors.clear();
});

test("errors: ErrorPage and ErrorInline render and close", async () => {
  errors.install({ window: false });
  const el = document.createElement("div");
  render(() => [h(ErrorPage, { children: h("p", {}, "content") }), h(ErrorInline, { target: "form" })], el);
  assert.equal(el.textContent, "content");
  errors.page.set(new AppError("x", { status: 401 }));
  await tick();
  assert.ok(el.textContent.includes("Please sign in again."));
  el.querySelector(".m-error-page button").click();
  await tick();
  assert.equal(el.textContent, "content");
  errors.inline("form").set(new AppError("Bad email", { status: 422, context: { fields: { email: "invalid" } } }));
  await tick();
  assert.ok(el.querySelector(".m-error-inline li").textContent.includes("email"));
  errors.clear();
});

test("errors: error:cleared fires; a target given on a second capture shows it inline; ErrorInline target is live", async () => {
  errors.install({ window: false });
  errors.clear();
  const cleared = [];
  const off = errors.on("error:cleared", (c) => cleared.push(c.error.message));
  // net reported it first (no target): a toast; the form then captures it with its target
  const err = new AppError("Name taken", { status: 409, source: "net" });
  errors.capture(err);
  errors.capture(err, { context: { target: "signup" } });
  assert.equal(errors.inline("signup")(), err);
  const page = new AppError("gone", { status: 500, severity: "fatal" });
  errors.capture(page);
  assert.equal(errors.page(), page);
  errors.clear("page");
  assert.deepEqual(cleared, ["gone"]);
  errors.clear();
  assert.deepEqual(cleared, ["gone", "gone", "Name taken"]);
  off();
  const target = signal("a");
  const el = document.createElement("div");
  render(() => h(ErrorInline, { get target() { return target(); } }), el);
  errors.inline("b").set(new AppError("for b", { status: 422 }));
  await tick();
  assert.equal(el.textContent, "");
  target.set("b");
  await tick();
  assert.ok(el.textContent.includes("for b"));
  el.querySelector(".m-error-inline button").click();
  assert.equal(errors.inline("b")(), null);
  errors.clear();
});

test("errors: a boundary that caught the error stays silent; WebSocket drops are silent warnings", async () => {
  errors.install({ window: false });
  errors.clear();
  const el = document.createElement("div");
  const Bad = () => { throw new Error("caught by Try"); };
  render(() => h(Try, { fallback: () => "fallback", log: false }, lazyChildren(() => [h(Bad, {})])), el);
  await tick();
  const c = errors.list().find((x) => x.error.message === "caught by Try");
  assert.equal(c?.shown, "silent");
  errors.capture(new AppError("WebSocket closed (4001)", { type: "network", source: "ws", severity: "warning" }));
  assert.equal(errors.list()[0].shown, "silent");
  errors.clear();
});
