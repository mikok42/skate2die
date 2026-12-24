/** Values a level file can store for a property. */
export type FieldValue = number | boolean | string;

type NumberOptions = { min: number; max: number; step?: number; unit?: string };

export class NumberField {
  readonly kind = "number";
  readonly default: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly unit: string;

  constructor(initial: number, { min, max, step = 0.1, unit = "" }: NumberOptions) {
    this.default = initial;
    this.min = min;
    this.max = max;
    this.step = step;
    this.unit = unit;
  }

  problemWith(value: unknown): string | null {
    if (typeof value !== "number" || !Number.isFinite(value)) return "must be a number";
    if (value < this.min || value > this.max) return `must be between ${this.min} and ${this.max}`;
    return null;
  }
}

export class ToggleField {
  readonly kind = "toggle";
  readonly default: boolean;

  constructor(initial: boolean) {
    this.default = initial;
  }

  problemWith(value: unknown): string | null {
    return typeof value === "boolean" ? null : "must be true or false";
  }
}

export class ChoiceField<T extends string = string> {
  readonly kind = "choice";
  readonly default: T;
  readonly options: readonly T[];

  constructor(initial: T, options: readonly T[]) {
    this.default = initial;
    this.options = options;
  }

  problemWith(value: unknown): string | null {
    return this.options.some((option) => option === value) ? null : `must be one of: ${this.options.join(", ")}`;
  }
}

export type Field = NumberField | ToggleField | ChoiceField;

/** The editable properties of an element or behaviour. The level validator and the editor both read this. */
export type Fields = { readonly [name: string]: Field };

type ValueOf<F extends Field> = F extends ChoiceField<infer T> ? T : F["default"];

export type Props<F extends Fields> = { readonly [K in keyof F]: ValueOf<F[K]> };

export type AnyProps = Record<string, FieldValue>;

export function number(initial: number, options: NumberOptions): NumberField {
  return new NumberField(initial, options);
}

export function toggle(initial: boolean): ToggleField {
  return new ToggleField(initial);
}

export function choice<const T extends string>(initial: NoInfer<T>, options: readonly T[]): ChoiceField<T> {
  return new ChoiceField<T>(initial, options);
}

export function defaultsOf(fields: Fields): AnyProps {
  return Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, field.default]));
}
