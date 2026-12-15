export function reviewCard(study: any, version: any, origin: string) {
  const count = version.findings.length
  const number = study.versions.length
  const reference = study.id.slice(0, 8).toUpperCase()
  const action = {
    returned: 'Correcciones solicitadas',
    accepted: 'Revisión aceptada',
    authorized: 'Informe autorizado',
  }[String(version.state)] || 'Revisar citas y conclusiones'
  return {
    name: `${action} · OBS-${reference} · V${number}`,
    desc: [
      origin
        ? `[Abrir el estudio en NovaLex](${origin}/#${study.id})`
        : `Abrir EST-${reference} en el navegador donde se guardó el estudio.`,
      '',
      `**Versión ${number}** · ${count} ${count === 1 ? 'hallazgo' : 'hallazgos'}`,
      '',
      '### Revisión jurídica',
      '1. Cotejar las citas con las fuentes originales.',
      '2. Verificar el respaldo de cada conclusión.',
      '3. Registrar la aceptación o pedir correcciones en NovaLex.',
      '',
      '---',
      'Mover la tarjeta a Done solo cierra la tarea en Trello.',
      '',
      `Referencia · [${version.code}]`,
    ].join('\n'),
  }
}
