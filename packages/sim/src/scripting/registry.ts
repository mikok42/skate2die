import type { AnyProps } from "./fields.ts";
import type { ScriptClass } from "./script.ts";

/** Script classes by the type id that level files use. */
export class Registry<C extends ScriptClass> {
  readonly #classes: ReadonlyMap<string, C>;

  constructor(classes: readonly C[]) {
    this.#classes = new Map(classes.map((scriptClass) => [scriptClass.type, scriptClass]));
    if (this.#classes.size !== classes.length) throw new Error("Two script classes share the same type id");
  }

  get all(): readonly C[] {
    return [...this.#classes.values()];
  }

  find(type: string): C | undefined {
    return this.#classes.get(type);
  }

  get(type: string): C {
    const scriptClass = this.find(type);
    if (!scriptClass) throw new Error(`Unknown type "${type}"`);
    return scriptClass;
  }

  /** Frozen, so a script that keeps state outside the world state fails loudly. */
  create(type: string, props: AnyProps): InstanceType<C> {
    const instance = new (this.get(type))(Object.freeze({ ...props }) as never);
    return Object.freeze(instance) as InstanceType<C>;
  }
}
