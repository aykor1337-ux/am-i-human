// Clockwise ports N E S W. A straight piece has only two distinct states.
export const solution = [6,12,6,13,3,9,3,10,10];
export const rotate = (mask: number) => ((mask << 1) & 15) | (mask >> 3);
export const initialPath = () => [12,6,3,7,9,6,9,5,10];
export const ports = [1,2,4,8];
const offset = [-3,1,3,-1];
export function validPath(path: unknown): path is number[] {
  return Array.isArray(path) && path.length === 9 && solution.every((goal,i)=>{
    let m = goal;
    for (let j=0;j<4;j++,m=rotate(m)) if (path[i]===m) return true;
    return false;
  });
}

export function conduct(path: number[]) {
  const live = new Set<number>();
  const leaks = new Set<number>();
  if (path[3] & 8) live.add(3);
  for (const i of live) {
    for (const [d,p] of ports.entries()) {
      if (!(path[i] & p) || (i===3 && p===8) || ((i===2 || i===8) && p===2)) continue;
      const j=i+offset[d];
      const wraps = (p===2 && i%3===2) || (p===8 && i%3===0);
      if (wraps || !(path[j] & ports[(d+2)%4])) leaks.add(i);
      else live.add(j);
    }
  }
  const star = live.has(2) && !!(path[2]&2);
  const moon = live.has(8) && !!(path[8]&2);
  return { live, leaks, star, moon, complete: star && moon && live.size===9 && !leaks.size };
}

export function turnTile(path: number[], index: number) {
  if (!Number.isInteger(index) || index<0 || index>=9 || conduct(path).complete) return false;
  path[index] = rotate(path[index]);
  return true;
}
