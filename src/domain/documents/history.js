const fields = ['title', 'form_data', 'legal_data', 'template_id', 'template_name', 'document_type', 'variant_id', 'variant_name'];
const names = { title: 'Título', form_data: 'Dados do currículo', legal_data: 'Dados do documento', template_id: 'Modelo', template_name: 'Nome do modelo', document_type: 'Tipo', variant_id: 'Variação', variant_name: 'Nome da variação', _customCanvasBlocks: 'Texto do canvas', _customLegislation: 'Base legal', text: 'Texto', paragraphs: 'Parágrafos' };
function flatten(value, path, output) {
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).filter(([key]) => !key.startsWith('_') || ['_customCanvasBlocks', '_customLegislation'].includes(key));
    if (!entries.length) output[path] = '';
    for (const [key, item] of entries) flatten(item, `${path}.${key}`, output);
  } else output[path] = value == null ? '' : String(value);
}
export function compareDocumentVersions(previous, current) {
  const before = {}, after = {};
  for (const key of fields) { flatten(previous?.[key], key, before); flatten(current?.[key], key, after); }
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].sort().filter(key => (before[key] || '') !== (after[key] || '')).map(path => ({
    path,
    label: path.split('.').map(key => names[key] || (/^\d+$/.test(key) ? `Item ${Number(key) + 1}` : key.replace(/_/g, ' '))).join(' › '),
    before: before[path] || '', after: after[path] || '',
  }));
}

function coalesceTokens(segments) {
  const out = [];
  for (const seg of segments) {
    if (!seg.value) continue;
    const prev = out[out.length - 1];
    if (prev && prev.type === seg.type) {
      prev.value += seg.value;
    } else {
      out.push({ ...seg });
    }
  }
  return out;
}

export function diffWordsPtBr(before = '', after = '') {
  const strA = String(before ?? '');
  const strB = String(after ?? '');
  if (strA === strB) return strA ? [{ value: strA, type: 'equal' }] : [];
  if (!strA) return [{ value: strB, type: 'added' }];
  if (!strB) return [{ value: strA, type: 'removed' }];

  const tokensA = strA.match(/\S+\s*/g) || [strA];
  const tokensB = strB.match(/\S+\s*/g) || [strB];

  if (tokensA.length * tokensB.length > 40000) {
    return [
      { value: strA, type: 'removed' },
      { value: strB, type: 'added' },
    ];
  }

  const m = tokensA.length;
  const n = tokensB.length;
  const dp = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (tokensA[i] === tokensB[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
    }
  }

  const segments = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (tokensA[i] === tokensB[j]) {
      segments.push({ value: tokensA[i], type: 'equal' });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      segments.push({ value: tokensA[i], type: 'removed' });
      i += 1;
    } else {
      segments.push({ value: tokensB[j], type: 'added' });
      j += 1;
    }
  }
  while (i < m) { segments.push({ value: tokensA[i], type: 'removed' }); i += 1; }
  while (j < n) { segments.push({ value: tokensB[j], type: 'added' }); j += 1; }

  return coalesceTokens(segments);
}
