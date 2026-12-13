// Geri al / ileri al. Durumlar JSON metni olarak saklanır (küçük, güvenli).
export class History {
  constructor(limit = 120) { this.limit = limit; this.stack = []; this.index = -1; this.lastKey = null; this.lastTime = 0; }
  reset(state) { this.stack = [JSON.stringify(state)]; this.index = 0; this.lastKey = null; }
  // key verilirse ve aynı anahtar kısa süre içinde gelirse önceki kayıtla birleşir (kaydırıcı sürükleme).
  push(state, key = null, now = Date.now()) {
    const s = JSON.stringify(state);
    if (s === this.stack[this.index]) return false;
    // yalnız "son değişiklik" zamanı farklıysa yeni adım sayma (aynı işlem iki kez kaydedilince tek geri al yetsin)
    if (this.index >= 0 && sameState(s, this.stack[this.index])) { this.stack[this.index] = s; return false; }
    if (key && key === this.lastKey && now - this.lastTime < 1200 && this.index > 0) {
      this.stack[this.index] = s;
    } else {
      this.stack = this.stack.slice(0, this.index + 1);
      this.stack.push(s);
      if (this.stack.length > this.limit) this.stack.shift();
      this.index = this.stack.length - 1;
    }
    this.lastKey = key; this.lastTime = now;
    return true;
  }
  get canUndo() { return this.index > 0; }
  get canRedo() { return this.index < this.stack.length - 1; }
  undo() { if (!this.canUndo) return null; this.index--; this.lastKey = null; return JSON.parse(this.stack[this.index]); }
  redo() { if (!this.canRedo) return null; this.index++; this.lastKey = null; return JSON.parse(this.stack[this.index]); }
}
const bare = t => t.replace(/"updatedAt":\d+/g, '"updatedAt":0');
function sameState(a, b) { return typeof b === 'string' && a.length === b.length && bare(a) === bare(b); }
