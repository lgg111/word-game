[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/lgg111/word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/lgg111/word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# Word Avalanche

A word game people want to play — an entry for the [make.fun word game bounty](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01).

## The game

Letters rain down and stack up in an 8×10 grid. Drag across touching letters to spell a word
(3 letters or more). A real word clears its tiles and the letters above fall into the gaps;
a wrong word breaks the combo. Words with the round's lucky letter score double, each word
in a row without a miss builds a combo multiplier, and a word of six letters or more earns
a +50 long-word bonus. If the stack hits the danger line at the top, the round is over.

## Controls

- **Drag** across touching letters to pick a word (up, down, left, right).
- **Enter** or the **SPELL IT** button spells the picked word.
- **Backspace** or **CLEAR** drops the pick.
- **P** pauses; **Space** starts or restarts.

## Run it

Static files only — no build step, no network. Serve `game/` with any static server
(`node serve.ts`, then open http://localhost:8080) and play in desktop Chrome.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and
writes `/output/dossier.json` with the vendored `vendor/makefun-game.ts` library.
