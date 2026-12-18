const particles = new Set([
  "da", "das", "de", "do", "dos", "e", "la", "le", "del", "della", "di", "du", "van", "von",
]);

const separators = /([\s\-‐‑‒–—]+)/u;
const startsWithLetter = /^\p{L}/u;

/** Suggests initial capitals for a person's name without changing the source value. */
export const suggestPersonNameCapitalization = (value) => {
  if (typeof value !== "string" || !value.trim()) return null;

  let wordIndex = 0;
  const suggestion = value
    .split(separators)
    .map((part) => {
      if (!startsWithLetter.test(part)) return part;

      const lower = part.toLocaleLowerCase("pt-BR");
      const isParticle = wordIndex > 0 && particles.has(lower);
      wordIndex += 1;
      if (isParticle) return part;

      if (/^d['’]\p{L}/iu.test(part)) {
        return part.replace(/^(d['’])(\p{L})/iu, (_, prefix, letter) => (
          `${prefix}${letter.toLocaleUpperCase("pt-BR")}`
        ));
      }

      return part.replace(/^\p{L}/u, (letter) => letter.toLocaleUpperCase("pt-BR"));
    })
    .join("");

  return suggestion === value ? null : suggestion;
};
