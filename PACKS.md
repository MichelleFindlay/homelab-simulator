# Incident packs

An incident pack is a JSON file with your own disasters in it. Add one from **Menu → Incident packs**. It becomes part of the lab you are playing, and travels with its save file.

`packs/example.json` is a working pack to copy. The game can also save it for you, from the same page.

## The file

```json
{ "pack": "Name of the pack", "author": "Optional", "incidents": [ ... ] }
```

Up to 60 incidents and 40 KB a file, and up to 8 packs in a lab.

## An incident

| Field | What it is |
| --- | --- |
| `id` | Small letters, numbers and dashes. Used once in the pack. |
| `title`, `desc` | What the player reads. `{target}` becomes the name of the thing that broke. |
| `stages` | The first and last stage it can happen in, such as `[2, 5]`. |
| `weight` | How often it comes up, from 0.1 to 30. Most of the game's own are 7 to 10. |
| `when` | Conditions that must all be true. Optional. |
| `target` | `{ "service": "any" }`, or `{ "hw": "host" }`. Optional. The tags are the ones in `js/data/services.js` and `js/data/hardware.js`. |
| `impact` | What is wrong until somebody deals with it: `target`, `degradeTarget`, `power` (all `true`), `down` (a list of services), and `approval` and `sanity` a day. |
| `fix` | `label`, `cost` (1 to 60, scaled by stage), `hours` (1 to 72), `effects`, `text`. |
| `bodge` | `label`, `effects`, `text`. It has to add some `chaos`. |
| `ignore` | `label`, and `outcomes`: a list of `{ p, good, effects, text }`. The `p` values add up to 1. Mark the lucky ones `"good": true`. |
| `clears` | A flag taken away when this incident starts. |

**Conditions:** `minDay`, `minChaos`, `minTemp`, `minNoise`, `minKettle`, `minSmart`, `minNodes`, `minWatts`, `minExposure`, `service`, `anyService`, `doorOpen`, `weather` (`fair`, `rain`, `heatwave`, `storm` or `frost`), `flag`, `notFlag`.

**Effects:** `money` (−300 to 150), `rep` (−30 to 15), `sanity` and `approval` (−15 to 10), `chaos` (−10 to 20), `downTarget` (hours, for a service), `wearTarget` (0 to 0.6, for hardware), `powerOut` (hours), `repair` (`"fix"` or `"bodge"`, for hardware), `set` and `clear` (a flag).

## Bodges that come back

Set a flag in a bodge, and wait for it with `when.flag` in another incident. Give that one `clears` with the same flag, so that it only bites once. Flags belong to the pack, so they cannot collide with anybody else's.

## What a pack cannot do

It holds words and numbers, never code. Anything the game does not recognise is refused, with a note of where it is.
