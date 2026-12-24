import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { createSeedState } from "./seed.js";

export class AtomicJsonStore {
  constructor(filePath, { debounceMs = 150 } = {}) {
    this.filePath = path.resolve(filePath);
    this.debounceMs = debounceMs;
    this.state = null;
    this._timer = null;
    this._dirty = false;
    this._writeChain = Promise.resolve();
  }

  init() {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });

    if (fs.existsSync(this.filePath)) {
      const raw = fs.readFileSync(this.filePath, "utf8");
      this.state = JSON.parse(raw);
    } else {
      this.state = createSeedState();
      this._writeSyncAtomic(this.state);
    }
    return this.state;
  }

  getState() {
    if (!this.state) {
      throw new Error("Store not initialized. Call init() first.");
    }
    return this.state;
  }

  markDirty() {
    this._dirty = true;
    if (this._timer) {
      return;
    }
    this._timer = setTimeout(() => {
      this._timer = null;
      this.flush().catch((err) => {
        console.error("[runetown-api] Failed to persist state:", err);
      });
    }, this.debounceMs);
    if (typeof this._timer.unref === "function") {
      this._timer.unref();
    }
  }

  async flush() {
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
    if (!this._dirty) {
      return this._writeChain;
    }
    this._dirty = false;
    const snapshot = JSON.stringify(this.state, null, 2);

    this._writeChain = this._writeChain.then(async () => {
      const dir = path.dirname(this.filePath);
      await fsp.mkdir(dir, { recursive: true });
      const tmpFile = `${this.filePath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
      await fsp.writeFile(tmpFile, snapshot, "utf8");
      await fsp.rename(tmpFile, this.filePath);
    });

    return this._writeChain;
  }

  _writeSyncAtomic(data) {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpFile = `${this.filePath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tmpFile, this.filePath);
  }
}
