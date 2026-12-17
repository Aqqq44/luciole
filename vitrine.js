// Exemples : une phrase, et ce que l'application en fait.
const EXEMPLES = [
  ["Montage Fortnite de 30 secondes, une intro « LE CLUTCH », des mèmes, des emojis et une musique forte",
    ["Garde les moments forts et vise 30 secondes", "Ouvre sur une intro animée « LE CLUTCH »", "Fige l'image et ajoute un bruitage sur les réactions", "Place des emojis au bon moment", "Met une musique gaming, volume fort"]],
  ["Mon vlog en format long, enlève les blancs, des sous-titres sobres et une musique joyeuse pas trop forte",
    ["Garde le format large", "Coupe les silences", "Écrit des sous-titres discrets", "Met une musique joyeuse, volume bas", "Suit les couleurs habituelles des vlogs"]],
  ["Tuto vertical de 45 secondes, des sous-titres jaunes, pas de musique et « Abonne-toi » à la fin",
    ["Recadre en vertical et vise 45 secondes", "Écrit des sous-titres jaunes, mot par mot", "Laisse ta voix seule, sans musique", "Termine sur un carton animé « Abonne-toi »"]],
];
const phrase = document.getElementById("phrase"), liste = document.getElementById("liste");
const boutons = [...document.querySelectorAll(".choix button")];
boutons.forEach((b, i) => b.addEventListener("click", () => {
  boutons.forEach((x) => x.setAttribute("aria-pressed", x === b));
  phrase.textContent = EXEMPLES[i][0];
  liste.replaceChildren(...EXEMPLES[i][1].map((texte, n) => {
    const li = document.createElement("li");
    li.textContent = texte;
    li.style.setProperty("--i", n);
    return li;
  }));
  liste.className = "anime";
}));

// Boutons de téléchargement et d'achat : tant qu'une adresse manque, le bouton le dit.
function poser(nom, adresse) {
  for (const b of document.querySelectorAll(`[data-lien="${nom}"]`)) {
    const ouvert = /^https:\/\//.test(adresse || "");
    if (ouvert) b.href = adresse; else b.removeAttribute("href");
    b.textContent = ouvert ? b.dataset.texte : "Bientôt disponible";
    b.classList.toggle("attente", !ouvert);
    if (ouvert) b.removeAttribute("aria-disabled"); else b.setAttribute("aria-disabled", "true");
  }
}
poser("telecharger", LIENS.telecharger); poser("pro"); poser("ultra");
fetch("ventes.json").then((r) => r.json()).then((v) => { for (const f of ["pro", "ultra"]) if (v[f]?.lien) poser(f, v[f].lien); }).catch(() => {});

// Lucioles en fond, arrêtées si la personne préfère moins de mouvement ou si l'onglet est caché.
const toile = document.getElementById("lucioles"), c = toile.getContext("2d");
const calme = matchMedia("(prefers-reduced-motion: reduce)");
let points = [], image = 0;
function taille() {
  const r = Math.min(devicePixelRatio || 1, 2);
  toile.width = innerWidth * r; toile.height = innerHeight * r;
  c.setTransform(r, 0, 0, r, 0, 0);
  const n = innerWidth < 820 ? 12 : 26;
  points = Array.from({ length: n }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, a: Math.random() * 7, p: Math.random() * 7, v: .1 + Math.random() * .25, r: 1 + Math.random() * 1.6 }));
  if (calme.matches) dessiner(0);
}
function dessiner(t) {
  c.clearRect(0, 0, innerWidth, innerHeight);
  for (const p of points) {
    p.a += (Math.random() - .5) * .08;
    p.x = (p.x + Math.cos(p.a) * p.v + innerWidth) % innerWidth;
    p.y = (p.y + Math.sin(p.a) * p.v + innerHeight) % innerHeight;
    const eclat = .12 + .38 * Math.max(0, Math.sin(t / 1300 + p.p)), halo = p.r * 9;
    const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, halo);
    g.addColorStop(0, `rgba(255,220,90,${eclat})`); g.addColorStop(.2, `rgba(255,200,40,${eclat * .4})`); g.addColorStop(1, "rgba(255,190,20,0)");
    c.fillStyle = g;
    c.fillRect(p.x - halo, p.y - halo, halo * 2, halo * 2);
  }
}
function boucle(t) { dessiner(t); image = requestAnimationFrame(boucle); }
function relancer() { cancelAnimationFrame(image); if (!calme.matches && !document.hidden) image = requestAnimationFrame(boucle); }
let largeur = 0;
addEventListener("resize", () => { if (innerWidth !== largeur) { largeur = innerWidth; taille(); } });
document.addEventListener("visibilitychange", relancer);
calme.addEventListener("change", relancer);
largeur = innerWidth; taille(); relancer();
