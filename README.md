# Ember Harvest

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/bento14/arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/bento14/arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

An original arcade game for the make.fun competition "Make the best arcade game".

Catch falling embers before they hit the ground. Your hull has 3 hearts; each missed ember costs one. Waves get faster and denser, golden embers are worth 50 points, and combos build your score. Game over shows the final score, wave reached, and embers caught.

`main.ts` is the entry program (Node 22, standard library only): it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library. The game itself is plain static files under `game/` — open `game/index.html` in a desktop browser and play offline with keyboard and mouse. Serve it locally with `node serve.ts`, then open http://localhost:8080.
