// Written by scripts/sfx.mjs get: the sounds in public/sfx (never committed). Credits: node scripts/sfx.mjs credits
export const sfx = {
  'mixkit-3124': { src: 'sfx/mixkit-3124.wav', leadMs: 0 }, // click.soft: Modern technology select
  'mixkit-1125': { src: 'sfx/mixkit-1125.wav', leadMs: 6 }, // key: Typewriter soft click
  'kenney-rpg-cloth3': { src: 'sfx/kenney-rpg-cloth3.ogg', leadMs: 51 }, // paper: RPG Audio: cloth3
  'mixkit-2384': { src: 'sfx/mixkit-2384.wav', leadMs: 8 }, // paper: Paper quick slice
  'kenney-rpg-cloth1': { src: 'sfx/kenney-rpg-cloth1.ogg', leadMs: 131 }, // whoosh.short: RPG Audio: cloth1
  'kenney-rpg-cloth4': { src: 'sfx/kenney-rpg-cloth4.ogg', leadMs: 31 }, // paper: RPG Audio: cloth4
} as const;
