# tossbox

A tiny physics engine for one job: throwing things into a yard. They fly, tumble, bounce, slide, and come to rest on a flat floor inside four walls.

- **They wobble like real things.** A spinning phone flips over in the air by itself, and so do these.
- **They land on their own shape,** if you give it one, not on a box around it.
- **A throw goes the same way at any frame rate,** and it moves smoothly between steps.
- **You can look ahead** to see where a throw will end up before it gets there.

I made it for [the fetch game on my site](https://kevanbarsky.com/zoe/), where you throw things for my dog Zoë. The game used [Rapier](https://rapier.rs), which is excellent, but built for whole worlds of moving parts. I needed about 1% of it.

|  | tossbox | Rapier |
|---|---|---|
| Download, compressed | about 4 KB | about 1.17 MB |
| Dependencies | none | none |
| Shapes | the outer points of anything | nearly anything |
| Things hit each other | no | yes |

## Use it

```js
import { createYard } from 'tossbox';

const yard = createYard({ gravity: 9.81 });
yard.walls({ left: -4, right: 4, back: -10, front: 2 });

const thing = yard.toss({
  position: { x: 0, y: 1, z: 0 },
  velocity: { x: 0, y: 5, z: -6 },
  spin: { x: -8, y: 1, z: 1 },
  half: { x: 0.2, y: 0.1, z: 0.15 }, // half its width, height, and depth
});

// Every frame, with the seconds since the last one:
yard.step(dt);
mesh.position.copy(thing.position);
mesh.quaternion.copy(thing.rotation);
if (thing.resting) yard.remove(thing);
```

`toss()` also takes `rotation`, `bounce`, `friction`, `airDrag`, and `spinDrag`. Everything has types in `tossbox.d.ts`. It draws nothing, so it works with three.js or anything else.

### Land on the real shape

`outline()` picks the outermost few of a model's points, which is all it needs:

```js
import { outline } from 'tossbox';

yard.toss({ position, half, points: outline(allThePoints) }); // measured from its middle
```

### Look ahead

```js
const path = yard.lookAhead(thing); // [{ time, position, speed }, ...] until it rests
const end = path.at(-1).position; // exactly where it will stop
```

That is how Zoë knows where to run.

## How close is it to Rapier?

`npm run compare` throws the same 300 boxes in both. No single throw matches, because tumbling is chaotic, but the averages do:

|  | tossbox | Rapier |
|---|---|---|
| Comes to rest after | 1.69 s | 1.6 s |
| Rolls on after landing | 1.88 | 1.83 |
| Highest after landing | 0.6 | 0.56 |
| Ends lying flat | 98% | 98% |

## What it doesn't do

Things don't hit each other. A hollow, like the inside of a cup, counts as filled in. There are no slopes and no joints. If you need any of those, use Rapier.

## License

MIT
