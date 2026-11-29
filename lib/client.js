/**
 * dsh-filepath-drop v2.2.1 — renderer client.
 *
 * 把 DSH 默认的「图片/文件 = 上传附件」替换为「插入本地路径文本」。
 * 粘贴的位图（截图）会先保存到插件目录，再插入保存后的路径。
 * 设置通过 localStorage 持久化，设置面板注册到 DSH 的 settings.section。
 */
window.__ModuleLoader__.load({
  id: "dsh-filepath-drop",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;

    var VERSION = "2.2.1";
    var NS = "dsh-filepath-drop";
    var SETTINGS_KEY = "dsh-filepath-drop:settings:v2";
    var DEFAULT_SETTINGS = { pasteBitmap: true, dragImage: true, otherFiles: true, expiry: "never", excludeFormats: "" };
    var EXPIRY_OPTIONS = [
      ["never", "永不过期"], ["2y", "2年"], ["1y", "1年"], ["6mo", "6个月"],
      ["4mo", "4个月"], ["3mo", "3个月"], ["2mo", "2个月"], ["1mo", "1个月"],
      ["20d", "20天"], ["15d", "15天"], ["10d", "10天"], ["7d", "7天"],
      ["5d", "5天"], ["3d", "3天"], ["2d", "2天"], ["1d", "1天"], ["12h", "12小时"]
    ];
    var SAVE_URL = "/plugins/filepath-drop/save-image";
    var FOLDER_URL = "/plugins/filepath-drop/open-folder";
    var VERSION_URL = "/plugins/filepath-drop/version";
    var CLEANUP_URL = "/plugins/filepath-drop/cleanup";
    var COMPOSER_SELECTOR = "[data-composer-input], [role=\"textbox\"], [data-composer-card] textarea";

    var settings = readSettings();
    var listeners = [];

    // 仅保留 . 和英文字母；每个格式以 . 开头，其余符号忽略
    function normalizeExcludeFormats(raw) {
      var cleaned = String(raw == null ? "" : raw).replace(/[^.A-Za-z0-9]/g, "").toLowerCase();
      var parts = cleaned.split(".");
      var out = [], seen = {};
      for (var i = 0; i < parts.length; i++) {
        var seg = parts[i];
        if (!seg || seen[seg]) continue;
        seen[seg] = 1;
        out.push("." + seg);
      }
      return out.join(",");
    }
    function isExcluded(file) {
      var list = getSettings().excludeFormats || "";
      if (!list) return false;
      var name = "";
      try { name = String(file.name || "").toLowerCase(); } catch (e) {}
      var m = /\.([a-z0-9]+)$/.exec(name);
      if (!m) return false;
      var ext = "." + m[1];
      var parts = String(list).split(",");
      for (var i = 0; i < parts.length; i++) if (parts[i] === ext) return true;
      return false;
    }

    function readSettings() {
      var out = { pasteBitmap: true, dragImage: true, otherFiles: true, expiry: "never", excludeFormats: "" };
      try {
        var raw = localStorage.getItem(SETTINGS_KEY);
        if (!raw) return out;
        var p = JSON.parse(raw);
        if (!p || typeof p !== "object") return out;
        out.pasteBitmap = typeof p.pasteBitmap === "boolean" ? p.pasteBitmap : true;
        out.dragImage = typeof p.dragImage === "boolean" ? p.dragImage : true;
        out.otherFiles = typeof p.otherFiles === "boolean" ? p.otherFiles : true;
        out.expiry = typeof p.expiry === "string" && EXPIRY_OPTIONS.some(function (o) { return o[0] === p.expiry; }) ? p.expiry : "never";
        out.excludeFormats = normalizeExcludeFormats(p.excludeFormats);
      } catch (e) {}
      return out;
    }
    function writeSettings() {
      try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {}
      for (var i = 0; i < listeners.length; i++) {
        try { listeners[i](); } catch (e) {}
      }
    }
    function getSettings() { return settings; }
    function updateSettings(patch) {
      var p = patch || {};
      settings = {
        pasteBitmap: typeof p.pasteBitmap === "boolean" ? p.pasteBitmap : settings.pasteBitmap,
        dragImage: typeof p.dragImage === "boolean" ? p.dragImage : settings.dragImage,
        otherFiles: typeof p.otherFiles === "boolean" ? p.otherFiles : settings.otherFiles,
        expiry: typeof p.expiry === "string" && EXPIRY_OPTIONS.some(function (o) { return o[0] === p.expiry; }) ? p.expiry : settings.expiry,
        excludeFormats: typeof p.excludeFormats === "string" ? normalizeExcludeFormats(p.excludeFormats) : settings.excludeFormats
      };
      writeSettings();
      return settings;
    }
    function subscribe(fn) {
      if (typeof fn !== "function") return function () {};
      listeners.push(fn);
      return function () {
        var i = listeners.indexOf(fn);
        if (i >= 0) listeners.splice(i, 1);
      };
    }

    function hostPathOf(file) {
      try {
        var api = window.__DSH_HOST_PATHS__;
        if (api && typeof api.pathFor === "function") {
          var p = api.pathFor(file);
          if (typeof p === "string" && p.length > 0) return p;
        }
      } catch (e) {}
      try { if (typeof file.path === "string" && file.path.length > 0) return file.path; } catch (e) {}
      return null;
    }
    function isImageFile(file) {
      try {
        if (typeof file.type === "string" && file.type.indexOf("image/") === 0) return true;
        var n = (file.name || "").toLowerCase();
        return /\.(png|jpe?g|gif|webp|bmp|svg|avif|ico|tiff?)$/.test(n);
      } catch (e) { return false; }
    }
    function isComposer(el) {
      if (!el) return false;
      if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) return true;
      try {
        return !!(el.getAttribute && (el.getAttribute("contenteditable") === "true" || el.getAttribute("role") === "textbox"));
      } catch (e) { return false; }
    }
    function activeComposer() {
      var a = document.activeElement;
      if (isComposer(a)) return a;
      return document.querySelector(COMPOSER_SELECTOR);
    }
    function insertAtCursor(text) {
      var el = activeComposer();
      if (!el) return false;
      try { el.focus(); } catch (e) {}
      var ok = false;
      try { ok = document.execCommand("insertText", false, text); } catch (e) {}
      if (ok) return true;
      if (!(el instanceof HTMLTextAreaElement) && !(el instanceof HTMLInputElement)) {
        try {
          var sel = window.getSelection();
          if (sel && sel.rangeCount > 0) {
            var range = sel.getRangeAt(0);
            range.deleteContents();
            var node = document.createTextNode(text);
            range.insertNode(node);
            range.setStartAfter(node);
            range.setEndAfter(node);
            sel.removeAllRanges();
            sel.addRange(range);
            el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
            return true;
          }
        } catch (e) {}
        return false;
      }
      var proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      var desc = Object.getOwnPropertyDescriptor(proto, "value");
      var setter = desc && desc.set;
      if (!setter) return false;
      var s = typeof el.selectionStart === "number" ? el.selectionStart : el.value.length;
      var en = typeof el.selectionEnd === "number" ? el.selectionEnd : el.value.length;
      setter.call(el, el.value.slice(0, s) + text + el.value.slice(en));
      var caret = s + text.length;
      try { el.setSelectionRange(caret, caret); } catch (e) {}
      el.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    }

    /** 点击输入框内图片附件的移除按钮，把已经附上的图片删掉。 */
    function clearComposerImages() {
      var removed = 0;
      var scopes = document.querySelectorAll("[data-composer-card]");
      var nodes = scopes.length > 0 ? scopes : [document];
      for (var s = 0; s < nodes.length; s++) {
        var buttons = nodes[s].querySelectorAll("button");
        for (var i = 0; i < buttons.length; i++) {
          var btn = buttons[i];
          var parent = btn.parentElement;
          if (!parent || !parent.querySelector("img")) continue;
          var label = btn.getAttribute("aria-label") || "";
          var cls = typeof btn.className === "string" ? btn.className : "";
          if (!/remove|删除|移除|清除|close/i.test(label + " " + cls)) continue;
          try { btn.click(); removed++; } catch (e) {}
        }
      }
      return removed;
    }
    var clearTimer = null;
    function scheduleClear() {
      if (clearTimer !== null) return;
      clearTimer = setTimeout(function () {
        clearTimer = null;
        try {
          if (settings.pasteBitmap || settings.dragImage) clearComposerImages();
        } catch (e) {}
      }, 250);
    }

    // 在聊天框插入路径后，顺便按当前过期设置清理粘贴位图目录
    function requestCleanup() {
      try {
        fetch(CLEANUP_URL, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ expiry: getSettings().expiry || "never" })
        }).catch(function () {});
      } catch (e) {}
    }

    async function saveBitmap(file) {
      var name = (file.name && file.name.length > 0) ? file.name : "pasted.png";
      var type = (file.type && file.type.length > 0) ? file.type : "image/png";
      var url = SAVE_URL + "?name=" + encodeURIComponent(name) + "&type=" + encodeURIComponent(type);
      var res = await fetch(url, { method: "POST", body: await file.arrayBuffer() });
      var data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || ("HTTP " + res.status));
      return data.path;
    }

    async function insertFiles(files, mode) {
      var cfg = getSettings();
      var paths = [];
      var pendingBitmaps = [];
      for (var i = 0; i < files.length; i++) {
        var f = files[i];
        if (isExcluded(f)) continue;
        var real = hostPathOf(f);
        if (real) { paths.push(real); continue; }
        if (isImageFile(f) && mode === "paste" && cfg.pasteBitmap) { pendingBitmaps.push(f); continue; }
        if (isImageFile(f) && mode === "drop" && cfg.dragImage) { pendingBitmaps.push(f); continue; }
      }
      for (var j = 0; j < pendingBitmaps.length; j++) {
        try { paths.push(await saveBitmap(pendingBitmaps[j])); } catch (e) {}
      }
      if (paths.length > 0) {
        clearComposerImages();
        insertAtCursor(paths.join("\n") + " ");
        requestCleanup();
      }
      return paths.length;
    }

    function looksLikeFileDrag(e) {
      var t = e && e.dataTransfer;
      if (!t) return false;
      var types = [];
      try { types = Array.from(t.types || []); } catch (err) {}
      return types.indexOf("Files") >= 0 || types.length === 0;
    }
    var lastDrop = 0;
    function onOver(e) {
      if (!looksLikeFileDrag(e)) return;
      e.preventDefault();
      if (e.dataTransfer) { try { e.dataTransfer.dropEffect = "copy"; } catch (err) {} }
    }
    function onEnter(e) { if (looksLikeFileDrag(e)) e.preventDefault(); }
    function onDrop(e) {
      var now = Date.now();
      if (now - lastDrop < 300) return;
      lastDrop = now;
      if (!looksLikeFileDrag(e)) return;
      var cfg = getSettings();
      var allFiles = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
      var files = allFiles.filter(function (f) { return !isExcluded(f); });
      var excluded = allFiles.filter(isExcluded);
      if (files.length === 0) return; // 全部为排除格式，不接管，交给 DSH 默认处理
      var anyImage = files.some(isImageFile);
      if (anyImage && !cfg.dragImage) return;
      if (!anyImage && !cfg.otherFiles) return;
      e.preventDefault();
      try { void insertFiles(files, "drop"); } catch (err) {}
      try {
        // 排除格式的文件放回 dataTransfer，让 DSH 默认流程处理（上传）
        var passThrough = excluded.length > 0 ? new DataTransfer() : null;
        if (passThrough) { for (var k = 0; k < excluded.length; k++) passThrough.items.add(excluded[k]); }
        Object.defineProperty(e, "dataTransfer", {
          configurable: true,
          value: passThrough || { types: ["Files"], files: [], items: [], dropEffect: "copy", effectAllowed: "copy" }
        });
      } catch (err) {
        try { Object.defineProperty(e, "dataTransfer", { configurable: true, value: { types: ["Files"], files: [], items: [], dropEffect: "copy", effectAllowed: "copy" } }); } catch (e2) {}
      }
    }
    function onPaste(e) {
      var cfg = getSettings();
      var dt = e.clipboardData;
      if (!dt) return;
      var fromList = Array.from(dt.files || []);
      var fromItems = Array.from(dt.items || []).filter(function (it) { return it.kind === "file"; })
        .map(function (it) { try { return it.getAsFile(); } catch (er) { return null; } })
        .filter(function (f) { return !!f; });
      var rawFiles = fromList.length > 0 ? fromList : fromItems;
      var files = rawFiles.filter(function (f) { return !isExcluded(f); });
      if (files.length === 0) return; // 全部为排除格式，不接管，交给 DSH 默认处理
      var images = files.filter(isImageFile);
      var others = files.filter(function (f) { return !isImageFile(f); });
      var takeImages = images.length > 0 && cfg.pasteBitmap;
      var takeOthers = others.length > 0 && cfg.otherFiles;
      if (!takeImages && !takeOthers) return;
      e.preventDefault();
      try { e.stopImmediatePropagation(); } catch (err) {}
      var chosen = [];
      if (takeImages) chosen = chosen.concat(images);
      if (takeOthers) chosen = chosen.concat(others);
      void insertFiles(chosen, "paste");
    }

    var installed = false;
    function install() {
      if (installed) return;
      installed = true;
      document.addEventListener("dragenter", onEnter, true);
      document.addEventListener("dragover", onOver, true);
      document.addEventListener("drop", onDrop, true);
      // window 捕获阶段：抢在 dsh-files-native 的 document 捕获 paste 拦截之前，
      // 否则粘贴的位图会被它当成附件上传，本插件永远收不到事件。
      window.addEventListener("paste", onPaste, true);
      window.addEventListener("storage", function (ev) {
        if (ev && ev.key === SETTINGS_KEY) { settings = readSettings(); writeSettings(); }
      });
      setTimeout(scheduleClear, 600);
      try {
        var obs = new MutationObserver(scheduleClear);
        obs.observe(document.body, { childList: true, subtree: true });
      } catch (e) {}
    }

    function SettingsSection() {
      var React = require("react");
      var h = React.createElement;
      var useState = React.useState;
      var useEffect = React.useEffect;
      var st = useState({ cfg: getSettings(), msg: "", ver: VERSION });
      var cur = st[0];
      var setCur = st[1];
      useEffect(function () {
        return subscribe(function () { setCur(Object.assign({}, getSettings())); });
      }, []);
      useEffect(function () {
        fetch(VERSION_URL).then(function (r) { return r.json(); }).then(function (j) {
          if (j && j.version) setCur(function (c) { return Object.assign({}, c, { ver: j.version }); });
        }).catch(function () {});
      }, []);
      function toggle(key, val) {
        var patch = {};
        patch[key] = val;
        updateSettings(patch);
        setCur(Object.assign({}, getSettings()));
      }
      function openFolder() {
        fetch(FOLDER_URL, { method: "POST" }).then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.text();
        }).then(function (txt) {
          var ok = true, msg = "已打开文件夹";
          try {
            var j = JSON.parse(txt);
            if (j && j.ok === false) { ok = false; msg = j.error || "打开失败"; }
          } catch (e) { /* 空响应或无 JSON 体时，视为已触发打开 */ }
          setCur(function (c) { return Object.assign({}, c, { msg: ok ? msg : msg }); });
        }).catch(function (e) {
          setCur(function (c) { return Object.assign({}, c, { msg: "打开失败: " + (e && e.message ? e.message : String(e)) }); });
        });
      }
      function setExpiry(val) {
        updateSettings({ expiry: val });
        setCur(Object.assign({}, getSettings()));
      }
      function setExcludeFormats(val) {
        updateSettings({ excludeFormats: val });
        setCur(Object.assign({}, getSettings()));
      }
      var rowStyle = { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--dsw-alias-border-l2, #ddd)" };
      var descStyle = { fontSize: 12, opacity: 0.7, marginTop: 2 };
      function row(key, label, desc) {
        return h("div", { style: rowStyle, key: key },
          h("div", null,
            h("div", null, label),
            h("div", { style: descStyle }, desc)
          ),
          h("input", {
            type: "checkbox",
            checked: cur.cfg[key] === true,
            onChange: function (ev) { toggle(key, ev.target.checked === true); }
          })
        );
      }
      return h("div", { style: { maxWidth: 640 } },
        h("h3", null, "附件引用（路径代替附件） v" + cur.ver),
        h("div", { style: descStyle }, "版本 " + cur.ver + " · 拖入或粘贴文件时，在光标处插入路径文本，不上传附件"),
        h("div", { style: { marginTop: 12 } },
          row("pasteBitmap", "接管粘贴的位图", "截图粘贴会保存到插件目录并插入该路径；关闭后恢复 DSH 默认的图片粘贴"),
          row("dragImage", "接管拖入的图片", "拖入的图片文件会插入路径；关闭后恢复 DSH 默认的图片上传"),
          row("otherFiles", "接管其他文件", "拖入或粘贴的其他文件会插入路径；关闭后恢复 DSH 默认上传"),
          h("div", { style: rowStyle, key: "expiry" },
            h("div", null,
              h("div", null, "粘贴的位图 文件过期清理"),
              h("div", { style: descStyle }, "超过时限的位图文件会在插入路径后自动删除；默认永不过期。")
            ),
            h("select", {
              value: cur.cfg.expiry || "never",
              onChange: function (ev) { setExpiry(ev.target.value); },
              style: { padding: "4px 8px", cursor: "pointer" }
            }, EXPIRY_OPTIONS.map(function (o) {
              return h("option", { key: o[0], value: o[0] }, o[1]);
            }))
          ),
          h("div", { style: rowStyle, key: "excludeFormats" },
            h("div", null,
              h("div", null, "排除接管的格式"),
              h("div", { style: descStyle }, "这些格式不接管，交给 DSH 默认处理。每个格式以 . 开头，用英文逗号分隔；字母和数字保留，其它符号会被忽略。例：.pdf,.docx,.7z")
            ),
            h("input", {
              type: "text",
              value: cur.cfg.excludeFormats || "",
              onChange: function (ev) { setExcludeFormats(ev.target.value); },
              placeholder: ".pdf,.docx",
              style: { padding: "4px 8px", width: 200 }
            })
          )
        ),
        h("button", {
          type: "button",
          onClick: openFolder,
          style: { marginTop: 14, padding: "6px 14px", cursor: "pointer" }
        }, "打开 粘贴的位图 文件夹"),
        cur.msg ? h("div", { style: { marginTop: 8, fontSize: 13 } }, cur.msg) : null
      );
    }

    function apply(ctx) {
      install();
      try {
        if (ctx && ctx.slots && typeof ctx.slots.inject === "function") {
          ctx.slots.inject("settings.section", function () {
            return ctx.slots.register({
              name: "settings.section",
              id: NS,
              order: 70,
              label: function () { return "附件引用"; },
              inject: function () { return {}; }
            }, SettingsSection);
          });
        }
      } catch (e) {}
      try {
        if (ctx && ctx.locale && typeof ctx.locale.register === "function") {
          ctx.locale.register(NS, {
            zh: { settingsNav: "附件引用" },
            en: { settingsNav: "Path Ref" }
          });
        }
      } catch (e) {}
    }

    exports.apply = apply;
    exports.name = "dsh-filepath-drop";
    exports.inject = ["slots", "locale"];
    exports.__internals = { VERSION: VERSION, DEFAULT_SETTINGS: DEFAULT_SETTINGS, getSettings: getSettings, updateSettings: updateSettings, clearComposerImages: clearComposerImages, isImageFile: isImageFile };
    return module.exports;
  }
});
