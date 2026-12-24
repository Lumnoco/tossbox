# tossbox

A tiny physics engine for one job: throwing boxes into a yard. They fly, tumble, bounce, slide, and come to rest on a flat floor inside four walls.

I made it for [the fetch game on my site](https://kevanbarsky.com/zoe/), where you throw things for my dog Zoë. The game used [Rapier](https://rapier.rs), which is excellent, but built for whole worlds of moving parts. I needed about 1% of it.

|  | tossbox | Rapier |
|---|---|---|
| Download, compressed | under 3 KB | about 1.17 MB |
| Dependencies | none | none |
| Shapes | boxes | nearly anything |
| Boxes hit each other | no | yes |

## Use it

```js
import { createYard } from 'tossbox';

const yard = createYard({ gravity: 9.81 });
yard.walls({ left: -4, right: 4, back: -10, front: 2 });

const box = yard.toss({
  position: { x: 0, y: 1, z: 0 },
  velocity: { x: 0, y: 5, z: -6 },
  spin: { x: -8, y: 1, z: 1 },
  half: { x: 0.2, y: 0.1, z: 0.15 }, // half its width, height, and depth
});

// Every frame, with the seconds since the last one:
yard.step(dt);
mesh.position.copy(box.position);
mesh.quaternion.copy(box.rotation);
if (box.resting) yard.remove(box);
```

`toss()` also takes `rotation`, `bounce`, `friction`, `airDrag`, and `spinDrag`. Everything has types in `tossbox.d.ts`. It draws nothing, so it works with three.js or anything else.

## How close is it to Rapier?

`npm run compare` throws the same 300 boxes in both. No single throw matches, because tumbling is chaotic, but the averages do:

|  | tossbox | Rapier |
|---|---|---|
| Comes to rest after | 1.54 s | 1.60 s |
| Rolls on after landing | 1.81 | 1.83 |
| Highest after landing | 0.54 | 0.56 |
| Ends lying flat | 99% | 98% |

## What it doesn't do

Boxes don't hit each other. There are no other shapes, no slopes, and no joints. If you need any of those, use Rapier.

## License

MIT
