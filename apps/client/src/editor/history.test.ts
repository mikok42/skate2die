import { describe, expect, it } from "vitest";
import { History } from "./history.ts";

describe("history", () => {
  it("undoes and redoes", () => {
    const history = new History(1);
    history.push(2);
    history.push(3);
    history.undo();
    expect(history.present).toBe(2);
    history.undo();
    history.undo();
    expect(history.present).toBe(1);
    history.redo();
    expect(history.present).toBe(2);
    history.push(9);
    expect(history.canRedo).toBe(false);
  });

  it("undoes merged changes together, until sealed", () => {
    const history = new History(0);
    history.push(1, "drag");
    history.push(2, "drag");
    history.seal();
    history.push(3, "drag");
    history.undo();
    expect(history.present).toBe(2);
    history.undo();
    expect(history.present).toBe(0);
  });
});
