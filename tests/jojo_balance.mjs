export function simulateJojoBalance() {
  const extras=typeof PILLARS_PREVIEW==='undefined'?[]:PILLARS_PREVIEW;
  const ids = ['dio', 'jotaro', 'josuke', 'okuyasu', 'koichi', 'kira', ...STARDUST_PREVIEW, ...extras];
  const previous = { battle: B, page, log };
  function simulate(first, second, seed) {
    const make = (team, side) => team.map(id => combat(mk(id, 0), side));
    const a = make(first, 'ally');
    const b = make(second, 'enemy');
    B = { a, b, round: 1, random: RiftMedia.seededRandom(seed) };
    const teams = [a, b];
    const totals = teams.map(() => ({ damage: 0, healing: 0, skipsSuffered: 0, boundActions: 0 }));
    let actions = 0;
    // Use real events. A nested counter can otherwise be counted as both an
    // attack and a redirected hit, and a rewind can be missed as healing.
    B.observe = e => {
      if(e.type==='attack'&&e.actual) totals[e.a.side==='ally'?0:1].damage+=e.actual;
      if(e.type==='heal') totals[e.t.side==='ally'?0:1].healing+=e.amount;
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
    return { capped: competing(), winner: alive[0] === alive[1] ? -1 : alive[0] ? 0 : 1, totals, rounds: B.round - 1, actions };
  }
  function series(first, second, seedCount, varyOrder) {
    const summary = { first, second, wins: [0, 0], draws: 0, capped: 0, longest: 0, rounds: 0, actions: 0,
      byTeam: [0, 1].map(() => ({ damage: 0, healing: 0, skipsSuffered: 0, boundActions: 0 })) };
    for (let seed = 1; seed <= seedCount; seed++) {
      for (const swapped of [false, true]) {
        const rotate = (team, shift) => team.map((_, i) => team[(i + shift) % team.length]);
        const original = [rotate(first, varyOrder ? seed % first.length : 0),
          rotate(second, varyOrder ? Math.floor(seed / first.length) % second.length : 0)];
        const result = simulate(...(swapped ? [...original].reverse() : original), seed);
        if (result.capped) summary.capped++;
        summary.longest=Math.max(summary.longest,result.rounds);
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
    ];
    const repeat = id => Array(4).fill(id);
    teams.push(
      [repeat('josuke'),repeat('josuke')],
      [repeat('koichi'),repeat('dio')],
      [repeat('avdol'),['josuke','josuke','kakyoin','koichi']],
      [['josuke','dio','josuke','dio'],['kira','kira','koichi','kakyoin']]
    );
    if(extras.length)teams.push(
      [extras,['dio','jotaro','kira','koichi']],
      [extras,STARDUST_PREVIEW],
      [extras,['josuke','okuyasu','koichi','kira']],
      [['kars_base','josuke','dio','vanilla_ice'],['stroheim','joseph_young','jotaro','avdol']],
      [['kakyoin','koichi','joseph_young','jotaro'],['kira','avdol','stroheim','dio']],
      ...extras.map(id=>[repeat(id),repeat('dio')])
    );
    const results=teams.map(([first, second]) => series(first, second, 64, true));
    const stats=ids.map(id=>{
      const matchups=duels.filter(d=>d.first[0]===id||d.second[0]===id);
      const wins=matchups.reduce((n,d)=>n+d.wins[d.first[0]===id?0:1],0);
      const games=matchups.reduce((n,d)=>n+d.games,0);
      return {id,wins,games,percent:Math.round(wins/games*1000)/10};
    });
    const all=[...duels,...results];
    return { fighters, duels, teams:results, stats,
      games:all.reduce((n,d)=>n+d.games,0),capped:all.reduce((n,d)=>n+d.capped,0),
      longest:Math.max(...all.map(d=>d.longest)) };

  } finally {
    B = previous.battle;
    page = previous.page;
    log = previous.log;
  }
}

export function balanceMarkdown({fighters, duels, teams, stats, games, capped, longest}) {
  const names = new Map(fighters.map(f=>[f.id, f.name]));
  const label = team => new Set(team).size===1 ? '4 × '+names.get(team[0]) : team.map(id=>names.get(id)).join(', ');
  const report = [
    '# JoJo · лаборатория баланса',
    '',
    'Всего '+games+' боёв. Достигли ограничения в 150 раундов при двух живых командах — '+capped+'. Самый длинный бой — '+longest+' раундов.',
    '',
    'Базовые характеристики, полное здоровье, нулевой заряд. Оба порядка сторон, приоритеты игрового движка. В дуэлях каждая пара проходит seed 1–20, в командах 1–64. В 4×4 перед перестановкой сторон первый состав сдвигается влево на seed mod 4, второй — на floor(seed / 4) mod 4. Порядок можно воспроизвести на полигоне.',
    '',
    'Урон — фактически потерянные ОЗ без избытка и поглощения щитом. Лечение включает откат Киры. Пропуски учитываются у пострадавшей команды. Средние значения по боям округлены. Лимит в симуляторе учитывается как ничья, в основном режиме правила не менялись.',
    '',
    '## Бойцы',
    '',
    '| Имя | ОЗ | Атака | Период | Заряд | Пассивка | Навык | Ульта |',
    '|---|---:|---:|---:|---:|---|---|---|',
    ...fighters.map(f=>'| '+[f.name,f.hp,f.atk,f.period,f.charge,f.passive+' — '+f.passiveText,f.skill+' — '+f.skillText,f.ult+' — '+f.ultText].join(' | ')+' |'),
    '',
    '## Дуэли',
    '',
    '| Боец | Победы | % | Урон | Лечение | Пропуски | Раунды |',
    '|---|---:|---:|---:|---:|---:|---:|',
  ];
  for (const {id,wins,games,percent} of stats) {
    const matches=duels.filter(d=>d.first[0]===id||d.second[0]===id);
    const mean=key=>(matches.reduce((n,d)=>n+(key==='rounds'?d.rounds:d.byTeam[d.first[0]===id?0:1][key]),0)/matches.length).toFixed(2);
    report.push('| '+[names.get(id),wins+'/'+games,percent,mean('damage'),mean('healing'),mean('skipsSuffered'),mean('rounds')].join(' | ')+' |');
  }
  report.push('', '## Команды 4×4', '',
    'Урон, лечение и пропуски даны в порядке I / II. Поединки команд подобраны для проверки сочетаний, их результаты нельзя переносить на все составы.',
    '',
    '| I | II | Победы I / II | Ничьи | Лимит | Урон | Лечение | Пропуски | Раунды |',
    '|---|---|---:|---:|---:|---:|---:|---:|---:|');
  for(const d of teams){
    const pair=key=>d.byTeam.map(team=>team[key]).join(' / ');
    report.push('| '+[label(d.first),label(d.second),d.wins.join(' / '),d.draws,d.capped,pair('damage'),pair('healing'),pair('skipsSuffered'),d.rounds].join(' | ')+' |');
  }
  return report.join('\n')+'\n';
}
