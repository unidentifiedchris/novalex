export function reviewCard(study:any, version:any, origin:string) {
 const count=version.findings.length
 const number=study.versions.length
 return {
 name:`[${version.code}] Revisión jurídica · Versión ${number} | NovaLex`,
 desc:[
 '## Revisión de estudio jurídico',
 `**Referencia** · ${version.code}  `,
 `**Vencimiento** · ${version.due.split('-').reverse().join('/')} a las 17:00 (Caracas)  `,
 `**Alcance** · ${count} ${count===1?'hallazgo':'hallazgos'}`,
 '',
 '### Tareas del revisor',
 '1. Abrir cada original y cotejar las citas.',
 '2. Evaluar si las fuentes respaldan cada conclusión.',
 '3. Aceptar el estudio o solicitar correcciones en NovaLex.',
 '',
 `[Abrir el estudio en NovaLex](${origin}/#${study.id})`,
 '',
 '> Trello organiza el seguimiento. La decisión se registra en NovaLex.'
 ].join('\n')
 }
}
