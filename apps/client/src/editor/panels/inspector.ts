import {
  type AnyProps,
  BEHAVIOURS,
  type ElementData,
  ELEMENTS,
  type Fields,
  type FieldValue,
  type LevelData,
  paletteFor,
} from "@skate2die/sim";
import { h, humanize } from "../../dom.ts";
import type { Editor } from "../editor.ts";
import { ElementItem } from "../items/element-item.ts";
import type { Item } from "../items/item.ts";
import { PointItem } from "../items/point-item.ts";
import { changeElement, newBehaviour, withTerrain } from "../level-edit.ts";
import { setSectionColour } from "../terrain-edit.ts";
import { ColourControl, type Control, controlFor, NumberControl, TextControl } from "./controls.ts";

type Binding = { control: Control; read: (level: LevelData) => FieldValue };

/** Properties of the selection, or of the level when nothing is selected. Built from the fields the classes declare. */
export class Inspector {
  readonly #editor: Editor;
  readonly #root: HTMLElement;
  #bindings: Binding[] = [];
  #shown = "";

  constructor(editor: Editor, root: HTMLElement) {
    this.#editor = editor;
    this.#root = root;
    root.addEventListener("change", () => editor.endGesture());
    editor.onChange(() => this.#update());
    this.#update();
  }

  /** Rebuilds only when other fields are needed, so that typing keeps its focus. */
  #update(): void {
    const { selection, data } = this.#editor;
    const layout = this.#layoutKey(selection, data);
    if (layout !== this.#shown) {
      this.#shown = layout;
      this.#bindings = [];
      this.#root.replaceChildren(...this.#build(selection));
    }
    for (const { control, read } of this.#bindings) control.sync(read(data));
  }

  #layoutKey(selection: Item | null, level: LevelData): string {
    if (!(selection instanceof ElementItem)) return selection?.key ?? "level";
    const { type, behaviours } = selection.data(level);
    return [selection.key, type, ...behaviours.map((behaviour) => behaviour.type)].join(" ");
  }

  #build(selection: Item | null): HTMLElement[] {
    if (selection === null) return this.#buildLevel();
    if (selection instanceof ElementItem) return this.#buildElement(selection);
    if (selection instanceof PointItem) {
      return [
        this.#section(
          "Ground point",
          this.#positionRow("x", selection),
          this.#positionRow("y", selection),
          this.#colourRow(selection),
        ),
        this.#actions(selection),
      ];
    }
    return [this.#section("Start", this.#positionRow("x", selection), this.#positionRow("y", selection)), this.#actions(selection)];
  }

  #colourRow(item: PointItem): HTMLElement {
    const control = new ColourControl(paletteFor(this.#editor.data.theme), (colour) => {
      const { data } = this.#editor;
      return this.#editor.edit(withTerrain(data, setSectionColour(data.terrain, item.ref.section, colour)), `colour:${item.ref.section}`);
    });
    return this.#row("Colour", control, (level) => level.terrain[item.ref.section]?.colour ?? 0);
  }

  #buildLevel(): HTMLElement[] {
    const setText = (key: "name" | "id") =>
      new TextControl((value) => this.#editor.edit({ ...this.#editor.data, [key]: value }, `level:${key}`));
    return [
      this.#section(
        "Level",
        this.#row("Name", setText("name"), (level) => level.name),
        this.#row("File", setText("id"), (level) => level.id, ".json"),
      ),
      h("p", { className: "note" }, "Change File to save a copy under another name. Select something to see its properties."),
    ];
  }

  #buildElement(item: ElementItem): HTMLElement[] {
    const { type, behaviours } = item.data(this.#editor.data);
    const { label, fields } = ELEMENTS.get(type);
    const change = (update: (element: ElementData) => ElementData, mergeKey?: string) =>
      this.#editor.edit(changeElement(this.#editor.data, item.id, update), mergeKey);

    const props = this.#fieldRows(
      fields,
      (level) => item.data(level).props,
      (name, value) => change((e) => ({ ...e, props: { ...e.props, [name]: value } }), `prop:${item.id}:${name}`),
    );
    const attached = behaviours.map((behaviour, i) => {
      const behaviourClass = BEHAVIOURS.get(behaviour.type);
      const rows = this.#fieldRows(
        behaviourClass.fields,
        (level) => item.data(level).behaviours[i]!.props,
        (name, value) =>
          change((element) => {
            const current = element.behaviours[i]!;
            const updated = { ...current, props: { ...current.props, [name]: value } };
            return { ...element, behaviours: element.behaviours.with(i, updated) };
          }, `behaviour:${item.id}:${i}:${name}`),
      );
      const detach = h("button", { title: "Detach", ariaLabel: `Detach ${behaviourClass.label}` }, "×");
      detach.onclick = () => change((element) => ({ ...element, behaviours: element.behaviours.toSpliced(i, 1) }));
      return h("div", { className: "behaviour" }, h("header", {}, behaviourClass.label, detach), ...rows);
    });

    return [
      this.#section(label, this.#positionRow("x", item), this.#positionRow("y", item), ...props),
      this.#section("Behaviours", ...attached, this.#attachMenu(change)),
      this.#actions(item),
    ];
  }

  #attachMenu(change: (update: (element: ElementData) => ElementData) => boolean): HTMLElement {
    const options = BEHAVIOURS.all.map(({ type, label }) => h("option", { value: type }, label));
    const menu = h("select", { ariaLabel: "Attach behaviour" }, h("option", { value: "" }, "Attach behaviour…"), ...options);
    menu.onchange = () => {
      const { value } = menu;
      menu.value = "";
      if (value) change((element) => ({ ...element, behaviours: [...element.behaviours, newBehaviour(value)] }));
    };
    return menu;
  }

  #fieldRows(
    fields: Fields,
    read: (level: LevelData) => AnyProps,
    write: (name: string, value: FieldValue) => boolean,
  ): HTMLElement[] {
    return Object.entries(fields).map(([name, field]) =>
      this.#row(
        humanize(name),
        controlFor(field, (value) => write(name, value)),
        (level) => read(level)[name]!,
        field.kind === "number" ? field.unit : "",
      ),
    );
  }

  #positionRow(axis: "x" | "y", item: Item): HTMLElement {
    const control = new NumberControl({ step: this.#editor.grid.size }, (value) => {
      const { data } = this.#editor;
      return this.#editor.edit(item.moveTo(data, { ...item.position(data), [axis]: value }), `place:${item.key}:${axis}`);
    });
    return this.#row(axis.toUpperCase(), control, (level) => item.position(level)[axis], "m");
  }

  #row(label: string, control: Control, read: Binding["read"], unit = ""): HTMLElement {
    this.#bindings.push({ control, read });
    return h("label", { className: "row" }, h("span", {}, label), control.node, h("small", {}, unit));
  }

  #section(title: string, ...children: HTMLElement[]): HTMLElement {
    return h("section", {}, h("h2", {}, title), ...children);
  }

  #actions(item: Item): HTMLElement {
    const buttons: HTMLElement[] = [];
    if (item.duplicate) buttons.push(h("button", { onclick: () => this.#editor.duplicateSelection() }, "Duplicate"));
    if (item.remove) buttons.push(h("button", { className: "danger", onclick: () => this.#editor.removeSelection() }, "Delete"));
    return h("div", { className: "actions" }, ...buttons);
  }
}
