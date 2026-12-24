import { type LevelData, parseLevel } from "@skate2die/sim";
import { LEVELS_ENDPOINT, type LevelSummary } from "./endpoint.ts";

/** Reads and writes level files through the dev server. */
export class LevelStore {
  list(): Promise<LevelSummary[]> {
    return request<LevelSummary[]>("");
  }

  async load(id: string): Promise<LevelData> {
    return parseLevel(await request<unknown>(`/${id}`));
  }

  async save(level: LevelData): Promise<void> {
    await request(`/${level.id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(level),
    });
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(LEVELS_ENDPOINT + path, init);
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? response.statusText);
  return body;
}
