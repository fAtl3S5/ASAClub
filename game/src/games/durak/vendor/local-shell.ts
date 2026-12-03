// Browser-only replacements for the upstream arena lifecycle and generic array helpers.
// No persistence, networking, currencies, or user profile operations.
export class LocalPlay {
  [key: string]: any;
  constructor(config: Record<string, unknown>) { Object.assign(this, config); }
  start() {}
  update() {}
  isFinished() { return this.finished; }
  events = { clear: () => { this.history = []; } };
  history: { type: string; data: any }[] = [];
  addEvent(type: string, data?: any) {
    this.history.push({ type, data });
    if (this.history.length > 100) this.history.shift();
  }
}

export class LocalAction {
  [key: string]: any;
  constructor(config: Record<string, unknown>) { Object.assign(this, config); }
  validatePlayer() { return this.play.hands[this.player.pos]?.player === this.player; }
  setError(message: string) { this.error = message; return false; }
}

export const ArrayHelper = {
  random<T>(items: T[]): T { return items[Math.floor(Math.random() * items.length)]; },
  shuffle<T>(items: T[]) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
  },
};
