export function simulateJojoBalance() {
  const ids = ['dio', 'jotaro', 'josuke', 'okuyasu', 'koichi', 'kira', ...STARDUST_PREVIEW];
  const previous = { battle: B, page, random: Math.random, heal, hit, log };
  function randomFrom(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function simulate(first, second, seed) {
    Math.random = randomFrom(seed);
    const make = (team, side) => team.map(id => combat(mk(id, 0), side));
    const a = make(first, 'ally');
    const b = make(second, 'enemy');
    B = { a, b, round: 1 };
    const teams = [a, b];
    const totals = teams.map(() => ({ damage: 0, healing: 0, skipsSuffered: 0, boundActions: 0 }));
    let actions = 0;
    heal = (unit, amount) => {
      const before = unit?.hp;
      previous.heal(unit, amount);
      if (unit && unit.hp > before) totals[unit.side === 'ally' ? 0 : 1].healing += unit.hp - before;
    };
    hit = (source, target, ...args) => {
      const before = target?.hp;
      previous.hit(source, target, ...args);
      if (!source || !target) return;
      if (target.hp < before) totals[source.side === 'ally' ? 0 : 1].damage += before - target.hp;
      if (target.hp > before) totals[target.side === 'ally' ? 0 : 1].healing += target.hp - before;
    };
    const competing = () => teams.every(team => team.some(unit => unit.hp > 0));
    for (; B.round <= 150 && competing(); B.round++) {
      for (const actor of jojoTurnOrder(a, b)) {
        if (!competing()) break;
        if (actor.hp <= 0) continue;
        const side = actor.side === 'ally' ? 0 : 1;
        const skipped = actor.skip;
        const threatened = actor.bound || actor.greenThread;
        const turn = actor.turn;
        act(actor, teams[side], teams[1 - side]);
        if (skipped && !actor.skip && actor.hp > 0) totals[side].skipsSuffered++;
        if (!skipped && threatened && actor.turn > turn) totals[side].boundActions++;
        actions++;
      }
    }
    const alive = teams.map(team => team.some(unit => unit.hp > 0));
    return { winner: alive[0] === alive[1] ? -1 : alive[0] ? 0 : 1, totals, rounds: B.round - 1, actions };
  }
  function series(first, second, seedCount, varyOrder) {
    const summary = { first, second, wins: [0, 0], draws: 0, rounds: 0, actions: 0,
      byTeam: [0, 1].map(() => ({ damage: 0, healing: 0, skipsSuffered: 0, boundActions: 0 })) };
    for (let seed = 1; seed <= seedCount; seed++) {
      for (const swapped of [false, true]) {
        const rotate = (team, shift) => team.map((_, i) => team[(i + shift) % team.length]);
        const original = [rotate(first, varyOrder ? seed % first.length : 0),
          rotate(second, varyOrder ? Math.floor(seed / first.length) % second.length : 0)];
        const result = simulate(...(swapped ? [...original].reverse() : original), seed);
        if (result.winner < 0) summary.draws++;
        else summary.wins[swapped ? 1 - result.winner : result.winner]++;
        summary.rounds += result.rounds;
        summary.actions += result.actions;
        result.totals.forEach((team, side) => {
          const totals = summary.byTeam[swapped ? 1 - side : side];
          Object.keys(team).forEach(key => { totals[key] += team[key]; });
        });
      }
    }
    const games = seedCount * 2;
    const mean = sum => Math.round(sum / games * 100) / 100;
    return { ...summary, games, rounds: mean(summary.rounds), actions: mean(summary.actions),
      byTeam: summary.byTeam.map(team => Object.fromEntries(Object.entries(team).map(([name, value]) => [name, mean(value)]))) };
  }
  try {
    page = 'balance-test';
    log = () => {};
    const fighters = ids.map(id => {
      const { name, atk, hp, period } = DATA[id];
      const [passive, passiveText, skill, skillText, ult, charge, ultText] = CANON[id];
      return { id, name, atk, hp, period, passive, passiveText, skill, skillText, ult, charge, ultText };
    });
    const duels = ids.flatMap((id, i) => ids.slice(i + 1).map(other => series([id], [other], 20, false)));
    const teams = [
      [['kakyoin','polnareff','avdol','holhorse'], ['dio','jotaro','kira','koichi']],
      [['josuke','polnareff','dio','holhorse'], ['jotaro','avdol','okuyasu','kakyoin']],
      [['josuke','okuyasu','koichi','kira'], ['dio','jotaro','avdol','polnareff']],
      [['josuke','kakyoin','avdol','holhorse'], ['josuke','okuyasu','koichi','kira']],
      [['polnareff','polnareff','holhorse','holhorse'], ['dio','dio','jotaro','jotaro']]
    ].map(([first, second]) => series(first, second, 64, true));
    return { fighters, duels, teams };
  } finally {
    B = previous.battle;
    page = previous.page;
    Math.random = previous.random;
    heal = previous.heal;
    hit = previous.hit;
    log = previous.log;
  }
}
