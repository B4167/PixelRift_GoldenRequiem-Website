'use strict';
// URL registry shared by legacy scripts. All default files are safe project assets.
const RiftAssets = (() => {
  const local = window.RIFT_LOCAL_ASSETS || {};
  const embedded = window.RIFT_BUNDLE_ASSETS || {};
  const entries = RIFT_ASSETS.entries;
  function url(id) {
    if (!entries[id]) throw new Error('Unknown asset ID: ' + id);
    // A stale local registry must never replace a released fighter sprite.
    const entry = entries[id];
    const value = embedded[id] ?? (entry.meta?.combined ? entry.file : local[id] ?? entry.file);
    if (!value) return null;
    return new URL(value, document.baseURI).href;
  }
  function group(name) {
    const result = {};
    for (const [id, entry] of Object.entries(entries)) {
      if (entry.group === name) result[entry.key] = { ...(entry.meta || {}), src: url(id) };
    }
    return result;
  }
  return { url, group, entries, local: Object.keys(local), embedded: Object.keys(embedded).length > 0 };
})();
