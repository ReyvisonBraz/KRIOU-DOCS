import { parseDocumentMoney } from "./review";

const UNITS = [
  "",
  "um",
  "dois",
  "três",
  "quatro",
  "cinco",
  "seis",
  "sete",
  "oito",
  "nove",
];

const TEENS = [
  "dez",
  "onze",
  "doze",
  "treze",
  "quatorze",
  "quinze",
  "dezesseis",
  "dezessete",
  "dezoito",
  "dezenove",
];

const TENS = [
  "",
  "",
  "vinte",
  "trinta",
  "quarenta",
  "cinquenta",
  "sessenta",
  "setenta",
  "oitenta",
  "noventa",
];

const HUNDREDS = [
  "",
  "cento",
  "duzentos",
  "trezentos",
  "quatrocentos",
  "quinhentos",
  "seiscentos",
  "setecentos",
  "oitocentos",
  "novecentos",
];

const SCALE_SINGULAR = ["", "mil", "milhão", "bilhão"];
const SCALE_PLURAL = ["", "mil", "milhões", "bilhões"];

export const MONEY_TO_EXTENSO_KEYS = {
  valor_recibo: "valor_extenso",
  valor_aluguel_recibo: "valor_extenso_aluguel",
  valor_auto: "valor_extenso_auto",
  valor_consul: "valor_extenso_consul",
  remuneracao_temp: "valor_extenso_temp",
};

function groupToWords(n) {
  if (n === 0) return "";
  if (n === 100) return "cem";

  const parts = [];
  const h = Math.floor(n / 100);
  const rest = n % 100;

  if (h > 0) parts.push(HUNDREDS[h]);

  if (rest >= 10 && rest <= 19) {
    parts.push(TEENS[rest - 10]);
  } else {
    const t = Math.floor(rest / 10);
    const u = rest % 10;
    if (t > 0) parts.push(TENS[t]);
    if (u > 0) parts.push(UNITS[u]);
  }

  return parts.join(" e ");
}

function integerToWordsPtBr(n) {
  if (n === 0) return "zero";

  const groups = [];
  let rem = n;
  let scaleIdx = 0;

  while (rem > 0) {
    const chunk = rem % 1000;
    if (chunk > 0) {
      const words = groupToWords(chunk);
      const scale = chunk === 1 ? SCALE_SINGULAR[scaleIdx] : SCALE_PLURAL[scaleIdx];
      groups.unshift({
        chunk,
        scaleIdx,
        text: scale ? `${words} ${scale}` : words,
      });
    }
    rem = Math.floor(rem / 1000);
    scaleIdx += 1;
  }

  if (groups.length === 1) return groups[0].text;

  let out = groups[0].text;
  for (let i = 1; i < groups.length; i += 1) {
    const g = groups[i];
    const isLast = i === groups.length - 1;
    const useE = isLast && (g.chunk < 100 || g.chunk % 100 === 0);
    out += (useE ? " e " : ", ") + g.text;
  }
  return out;
}

/**
 * Converte valor monetário (número ou string pt-BR) em extenso formal em português.
 * @param {number|string} value
 * @returns {string}
 */
export function moneyToWordsPtBr(value) {
  const num = parseDocumentMoney(value);
  if (num === null || !Number.isFinite(num) || num <= 0) return "";

  const totalCents = Math.round(num * 100);
  if (totalCents <= 0 || totalCents > 999_999_999_999_99) return "";

  const reais = Math.floor(totalCents / 100);
  const cents = totalCents % 100;

  const segments = [];
  if (reais > 0) {
    const reaisWords = integerToWordsPtBr(reais);
    const needsDe = reais >= 1_000_000 && reais % 1_000_000 === 0;
    const unit = reais === 1 ? "real" : needsDe ? "de reais" : "reais";
    segments.push(`${reaisWords} ${unit}`);
  }

  if (cents > 0) {
    const centsWords = integerToWordsPtBr(cents);
    const unit = cents === 1 ? "centavo" : "centavos";
    segments.push(`${centsWords} ${unit}`);
  }

  return segments.join(" e ");
}
