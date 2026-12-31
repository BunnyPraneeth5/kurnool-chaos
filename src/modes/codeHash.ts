// One cheat's code is not written down anywhere in this project, only its hash. To change it, print
// the new one from the project folder and put it in SECRET (src/modes/god.ts):
//   node -e "import('./src/modes/codeHash.ts').then((m) => console.log(m.codeHash('NEWCODE')))"

/** Capitals and digits only: "ab-c 1" is "ABC1". */
export function plainCode(text: string): string {
  return text.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function mix(text: string, seed: number): string {
  let a = 0xdeadbeef ^ seed, b = 0x41c6ce57 ^ seed;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0');
}

export function codeHash(text: string): string {
  const t = plainCode(text);
  return mix(t, 11) + mix(t, 4711);
}
