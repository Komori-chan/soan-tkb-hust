(() => {
  const edges = "C9-C2,C2-C1,C1-C3,C3-C4,C4-C5,C5-C10,C4-C6,C5-C7,C10-C8,D4-D6,D6-D8,D9-D7,D7-D5,D5-D3-5,D3-5-D3".split(",");
  const buildings = ["C1","C2","C3","C4","C5","C6","C7","C8","C9","C10","D4","D6","D8","D9","D7","D3","D5","D3-5","B1","TC"];
  const graph = new Map(buildings.map(name => [name, new Set()]));
  // D3-5 is a building name, so split edges using the known vertex names.
  for (const edge of edges) {
    const pair = buildings.flatMap(a => buildings.filter(b => `${a}-${b}` === edge).map(b => [a,b]))[0];
    if (pair) { graph.get(pair[0]).add(pair[1]); graph.get(pair[1]).add(pair[0]); }
  }
  function building(location) {
    const text = String(location || "").toUpperCase().replace(/[‐‑–—]/g,"-").replace(/\s+/g, "");
    const match = text.match(/(?:^|[^A-Z0-9])(D3-5(?!\d)|C10(?!\d)|[CD][1-9](?!\d)|B1(?!\d)|TC)(?=$|[^A-Z0-9]|\d)/);
    return match ? match[1] : null;
  }
  function nearby(a,b) {
    return a === b || graph.get(a).has(b) || [...graph.get(a)].some(n => graph.get(n).has(b));
  }
  function zone(name) {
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
  window.TkbTravel = { compatible };
})();
