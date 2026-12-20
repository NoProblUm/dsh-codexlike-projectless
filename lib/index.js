// src/index.ts
import { homedir } from "node:os";
import { join as join4 } from "node:path";

// src/host/directories.ts
import { realpath } from "node:fs/promises";
import { isAbsolute } from "node:path";
function topicDirectoryName(title, untitled = "Untitled", suffix = "") {
  const clean = (value) => value.replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g, "_").trim().replace(/[. ]+$/, "");
  let name2 = clean(title) || clean(untitled) || "Untitled";
  if (/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(name2)) name2 = "_" + name2;
  let truncated = "";
  let bytes = 0;
  const budget = 240 - Buffer.byteLength(suffix, "utf8");
  for (const character of name2) {
    const size = Buffer.byteLength(character, "utf8");
    if (bytes + size > budget) break;
    truncated += character;
    bytes += size;
  }
  return (truncated.replace(/[. ]+$/, "") || "Untitled") + suffix;
}
function localDateName(now) {
  const year = String(now.getFullYear()).padStart(4, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
async function resolveProjectlessRoot(root) {
  if (!isAbsolute(root)) throw new Error("projectless session root must be an absolute path");
  try {
    return await realpath(root);
  } catch (reason) {
    if (typeof reason === "object" && reason !== null && "code" in reason && reason.code === "ENOENT") return root;
    throw reason;
  }
}

// src/host/operations.ts
import { lstat, mkdir, realpath as realpath2, rmdir } from "node:fs/promises";
import { basename, dirname, isAbsolute as isAbsolute2, join, resolve } from "node:path";
var InvalidOperationError = class extends Error {
};
function isErrno(error, code) {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}
function samePath(left, right) {
  return process.platform === "win32" ? left.toLowerCase() === right.toLowerCase() : left === right;
}
async function identify(path) {
  const entry = await lstat(path, { bigint: true });
  if (!entry.isDirectory() || !samePath(await realpath2(path), path)) {
    throw new InvalidOperationError("\u4EFB\u52A1\u76EE\u5F55\u6216\u5176\u7236\u76EE\u5F55\u5DF2\u88AB\u91CD\u5B9A\u5411");
  }
  return { path, device: entry.dev, inode: entry.ino, created: entry.birthtimeNs };
}
async function sameDirectory(expected) {
  try {
    const actual = await identify(expected.path);
    return actual.device === expected.device && actual.inode === expected.inode && actual.created === expected.created;
  } catch (error) {
    if (isErrno(error, "ENOENT") || error instanceof InvalidOperationError) return false;
    throw error;
  }
}
async function captureDirectoryRoot(path) {
  if (!isAbsolute2(path)) throw new InvalidOperationError("\u5DE5\u4F5C\u533A\u6839\u76EE\u5F55\u5FC5\u987B\u662F\u7EDD\u5BF9\u8DEF\u5F84");
  path = resolve(path);
  try {
    const canonical = await realpath2(path);
    return { path: canonical, anchor: await identify(canonical) };
  } catch (error) {
    const parent = dirname(path);
    if (!isErrno(error, "ENOENT") || parent === path) throw error;
    const missing = await lstat(path).then(() => false, (reason) => {
      if (isErrno(reason, "ENOENT")) return true;
      throw reason;
    });
    if (!missing) throw new InvalidOperationError("\u5DE5\u4F5C\u533A\u6839\u76EE\u5F55\u5DF2\u88AB\u91CD\u5B9A\u5411");
    const ancestor = await captureDirectoryRoot(parent);
    return { path: join(ancestor.path, basename(path)), anchor: ancestor.anchor };
  }
}
async function ensureDirectory(path) {
  try {
    await mkdir(path, { mode: 448 });
  } catch (error) {
    if (!isErrno(error, "EEXIST")) throw error;
  }
  return identify(path);
}
async function allocate(operation) {
  const { root, date, title } = operation;
  if (!await sameDirectory(root.anchor)) throw new InvalidOperationError("\u5DE5\u4F5C\u533A\u6839\u76EE\u5F55\u5DF2\u66F4\u6539");
  const parents = [];
  for (let current = root.path; !samePath(current, root.anchor.path); current = dirname(current)) {
    parents.unshift(current);
  }
  let rootIdentity = root.anchor;
  for (const parent of parents) {
    if (!await sameDirectory(rootIdentity)) throw new InvalidOperationError("\u5DE5\u4F5C\u533A\u6839\u76EE\u5F55\u5DF2\u66F4\u6539");
    rootIdentity = await ensureDirectory(parent);
  }
  const dateIdentity = await ensureDirectory(join(root.path, date));
  for (let number = 1; ; number++) {
    if (!await sameDirectory(rootIdentity) || !await sameDirectory(dateIdentity)) {
      throw new InvalidOperationError("\u4EFB\u52A1\u76EE\u5F55\u7684\u7236\u76EE\u5F55\u5DF2\u66F4\u6539");
    }
    const candidate = join(dateIdentity.path, topicDirectoryName(title, "Untitled", number === 1 ? "" : "_" + number));
    try {
      await mkdir(candidate, { mode: 448 });
    } catch (error) {
      if (isErrno(error, "EEXIST")) continue;
      throw error;
    }
    return { root: rootIdentity, date: dateIdentity, task: await identify(candidate) };
  }
}
async function rollback(operation, verify) {
  const { directory } = operation;
  if (!directory) return "absent";
  if (!await currentDirectory(directory)) return "retained";
  verify?.(operation.sessionId, directory.task.path, !operation.bound);
  try {
    await rmdir(directory.task.path);
    return "removed";
  } catch (error) {
    if (isErrno(error, "ENOENT")) return "absent";
    if (isErrno(error, "ENOTEMPTY") || isErrno(error, "EEXIST")) return "retained";
    throw error;
  }
}
async function currentDirectory(directory) {
  return await sameDirectory(directory.root) && await sameDirectory(directory.date) && await sameDirectory(directory.task);
}
function createDirectoryOperations() {
  const operations = /* @__PURE__ */ new Map();
  const use = (token, action) => {
    const operation = operations.get(token);
    if (!operation || operation.expires <= Date.now()) {
      return Promise.reject(new InvalidOperationError("\u9996\u53D1\u64CD\u4F5C\u5DF2\u8FC7\u671F\u6216\u65E0\u6548"));
    }
    const result = operation.queue.then(() => {
      if (operation.expires <= Date.now()) throw new InvalidOperationError("\u9996\u53D1\u64CD\u4F5C\u5DF2\u8FC7\u671F\u6216\u65E0\u6548");
      return action(operation);
    });
    operation.queue = result.then(() => {
    }, () => {
    });
    return result;
  };
  return {
    register(token, sessionId, title, root, now = /* @__PURE__ */ new Date()) {
      for (const [key, item] of operations) {
        if (item.expires <= now.getTime()) operations.delete(key);
      }
      if (operations.size >= 256 || operations.has(token)) throw new InvalidOperationError("\u5F85\u5904\u7406\u7684\u9996\u53D1\u64CD\u4F5C\u8FC7\u591A");
      operations.set(token, {
        root,
        title,
        sessionId,
        date: localDateName(now),
        expires: now.getTime() + 3e5,
        queue: Promise.resolve()
      });
    },
    allocate(token) {
      return use(token, async (operation) => {
        if (operation.settled) throw new InvalidOperationError("\u8BE5\u9996\u53D1\u64CD\u4F5C\u5DF2\u7ED3\u675F");
        if (!operation.directory) operation.directory = await allocate(operation);
        if (!await currentDirectory(operation.directory)) throw new InvalidOperationError("\u4EFB\u52A1\u76EE\u5F55\u5DF2\u66F4\u6539");
        operation.expires = Date.now() + 864e5;
        return operation.directory.task.path;
      });
    },
    bind(token, sessionId, bindTitle) {
      return use(token, async (operation) => {
        if (operation.settled || !operation.directory || operation.sessionId !== sessionId) {
          throw new InvalidOperationError("\u6807\u9898\u4E0E\u5F53\u524D\u9996\u53D1\u64CD\u4F5C\u4E0D\u5339\u914D");
        }
        if (!await currentDirectory(operation.directory)) throw new InvalidOperationError("\u4EFB\u52A1\u76EE\u5F55\u5DF2\u66F4\u6539");
        bindTitle(operation.directory.task.path);
        operation.bound = true;
      });
    },
    rollback(token, verify) {
      return use(token, async (operation) => {
        if (operation.settled?.kind === "committed") throw new InvalidOperationError("\u8BE5\u4F1A\u8BDD\u5DF2\u7ECF\u63A5\u6536\u9996\u6761\u6D88\u606F");
        if (operation.settled) return operation.settled.result;
        const result = await rollback(operation, verify);
        operation.settled = { kind: "rolled-back", result };
        operation.expires = Date.now() + 6e4;
        return result;
      });
    },
    commit(token) {
      return use(token, async (operation) => {
        if (!operation.directory || operation.settled?.kind === "rolled-back") {
          throw new InvalidOperationError("\u8BE5\u9996\u53D1\u64CD\u4F5C\u6CA1\u6709\u5DF2\u5206\u914D\u7684\u76EE\u5F55");
        }
        operation.settled = { kind: "committed" };
        operation.expires = Date.now() + 6e4;
      });
    }
  };
}

// src/shared/rpc.ts
var PROJECTLESS_RPC_CHANNEL = "/api";
var PROJECTLESS_RPC_PREFIX = "dsh-codexlike-projectless";
var PROJECTLESS_ENDPOINTS = ["create-directory", "get-root", "remove-directory", "commit-directory", "log-event", "prepare-title", "bind-title", "check-session", "save-root", "runtime-status"];
function projectlessEndpoint(endpoint) {
  return `${PROJECTLESS_RPC_PREFIX}/${endpoint}`;
}

// src/host/diagnostics.ts
import { appendFile, mkdir as mkdir2 } from "node:fs/promises";
import { dirname as dirname2 } from "node:path";
function createDiagnosticLogger(file, enabled, onError = () => {
}) {
  let writes = Promise.resolve();
  let failed = false;
  let sequence = 0;
  const emit = (event, fields = {}) => {
    if (!enabled || failed) return;
    const { rpcId, sessionId, endpoint, code } = fields;
    const line = JSON.stringify({ time: (/* @__PURE__ */ new Date()).toISOString(), sequence: ++sequence, event, rpcId, sessionId, endpoint, code }) + "\n";
    writes = writes.then(async () => {
      if (failed) return;
      await mkdir2(dirname2(file), { recursive: true });
      await appendFile(file, line, { encoding: "utf8", mode: 384 });
    }).catch((error) => {
      failed = true;
      try {
        onError(error);
      } catch {
      }
    });
  };
  return { emit, flush: () => writes };
}

// src/shared/diagnostics.ts
var DIAGNOSTIC_EVENTS = [
  "rpc.started",
  "rpc.finished",
  "rpc.failed",
  "directory.created",
  "directory.removed",
  "directory.retained",
  "session.creation.started",
  "session.created",
  "session.opened",
  "session.creation.failed",
  "session.rollback.failed",
  "title.preparation.started",
  "title.preparation.finished",
  "prompt.accepted",
  "prompt.rejected",
  "prompt.unknown",
  "session.abandoned",
  "diagnostics.enabled",
  "client.failed"
];
var noDiagnostics = () => {
};
function diagnosticPayload(value) {
  if (typeof value !== "object" || value === null) return void 0;
  const payload = value;
  if (!DIAGNOSTIC_EVENTS.includes(payload.event)) return void 0;
  if (typeof payload.fields !== "object" || payload.fields === null) return void 0;
  const input = payload.fields;
  const fields = {};
  for (const key of ["rpcId", "sessionId", "endpoint", "code"]) {
    if (input[key] === void 0) continue;
    if (typeof input[key] !== "string" || input[key].length > 4096) return void 0;
    fields[key] = input[key];
  }
  return { event: payload.event, fields };
}
function diagnosticErrorCode(error) {
  if (typeof error === "object" && error !== null && "code" in error && typeof error.code === "string") {
    return error.code.slice(0, 80);
  }
  return error instanceof Error ? error.name : "UnknownError";
}

// src/host/settings.ts
import { mkdir as mkdir3, readFile, realpath as realpath3, rename, unlink, writeFile } from "node:fs/promises";
import { dirname as dirname3, isAbsolute as isAbsolute3, join as join2 } from "node:path";
import { randomUUID } from "node:crypto";
function createRootSettings(initialRoot, file) {
  let root = initialRoot;
  let ready;
  const load = () => ready ??= readFile(file, "utf8").then((text) => {
    const saved = JSON.parse(text);
    if (typeof saved.root !== "string" || !isAbsolute3(saved.root)) throw new Error("Invalid saved projectless root");
    root = saved.root;
  }).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
  let saving = Promise.resolve();
  return {
    async get() {
      await load();
      return root;
    },
    save(candidate) {
      const operation = saving.then(async () => {
        await load();
        if (!isAbsolute3(candidate)) throw new Error("projectless session root must be an absolute path");
        await mkdir3(candidate, { recursive: true });
        const canonical = await realpath3(candidate);
        const probe = join2(canonical, `.projectless-write-${randomUUID()}`);
        await writeFile(probe, "", { flag: "wx" });
        await unlink(probe);
        await mkdir3(dirname3(file), { recursive: true });
        const temporary = `${file}.${randomUUID()}.tmp`;
        await writeFile(temporary, JSON.stringify({ root: canonical }) + "\n", { flag: "wx", mode: 384 });
        try {
          await rename(temporary, file);
        } finally {
          await unlink(temporary).catch((error) => {
            if (error.code !== "ENOENT") throw error;
          });
        }
        root = canonical;
        return root;
      });
      saving = operation.then(() => {
      }, () => {
      });
      return operation;
    }
  };
}

// src/host/runtime.ts
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join as join3 } from "node:path";

// src/shared/target.json
var target_default = {
  version: "0.3.0-rc.4",
  build: "63fc956a03bd0f5959dc06614651ee8016a6b53e",
  dirty: false,
  asar: "715c9f5238f0a22f374506f3c529efb6f5085119703e8a7acc47e1982f58f80e",
  modules: {
    "dsh-client-file-upload/lib/client.js": "f11ff8420f16e9f0b8ed3749332dccb03fd9c06deb5efb5b3f6abef8352b3638",
    "dsh-api-gateway/lib/client.browser.js": "f4ff736cb9eba31499c95eecdaadb87969b46a5edcff310d9009aa32ef032441",
    "dsh-api-session-controller/lib/client.js": "342d90e4843ff89d91e6fba1d7ad9749f102bb375480667a6197025466230054",
    "dsh-api-workspace-controller/lib/client.js": "1f87227f100f8ac04a773836a012d0d39030caa77639a02570d49141c1e4e51a",
    "dsh-client-connection/lib/index.js": "afb7e16a34fa8fb4f765cf2dbe0775eaabe1cafb62b9f1bbe91a9690b2d57987",
    "dsh-api-gateway/lib/index.js": "9040b94bf15da33ff8a0756e7cd408b269c149657d5ca3a1b1692892a22bf1b0",
    "dsh-client-ui-conversation/lib/client.js": "d1d427a7d8012fca7f5f6757a1ecaa0d3547576217cbbf8903b2f7010591481b",
    "dsh-client-ui-workspace/lib/client.js": "b8a77e44b833d2d5893201fdef8ffb3b210eb227032f72b946c3fd86eb466227",
    "dsh-session-title/lib/index.js": "ce9aa7dbadd91cae0fc8c348d228951f2cf8b768ef724e973db03f8b2f3c8446",
    "dsh-api-session-controller/lib/index.js": "b01d403a8519fe3f1b18fd7f4a1733b345c0465582776f594d8d13b3b0310c28"
  },
  plugin: "3.0.0"
};

// src/shared/runtime.ts
var TARGET_DSH_VERSION = target_default.version;
var TARGET_BUILD = target_default.build;
var RUNTIME_PACKAGE_VERSION = target_default.plugin;
var ADAPTER_ID = `desktop-${target_default.version}-${target_default.build.slice(0, 8)}-runtime-3`;
var TARGET_MODULES = target_default.modules;
var RUNTIME_WRAPPER = Symbol.for("dsh-codexlike-projectless.runtime-wrapper");
var wrapperGeneration = 0;
function originalInstance(value) {
  return value?.[Symbol.for("cordis.original")] ?? value;
}
function wrapRuntimeMethod(target, key, replacement) {
  target = originalInstance(target);
  const descriptor = Object.getOwnPropertyDescriptor(target, key);
  const original = target[key];
  if (typeof original !== "function") throw new Error(`Missing runtime method: ${key}`);
  const installed = function(...args) {
    return replacement(original, this, args);
  };
  Object.defineProperty(installed, RUNTIME_WRAPPER, { value: { target, key, original, installed, generation: ++wrapperGeneration } });
  target[key] = installed;
  if (target[key] !== installed) throw new Error(`Runtime method is not writable: ${key}`);
  return () => {
    if (target[key] !== installed) return;
    if (descriptor) Object.defineProperty(target, key, descriptor);
    else delete target[key];
  };
}

// src/host/runtime.ts
var installations = /* @__PURE__ */ new WeakMap();
function assertTargetManifest(manifest) {
  if (manifest.version !== TARGET_DSH_VERSION || manifest.dshBuildCommit !== TARGET_BUILD || manifest.dshBuildDirty !== false) throw new Error("\u5BBF\u4E3B\u6784\u5EFA\u4E0D\u5728\u652F\u6301\u8303\u56F4\u5185");
}
function assertTargetModule(path, read) {
  if (createHash("sha256").update(read()).digest("hex") !== TARGET_MODULES[path]) throw new Error("\u5BBF\u4E3B\u6A21\u5757\u4E0D\u5339\u914D\u6216\u4ECD\u5B89\u88C5\u65E7\u5F52\u6863\u8865\u4E01\uFF1A" + path);
}
function activateHostRuntime(ctx) {
  const key = originalInstance(ctx.sessionTitle);
  const existing = key && installations.get(key);
  if (existing) return existing;
  const status = { state: "checking", reason: "\u6B63\u5728\u68C0\u67E5\u5BBF\u4E3B\u517C\u5BB9\u6027", adapter: ADAPTER_ID, version: RUNTIME_PACKAGE_VERSION, build: TARGET_BUILD, missingCapabilities: [] };
  const disposers = [];
  let active = true;
  const lifetime = new AbortController();
  try {
    const archive = process.argv.map((arg) => /^(.*?\.asar)(?:[/\\]|$)/i.exec(arg)?.[1]).find(Boolean);
    if (process.platform !== "win32" || process.arch !== "x64" || !archive) throw new Error(`\u4EC5\u652F\u6301\u5DF2\u9A8C\u8BC1\u7684 Windows x64 Desktop ${TARGET_DSH_VERSION} \u6784\u5EFA`);
    const manifest = JSON.parse(readFileSync(join3(archive, "package.json"), "utf8"));
    status.build = manifest.dshBuildCommit ?? "unknown";
    assertTargetManifest(manifest);
    for (const path of Object.keys(TARGET_MODULES)) {
      assertTargetModule(path, () => readFileSync(join3(archive, "dsh/node_modules/@deepseek-ai", path)));
    }
    const service = originalInstance(ctx.sessionTitle);
    for (const key2 of ["onUserMessage", "assertServiceActive", "track", "validateResult"]) {
      if (typeof service[key2] !== "function") throw new Error("\u6807\u9898\u670D\u52A1\u7F3A\u5C11\u5FC5\u8981\u80FD\u529B\uFF1A" + key2);
    }
    const prepared = /* @__PURE__ */ new Map();
    const bound = /* @__PURE__ */ new Map();
    disposers.push(wrapRuntimeMethod(service, "onUserMessage", (original, receiver, args) => {
      const [session, event] = args;
      const item = bound.get(session.id);
      if (!item || event.data.source.kind !== "user") return original.apply(receiver, args);
      bound.delete(session.id);
      if (item.expires < Date.now()) return original.apply(receiver, args);
      return Promise.resolve().then(() => {
        if (!active || !receiver.serviceActive() || receiver.ctx.sessions.get(session.id) !== session) return;
        for (const [type, data] of item.events) session.append(type, { ...data, messageSeqs: [event.seq] });
        session.append("session/title", { title: item.title, messageSeqs: [event.seq], source: item.source });
      });
    }));
    const sweep = setInterval(() => {
      for (const entries of [prepared, bound]) {
        for (const [id, item] of entries) if (item.expires <= Date.now()) entries.delete(id);
      }
    }, 6e4);
    sweep.unref();
    disposers.push(() => clearInterval(sweep));
    const title = {
      async prepareProjectlessTitle(text, route, sessionId, signal, attachmentsOnly) {
        if (!active) throw new Error("Runtime adapter disposed");
        service.assertServiceActive();
        const events = [];
        const messages = [{ seq: 0, text }];
        let result;
        let source = { kind: "fallback" };
        const registration = service.registration;
        if (!attachmentsOnly && registration && !registration.closing) {
          try {
            const deadline = AbortSignal.any([signal, lifetime.signal, service.lifetime.signal, AbortSignal.timeout(5e3)]);
            const generated = await Promise.race([
              service.track(registration.provider.generate({
                session: { id: sessionId, append(type, data) {
                  if (!deadline.aborted) events.push([type, data]);
                } },
                messages,
                route,
                signal: deadline
              }), registration),
              new Promise((_, reject) => deadline.addEventListener("abort", () => reject(deadline.reason), { once: true }))
            ]);
            deadline.throwIfAborted();
            result = service.validateResult(generated, messages);
            source = { kind: "provider", provider: registration.provider.id, ...result.model ? { model: result.model } : {} };
          } catch (error) {
            signal.throwIfAborted();
            service.lifetime.signal.throwIfAborted();
            events.length = 0;
            service.ctx.logger.warn("projectless title provider failed; using native fallback");
          }
        }
        signal.throwIfAborted();
        if (!active) throw new Error("Runtime adapter disposed");
        const { fallbackSessionTitle } = await import("@deepseek-ai/dsh-session-title");
        const textTitle = result?.title ?? (fallbackSessionTitle(text, service.config.fallbackMaxWords, service.config.fallbackMaxBytes) || "Untitled");
        const token = crypto.randomUUID();
        for (const [key2, item] of prepared) if (item.expires < Date.now()) prepared.delete(key2);
        if (prepared.size >= 64) throw new Error("Too many pending projectless titles");
        prepared.set(token, { sessionId, title: textTitle, source, events, expires: Date.now() + 3e5 });
        return { token, title: textTitle, sessionId, source: source.kind };
      },
      bindProjectlessTitle(sessionId, token) {
        if (active && bound.get(sessionId)?.token === token) return;
        const item = prepared.get(token);
        if (!active || !item || item.sessionId !== sessionId || item.expires < Date.now()) throw new Error("Prepared title expired or belongs to another Session");
        if (!service.ctx.sessions.get(sessionId)) throw new Error("Final Session does not exist");
        prepared.delete(token);
        for (const [id, entry] of bound) if (entry.expires < Date.now()) bound.delete(id);
        if (bound.size >= 64) throw new Error("Too many pending projectless titles");
        bound.set(sessionId, { ...item, token });
      }
    };
    ctx.effect(() => () => {
      active = false;
      lifetime.abort();
      prepared.clear();
      bound.clear();
      for (const dispose of disposers.reverse()) dispose();
      installations.delete(key);
    });
    status.state = "ready";
    status.reason = "\u5BBF\u4E3B\u8FD0\u884C\u65F6\u9002\u914D\u5DF2\u5C31\u7EEA";
    const runtime = { status, title };
    installations.set(key, runtime);
    return runtime;
  } catch (error) {
    active = false;
    for (const dispose of disposers.reverse()) dispose();
    status.state = "unsupported";
    status.reason = error instanceof Error ? error.message : String(error);
    status.missingCapabilities = [status.reason];
    return { status };
  }
}

// src/index.ts
var name = "dsh-codexlike-projectless";
var inject = ["connection", "sessionTitle", "sessions", "sessionQuery"];
function createProjectlessRuntime(diagnostics = noDiagnostics, enabled = false) {
  return { operations: createDirectoryOperations(), preparingTitles: 0, diagnostics, diagnosticsEnabled: enabled };
}
function pathPayload(payload) {
  if (typeof payload !== "object" || payload === null) return void 0;
  const path = payload.path;
  return typeof path === "string" ? path : void 0;
}
function badRequest(message) {
  return {
    ok: false,
    error: {
      code: "bad-request",
      message,
      details: { issues: [] }
    }
  };
}
function internalError(message, code = "internal") {
  return {
    ok: false,
    error: {
      code,
      message,
      details: {}
    }
  };
}
async function dispatchProjectlessEndpoint(root, endpoint, payload, runtime = createProjectlessRuntime(), signal = AbortSignal.timeout(6e4)) {
  try {
    if (endpoint === "runtime-status") return { ok: true, value: runtime.status ?? { state: "unsupported", reason: "\u8FD0\u884C\u65F6\u9002\u914D\u672A\u5B89\u88C5" } };
    if (endpoint === "get-root") {
      const configured = await runtime.settings?.get() ?? root;
      return { ok: true, value: { root: await resolveProjectlessRoot(configured), diagnosticsEnabled: runtime.diagnosticsEnabled, nativeReady: runtime.status?.state === "ready" } };
    }
    if (runtime.status?.state !== "ready" || runtime.nativeTitle === void 0) {
      return internalError("\u65E0\u9879\u76EE\u8FD0\u884C\u65F6\u9002\u914D\u5C1A\u672A\u5C31\u7EEA", "projectless/not-ready");
    }
    signal.throwIfAborted();
    const input = typeof payload === "object" && payload !== null ? payload : {};
    if (endpoint === "save-root") {
      const candidate = pathPayload(payload);
      if (candidate === void 0 || candidate.length > 32768) return badRequest("save-root requires a valid path");
      if (runtime.settings === void 0) return internalError("Root settings are unavailable");
      return { ok: true, value: { root: await runtime.settings.save(candidate) } };
    }
    if (endpoint === "prepare-title") {
      if (!isOperationId(input.sessionId)) return badRequest("Invalid final Session identity");
      if (typeof input.text !== "string" || input.text.length > 1e6) return badRequest("Invalid title input");
      const route = input.route;
      if (!route || typeof route.provider !== "string" || !route.provider || route.provider.length > 256 || typeof route.model !== "string" || !route.model || route.model.length > 256) return badRequest("A selected native model is required");
      if (runtime.preparingTitles >= 8) return internalError("\u5F85\u751F\u6210\u7684\u4E3B\u9898\u8FC7\u591A", "projectless/busy");
      runtime.preparingTitles++;
      try {
        const started = /* @__PURE__ */ new Date();
        const captured = await captureDirectoryRoot(await runtime.settings?.get() ?? root);
        const title = await runtime.nativeTitle.prepareProjectlessTitle(input.text, {
          provider: route.provider,
          model: route.model
        }, input.sessionId, signal, input.attachmentsOnly === true);
        signal.throwIfAborted();
        runtime.operations.register(title.token, input.sessionId, title.title, captured, started);
        return { ok: true, value: title };
      } finally {
        runtime.preparingTitles--;
      }
    }
    if (endpoint === "log-event") {
      const record = diagnosticPayload(payload);
      if (record === void 0) return badRequest("log-event requires a supported event and metadata fields");
      const { sessionId, code } = record.fields;
      runtime.diagnostics(record.event, {
        ...isOperationId(sessionId) ? { sessionId } : {},
        ...typeof code === "string" && /^[\w/-]{1,80}$/.test(code) ? { code } : {}
      });
      return { ok: true, value: { accepted: runtime.diagnosticsEnabled } };
    }
    const { token } = input;
    if (!isOperationId(token)) return badRequest("Invalid first-send token");
    if (endpoint === "create-directory") {
      const path = await runtime.operations.allocate(token);
      runtime.diagnostics("directory.created");
      return { ok: true, value: { path } };
    }
    if (endpoint === "bind-title" || endpoint === "check-session") {
      const { sessionId } = input;
      if (!isOperationId(sessionId)) return badRequest("Invalid final Session identity");
      const bridge = runtime.nativeTitle;
      await runtime.operations.bind(token, sessionId, (path) => {
        runtime.verifyBlank?.(sessionId, path);
        if (endpoint === "bind-title") bridge.bindProjectlessTitle(sessionId, token);
      });
      return { ok: true, value: { bound: true } };
    }
    if (endpoint === "commit-directory") {
      await runtime.operations.commit(token);
      return { ok: true, value: { committed: true } };
    }
    const result = await runtime.operations.rollback(token, runtime.verifyBlank);
    runtime.diagnostics(result === "retained" ? "directory.retained" : "directory.removed");
    return { ok: true, value: { result } };
  } catch (reason) {
    if (reason instanceof InvalidOperationError) return internalError(reason.message, "projectless/invalid-operation");
    if (signal.aborted) return internalError("\u9996\u53D1\u64CD\u4F5C\u5DF2\u7ECF\u53D6\u6D88", "projectless/aborted");
    runtime.diagnostics("rpc.failed", { endpoint, code: diagnosticErrorCode(reason) });
    return internalError(endpoint === "save-root" ? "\u65E0\u6CD5\u9A8C\u8BC1\u6216\u4FDD\u5B58\u5DE5\u4F5C\u533A\u6839\u76EE\u5F55" : "\u65E0\u6CD5\u5B8C\u6210\u65E0\u9879\u76EE\u4F1A\u8BDD\u64CD\u4F5C");
  }
}
function isOperationId(value) {
  return typeof value === "string" && /^[a-zA-Z0-9-]{1,100}$/.test(value);
}
var BodyTooLargeError = class extends Error {
};
async function readLimitedJson(request, limit, signal) {
  const length = request.headers.get("content-length");
  if (length !== null && Number(length) > limit) throw new BodyTooLargeError();
  if (!request.body) throw new Error("Missing JSON body");
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  const cancel = () => {
    void reader.cancel().catch(() => {
    });
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    for (; ; ) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new BodyTooLargeError();
      chunks.push(value);
    }
    signal.throwIfAborted();
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks, size)));
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}
function envelope(rpcId, result) {
  return Response.json({ type: "server-response", rpcId, result });
}
function createProjectlessFetch(root, endpoint, runtime = createProjectlessRuntime()) {
  const method = projectlessEndpoint(endpoint);
  return async (request) => {
    if (request.method !== "POST") return new Response("method not allowed", { status: 405 });
    if (request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase() !== "application/json") {
      return new Response("content type must be application/json", { status: 415 });
    }
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(6e4)]);
    let body;
    try {
      body = await readLimitedJson(request, endpoint === "prepare-title" ? 8 * 1024 * 1024 : 64 * 1024, signal);
    } catch (error) {
      if (error instanceof BodyTooLargeError) return new Response("request body too large", { status: 413 });
      return new Response("body is not JSON", { status: 400 });
    }
    const message = body;
    if (typeof message !== "object" || message === null || message.type !== "client-request" || !isOperationId(message.rpcId)) {
      return new Response("invalid client-request envelope", { status: 400 });
    }
    if (message.method !== method) {
      return envelope(message.rpcId, badRequest("Method does not match endpoint"));
    }
    const fields = { rpcId: message.rpcId, endpoint };
    if (endpoint !== "log-event") runtime.diagnostics("rpc.started", fields);
    const result = await dispatchProjectlessEndpoint(root, endpoint, message.payload, runtime, signal);
    if (endpoint !== "log-event") {
      runtime.diagnostics(result.ok ? "rpc.finished" : "rpc.failed", {
        ...fields,
        ...result.ok ? {} : { code: result.error.code }
      });
    }
    return envelope(message.rpcId, result);
  };
}
function apply(ctx, config = {}) {
  const root = config.root ?? join4(homedir(), "Documents", "DSH");
  const logger = createDiagnosticLogger(join4(root, ".dsh-codexlike-projectless.log"), config.debug === true, (error) => {
    console.warn(`${name}: diagnostic logging disabled (${diagnosticErrorCode(error)})`);
  });
  const runtime = createProjectlessRuntime(logger.emit, config.debug === true);
  runtime.settings = createRootSettings(root, join4(process.env.DSH_HOME ?? join4(homedir(), ".dsh"), "storages", "dsh-codexlike-projectless-settings.json"));
  const adapter = activateHostRuntime(ctx);
  runtime.status = adapter.status;
  if (adapter.title) {
    runtime.nativeTitle = adapter.title;
    const host = ctx;
    runtime.verifyBlank = (id, path, allowMissing) => {
      const session = host.sessions.get(id);
      if (!session && allowMissing) return;
      if (!session || session.id !== id || session.header.cwd !== path || !host.sessionQuery.getListMetadata(session).blank) {
        throw new InvalidOperationError("\u4F1A\u8BDD\u8EAB\u4EFD\u3001\u76EE\u5F55\u6216\u7A7A\u767D\u72B6\u6001\u65E0\u6CD5\u786E\u8BA4");
      }
    };
  }
  logger.emit("diagnostics.enabled");
  ctx.effect(() => () => logger.flush(), "dsh-codexlike-projectless: flush diagnostics");
  for (const endpoint of PROJECTLESS_ENDPOINTS) {
    const path = `${PROJECTLESS_RPC_CHANNEL}/${projectlessEndpoint(endpoint)}`;
    ctx.effect(() => ctx.connection.fetch.register({
      path,
      methods: ["POST"],
      requestBody: "streaming",
      fetch: createProjectlessFetch(root, endpoint, runtime)
    }), `dsh-codexlike-projectless: ${path}`);
  }
}
export {
  apply,
  createProjectlessFetch,
  createProjectlessRuntime,
  dispatchProjectlessEndpoint,
  inject,
  name
};
//# sourceMappingURL=index.js.map
