/** Undo and redo over immutable values. */
export class History<T> {
  #past: T[] = [];
  #present: T;
  #future: T[] = [];
  #mergeKey: string | null = null;

  constructor(initial: T) {
    this.#present = initial;
  }

  get present(): T {
    return this.#present;
  }

  get canUndo(): boolean {
    return this.#past.length > 0;
  }

  get canRedo(): boolean {
    return this.#future.length > 0;
  }

  /** Changes in a row with the same `mergeKey`, such as the steps of one drag, undo together. */
  push(next: T, mergeKey: string | null = null): void {
    if (mergeKey === null || mergeKey !== this.#mergeKey) this.#past.push(this.#present);
    this.#present = next;
    this.#future = [];
    this.#mergeKey = mergeKey;
  }

  /** Ends the current run of merged changes. */
  seal(): void {
    this.#mergeKey = null;
  }

  undo(): void {
    this.seal();
    if (!this.canUndo) return;
    this.#future.push(this.#present);
    this.#present = this.#past.pop()!;
  }

  redo(): void {
    this.seal();
    if (!this.canRedo) return;
    this.#past.push(this.#present);
    this.#present = this.#future.pop()!;
  }
}
