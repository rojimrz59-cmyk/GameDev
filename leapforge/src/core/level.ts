/**
 * Level data model.
 *
 * A level is a grid of tiles plus point entities. Every entity sits on an empty tile, so the whole
 * level serialises to plain ASCII rows, which keeps saved files readable and diffable:
 *
 *   .  empty      #  solid      =  one-way platform      ^  spike
 *   S  spawn      G  goal       o  coin                  e  enemy
 *
 * Coordinates: x grows right, y grows down, one unit = one tile.
 */

export const EMPTY = 0;
export const SOLID = 1;
export const ONEWAY = 2;
export const SPIKE = 3;
export type TileId = 0 | 1 | 2 | 3;

export type EntityType = 'spawn' | 'goal' | 'coin' | 'enemy';
export const ENTITY_TYPES: readonly EntityType[] = ['spawn', 'goal', 'coin', 'enemy'];

export interface Entity {
  type: EntityType;
  x: number;
  y: number;
}

export interface Level {
  width: number;
  height: number;
  tiles: Uint8Array;
  entities: Entity[];
}

export const MIN_W = 16;
export const MAX_W = 1000;
export const MIN_H = 10;
export const MAX_H = 80;

const TILE_CHARS = ['.', '#', '=', '^'] as const;
const ENTITY_CHARS: Record<EntityType, string> = { spawn: 'S', goal: 'G', coin: 'o', enemy: 'e' };
const CHAR_ENTITY: Record<string, EntityType> = { S: 'spawn', G: 'goal', o: 'coin', e: 'enemy' };

export function createLevel(width: number, height: number): Level {
  return { width, height, tiles: new Uint8Array(width * height), entities: [] };
}

export function inBounds(level: Level, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < level.width && y < level.height;
}

/** Raw tile read; anything outside the grid reads as EMPTY. */
export function getTile(level: Level, x: number, y: number): TileId {
  if (!inBounds(level, x, y)) return EMPTY;
  return level.tiles[y * level.width + x] as TileId;
}

/** Physics view of the grid: the left and right borders are walls, the sky and the pit are open. */
export function isSolidAt(level: Level, x: number, y: number): boolean {
  if (x < 0 || x >= level.width) return true;
  if (y < 0 || y >= level.height) return false;
  return level.tiles[y * level.width + x] === SOLID;
}

export function setTile(level: Level, x: number, y: number, t: TileId): boolean {
  if (!inBounds(level, x, y)) return false;
  const i = y * level.width + x;
  let changed = false;
  if (level.tiles[i] !== t) {
    level.tiles[i] = t;
    changed = true;
  }
  if (t !== EMPTY && removeEntityAt(level, x, y)) changed = true;
  return changed;
}

/** Clears both the tile and any entity in a cell. */
export function eraseAt(level: Level, x: number, y: number): boolean {
  const a = setTile(level, x, y, EMPTY);
  const b = removeEntityAt(level, x, y);
  return a || b;
}

export function entityAt(level: Level, x: number, y: number): Entity | undefined {
  return level.entities.find((e) => e.x === x && e.y === y);
}

export function removeEntityAt(level: Level, x: number, y: number): boolean {
  const n = level.entities.length;
  level.entities = level.entities.filter((e) => e.x !== x || e.y !== y);
  return level.entities.length !== n;
}

/** Places an entity, clearing the tile under it. Spawn and goal are unique: placing one moves it. */
export function placeEntity(level: Level, type: EntityType, x: number, y: number): boolean {
  if (!inBounds(level, x, y)) return false;
  const existing = entityAt(level, x, y);
  if (existing && existing.type === type) return false;
  if (type === 'spawn' || type === 'goal') level.entities = level.entities.filter((e) => e.type !== type);
  removeEntityAt(level, x, y);
  level.tiles[y * level.width + x] = EMPTY;
  level.entities.push({ type, x, y });
  return true;
}

export function findEntity(level: Level, type: EntityType): Entity | undefined {
  return level.entities.find((e) => e.type === type);
}

export function cloneLevel(level: Level): Level {
  return {
    width: level.width,
    height: level.height,
    tiles: level.tiles.slice(),
    entities: level.entities.map((e) => ({ ...e })),
  };
}

/** Resizes keeping the bottom-left corner fixed, since ground lives at the bottom. */
export function resizeLevel(level: Level, width: number, height: number): Level {
  width = clampInt(width, MIN_W, MAX_W);
  height = clampInt(height, MIN_H, MAX_H);
  const out = createLevel(width, height);
  const dy = height - level.height;
  for (let y = 0; y < level.height; y++) {
    const ny = y + dy;
    if (ny < 0 || ny >= height) continue;
    for (let x = 0; x < Math.min(width, level.width); x++) out.tiles[ny * width + x] = level.tiles[y * level.width + x];
  }
  for (const e of level.entities) {
    const ny = e.y + dy;
    if (e.x < width && ny >= 0 && ny < height) out.entities.push({ type: e.type, x: e.x, y: ny });
  }
  return out;
}

export function levelToRows(level: Level): string[] {
  const rows: string[][] = [];
  for (let y = 0; y < level.height; y++) {
    const row: string[] = [];
    for (let x = 0; x < level.width; x++) row.push(TILE_CHARS[level.tiles[y * level.width + x]] ?? '.');
    rows.push(row);
  }
  for (const e of level.entities) rows[e.y][e.x] = ENTITY_CHARS[e.type];
  return rows.map((r) => r.join(''));
}

/** Parses ASCII rows. Unknown characters become empty; ragged rows are padded. Throws on unusable input. */
export function rowsToLevel(rows: readonly string[]): Level {
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('Level has no rows');
  if (rows.some((r) => typeof r !== 'string')) throw new Error('Level rows must be strings');
  const height = rows.length;
  const width = Math.max(...rows.map((r) => r.length));
  if (width < MIN_W || width > MAX_W || height < MIN_H || height > MAX_H) {
    throw new Error(`Level size ${width}×${height} is outside ${MIN_W}–${MAX_W} × ${MIN_H}–${MAX_H}`);
  }
  const level = createLevel(width, height);
  let spawn = false;
  let goal = false;
  for (let y = 0; y < height; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const t = TILE_CHARS.indexOf(ch as (typeof TILE_CHARS)[number]);
      if (t > 0) level.tiles[y * width + x] = t;
      const et = CHAR_ENTITY[ch];
      if (!et) continue;
      if (et === 'spawn') { if (spawn) continue; spawn = true; }
      if (et === 'goal') { if (goal) continue; goal = true; }
      level.entities.push({ type: et, x, y });
    }
  }
  return level;
}

/** 4-bit neighbour mask for auto-tiling: 1 = up, 2 = right, 4 = down, 8 = left share the same tile. */
export function neighbourMask(level: Level, x: number, y: number, t: TileId): number {
  const same = (nx: number, ny: number): boolean => {
    if (nx < 0 || nx >= level.width) return t === SOLID;
    if (ny >= level.height) return t === SOLID;
    if (ny < 0) return false;
    return level.tiles[ny * level.width + nx] === t;
  };
  return (same(x, y - 1) ? 1 : 0) | (same(x + 1, y) ? 2 : 0) | (same(x, y + 1) ? 4 : 0) | (same(x - 1, y) ? 8 : 0);
}

/** Spikes point up unless they hang from a ceiling with nothing beneath. */
export function spikePointsDown(level: Level, x: number, y: number): boolean {
  return !isSolidAt(level, x, y + 1) && getTile(level, x, y + 1) !== ONEWAY && isSolidAt(level, x, y - 1) && y > 0;
}

export function countEntities(level: Level, type: EntityType): number {
  let n = 0;
  for (const e of level.entities) if (e.type === type) n++;
  return n;
}

function clampInt(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, Math.round(Number.isFinite(v) ? v : lo)));
}
