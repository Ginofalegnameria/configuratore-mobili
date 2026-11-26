// Modulo "Telaio e Sportelli Laccati"
// Telaio (imbotte) in MDF laccato inserito in un vano a muro / sopraluce,
// con sportelli laccati battenti o a vasistas, coprifilo opzionale.

const DEFAULT_PREZZI_TELAIO = {
  laccatoMq: 80,        // MDF laccato bianco (a mq, comprensivo di laccatura)
  coprifiloMl: 12,      // coprifilo laccato al metro lineare
  pushPezzo: 6,         // apertura push (pushlatch) cad.
  manigliaPezzo: 8,     // maniglia cad.
  pistonePezzo: 25      // pistone / compasso per vasistas cad.
};

export function calcolaTelaio(params) {
  const {
    L, A, P, spTelaio, spAnta, giocoAnta, giocoPosa, nAnte, quantita,
    apertura, montaggio, maniglia, coprifilo, larghCoprifilo, posa,
    tariffaOraria, prezziFerramenta, prezziTelaio
  } = params;

  const pr = { ...DEFAULT_PREZZI_TELAIO, ...(prezziTelaio || {}) };
  const qta = Math.max(1, quantita || 1);
  const n = Math.max(1, nAnte || 1);
  const g = Math.max(0, giocoAnta || 0);

  // Ingombro esterno telaio (vano meno fuga di posa)
  const Lt = Math.max(0, L - 2 * (giocoPosa || 0));
  const At = Math.max(0, A - 2 * (giocoPosa || 0));
  // Luce netta interna
  const Li = Math.max(0, Lt - 2 * spTelaio);
  const Ai = Math.max(0, At - 2 * spTelaio);

  // Misure sportelli
  let larghAnta, altAnta;
  if (montaggio === "sovrapposta") {
    // Ante che coprono il telaio, lasciando 3 mm a filo esterno
    larghAnta = (Lt - 6 - (n - 1) * g) / n;
    altAnta = At - 6;
  } else {
    // Ante in luce, a filo telaio
    larghAnta = (Li - (n + 1) * g) / n;
    altAnta = Ai - 2 * g;
  }
  larghAnta = Math.max(0, larghAnta);
  altAnta = Math.max(0, altAnta);

  // Superfici (per singolo vano)
  const mqMontanti = 2 * (At / 1000) * (P / 1000);
  const mqTraversi = 2 * (Li / 1000) * (P / 1000);
  const mqTelaio = mqMontanti + mqTraversi;
  const mqAnte = n * (larghAnta / 1000) * (altAnta / 1000);

  // Coprifilo su 4 lati (misura esterna con taglio a 45°)
  const mlCoprifilo = coprifilo
    ? (2 * (L + 2 * larghCoprifilo) + 2 * (A + 2 * larghCoprifilo)) / 1000
    : 0;

  // Ferramenta
  const cernierePerAnta = apertura === "vasistas" ? 2 : numeroCerniere(altAnta);
  const numCerniere = n * cernierePerAnta;
  const numPistoni = apertura === "vasistas" ? n * (larghAnta > 600 ? 2 : 1) : 0;
  const numPush = maniglia === "push" ? n : 0;
  const numManiglie = maniglia === "maniglia" ? n : 0;

  const costoTelaioNum = mqTelaio * pr.laccatoMq;
  const costoAnteNum = mqAnte * pr.laccatoMq;
  const costoCoprifiloNum = mlCoprifilo * pr.coprifiloMl;
  const costoCerniereNum = numCerniere * (prezziFerramenta?.cernieraPezzo || 0);
  const costoAccessoriNum = numPistoni * pr.pistonePezzo + numPush * pr.pushPezzo + numManiglie * pr.manigliaPezzo;

  // Ore di laboratorio per singolo vano
  const oreLabVano = 1.5 + (n * 0.8) + (coprifilo ? 0.5 : 0) + (apertura === "vasistas" ? 0.5 * n : 0);
  const orePosaVano = posa ? 1.5 + (coprifilo ? 0.5 : 0) : 0;
  const oreLavoroNum = 1 + qta * (oreLabVano + orePosaVano); // 1 h di rilievo/preparazione
  const costoManodoperaNum = oreLavoroNum * (tariffaOraria || 0);

  const costoMaterialeVano = costoTelaioNum + costoAnteNum + costoCoprifiloNum;
  const costoFerramentaVano = costoCerniereNum + costoAccessoriNum;

  const costoMaterialeNum = costoMaterialeVano * qta;
  const costoFerramentaNum = costoFerramentaVano * qta;
  const totaleNum = costoMaterialeNum + costoFerramentaNum + costoManodoperaNum;

  const righe = [
    { voce: "Telaio MDF laccato bianco", qta: `${(mqTelaio * qta).toFixed(2)} mq`, importo: costoTelaioNum * qta },
    { voce: `Sportelli laccati bianco (${n * qta} pz)`, qta: `${(mqAnte * qta).toFixed(2)} mq`, importo: costoAnteNum * qta },
  ];
  if (coprifilo) righe.push({ voce: "Coprifilo laccato", qta: `${(mlCoprifilo * qta).toFixed(2)} m`, importo: costoCoprifiloNum * qta });
  righe.push({ voce: "Cerniere", qta: `${numCerniere * qta} pz`, importo: costoCerniereNum * qta });
  if (costoAccessoriNum > 0) {
    const desc = [
      numPistoni ? `${numPistoni * qta} pistoni` : "",
      numPush ? `${numPush * qta} push` : "",
      numManiglie ? `${numManiglie * qta} maniglie` : ""
    ].filter(Boolean).join(", ");
    righe.push({ voce: "Accessori apertura", qta: desc, importo: costoAccessoriNum * qta });
  }
  righe.push({ voce: "Manodopera (laboratorio + posa)", qta: `${oreLavoroNum.toFixed(1)} ore`, importo: costoManodoperaNum });

  const pezzi = [
    { nome: "Montante telaio", qta: 2 * qta, x: Math.round(At), y: Math.round(P), sp: spTelaio },
    { nome: "Traverso telaio", qta: 2 * qta, x: Math.round(Li), y: Math.round(P), sp: spTelaio },
    { nome: apertura === "vasistas" ? "Sportello vasistas" : "Sportello battente", qta: n * qta, x: Math.round(larghAnta), y: Math.round(altAnta), sp: spAnta }
  ];
  if (coprifilo) {
    pezzi.push({ nome: "Coprifilo orizzontale (45°)", qta: 2 * qta, x: Math.round(L + 2 * larghCoprifilo), y: larghCoprifilo, sp: 10 });
    pezzi.push({ nome: "Coprifilo verticale (45°)", qta: 2 * qta, x: Math.round(A + 2 * larghCoprifilo), y: larghCoprifilo, sp: 10 });
  }

  return {
    misure: { Lt, At, Li, Ai, larghAnta, altAnta },
    mqTotali: ((mqTelaio + mqAnte) * qta).toFixed(2),
    costoMateriale: costoMaterialeNum.toFixed(2),
    costoFerramenta: costoFerramentaNum.toFixed(2),
    costoManodopera: costoManodoperaNum.toFixed(2),
    oreLavoro: oreLavoroNum.toFixed(1),
    numCerniere: numCerniere * qta,
    totale: totaleNum,
    righe,
    pezzi
  };
}

function numeroCerniere(altezzaAnta) {
  if (altezzaAnta <= 900) return 2;
  if (altezzaAnta <= 1600) return 3;
  if (altezzaAnta <= 2200) return 4;
  return 5;
}

export function disegnaTelaioSvg(svgElement, params, risultato) {
  if (!svgElement) return;
  const { L, A, spTelaio, nAnte, montaggio, apertura, maniglia, coprifilo, larghCoprifilo, giocoPosa, giocoAnta } = params;
  const m = risultato?.misure || {};
  const n = Math.max(1, nAnte || 1);

  svgElement.setAttribute("viewBox", "0 0 800 400");

  const extraCop = coprifilo ? larghCoprifilo : 0;
  const totW = L + 2 * extraCop;
  const totH = A + 2 * extraCop;
  const scala = Math.min(560 / (totW || 1), 300 / (totH || 1));

  const ox = (800 - totW * scala) / 2;
  const oy = (400 - totH * scala) / 2 + 5;
  const sx = v => v * scala;

  let s = `<rect x="0" y="0" width="800" height="400" fill="#fafafa" stroke="#eee" />`;
  s += `<g transform="translate(${ox}, ${oy})">`;

  // Coprifilo
  if (coprifilo) {
    s += `<rect x="0" y="0" width="${sx(totW)}" height="${sx(totH)}" fill="#ffffff" stroke="#95a5a6" stroke-width="1.2" />`;
  }

  // Vano muro
  const vx = sx(extraCop), vy = sx(extraCop);
  s += `<rect x="${vx}" y="${vy}" width="${sx(L)}" height="${sx(A)}" fill="#dfe6e9" stroke="#7f8c8d" stroke-dasharray="4" />`;

  // Telaio
  const tx = vx + sx(giocoPosa), ty = vy + sx(giocoPosa);
  s += `<rect x="${tx}" y="${ty}" width="${sx(m.Lt)}" height="${sx(m.At)}" fill="#f8f9fa" stroke="#2c3e50" stroke-width="1.5" />`;
  s += `<rect x="${tx + sx(spTelaio)}" y="${ty + sx(spTelaio)}" width="${sx(m.Li)}" height="${sx(m.Ai)}" fill="#ecf0f1" stroke="#2c3e50" stroke-width="1" />`;

  // Sportelli
  const startX = montaggio === "sovrapposta" ? tx + sx(3) : tx + sx(spTelaio + giocoAnta);
  const startY = montaggio === "sovrapposta" ? ty + sx(3) : ty + sx(spTelaio + giocoAnta);
  const aw = sx(m.larghAnta), ah = sx(m.altAnta);
  for (let i = 0; i < n; i++) {
    const x = startX + i * (aw + sx(giocoAnta));
    s += `<rect x="${x}" y="${startY}" width="${aw}" height="${ah}" fill="#ffffff" stroke="#34495e" stroke-width="1.2" />`;

    if (apertura === "vasistas") {
      // cerniere in alto, linee di apertura verso l'alto
      s += `<polyline points="${x},${startY + ah} ${x + aw / 2},${startY} ${x + aw},${startY + ah}" fill="none" stroke="#bdc3c7" stroke-dasharray="5" />`;
      if (maniglia === "maniglia") s += `<rect x="${x + aw / 2 - 12}" y="${startY + ah - 10}" width="24" height="4" fill="#7f8c8d" />`;
    } else {
      // battente: cerniere sul lato esterno, apertura alternata
      const cerniereSx = n === 1 ? true : i < n / 2;
      const hingeX = cerniereSx ? x : x + aw;
      const freeX = cerniereSx ? x + aw : x;
      s += `<polyline points="${freeX},${startY} ${hingeX},${startY + ah / 2} ${freeX},${startY + ah}" fill="none" stroke="#bdc3c7" stroke-dasharray="5" />`;
      if (maniglia === "maniglia") {
        const mx = cerniereSx ? x + aw - 10 : x + 6;
        s += `<rect x="${mx}" y="${startY + ah / 2 - 12}" width="4" height="24" fill="#7f8c8d" />`;
      }
    }
  }

  // Quote
  s += `
    <line x1="${vx}" y1="${-8}" x2="${vx + sx(L)}" y2="${-8}" stroke="#e74c3c" />
    <text x="${vx + sx(L) / 2}" y="${-12}" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#e74c3c">Vano L ${L}</text>
    <line x1="${vx + sx(L) + 8 + sx(extraCop)}" y1="${vy}" x2="${vx + sx(L) + 8 + sx(extraCop)}" y2="${vy + sx(A)}" stroke="#e74c3c" />
    <text x="${vx + sx(L) + 14 + sx(extraCop)}" y="${vy + sx(A) / 2}" font-family="sans-serif" font-size="11" fill="#e74c3c">A ${A}</text>
    <text x="${startX + 4}" y="${startY + 14}" font-family="sans-serif" font-size="10" fill="#2980b9">${Math.round(m.larghAnta)} × ${Math.round(m.altAnta)}</text>
  `;

  s += `</g>`;
  svgElement.innerHTML = s;
}
