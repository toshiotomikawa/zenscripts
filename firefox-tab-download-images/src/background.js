"use strict";

browser.runtime.onInstalled.addListener(() => {
  browser.menus.create({ id: "download-images", title: "Download &Images", contexts: ["tab"] });
});

browser.menus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "download-images") return;
  // Right-clicking a selected tab acts on the whole selection, like Firefox's own tab items.
  await downloadAll(tab.highlighted
    ? await browser.tabs.query({ windowId: tab.windowId, highlighted: true })
    : [tab]);
});

// The shortcut acts on the selected tabs of the current window (the current tab alone when none are selected).
browser.commands.onCommand.addListener(async (command) => {
  if (command === "download-images") await downloadAll(await browser.tabs.query({ currentWindow: true, highlighted: true }));
});

async function downloadAll(tabs) {
  const images = (await Promise.all(tabs.map(inspect))).filter(Boolean);
  // One at a time, with names unique within the batch: parallel downloads of one name collide.
  const taken = new Set();
  for (const image of images) await save(image, unique(image.name, taken));
}

// What to save from a tab, or null when it isn't showing an image.
async function inspect(tab) {
  let url = tab.url || "";
  try {
    if (/^data:/i.test(url)) {
      const type = /^data:(image\/[\w.+-]+)/i.exec(url)?.[1].toLowerCase();
      return type ? { tab, type, name: fileName("", type), blob: await (await fetch(url)).blob() } : null;
    }
    if (!/^(https?|blob):/i.test(url)) return null;
    // An unloaded tab can't run scripts; load it in place so it keeps its own container or private cookies.
    if (tab.discarded) {
      await browser.tabs.reload(tab.id);
      tab = await loaded(tab.id);
      if (!tab) return null;
      url = tab.url || "";
      if (!/^(https?|blob):/i.test(url)) return null;
    }
    const blob = /^blob:/i.test(url);
    const [{ result }] = await browser.scripting.executeScript({ target: { tabId: tab.id }, func: readPage, args: [blob] });
    if (!result) return null;
    return {
      tab,
      type: result.type,
      name: fileName(blob ? "" : url, result.type),
      blob: blob ? new Blob([result.bytes], { type: result.type }) : null,
    };
  } catch {
    return null;
  }
}

// Runs in the tab. A blob: address only exists inside its page, so its bytes are read there.
function readPage(wantBytes) {
  const type = document.contentType.toLowerCase();
  if (!type.startsWith("image/")) return null;
  if (!wantBytes) return { type };
  return fetch(location.href).then((r) => r.arrayBuffer()).then((bytes) => ({ type, bytes }));
}

// The reloaded tab (its address may have changed), or null if it doesn't finish loading in 20 seconds.
async function loaded(tabId) {
  for (let i = 0; i < 100; i++) {
    await new Promise((r) => setTimeout(r, 200));
    const tab = await browser.tabs.get(tabId);
    if (!tab.discarded && tab.status === "complete") return tab;
  }
  return null;
}

async function save({ tab, blob }, filename) {
  const url = blob ? URL.createObjectURL(blob) : tab.url;
  const options = { url, filename, saveAs: false, conflictAction: "uniquify" };
  if (tab.incognito) options.incognito = true;
  else if (!blob && tab.cookieStoreId) options.cookieStoreId = tab.cookieStoreId;
  try {
    const id = await browser.downloads.download(options);
    if (blob) await revokeWhenDone(id, url);
  } catch (error) {
    if (blob) URL.revokeObjectURL(url);
    console.error(`Download Tab Images: ${tab.url.slice(0, 200)}: ${error.message}`);
  }
}

// Object URLs of downloads still in progress, freed when each one ends.
const objectUrls = new Map();
browser.downloads.onChanged.addListener((delta) => {
  if (delta.state && delta.state.current !== "in_progress") revoke(delta.id);
});

async function revokeWhenDone(id, url) {
  objectUrls.set(id, url);
  // A small download can end before it is registered here.
  const [item] = await browser.downloads.search({ id });
  if (!item || item.state !== "in_progress") revoke(id);
}

function revoke(id) {
  if (!objectUrls.has(id)) return;
  URL.revokeObjectURL(objectUrls.get(id));
  objectUrls.delete(id);
}

const IMAGE_EXTENSION = /\.(avif|bmp|gif|heic|heif|ico|jfif|jpe?g|jxl|png|svg|tiff?|webp)$/i;
const EXTENSIONS = {
  "image/jpeg": "jpg", "image/pjpeg": "jpg", "image/svg+xml": "svg", "image/x-png": "png",
  "image/x-icon": "ico", "image/vnd.microsoft.icon": "ico",
};
const RESERVED = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])$/i;

// A safe Windows file name: the address's last part, with an image extension that matches the type.
function fileName(url, type) {
  let name = "";
  if (/^https?:/i.test(url)) {
    const segment = new URL(url).pathname.split("/").pop();
    try {
      name = decodeURIComponent(segment);
    } catch {
      name = segment;
    }
  }
  name = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_");
  const known = IMAGE_EXTENSION.exec(name);
  const extension = known ? known[0].toLowerCase() : "." + (EXTENSIONS[type] || type.slice(6).replace(/^x-/, "").match(/^[a-z0-9]+/)?.[0] || "img");
  let stem = (known ? name.slice(0, known.index) : name).slice(0, 120).replace(/^[.\s]+|[.\s]+$/g, "") || "image";
  if (RESERVED.test(stem.split(".")[0].trim())) stem = "_" + stem;
  return stem + extension;
}

function unique(name, taken) {
  const dot = name.lastIndexOf(".");
  let candidate = name;
  for (let n = 1; taken.has(candidate.toLowerCase()); n++) candidate = `${name.slice(0, dot)} (${n})${name.slice(dot)}`;
  taken.add(candidate.toLowerCase());
  return candidate;
}
