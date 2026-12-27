export interface Part {
  text: string
  as: 'base' | 'sub' | 'sup'
}

/** "C8H9NO2" -> digits after an element or bracket are subscripts; a count after "." stays full size; charges are raised. */
export function formulaParts(formula: string): Part[] {
  const tokens = formula.match(/(?<=[A-Za-z)\]])\d+|[+-]\d*(?![A-Za-z(])|\d+|\D/g) ?? []
  const parts: Part[] = []
  let previous = ''
  for (const text of tokens) {
    const as = /^[+-]/.test(text) ? 'sup' : /^\d/.test(text) && /[A-Za-z)\]]$/.test(previous) ? 'sub' : 'base'
    const last = parts.at(-1)
    if (last && last.as === as) last.text += text
    else parts.push({ text, as })
    previous = text
  }
  return parts
}
