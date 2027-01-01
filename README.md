# Homelab Simulator

![The garage, with the lab in it](assets/garage.webp)

You start with a Raspberry Pi, a phone charger and a shelf in the garage. You finish with a rack, a cluster, your own electricity, and a household that would like a word.

Homelab Simulator is a first-person management game that runs in a web browser. Install services, buy hardware, run out of sockets, and try to keep everybody in the house happy enough not to unplug it.

## What is in it

- **Six stages**, from The Pi to The Exchange, all in one garage you can walk around, with the house, the garden and the attic attached.
- **96 services** to install, with real limits: memory, disks, watts, heat, noise and upload speed.
- **Incidents** you can Fix, Bodge or Ignore. Each has a cost, and Ignore sometimes works.
- **Clusters, storage pools, backups and power** that behave like the real thing. Pull the plug yourself and find out.
- **A listening post and a village mesh**: a cheap USB radio, a live map of the aeroplanes overhead, pictures from the weather satellites, next door's doorbell, and four people to text when everything else is off.
- **A street to wire up**: buy a green cabinet, dig a ring of fibre round both sides of the road, and sign up the neighbours. Somebody will put a digger through it. If the ring is closed, nobody notices.
- **Evening classes**: 50 lessons in seven subjects, from leaving vim to talking to the council. They cost Reputation and take from hours to days. Line up three more behind the one you are on. The books pile up on the bench and then the floor, and each finished subject puts a certificate on the wall.
- **Neighbours**: 24 of them, on your own fibre at the last stage, with names, habits and complaints. Twelve of them have a story to tell over a few visits, and some would like you to look after something in the garage.
- **Your own bad luck**: each seed has its own favourite troubles, and its own machines that were made on a Friday.
- **Networking with consequences**: 4G and satellite backups for when somebody digs up the cable, 10-gigabit fibre with plugs that do not quite fit, and one PoE switch that every camera and access point depends on.
- **A smart home** with more than a hundred things to make smart, and a household that remembers the light switches. Motion sensors light the corridors as you walk, the garage door can open itself as you walk up to it, and the toilets can report their own flushes.
- **The Volt Face XL**, a seven-seat electric car that is also the biggest battery in the house, until somebody drives it to the shops.
- **The Spaghettron 3000**, a 3D printer that shows its odds, and then beats them.
- **Four Meters to watch**: Reputation, Sanity, Household Approval and Chaos. Several of the 12 endings are about letting one of them go.
- **Playing together** and leaderboards, when the game is played on [Patch](https://patch.gg). Your best score is posted by itself.

## Run it

There is nothing to build and nothing to install. The game is plain JavaScript modules, so it needs a web server rather than a double-click:

```sh
git clone https://github.com/MichelleFindlay/homelab-simulator.git
cd homelab-simulator
python3 -m http.server 8000
```

Then open <http://localhost:8000>. You need a browser with WebGL. If 3D is too much for the computer, turn off "Walk around the garage" in Settings and play from the laptop.

On Patch, Patch keeps your runs, a backup and the run you put aside, on any device you sign in on. If two places disagree, the one on Patch is the one you play. Elsewhere, this browser keeps them. Saves, in the menu, backs up, restores, starts again and deletes.

## Controls

| Key | What it does |
| --- | --- |
| W A S D or arrows, and the mouse | Walk and look |
| Shift | Hurry |
| E | Use what you are looking at |
| Q | Put down what you are carrying |
| P | Phone |
| L | News: what you missed |
| F | Fiddler Nil, once you own one |
| Space | Pause |
| T | Skip the tutorial, or the tips that follow it |
| 1, 2, 3 | Speed |
| M | Sound on or off |
| Esc | Menu |

If walking about makes you queasy, turn on Motion sickness mode in Settings, Motion. It stops the view bobbing and drifting, calms hurrying and turning, and darkens the edges while you move. Each of those can also be set on its own.

Xbox and PlayStation controllers work too, through the browser. The directional pad brings up the news and your phone. If your controller has motors, it shakes for deliveries, trouble and power cuts. How hard is under Settings, Controls.

A green arrow points at the next job, and another at the edge of the screen appears when it is behind you. Settings can turn it off. The line that says what the keys do goes away once you have walked about for 20 minutes, and Settings, Controls brings it back. Text size, and how loud alerts and the doorbell are, are in Settings as well.

On a phone or tablet, the left thumb walks, the right thumb looks, and everything else is a button on the screen.

## Tests

The tests need [Node.js](https://nodejs.org) and no packages:

```sh
npm test              # everything, spread over a few processes
npm run playthrough   # a bot plays the game from start to finish
```

## Finding your way around

| Folder | What is there |
| --- | --- |
| `js/data` | The content: hardware, services, incidents, jokes. `balance.js` has the tuning numbers |
| `js/engine` | The rules. No page and no 3D, so it can be tested on its own |
| `js/ui` | The laptop, the windows and the menus |
| `js/world` | The 3D garage, house, garden and attic |
| `js/vendor` | three.js |
| `assets` | Models, textures, sounds and music |
| `tests` | The tests, and the bot |

On Patch, `js/telemetry.js` reports how far people get: which tutorial step, which stage, which ending, and how long it took. It never sends names, seeds or anything typed, and away from Patch it does nothing.

Everything a player can do goes through `js/engine/ops.js`, by name. One tick of `js/engine/sim.js` is one hour in the game. On `localhost` the game also shows a development panel for jumping to later stages. It does not appear anywhere else.

## Licence

The code is under the [GNU General Public License v3.0](LICENSE). The models, furniture, sounds and music come from other people and have their own licences: see [CREDITS.md](CREDITS.md).

The game has no connection with any of the projects or products it mentions.
