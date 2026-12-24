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
  /** How much speed it keeps when it hits something, 0 to 1. */
  bounce?: number;
  friction?: number;
  airDrag?: number;
  spinDrag?: number;
}

export interface Box {
  readonly position: XYZ;
  readonly rotation: Quaternion;
  readonly velocity: XYZ;
  readonly spin: XYZ;
  readonly half: XYZ;
  /** It has stopped, and costs nothing until the walls move. */
  readonly resting: boolean;
}

export interface Walls { left?: number; right?: number; back?: number; front?: number }

export interface Yard {
  readonly boxes: ReadonlySet<Box>;
  /** Where the walls stand: left and right on x, back and front on z. Leave one out for no wall there. Wakes every box. */
  walls(at?: Walls): void;
  /** Throws a box. Read its `position` and `rotation` after each `step()`. */
  toss(toss: Toss): Box;
  remove(box: Box): void;
  /** Moves everything on by `dt` seconds. */
  step(dt: number): void;
}

/** A yard with a floor at y = 0. */
export function createYard(options?: { gravity?: number }): Yard;
