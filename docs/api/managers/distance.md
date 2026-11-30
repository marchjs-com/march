`distance(a, b)` returns how far apart two points on the Earth are, in metres, as the crow flies. Each point is a plain
`{ lat, lng }` object in degrees. It is a pure function: it needs no permission, no browser location and no manager.

## When to use

- Sorting or filtering places by how near they are: "stores within 5 km", "nearest first".
- Distance between two points you already know, for example two search results.
- Distance from the user's current position: `locator().distanceTo(to)` does the same thing with the manager's last
  position as the starting point (and returns `NaN` while there is none). Use `distance` when neither point is the user.

## How it works

It uses the haversine formula on a sphere with radius 6 371 008.8 m. The result is the shortest path over the surface
("great circle"), so it is not a driving or walking route, and it is off by up to about half a percent compared with a
precise ellipsoidal model. That is plenty for "how far is the shop" and for sorting.

## Parameters

- `a` — `{ lat: number; lng: number }`, the first point (degrees; latitude -90..90, longitude -180..180).
- `b` — the second point, same shape.

## Returns

A number of metres (`0` for identical points). The order of the arguments does not matter. If a coordinate is not a number
the result is `NaN`.

## Example

```ts
import { distance, type GeoPoint } from "march/managers";

const user: GeoPoint = { lat: 41.0082, lng: 28.9784 }; // Istanbul

const shops = [
  { name: "Kadıköy", at: { lat: 40.99, lng: 29.03 } },
  { name: "Beşiktaş", at: { lat: 41.043, lng: 29.0 } },
];

// nearest first, with a readable label
const near = shops
  .map((s) => ({ ...s, metres: distance(user, s.at) }))
  .sort((x, y) => x.metres - y.metres)
  .map((s) => `${s.name}: ${(s.metres / 1000).toFixed(1)} km`);
```

## Common mistakes

- Passing radians, or swapping `lat` and `lng`: the result will be wrong with no error.
- Treating the number as travel distance. For a route you need a routing service.
- Comparing the result with `accuracy` of a GPS fix in kilometres: both are in metres.
