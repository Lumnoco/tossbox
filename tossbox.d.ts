export interface XYZ { x: number; y: number; z: number }
export interface Quaternion extends XYZ { w: number }

export interface Toss {
  /** The middle of the box. */
  position: XYZ;
  rotation?: Quaternion;
  velocity?: XYZ;
  /** Radians a second around each axis of the yard. */
  spin?: XYZ;
  /** Half its width, height, and depth. */
  half: XYZ;
  /** What it lands on, measured from its middle: the outer points of its real shape. Without them, the corners of the box. See `outline()`. */
  points?: readonly XYZ[];
  /** How much speed it keeps when it hits something, 0 to 1. */
  bounce?: number;
  friction?: number;
  airDrag?: number;
  spinDrag?: number;
}

export interface Thing {
  readonly position: XYZ;
  readonly rotation: Quaternion;
  readonly velocity: XYZ;
  readonly spin: XYZ;
  /** It has stopped, and costs nothing until the walls move. */
  readonly resting: boolean;
}

export interface Walls { left?: number; right?: number; back?: number; front?: number }

export interface Yard {
  /** Where the walls stand: left and right on x, back and front on z. Leave one out for no wall there. Wakes everything. */
  walls(at?: Walls): void;
  /** Throws something. Read its `position` and `rotation` after each `step()`. */
  toss(toss: Toss): Thing;
  remove(thing: Thing): void;
  /** Moves everything on by `dt` seconds. */
  step(dt: number): void;
  /** Where it will be, every `every` seconds (0.05) from now until it rests, or for `seconds` (6). Moves nothing. */
  lookAhead(thing: Thing, options?: { seconds?: number; every?: number }): Moment[];
}

export interface Moment { time: number; position: XYZ; speed: number }

/** A yard with a floor at y = 0. */
export function createYard(options?: { gravity?: number }): Yard;

/** The outermost few of many points, such as all of a model's: enough to land on. Give the result to `toss()` as `points`. */
export function outline(points: readonly XYZ[], most?: number): XYZ[];
