(() => {
  const edges = "C9-C2,C2-C1,C1-C3,C3-C4,C4-C5,C5-C10,C4-C6,C5-C7,C10-C8,D4-D6,D6-D8,D9-D7,D7-D5,D5-D3-5,D3-5-D3,TC-NTD,TC-SVD".split(",");
  const buildings = ["C1","C2","C3","C4","C5","C6","C7","C8","C9","C10","D4","D6","D8","D9","D7","D3","D5","D3-5","B1","TC","SVD","NTD"];
  const graph = new Map(buildings.map(name => [name, new Set()]));
  // D3-5 is a building name, so split edges using the known vertex names.
  for (const edge of edges) {
    const pair = buildings.flatMap(a => buildings.filter(b => `${a}-${b}` === edge).map(b => [a,b]))[0];
    if (pair) { graph.get(pair[0]).add(pair[1]); graph.get(pair[1]).add(pair[0]); }
  }
  function building(location) {
    const text = String(location || "").toUpperCase().replace(/[‐‑–—]/g,"-").replace(/\s+/g, "");
    const match = text.match(/(?:^|[^A-Z0-9])(D3-5(?!\d)|C10(?!\d)|[CD][1-9](?!\d)|B1(?!\d)|TC|SVD|NTD)(?=$|[^A-Z0-9]|\d)/);
    return match ? match[1] : null;
  }
  function nearby(a,b) {
    return a === b || graph.get(a).has(b) || [...graph.get(a)].some(n => graph.get(n).has(b));
  }
  function zone(name) {
    if (["TC","SVD","NTD"].includes(name)) return "TC";
    if (name.startsWith("C")) return "C";
    if (name.startsWith("D")) return "D";
    return name;
  }
  function compatible(sessions) {
    for (let i=0;i<sessions.length;i++) for (let j=i+1;j<sessions.length;j++) {
      const a=sessions[i], b=sessions[j];
      if (!a.day || a.day !== b.day) continue;
      const gap = a.end <= b.start ? b.start-a.end : b.end <= a.start ? a.start-b.end : -1;
      if (gap < 0) continue;
      if (a.weeks.length && b.weeks.length && !a.weeks.some(w => b.weeks.includes(w))) continue;
      const from=building(a.location), to=building(b.location);
      if (!from || !to) continue;
      if (gap < 30 ? !nearby(from,to) : zone(from) !== zone(to)) return false;
    }
    return true;
  }
  const pairScores = new Map();
  function transition(a,b) {
    const key = JSON.stringify([a.location,b.location,b.start-a.end]);
    if (pairScores.has(key)) return pairScores.get(key);
    const gap=b.start-a.end, from=building(a.location), to=building(b.location);
    let points = 0;
    if (gap <= 20) {
      if (from && to) {
        if (from === to) points=3;
        else if (zone(from) !== zone(to)) points=-1;
        else if (graph.get(from).has(to)) points=2;
        else if (nearby(from,to)) points=1;
      }
    } else if (gap <= 50) {
      if (from && to) points=from===to ? 1 : zone(from)===zone(to) ? 2 : 3;
    } else if (gap <= 90) points=-1;
    else if (gap <= 180) points=-2;
    else if (gap > 240) points=1;
    pairScores.set(key, points);
    return points;
  }
  function scoreDay(sessions) {
    const weeks = new Set(sessions.flatMap(s => s.weeks));
    if (!weeks.size) weeks.add(0);
    let total = 0;
    // Reward each weekday once when two overlapping time slots alternate by week.
    const alternatingDays = new Set();
    for (let i=0;i<sessions.length;i++) for (let j=i+1;j<sessions.length;j++) {
      const a=sessions[i], b=sessions[j];
      if (!a.day || a.day!==b.day || a.start>=b.end || b.start>=a.end ||
          !a.weeks.length || !b.weeks.length || a.weeks.some(w=>b.weeks.includes(w))) continue;
      const sequence = [...a.weeks.map(w=>[w,0]), ...b.weeks.map(w=>[w,1])].sort((x,y)=>x[0]-y[0]);
      let switches = 0;
      for (let k=1;k<sequence.length;k++) if (sequence[k][1]!==sequence[k-1][1]) switches++;
      if (switches>=2) alternatingDays.add(a.day);
    }
    total += alternatingDays.size * 3;
    for (const week of weeks) {
      const days = new Map();
      for (const s of sessions) {
        if (!s.day || (s.weeks.length && !s.weeks.includes(week))) continue;
        if (!days.has(s.day)) days.set(s.day, []);
        days.get(s.day).push(s);
      }
      for (const lessons of days.values()) {
        lessons.sort((a,b) => a.start-b.start);
        if (lessons[0].start === 405) total--;
        if (lessons[lessons.length-1].end === 1050) total--;
        const first=building(lessons[0].location), last=building(lessons[lessons.length-1].location);
        if (first && last && zone(first) === zone(last)) total++;
        for (let i=1;i<lessons.length;i++) {
          total += transition(lessons[i-1], lessons[i]);
        }
      }
    }
    return total;
  }
  const sessionKeys = new WeakMap(), dayScores = new Map();
  let nextKey = 0;
  function sessionKey(session) {
    if (!sessionKeys.has(session)) sessionKeys.set(session, ++nextKey);
    return sessionKeys.get(session);
  }
  function score(sessions) {
    const days = new Map();
    for (const session of sessions) {
      if (!session.day) continue;
      if (!days.has(session.day)) days.set(session.day, []);
      days.get(session.day).push(session);
    }
    let total = 0;
    for (const lessons of days.values()) {
      const key = lessons.map(sessionKey).sort((a,b)=>a-b).join(",");
      if (!dayScores.has(key)) {
        if (dayScores.size >= 100000) dayScores.clear();
        dayScores.set(key, scoreDay(lessons));
      }
      total += dayScores.get(key);
    }
    return total;
  }
  window.TkbTravel = { compatible, score };
})();
