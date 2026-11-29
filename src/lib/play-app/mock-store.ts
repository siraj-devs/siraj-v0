import type { CreateGameResponse, GameSnapshot } from "@/types/game-snapshot";

/** In-memory state for the dev-only mock play app (lost on server restart). */
type MockGame = {
  response: CreateGameResponse;
  bodyHash: string;
  snapshot: GameSnapshot;
  createdAt: number;
  /** Set once the fake results were sent; host-link then answers 404. */
  finishedAt: number | null;
};

type MockStore = {
  byIdempotencyKey: Map<string, MockGame>;
  byGameId: Map<string, MockGame>;
};

const globalForMock = globalThis as typeof globalThis & {
  __mockPlayStore?: MockStore;
};

export function mockPlayStore(): MockStore {
  globalForMock.__mockPlayStore ??= {
    byIdempotencyKey: new Map(),
    byGameId: new Map(),
  };
  return globalForMock.__mockPlayStore;
}
