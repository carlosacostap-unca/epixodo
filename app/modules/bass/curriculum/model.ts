export type Position = { string: number; fret: number };
export type Note = Position & {
  accent?: true;
  hold?: true;
  span?: number;
  articulation?: "s" | "h" | "p" | "slap";
  target?: number;
};
export type Section = { name: string; first: number; last: number };
export type Lesson = {
  id: string;
  version: number;
  title: string;
  bpm: number;
  objective: string;
  concept: string;
  steps: [string, string, string, string];
  criterion: string;
  bars: (Note | null)[][];
  manual?: string;
  sections?: Section[];
};
export type Unit = { title: string; lessons: Lesson[] };
export type Level = { id: string; title: string; units: Unit[] };

// String then fret. ! accent, T thumb, s slide, h hammer-on, p pull-off.
// Legacy bars have equal columns. With :duration each token spans that
// many sixteenths. Expand to the smallest regular grid that keeps each beat.
export function parsePattern(pattern: string): Lesson["bars"] {
  return pattern.split("|").map(source => {
    const items = source.trim().split(/\s+/);
    const explicit = source.includes(":");
    const tokens = items.map(item => {
      const match = /^([^:]+)(?::([1-9]\d?))?$/.exec(item);
      if (!match || (!!match[2] !== explicit) || (!explicit && ![4,8,16].includes(items.length)))
        throw Error("Duración inválida en " + source);
      return { symbol: match[1], length: explicit ? Number(match[2]) : 16 / items.length };
    });
    if (tokens.reduce((sum,t) => sum + t.length,0) !== 16) throw Error("Compás incompleto " + source);
    const grid = [4,2,1].find(n => tokens.every(t => t.length % n === 0))!;
    const cells: (Note | null)[] = [];
    let attack: Note | null = null;
    for (const {symbol,length} of tokens) {
      for (let i=0; i<length/grid; i++) {
        if (symbol === "-") {
          attack = null;
          cells.push(null);
        } else if (i || symbol === "~") {
          if (!attack) throw Error("Prolongación sin nota " + source);
          attack.span = (attack.span ?? 1) + 1;
          cells.push({ string:attack.string, fret:attack.target ?? attack.fret, hold:true });
        } else {
          const match = /^(!?)(T?)([1-4])([0-9]|1[0-2])(?:([shp])([0-9]|1[0-2]))?$/.exec(symbol);
          if (!match) throw Error("Posición inválida " + symbol);
          const [,accent,thumb,string,fret,gesture,end] = match;
          attack = { string:Number(string), fret:Number(fret) };
          if (accent) attack.accent = true;
          if (thumb) attack.articulation = "slap";
          if (gesture) {
            const target = Number(end);
            if (thumb || target === attack.fret || (gesture === "h" && target < attack.fret) ||
                (gesture === "p" && target > attack.fret) || (gesture === "s" && (!target || !attack.fret)))
              throw Error("Articulación inválida " + symbol);
            attack.articulation = gesture as Note["articulation"];
            attack.target = target;
          }
          cells.push(attack);
        }
      }
    }
    return cells;
  });
}

export function study(id: string, title: string, bpm: number, pattern: string,
  objective: string, concept: string, warmup: string, technique: string, rhythm: string, application: string,
  criterion: string, manual?: string): Lesson {
  const bars = parsePattern(pattern);
  if (!bars.some(bar => bar.some(Boolean))) throw Error("Falta ejemplo en " + id);
  return { id, version:1, title, bpm, bars, objective, concept,
    steps:[warmup, technique, rhythm, application], criterion, manual };
}
