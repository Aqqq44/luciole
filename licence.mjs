// Vérification des abonnements Stripe pour l'application Luciole.
// La clé STRIPE_SECRET_KEY est rangée dans Netlify (Project configuration > Environment variables), jamais dans le code.
//
// GET  /api/code?session=cs_...   page de remerciement : donne le code d'activation d'un paiement terminé
// POST /api/licence {code, appareil}   l'application : ce code ouvre-t-il un forfait, et lequel ?
// POST /api/gerer {code}           l'application : page Stripe pour gérer ou résilier l'abonnement

const STRIPE = "https://api.stripe.com/v1/";
const PC_MAXIMUM = 3;
const ACTIFS = ["active", "trialing", "past_due"];
// Montants en centimes, mensuels et annuels : le forfait se déduit du prix payé, sans réglage en plus.
const FORFAITS = { 1900: "pro", 19000: "pro", 7900: "ultra", 79000: "ultra" };

const json = (corps, statut = 200) => new Response(JSON.stringify(corps), {
  status: statut, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});

async function stripe(chemin, corps) {
  const r = await fetch(STRIPE + chemin, {
    method: corps ? "POST" : "GET",
    headers: { authorization: "Bearer " + process.env.STRIPE_SECRET_KEY, "content-type": "application/x-www-form-urlencoded" },
    body: corps ? new URLSearchParams(corps) : undefined,
  });
  const d = await r.json();
  if (!r.ok) throw Object.assign(new Error(d.error?.message || "Stripe"), { statut: r.status });
  return d;
}

// Le code = l'abonnement + une signature : impossible à inventer sans la clé secrète.
async function signer(abo) {
  const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode("luciole-code|" + process.env.STRIPE_SECRET_KEY),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = new Uint8Array(await crypto.subtle.sign("HMAC", cle, new TextEncoder().encode(abo)));
  return [...s.slice(0, 10)].map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase();
}
const coder = async (abo) => `${abo}-${await signer(abo)}`;
async function lire(code) {
  const m = /^(sub_[A-Za-z0-9]{8,64})-([0-9A-F]{20})$/.exec(String(code || "").trim());
  return m && (await signer(m[1])) === m[2] ? m[1] : null;
}

function forfait(abo) {
  const prix = abo.items?.data?.[0]?.price || {};
  return prix.metadata?.forfait || abo.metadata?.forfait || FORFAITS[prix.unit_amount] || null;
}
const fin = (abo) => abo.items?.data?.[0]?.current_period_end ?? abo.current_period_end ?? null;

export default async (req) => {
  if (!process.env.STRIPE_SECRET_KEY) return json({ erreur: "paiement_absent" }, 503);
  const chemin = new URL(req.url).pathname;
  try {
    if (chemin === "/api/code" && req.method === "GET") {
      const session = new URL(req.url).searchParams.get("session") || "";
      if (!/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(session)) return json({ erreur: "introuvable" }, 404);
      const s = await stripe("checkout/sessions/" + session);
      if (s.status !== "complete" || !s.subscription) return json({ erreur: "pas_paye" }, 402);
      const abo = await stripe("subscriptions/" + s.subscription);
      return json({ code: await coder(abo.id), forfait: forfait(abo) });
    }
    if (req.method !== "POST") return json({ erreur: "introuvable" }, 404);
    const d = await req.json().catch(() => ({}));
    const id = await lire(d.code);
    if (!id) return json({ erreur: "licence_inconnue" }, 404);
    const abo = await stripe("subscriptions/" + id);
    if (chemin === "/api/gerer") {
      const p = await stripe("billing_portal/sessions", { customer: abo.customer, return_url: new URL(req.url).origin + "/" });
      return json({ url: p.url });
    }
    if (chemin !== "/api/licence") return json({ erreur: "introuvable" }, 404);
    const f = forfait(abo);
    if (!ACTIFS.includes(abo.status) || !f) return json({ erreur: "licence_finie" }, 402);
    // Un code marche sur 3 PC : chacun est noté dans l'abonnement, sous une forme qui ne dit rien du PC.
    const appareil = String(d.appareil || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 16);
    if (appareil.length < 8) return json({ erreur: "introuvable" }, 400);
    const pcs = (abo.metadata?.pcs || "").split(",").filter(Boolean);
    if (!pcs.includes(appareil)) {
      if (pcs.length >= PC_MAXIMUM) return json({ erreur: "licence_pcs" }, 409);
      await stripe("subscriptions/" + id, { "metadata[pcs]": [...pcs, appareil].join(",") });
    }
    return json({ forfait: f, debut: abo.start_date, fin: fin(abo) });
  } catch (e) {
    if (e.statut === 404) return json({ erreur: "licence_inconnue" }, 404);
    console.error(e);
    return json({ erreur: "paiement" }, 502);
  }
};

export const config = { path: ["/api/code", "/api/licence", "/api/gerer"] };
