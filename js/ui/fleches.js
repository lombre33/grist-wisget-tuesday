// Les flèches de dépendance de la chronologie : une ligne coudée du bout de la barre du prédécesseur au début de celle de la tâche, tracée d'après la place réelle des barres (aucun calcul de colonnes à refaire).
// Les barres d'une tâche repliée ou filtrée n'existent pas : la flèche qui les touche n'est pas tracée. Le tracé est décoratif (aria-hidden) ; la dépendance se lit et se règle dans la fiche.
const NS = 'http://www.w3.org/2000/svg';

function trait(classe, d) {
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('class', classe);
  p.setAttribute('d', d);
  return p;
}

export function creerCalque() {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'tu-fleches');
  svg.setAttribute('aria-hidden', 'true');
  return svg;
}

// À appeler quand le calque est dans la page. Rend le nombre de flèches tracées.
export function tracer(svg, corps, aretes) {
  svg.replaceChildren();
  const origine = corps.getBoundingClientRect();
  svg.setAttribute('width', String(Math.ceil(origine.width)));
  svg.setAttribute('height', String(Math.ceil(origine.height)));
  let n = 0;
  for (const a of aretes) {
    const de = corps.querySelector(`.tu-barre-tache[data-id="${a.de}"]`);
    const vers = corps.querySelector(`.tu-barre-tache[data-id="${a.vers}"]`);
    if (!de || !vers) continue;
    const r1 = de.getBoundingClientRect();
    const r2 = vers.getBoundingClientRect();
    const x1 = r1.right - origine.left;
    const y1 = r1.top + r1.height / 2 - origine.top;
    const x2 = r2.left - origine.left;
    const y2 = r2.top + r2.height / 2 - origine.top;
    const coude = Math.max(x1 + 8, Math.min(x2 - 8, x1 + 8));
    const classe = a.conflit ? 'est-conflit' : '';
    svg.append(trait(`tu-fleche ${classe}`.trim(), `M${x1} ${y1}H${coude}V${y2}H${x2}`), trait(`tu-fleche-tete ${classe}`.trim(), `M${x2} ${y2}l-5 -3v6z`));
    n += 1;
  }
  return n;
}
