// The five floors of the archive. Each is larger, darker and more patrolled
// than the last, with its own palette; the exit stays gold on every floor so
// it is always findable.

export const FLOOR_DESIGNS = [
  {
    name: 'Dawn Stacks', cols: 15, rows: 11, seals: 2, wardens: 0,
    tideSeconds: 150, lanternRadius: 3.4, wardenSpeed: 0, loopChance: 0.10,
    falseSeals: 0, shortcutKey: false,
    palette: { wall: '#14505c', wallEdge: '#1d7a86', corridor: '#e8d9ae', dim: '#1c343c',
      water: '#7fb8a4', panel: '#0a2e36', accent: '#39d5c0' },
  },
  {
    name: 'Amber Galleries', cols: 19, rows: 13, seals: 3, wardens: 1,
    tideSeconds: 180, lanternRadius: 3.1, wardenSpeed: 2.1, loopChance: 0.09,
    falseSeals: 0, shortcutKey: false,
    palette: { wall: '#5c3d14', wallEdge: '#8a5f1d', corridor: '#f0dfae', dim: '#38291a',
      water: '#c39a58', panel: '#36240a', accent: '#ffb347' },
  },
  {
    name: 'Violet Dusk Vault', cols: 23, rows: 15, seals: 3, wardens: 2,
    tideSeconds: 210, lanternRadius: 2.8, wardenSpeed: 2.4, loopChance: 0.08,
    falseSeals: 1, shortcutKey: true,
    palette: { wall: '#3d2a63', wallEdge: '#5f4396', corridor: '#e3d3f2', dim: '#2a2140',
      water: '#8a6fc0', panel: '#211636', accent: '#c792ff' },
  },
  {
    name: 'Deep Blue Reliquary', cols: 27, rows: 17, seals: 4, wardens: 3,
    tideSeconds: 240, lanternRadius: 2.5, wardenSpeed: 2.7, loopChance: 0.07,
    falseSeals: 1, shortcutKey: true,
    palette: { wall: '#16345e', wallEdge: '#24508c', corridor: '#d7e4f5', dim: '#1a2a42',
      water: '#5f87bd', panel: '#0a1c36', accent: '#5aa2ff' },
  },
  {
    name: 'Ember Heart', cols: 31, rows: 19, seals: 5, wardens: 4,
    tideSeconds: 270, lanternRadius: 2.2, wardenSpeed: 3.0, loopChance: 0.06,
    falseSeals: 2, shortcutKey: true,
    palette: { wall: '#5e2016', wallEdge: '#8c3824', corridor: '#f5ddc8', dim: '#3a211a',
      water: '#bd6f4a', panel: '#360f0a', accent: '#ff7a4d' },
  },
];

export function floorDesign(floorNumber) {
  return FLOOR_DESIGNS[Math.min(Math.max(floorNumber, 1), FLOOR_DESIGNS.length) - 1];
}

export const TOTAL_FLOORS = FLOOR_DESIGNS.length;
