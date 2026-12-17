// Page affichée par Stripe après un paiement : elle va chercher le code d'activation.
const NOMS = { pro: "Pro", ultra: "Max Ultra" };
const titre = document.getElementById("titre"), souci = document.getElementById("souci");
const session = new URLSearchParams(location.search).get("session_id") || "";
for (const b of document.querySelectorAll("[data-lien]")) b.href = LIENS[b.dataset.lien];

function erreur(texte) { titre.textContent = "Ton code n'est pas encore prêt"; souci.textContent = texte; souci.hidden = false; }

async function chercher(essai = 0) {
  let r, d;
  try { r = await fetch("/api/code?session=" + encodeURIComponent(session)); d = await r.json(); } catch { d = { erreur: "reseau" }; }
  if (r?.ok) {
    titre.textContent = d.forfait ? `Merci, ton forfait ${NOMS[d.forfait] || ""} est prêt` : "Merci, ton paiement est reçu";
    document.getElementById("code").textContent = d.code;
    document.getElementById("suite").hidden = false;
    return;
  }
  // Le paiement peut mettre quelques secondes à être confirmé.
  if (d.erreur === "pas_paye" && essai < 10) return setTimeout(() => chercher(essai + 1), 3000);
  erreur(d.erreur === "pas_paye" ? "Le paiement n'est pas encore confirmé. Recharge cette page dans une minute."
    : d.erreur === "introuvable" || d.erreur === "licence_inconnue" ? "Ce lien ne correspond à aucun paiement. Ouvre la page reçue juste après avoir payé."
    : "Le service ne répond pas. Recharge cette page dans une minute : ton paiement n'est pas perdu.");
}

document.getElementById("copier").addEventListener("click", async (e) => {
  try { await navigator.clipboard.writeText(document.getElementById("code").textContent); e.target.textContent = "Copié"; } catch { e.target.textContent = "Sélectionne et copie le code"; }
});
if (session) chercher(); else erreur("Ce lien ne correspond à aucun paiement. Ouvre la page reçue juste après avoir payé.");
