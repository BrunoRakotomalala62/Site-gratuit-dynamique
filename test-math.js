// Test unitaire du rendu mathématique des réponses du chat (app.js)
// — indices, puissances, fractions à barre horizontale, racines, symboles.
"use strict";
global.window = { addEventListener: () => {} };
global.localStorage = { getItem: () => null, setItem: () => {} };
global.document = {
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener: () => {},
  createElement: () => ({ className: "", appendChild() {}, }),
  body: { appendChild: () => {} },
};
require("./app.js");
const L = global.window.Lumina;

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log("  \u2713 " + name); }
  else { fail++; console.log("  \u2717 FAIL: " + name + (extra ? "  → " + extra : "")); }
}
const R = L.renderMarkdown;

console.log("--- puissances (x^2) ---");
t("x^2 → formule KaTeX délimitée",
  R("La solution est x^2 + 2x + 1 = 0.").includes('<span class="math-inline">$x^{2}$</span>'),
  R("La solution est x^2 + 2x + 1 = 0."));
t("(x+1)^2 → exposant entre accolades",
  R("soit (x+1)^2 = 0.").includes("$(x+1)^{2}$"),
  R("soit (x+1)^2 = 0."));
t("x^12 → x^{12} (et non x^1 suivi de 2)",
  R("x^12 est grand.").includes("$x^{12}$"),
  R("x^12 est grand."));
t("e^{-x} → exposant complexe préservé",
  R("e^{-x} tend vers 0.").includes("$e^{-x}$"),
  R("e^{-x} tend vers 0."));
t("2^n+1 → 2^{n}+1 (sémantique TeX : ^ ne prend que n)",
  R("2^n+1 croît vite.").includes("$2^{n}+1$"),
  R("2^n+1 croît vite."));
t("la ponctuation de fin reste hors formule",
  R("puis x_1.").includes('$x_{1}$</span>.'),
  R("puis x_1."));

console.log("--- indices (x_1) ---");
t("x_1 → indice KaTeX",
  R("Indice : x_1 + x_2 = 5.").includes('<span class="math-inline">$x_{1}$</span>'),
  R("Indice : x_1 + x_2 = 5."));
t("x_2 aussi",
  R("Indice : x_1 + x_2 = 5.").includes("$x_{2}$"));
t("v_max → v_{max} (indice multi-lettres)",
  R("pour v_max.").includes("$v_{max}$"),
  R("pour v_max."));
t("identifiant file_name NON transformé (reste en clair)",
  !R("le fichier file_name reste.").includes("math-inline"),
  R("le fichier file_name reste."));
t("some_key non transformé",
  !R("cle some_key ici.").includes("math-inline"),
  R("cle some_key ici."));

console.log("--- fractions à barre horizontale ---");
t("\\frac{1}{2} nu au milieu d'une phrase → enveloppé",
  R("Le résultat est \\frac{1}{2} du total.").includes('$\\frac{1}{2}$'),
  R("Le résultat est \\frac{1}{2} du total."));
t("17/20 → \\frac{17}{20} (note sur 20)",
  R("La note est 17/20.").includes('$\\frac{17}{20}$'),
  R("La note est 17/20."));
t("1/2 + 1/4 = 3/4 → trois fractions",
  (() => { const o = R("Calcul : 1/2 + 1/4 = 3/4.");
    return o.includes("$\\frac{1}{2}$") && o.includes("$\\frac{1}{4}$") && o.includes("$\\frac{3}{4}$"); })(),
  R("Calcul : 1/2 + 1/4 = 3/4."));
t("(x+1)/2 → \\frac{x+1}{2}",
  R("alors (x+1)/2.").includes("$\\frac{x+1}{2}$"),
  R("alors (x+1)/2."));
t("date 12/05/2026 NON convertie",
  !R("le 12/05/2026.").includes("frac"),
  R("le 12/05/2026."));
t("année 2025/2026 NON convertie",
  !R("l'année 2025/2026.").includes("frac"),
  R("l'année 2025/2026."));
t("24/48h (idiome) NON converti",
  !R("repos de 24/48h.").includes("frac"),
  R("repos de 24/48h."));
t("km/h NON converti",
  !R("à 60 km/h.").includes("frac"),
  R("à 60 km/h."));
t("x/2 → \\frac{x}{2}",
  R("divisé par x/2.").includes("$\\frac{x}{2}$"),
  R("divisé par x/2."));

console.log("--- racines (barre horizontale au-dessus) ---");
t("√9 → \\sqrt{9}",
  R("La racine de 9 est √9 = 3.").includes("$\\sqrt{9}$"),
  R("La racine de 9 est √9 = 3."));
t("sqrt(16) → \\sqrt{16}",
  R("sqrt(16) vaut 4.").includes("$\\sqrt{16}$"),
  R("sqrt(16) vaut 4."));
t("√(x+1) → \\sqrt{x+1}",
  R("puis √(x+1).").includes("$\\sqrt{x+1}$"),
  R("puis √(x+1)."));

console.log("--- délimiteurs $…$, $$…$$, \\(…\\) ---");
t("$…$ extrait en span math-inline (protégé du markdown)",
  R("Soit $x^2 + y^2 = r^2$ ici.").includes('<span class="math-inline">$x^2 + y^2 = r^2$</span>'),
  R("Soit $x^2 + y^2 = r^2$ ici."));
t("prix $10 et $20 NON traités comme des maths",
  R("Le prix est $10 et $20 au total.").includes("$10 et $20"),
  R("Le prix est $10 et $20 au total."));
t("\\(…\\) extrait en span math-inline",
  R("La formule est \\(E = mc^2\\).").includes('<span class="math-inline">\\(E = mc^2\\)</span>'),
  R("La formule est \\(E = mc^2\\)."));
t("$$…$$ reste un bloc display",
  R("$$\\frac{a}{b}$$").includes('<div class="math-block">'),
  R("$$\\frac{a}{b}$$"));
t("formule seule sur une ligne → math-block display ($$…$$)",
  R("\\frac{x}{y}").includes('<div class="math-block">$$\\frac{x}{y}$$</div>'),
  R("\\frac{x}{y}"));
t("échappement HTML : x<10 dans une formule ne casse pas le HTML",
  R("La formule $x<10$ est vraie.").includes("$x&lt;10$"),
  R("La formule $x<10$ est vraie."));

console.log("--- symboles et exposants Unicode ---");
t("km² → <sup>2</sup> (vrai exposant)",
  R("Surface : km² et m³.").includes("km<sup>2</sup>") && R("Surface : km² et m³.").includes("m<sup>3</sup>"),
  R("Surface : km² et m³."));
t("a² + b² = c² → trois exposants",
  (() => { const o = R("a² + b² = c² (Pythagore).");
    return (o.match(/<sup>2<\/sup>/g) || []).length === 3; })(),
  R("a² + b² = c² (Pythagore)."));
t("indice Unicode n₀ → <sub>0</sub>",
  R("avec n₀ termes.").includes("n<sub>0</sub>"),
  R("avec n₀ termes."));
t("exposant Unicode négatif x⁻¹ → <sup>−1</sup>",
  R("x⁻¹ s'écrit aussi 1/x.").includes("<sup>−1</sup>"),
  R("x⁻¹ s'écrit aussi 1/x."));
t("≤ ≥ dans une formule délimitée restent pour KaTeX",
  R("On a $a \\le b$ donc suite.").includes("$a \\le b$"),
  R("On a $a \\le b$ donc suite."));

console.log("--- protections (code, liens, URL) ---");
t("code inline `x^2` NON transformé",
  R("Exécuter `x^2` en code.").includes("<code class='inline'>x^2</code>") &&
  !R("Exécuter `x^2` en code.").includes("math-inline"),
  R("Exécuter `x^2` en code."));
t("bloc de code ``` NON transformé",
  !R("```js\nlet x^2 = 1;\n```").includes("math-inline"),
  R("```js\nlet x^2 = 1;\n```"));
t("lien Markdown avec _ dans l'URL préservé",
  R("Voir [doc](https://a.b/c_d) ici.").includes('href="https://a.b/c_d"'),
  R("Voir [doc](https://a.b/c_d) ici."));
t("URL nue avec _ et ^ préservée",
  R("Lien https://a.b/c_d^2 ok.").includes("https://a.b/c_d^2"),
  R("Lien https://a.b/c_d^2 ok."));

console.log("--- commandes LaTeX nues variées ---");
t("\\pi nu → enveloppé",
  R("vaut 2\\pi r.").includes("$2\\pi r$") || R("vaut 2\\pi r.").includes("$\\pi$"),
  R("vaut 2\\pi r."));
t("\\left( … \\right) appariés → une seule formule",
  R("Soit \\left( \\frac{1}{2} + \\frac{1}{3} \\right).").includes("$\\left( \\frac{1}{2} + \\frac{1}{3} \\right)$"),
  R("Soit \\left( \\frac{1}{2} + \\frac{1}{3} \\right)."));
t("\\leq, \\times nus enveloppés",
  (() => { const o = R("donc a \\leq b \\times c.");
    return o.includes("$\\leq$") && o.includes("$\\times$"); })(),
  R("donc a \\leq b \\times c."));
t("\\begin{array}…\\end{array} nu → bloc display (inchangé)",
  (() => { const o = R("\\begin{array}{c} 1 \\\\ 2 \\end{array}");
    return o.includes("math-block") && o.includes("\\begin{array}"); })(),
  R("\\begin{array}{c} 1 \\\\ 2 \\end{array}"));

console.log("--- phrases non mathématiques inchangées ---");
t("salut simple intact",
  R("Bonjour, comment allez-vous aujourd'hui ?") ===
  "<p>Bonjour, comment allez-vous aujourd'hui ?</p>".replace("'", "&#39;"),
  R("Bonjour, comment allez-vous aujourd'hui ?"));
t("phrase sans formule : aucun span math-inline",
  !R("Merci pour ta réponse, c'est très clair !").includes("math-inline"),
  R("Merci pour ta réponse, c'est très clair !"));
t("texte vide → chaîne vide", R("") === "");
t("null/undefined ne crash pas", R(null) === "" && R(undefined) === "");

console.log("--- consignes envoyées aux modèles ---");
t("looksMathy détecte une question avec ^ , _ , √ , fraction",
  L.looksMathy("calcule x^2 + 1") && L.looksMathy("donne x_1") &&
  L.looksMathy("√9 ?") && L.looksMathy("combien font 1/2 + 1/4"),
  "détection");
t("looksMathy laisse passer une question ordinaire",
  !L.looksMathy("bonjour, comment ça va ?") && !L.looksMathy("raconte-moi une histoire drôle"),
  "faux positif");

console.log("--- normalisation interne ---");
t("normalizeMathContent : √ → \\sqrt",
  L.normalizeMathContent("√9").includes("\\sqrt{9}"));
t("normalizeMathContent : slash → \\frac",
  L.normalizeMathContent("17/20").includes("\\frac{17}{20}"));
t("normalizeMathContent : x^12 → x^{12}",
  L.normalizeMathContent("x^12").includes("x^{12}"));
t("normalizeMathContent : année intacte",
  L.normalizeMathContent("2025/2026") === "2025/2026");
t("looksLikeInlineMath accepte une formule, refuse un prix",
  L.looksLikeInlineMath("x^2 + 1") && !L.looksLikeInlineMath("10 et "));

console.log("");
console.log(pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
