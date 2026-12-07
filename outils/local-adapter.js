/* ---------- Stockage local (IndexedDB) exposé avec la même interface que l'artefact ---------- */
(function () {
  "use strict";
  const STORES = ["montres", "restaurations", "depenses", "encaissements", "taux", "photos", "identifications", "mesures", "academie", "lots", "blobs"];
  let dbp = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open("horologium", 5);
      r.onupgradeneeded = (ev) => {
        const d = r.result;
        for (const s of STORES) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s);
        // Premier lancement : taux de départ décidé par Léo le 1er décembre 2026.
        if (ev.oldVersion === 0) r.transaction.objectStore("taux").put({ montant_centimes: 1232, devise: "EUR", base: "brut", applicable_depuis: "2026-12-01", motif: "Taux de départ (horloger débutant)", calcul: "1 868 € brut mensuel ÷ 151,67 h = 12,32 €/h", source: "Onisep, fiche métier horloger, grille des minima (page 2026) ; équivaut au SMIC mensuel brut depuis le 1er juin 2026", cree_le: "2026-12-01T14:45:00Z" }, "taux-depart-2026-12-01");
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error("Base locale bloquée par un autre onglet."));
    });
    return dbp;
  }
  function run(store, mode, fn) {
    return open().then((d) => new Promise((res, rej) => {
      const t = d.transaction(store, mode);
      const out = fn(t.objectStore(store));
      t.oncomplete = () => res(out && "result" in out ? out.result : undefined);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error("Écriture interrompue (espace plein ?)"));
    }));
  }
  async function readAll(store) {
    const d = await open();
    return new Promise((res, rej) => {
      const t = d.transaction(store, "readonly"), s = t.objectStore(store);
      const k = s.getAllKeys(), v = s.getAll();
      t.oncomplete = () => res(k.result.map((key, i) => [key, v.result[i]]));
      t.onerror = () => rej(t.error);
    });
  }
  const cache = {}, loading = {}, listeners = {};
  function load(c) {
    if (cache[c]) return Promise.resolve();
    if (!loading[c]) loading[c] = readAll(c).then((rows) => { cache[c] = new Map(rows); });
    return loading[c];
  }
  function snapshot(c) {
    const docs = [...cache[c].entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([id, v]) => ({ id, exists: true, data: () => v, metadata: { fromCache: false, hasPendingWrites: false } }));
    return { docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: { fromCache: false, hasPendingWrites: false } };
  }
  function emit(c) { (listeners[c] || []).forEach((fn) => { try { fn(snapshot(c)); } catch (e) { console.error(e); } }); }
  function merge(a, b) {
    const out = { ...a };
    for (const [k, v] of Object.entries(b)) {
      if (v && typeof v === "object" && !Array.isArray(v) && out[k] && typeof out[k] === "object" && !Array.isArray(out[k])) out[k] = merge(out[k], v);
      else out[k] = v;
    }
    return out;
  }
  const wrapErr = (e) => ({ code: e && e.name === "QuotaExceededError" ? "quota_exceeded" : "unavailable", message: (e && e.message) || "Erreur de stockage local" });
  const db = {
    collection(c) {
      if (!STORES.includes(c)) throw new TypeError("Collection inconnue : " + c);
      return {
        path: c,
        doc(id) {
          return {
            id, path: c + "/" + id,
            async set(data) {
              await load(c);
              const v = JSON.parse(JSON.stringify(data));
              try { await run(c, "readwrite", (s) => s.put(v, id)); } catch (e) { throw wrapErr(e); }
              cache[c].set(id, v); emit(c);
            },
            async update(patch) {
              await load(c);
              const cur = cache[c].get(id);
              if (!cur) throw { code: "invalid_argument", message: "Document introuvable" };
              const v = merge(cur, JSON.parse(JSON.stringify(patch)));
              try { await run(c, "readwrite", (s) => s.put(v, id)); } catch (e) { throw wrapErr(e); }
              cache[c].set(id, v); emit(c);
            },
            async delete() { await load(c); await run(c, "readwrite", (s) => s.delete(id)); cache[c].delete(id); emit(c); }
          };
        },
        onSnapshot(next, error) {
          (listeners[c] = listeners[c] || []).push(next);
          load(c).then(() => next(snapshot(c)), (e) => error && error(wrapErr(e)));
          return () => { listeners[c] = (listeners[c] || []).filter((f) => f !== next); };
        }
      };
    }
  };
  const blobUrls = new Map();
  const assets = {
    async upload(blob, opts) {
      const id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()).replace(/-/g, "");
      const type = (opts && opts.type) || blob.type || "application/octet-stream";
      const b = blob.type === type ? blob : new Blob([blob], { type });
      try { await run("blobs", "readwrite", (s) => s.put(b, id)); } catch (e) { throw wrapErr(e); }
      const url = URL.createObjectURL(b); blobUrls.set(id, url);
      return { id, url, sizeBytes: b.size, contentType: type };
    },
    async get(id) { return run("blobs", "readonly", (s) => s.get(id)); },
    async remove(id) {
      try { await run("blobs", "readwrite", (s) => s.delete(id)); } catch (e) { throw wrapErr(e); }
      const url = blobUrls.get(id); if (url) URL.revokeObjectURL(url); blobUrls.delete(id);
    }
  };
  const downloads = {
    async save({ filename, data }) {
      const blob = data instanceof Blob ? data : new Blob([data], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      return { status: "saved" };
    }
  };
  const PIXEL = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
  const pendingBlob = new Set();
  window.blobUrl = function (id) {
    if (!id) return PIXEL;
    if (blobUrls.has(id)) return blobUrls.get(id) || PIXEL;
    if (!pendingBlob.has(id)) {
      pendingBlob.add(id);
      assets.get(id).then((b) => { blobUrls.set(id, b ? URL.createObjectURL(b) : null); if (typeof scheduleRender === "function") scheduleRender(); }, () => blobUrls.set(id, null));
    }
    return PIXEL;
  };
  window.blobMissing = (id) => blobUrls.has(id) && !blobUrls.get(id);
  window.localStore = {
    STORES, readAll, open, assets,
    async replaceAll(donnees, fichiers) {
      const d = await open();
      await new Promise((res, rej) => {
        const t = d.transaction(STORES, "readwrite");
        for (const s of STORES) t.objectStore(s).clear();
        for (const s of STORES) if (s !== "blobs" && Array.isArray(donnees[s])) for (const row of donnees[s]) { const { id, ...v } = row; if (id) t.objectStore(s).put(v, id); }
        for (const [id, blob] of fichiers) t.objectStore("blobs").put(blob, id);
        t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error("Import interrompu"));
      });
    }
  };
  window.claude = { use: async (name) => (name === "db" ? db : name === "assets" ? assets : name === "downloads" ? downloads : null) };
})();
