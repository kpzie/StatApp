const test = require('node:test');
const assert = require('node:assert/strict');
const SL = require('../www/js/stats.js');

const tile = (sport, id) => SL.tileById(sport, id);

test('event log: old plain-id entries and new timed entries are both read', () => {
  const log = SL.normalizeLog(['goal', { id: 'assist', t: 754 }, { id: 'shotOn', t: 'x' }, 42, null, { nope: 1 }]);
  assert.deepEqual(log, [{ id: 'goal', t: null }, { id: 'assist', t: 754 }, { id: 'shotOn', t: null }]);
  assert.deepEqual(SL.normalizeLog(undefined), []);
});

test('removeEvent undoes the last event by default', () => {
  let s = SL.emptyStats('soccer');
  s = SL.applyDelta(s, tile('soccer', 'goal').d, 1);
  s = SL.applyDelta(s, tile('soccer', 'passOk').d, 1);
  const r = SL.removeEvent('soccer', s, [{ id: 'goal', t: 60 }, { id: 'passOk', t: 90 }]);
  assert.equal(r.removed.id, 'passOk');
  assert.deepEqual([r.stats.passCmp, r.stats.passAtt, r.stats.goals], [0, 0, 1]);
  assert.deepEqual(r.log, [{ id: 'goal', t: 60 }]);
});

test('removeEvent can remove an earlier event and keeps the rest in order', () => {
  let s = SL.emptyStats('basketball');
  ['three', 'two', 'ft'].forEach(id => { s = SL.applyDelta(s, tile('basketball', id).d, 1); });
  const log = ['three', 'two', 'ft'];
  const r = SL.removeEvent('basketball', s, log, 0);   // the 3-pointer was a mis-tap
  assert.equal(r.removed.id, 'three');
  assert.deepEqual([r.stats.fgm, r.stats.fga, r.stats.tpm, r.stats.tpa, r.stats.ftm], [1, 1, 0, 0, 1]);
  assert.equal(SL.derived('basketball', r.stats, 0, 1).pts, 3);
  assert.deepEqual(r.log.map(e => e.id), ['two', 'ft']);
});

test('removeEvent with nothing logged, or an unknown tile, does not change stats', () => {
  const s = Object.assign(SL.emptyStats('soccer'), { goals: 2 });
  const empty = SL.removeEvent('soccer', s, []);
  assert.equal(empty.removed, null);
  assert.equal(empty.stats, s);
  const unknown = SL.removeEvent('soccer', s, ['retiredTile']);
  assert.equal(unknown.removed, null);
  assert.deepEqual(unknown.stats, s);
  assert.deepEqual(unknown.log, []);   // the bad entry is still dropped so undo can move on
});

test('sanitizeBackup keeps good data, repairs fields and skips damaged entries', () => {
  const data = {
    players: [
      { id: 'p1', name: '  Ada  ', sport: 'soccer', number: 9, position: 'ST' },
      { id: 'p1', name: 'Duplicate', sport: 'soccer' },
      { id: 'p2', name: 'No sport', sport: 'hockey' },
      { name: 'No id', sport: 'basketball' },
      null
    ],
    games: [
      { id: 'g1', playerId: 'p1', sport: 'soccer', date: '2026-11-02', status: 'live', seconds: '1234.9', runningSince: 1700000000000,
        stats: { goals: '2', shots: -4, passCmp: 3.7, bogus: 99 }, log: ['goal', { id: 'goal', t: 30 }], scoreFor: '3', scoreAgainst: 'x' },
      { id: 'g2', playerId: 'p1', sport: 'tennis' },
      { id: 'g3', sport: 'soccer' }
    ]
  };
  const c = SL.sanitizeBackup(data);
  assert.equal(c.players.length, 1);
  assert.equal(c.players[0].name, 'Ada');
  assert.equal(c.players[0].number, '9');
  assert.equal(c.games.length, 1);
  assert.equal(c.skipped, 6);
  const g = c.games[0];
  assert.equal(g.seconds, 1234);
  assert.equal(g.runningSince, null);            // restored live games come back paused
  assert.equal(g.stats.goals, 2);
  assert.equal(g.stats.shots, 0);
  assert.equal(g.stats.passCmp, 3);
  assert.equal(g.stats.bogus, undefined);
  assert.deepEqual(Object.keys(g.stats), SL.SPORTS.soccer.keys);
  assert.equal(g.scoreFor, 3);
  assert.equal(g.scoreAgainst, '');
  assert.equal(g.log.length, 2);
  assert.equal(g.notes, '');
});

test('sanitizeBackup keeps a running clock only when asked (app recovery)', () => {
  const data = { players: [{ id: 'p', name: 'A', sport: 'basketball' }],
    games: [{ id: 'g', playerId: 'p', sport: 'basketball', date: '2026-12-01', status: 'live', seconds: 60, runningSince: 1765000000000 }] };
  assert.equal(SL.sanitizeBackup(data).games[0].runningSince, null);
  assert.equal(SL.sanitizeBackup(data, { keepClock: true }).games[0].runningSince, 1765000000000);
});

test('sanitizeBackup rejects files that are not StatLine data', () => {
  assert.throws(() => SL.sanitizeBackup({ foo: 1 }), /Not a StatLine backup/);
  assert.throws(() => SL.sanitizeBackup(null), /Not a StatLine backup/);
});

test('CSV cells that would run as spreadsheet formulas are neutralised', () => {
  assert.equal(SL.csvCell('=HYPERLINK("http://x")'), '"\'=HYPERLINK(""http://x"")"');
  assert.equal(SL.csvCell('+Rovers'), "'+Rovers");
  assert.equal(SL.csvCell('@home'), "'@home");
  assert.equal(SL.csvCell('-3'), '-3');           // a plain negative number stays a number
  assert.equal(SL.csvCell(-3), '-3');
  assert.equal(SL.csvCell('City FC'), 'City FC');
});

test('CSV export copes with a game that has no minutes recorded', () => {
  const players = [{ id: 'p1', name: 'A' }];
  const games = [{ id: 'g', playerId: 'p1', sport: 'soccer', date: '2026-12-01', stats: SL.emptyStats('soccer') }];
  const row = SL.gamesToCsv('soccer', players, games).split('\n')[1];
  assert.ok(!row.includes('NaN'));
});
