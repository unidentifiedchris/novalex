export function recordFinding(
  s: any,
  v: any,
  b: any,
  field: (name: string) => string,
  check: (test: any, msg?: string) => void,
) {
  const source = s.sources.find((x: any) => x.id === b.source && !x.reserved)
  check(source, 'Selecciona una fuente admitida')
  const old = v.findings.find((x: any) => x.id === b.finding)
  const f = {
    id: old?.id || crypto.randomUUID(),
    source: source.id,
    claim: field('claim'),
    passage: field('passage'),
    locator: field('locator'),
    response: field('response'),
    prompt: field('prompt'),
    checked: false,
  }
  check(b.citations === undefined || Array.isArray(b.citations), 'Revisa las citas adicionales')
  const citations = (b.citations ?? []).map((c: any) => {
    check(
      s.sources.some((x: any) => x.id === c.source && !x.reserved),
      'Selecciona una fuente admitida',
    )
    for (const val of [c.passage, c.locator])
      check(typeof val === 'string' && val.trim() && val.length <= 30000, 'Completa la cita adicional')
    return { source: c.source, locator: c.locator.trim(), passage: c.passage.trim() }
  })
  Object.assign(f, { citations })
  if (old) Object.assign(old, f)
  else v.findings.push(f)
  return !!old
}
