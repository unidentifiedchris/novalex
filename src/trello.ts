export function reviewCard(study: any, version: any, origin: string) {
  const count = version.findings.length
  const number = study.versions.length
  return {
    name: `[${version.code}] Revisión jurídica · Versión ${number} | NovaLex`,
    desc: [
      '## Revisión de estudio jurídico',
      `**Referencia** · ${version.code}  `,
      'El responsable y el plazo vigentes figuran en la tarjeta.',
      `**Alcance** · ${count} ${count === 1 ? 'hallazgo' : 'hallazgos'}`,
      '',
      '### Tareas del revisor',
      '1. Abrir cada original y cotejar las citas.',
      '2. Evaluar si las fuentes respaldan cada conclusión.',
      '3. Aceptar el estudio o solicitar correcciones en NovaLex.',
      '',
      origin
        ? `[Abrir el estudio en NovaLex](${origin}/#${study.id})`
        : `Abrir EST-${study.id.slice(0, 8)} en el navegador donde se guardó el estudio.`,
      '',
      '> Trello organiza el seguimiento. La decisión se registra en NovaLex.',
    ].join('\n'),
  }
}
