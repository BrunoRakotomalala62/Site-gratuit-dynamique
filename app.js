/* ============================================================
   Lumina Chat — Logique de l'application
   API : https://chat-free-gpt.vercel.app/api/chat
   ============================================================ */
"use strict";

/* ---------- Configuration ---------- */
const API_BASE = "https://chat-free-gpt.vercel.app";
const API_URL = `${API_BASE}/api/chat`;

/* AJOUT — API supplémentaire : UnlimitedAI Bridge (bon-api-fiable.vercel.app).
   L'API existante (chat-free-gpt) reste inchangée ; les modèles du groupe
   « UnlimitedAI (sans inscription) » sont routés vers cette seconde API. */
const API_BASE_2 = "https://bon-api-fiable.vercel.app";
const API_URL_2 = `${API_BASE_2}/api/chat`;

/* AJOUT — API Chatipro (chati.pro) : chat (7 modèles), génération d'image
   et image-to-image. L'API historique et l'API UnlimitedAI restent intactes. */
const API_BASE_3 = "https://chatipro.vercel.app";
const API_URL_3 = `${API_BASE_3}/api/chat`;
const API_IMAGE_3 = `${API_BASE_3}/api/image`;
const API_IMAGE_EDIT_3 = `${API_BASE_3}/api/image/edit`;
const API_PLOT_URL = `${API_BASE}/api/plot`; // figures : courbes (expression=) & schémas IA (subject=)

/* AJOUT — Lumo (Proton) : API l-umoprotonme.vercel.app (Lumo 2.0 Max).
   Chat texte + vision (image_url ou upload data URL via POST). */
const API_BASE_LUMO = "https://l-umoprotonme.vercel.app";
const API_URL_LUMO = `${API_BASE_LUMO}/api/chat`;

/* AJOUT — Mercury (Inception) : API conversationnelle créée dans le dépôt
   mercy_api. Les trois modèles partagent la même route ; l'API adapte aussi
   les images (URL ou data URL) via Mercury Decide et renvoie le détail tokens. */
const API_BASE_MERCURY = "https://mercyapi.vercel.app";
const API_URL_MERCURY = `${API_BASE_MERCURY}/api`;

/* ZenMux : API serveur séparée et sécurisée. La clé ZenMux reste uniquement
   dans les variables Vercel de Zemux_api ; elle n'est jamais envoyée au navigateur. */
const API_BASE_ZEMUX = "https://zemuxapi.vercel.app";
const API_URL_ZEMUX = `${API_BASE_ZEMUX}/api`;

/* AJOUT — Poe : API poe-mode2.vercel.app (dépôt poe_mode2). Les clés Poe restent
   côté serveur ; texte et photos passent par la même route POST. */
const API_BASE_POE = "https://poe-mode2.vercel.app";
const API_URL_POE = `${API_BASE_POE}/api/poe`;

/* AJOUT — InfinityRouter : API wrapper infinity-router.vercel.app (dépôt
   INFINITY_ROUTER). La clé reste dans les variables Vercel de cette API
   (INFINITYROUTER_KEY), jamais dans le navigateur. /api/status indique les
   modèles utilisables : le menu n'affiche que ceux-là. */
const API_BASE_INFINITY = "https://infinity-router.vercel.app";
const API_URL_INFINITY = `${API_BASE_INFINITY}/api/chat`;
const API_STATUS_INFINITY = `${API_BASE_INFINITY}/api/status`;

/* AJOUT — Bansos : API wrapper bangsos-gratis-ap.vercel.app (dépôt
   bangsos_gratis_ap). 12 modèles gratuits ; conversation continue gérée côté
   serveur par uid (historique persistant Redis). La clé Bansos reste dans les
   variables Vercel de l'API, jamais dans le navigateur. */
const API_BASE_BANSOS = "https://bangsos-gratis-ap.vercel.app";
const API_URL_BANSOS = `${API_BASE_BANSOS}/api/bansos`;
const API_URL_BANSOS_CHUNKED = `${API_BASE_BANSOS}/api/bansos/chunked`;

/* AJOUT — FreeModel via le MEME wrapper (bangsos-gratis-ap) : les cles
   FREEMODEL_API_KEYS restent dans les variables Vercel de l'API wrapper
   (a cote de BANSOS_API_KEYS, qui est conservee intacte). L'alias
   /api/freemodel fixe le fournisseur cote serveur ; le site peut aussi
   passer ?provider=freemodel sur /api/bansos. Les modeles ci-dessous sont
   preheses "fm-" dans le menu pour ne pas collisionner avec les entrees
   Bansos/ChatiPro de memes ids (deepseek-v4.1-flash-1017, gpt-6-luna) :
   le routage retrouve l'id reel via FREEMODEL_MODEL_MAP. */
const API_URL_FREEMODEL = `${API_BASE_BANSOS}/api/freemodel`;
const API_URL_FREEMODEL_CHUNKED = `${API_BASE_BANSOS}/api/freemodel/chunked`;
const DEFAULT_MODEL = "gpt-5.6-luna";
const LANG = "fr";
const MAX_IMAGES = 4;
const MAX_IMAGES_PER_REQUEST = 4;

/* ---------- AJOUT — Cours Mathématiques / Physique-Chimie du site éducatif ----------
   Quand une demande parle d'un cours, d'une leçon ou d'exercices (avec une
   matière et/ou une classe et/ou un titre de leçon du site éducatif),
   Bruno retrouve la ou les leçons correspondantes dans les catalogues
   publics data-math.js / data-pc.js de maths-pc-college-lycee.vercel.app :
   leur contenu (points clés) est injecté dans la demande et, pour les
   leçons Mathématiques 3e scannées, les premières pages JPG du site sont
   jointes comme images (lecture vision par le modèle choisi).
   Repli : snapshot cours-data.js (window.BRUNO_COURS_FALLBACK) si le site
   éducatif est injoignable. Le reste du chat est inchangé. */
const COURS_SITE_BASE = "https://maths-pc-college-lycee.vercel.app/";
const COURS_CACHE_MS = 5 * 60 * 1000;
const COURS_CONTEXT_MAX_CHARS = 2600;
let coursCatalogCache = null; // { data, expiresAt }
let coursCatalogPromise = null;

function normalizeCoursText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘]/g, "'")
    .toLowerCase();
}

function coursStem(token) {
  return token.length > 4 && token.endsWith("s") ? token.slice(0, -1) : token;
}

const COURS_STOPWORDS = new Set([
  "les", "des", "une", "aux", "est", "son", "ses", "par", "pour", "sur",
  "dans", "avec", "sans", "plus", "cours", "lecon", "classe", "exercice",
  "exercices", "math", "maths", "mathematique", "mathematiques", "physique",
  "chimie", "page", "pages", "pdf", "chapitre", "site",
]);

function coursTokenSet(value) {
  const norm = normalizeCoursText(value).replace(/[^a-z0-9]+/g, " ");
  const out = new Set();
  norm.split(/\s+/).forEach((w) => {
    if (w.length >= 3 && !COURS_STOPWORDS.has(w)) out.add(coursStem(w));
  });
  // Abréviations fréquentes des élèves.
  if (out.has("geo")) out.add("geometrie");
  if (out.has("proba")) out.add("probabilite");
  if (out.has("stat") || out.has("stats")) out.add("statistique");
  return out;
}

function coursClip(value, max) {
  const s = String(value || "").replace(/\s+/g, " ").trim();
  return s.length > max ? s.slice(0, Math.max(0, max - 1)).trim() + "…" : s;
}

function coursContentText(contenu) {
  if (!Array.isArray(contenu)) return "";
  const parts = [];
  contenu.forEach((block) => {
    if (!block || typeof block !== "object") return;
    if (block.h3) parts.push(block.h3);
    else if (block.p) parts.push(block.p);
    else if (block.formula) parts.push(block.formula);
    else if (block.box) parts.push(block.box);
    else if (Array.isArray(block.list)) parts.push(block.list.join(" ; "));
  });
  return parts.join("\n");
}

function coursClasses(classe) {
  const norm = normalizeCoursText(classe);
  const out = new Set(norm.match(/6e|5e|4e|3e|2nde|1re|tle/g) || []);
  if (/\bterminale\b/.test(norm)) out.add("tle");
  return out;
}

function detectCoursClass(norm) {
  const words = norm.replace(/[^a-z0-9]+/g, " ").split(/\s+/).filter(Boolean);
  const byWord = {
    sixieme: "6e", cinquieme: "5e", quatrieme: "4e", troisieme: "3e",
    seconde: "2nde", premiere: "1re", terminale: "tle",
  };
  for (const w of words) if (byWord[w]) return byWord[w];
  const m = norm.match(/(?:^|[^a-z0-9])(6e|5e|4e|3e|2nde|1re)(?:$|[^a-z0-9])/);
  return m ? m[1] : null;
}

function flattenCoursCatalog(catalog) {
  const items = [];
  if (!catalog) return items;
  const subjects = [
    { key: "math", label: "Mathématiques", data: catalog.math },
    { key: "pc", label: "Physique-Chimie", data: catalog.pc },
  ];
  subjects.forEach((sub) => {
    if (!sub.data) return;
    Object.entries(sub.data).forEach(([niveau, section]) => {
      if (!section) return;
      ["lecons", "exos", "sujets", "bepc", "bacc"].forEach((kind) => {
        const arr = Array.isArray(section[kind]) ? section[kind] : [];
        arr.forEach((entry) => {
          const statement = [entry.exercice, ...(Array.isArray(entry.questions) ? entry.questions : [])]
            .filter(Boolean).join(" ");
          items.push({
            subjectKey: sub.key,
            subjectLabel: sub.label,
            niveau,
            kind: kind === "lecons" ? "lecon" : (kind === "exos" ? "exo" : kind),
            titre: String(entry.titre || "Sans titre"),
            classe: String(entry.classe || ""),
            classes: coursClasses(entry.classe || ""),
            contenuText: coursContentText(entry.contenu),
            statement: coursClip(statement, 1200),
            pdf: entry.pdf || "",
            pdfLabel: entry.pdfLabel || "",
            pagesDir: entry.pagesDir || "",
            nbPages: Number(entry.nbPages || 0) || 0,
          });
        });
      });
    });
  });
  return items;
}

async function loadCoursCatalog() {
  const now = Date.now();
  if (coursCatalogCache && coursCatalogCache.expiresAt > now) return coursCatalogCache.data;
  if (coursCatalogPromise) return coursCatalogPromise;
  coursCatalogPromise = (async () => {
    try {
      const [mathRes, pcRes] = await Promise.all([
        fetch(`${COURS_SITE_BASE}data-math.js`, { cache: "force-cache" }),
        fetch(`${COURS_SITE_BASE}data-pc.js`, { cache: "force-cache" }),
      ]);
      if (!mathRes.ok || !pcRes.ok) throw new Error("Catalogue du site éducatif injoignable.");
      const [mathSrc, pcSrc] = await Promise.all([mathRes.text(), pcRes.text()]);
      const data = new Function(`${mathSrc}\n${pcSrc}\nreturn { math: MATH_DATA, pc: PC_DATA };`)();
      if (!data || !data.math || !data.pc) throw new Error("Catalogue du site éducatif illisible.");
      coursCatalogCache = { data, expiresAt: Date.now() + COURS_CACHE_MS };
      return data;
    } catch (e) {
      const fb = window.BRUNO_COURS_FALLBACK;
      if (fb && (fb.math || fb.pc)) {
        coursCatalogCache = { data: fb, expiresAt: Date.now() + 60000 };
        return fb;
      }
      return null;
    } finally {
      coursCatalogPromise = null;
    }
  })();
  return coursCatalogPromise;
}

function coursPageAttachmentsForPages(lesson, pages) {
  if (!lesson || !lesson.pagesDir || !Array.isArray(pages)) return [];
  const total = Number(lesson.nbPages || 0) || 0;
  const seen = new Set();
  const out = [];
  pages.forEach((p) => {
    const n = Number(p);
    if (!Number.isInteger(n) || n < 1 || (total > 0 && n > total) || seen.has(n)) return;
    seen.add(n);
    out.push({
      type: "url",
      name: `${lesson.titre} — page ${n}`,
      value: `${COURS_SITE_BASE}${lesson.pagesDir}page-${n}.jpg`,
      page: n,
      lessonTitre: lesson.titre,
    });
  });
  return out;
}

function coursPageAttachments(lesson, maxPages) {
  if (!lesson || !lesson.pagesDir) return [];
  const total = lesson.nbPages || maxPages;
  const n = Math.min(maxPages, total || maxPages);
  const pages = [];
  for (let i = 1; i <= n; i++) pages.push(i);
  return coursPageAttachmentsForPages(lesson, pages);
}

/* Pages choisies par l'élève dans sa question : « page 5 », « pages 3 et 4 »,
   « pages 3 à 5 », « p. 7 », « page suivante/précédente ». Sans mot « page »,
   aucun chiffre n'est interprété (une classe comme « 3e » ne doit pas être
   confondue avec une page). */
function parseCoursPages(rawText) {
  const norm = normalizeCoursText(rawText || "");
  const explicit = [];
  const seen = new Set();
  const push = (n) => {
    const v = Number(n);
    if (Number.isInteger(v) && v >= 1 && v <= 999 && !seen.has(v)) {
      seen.add(v);
      explicit.push(v);
    }
  };
  // Intervalles : « pages 3 à 5 », « page 3-5 ».
  let m;
  const rangeRe = /\bpages?\s*(\d{1,3})\s*(?:a|-|–|au)\s*(\d{1,3})\b/g;
  while ((m = rangeRe.exec(norm))) {
    const a = Number(m[1]), b = Number(m[2]);
    const step = a <= b ? 1 : -1;
    for (let v = a; step > 0 ? v <= b : v >= b; v += step) push(v);
  }
  // Listes : « page 5 », « pages 3 et 4 », « p. 7 », « p7 ».
  const listRe = /(?:\bpages?\b|\bp\.?)\s*((?:\d{1,3}\s*(?:,|et)\s*)*\d{1,3})/g;
  while ((m = listRe.exec(norm))) {
    (String(m[1]).match(/\d{1,3}/g) || []).forEach(push);
  }
  const wantsPages = explicit.length > 0
    || /\bpages?\b/.test(norm)
    || /\bp\.?\s*\d/.test(norm);
  let relative = null;
  if (/pages\s+suivantes|suivantes\s+pages|prochaines?\s+pages/.test(norm)) relative = "next2";
  else if (/page\s+suivante|suivante/.test(norm) && wantsPages) relative = "next1";
  else if (/pages\s+precedentes|precedentes\s+pages/.test(norm)) relative = "prev2";
  else if (/page\s+precedente/.test(norm)) relative = "prev1";
  return { explicit, relative, wantsPages };
}

function coursPagesLabel(pages) {
  const arr = [...new Set((pages || []).map((p) => Number(p)).filter((p) => Number.isInteger(p) && p >= 1))].sort((a, b) => a - b);
  if (!arr.length) return "";
  if (arr.length === 1) return `page ${arr[0]}`;
  const consecutive = arr.every((p, i) => i === 0 || p === arr[i - 1] + 1);
  if (consecutive && arr.length >= 3) return `pages ${arr[0]} à ${arr[arr.length - 1]}`;
  return `pages ${arr.slice(0, -1).join(", ")} et ${arr[arr.length - 1]}`;
}

function coursLessonKey(lesson) {
  if (!lesson) return "";
  return `${lesson.subjectKey || ""}|${lesson.titre || ""}|${lesson.classe || ""}`;
}

function coursLessonToMemory(lesson) {
  if (!lesson) return null;
  return {
    subjectKey: lesson.subjectKey || "",
    subjectLabel: lesson.subjectLabel || "",
    niveau: lesson.niveau || "",
    titre: String(lesson.titre || ""),
    classe: String(lesson.classe || ""),
    classes: lesson.classes instanceof Set ? [...lesson.classes] : (Array.isArray(lesson.classes) ? [...lesson.classes] : []),
    contenuText: String(lesson.contenuText || ""),
    statement: String(lesson.statement || ""),
    pdf: lesson.pdf || "",
    pdfLabel: lesson.pdfLabel || "",
    pagesDir: lesson.pagesDir || "",
    nbPages: Number(lesson.nbPages || 0) || 0,
  };
}

function coursLessonFromMemory(mem) {
  if (!mem) return null;
  return {
    ...mem,
    kind: "lecon",
    classes: new Set(Array.isArray(mem.classes) ? mem.classes : coursClasses(mem.classe || "")),
  };
}

function coursMemoryPagesFor(memory, lesson) {
  if (!memory || !lesson) return [];
  const key = coursLessonKey(lesson);
  if (memory.pagesByKey && Array.isArray(memory.pagesByKey[key])) return [...memory.pagesByKey[key]];
  if (memory.focusKey === key && Array.isArray(memory.pages)) return [...memory.pages];
  return [];
}

/* Résout les pages demandées pour une leçon : explicites (« page 5 ») ou
   relatives (« page suivante » par rapport à la mémoire de la conversation),
   toujours bornées au nombre de pages du cours. */
function resolveCoursRequestedPages(lesson, parsed, memory) {
  if (!lesson || !parsed) return [];
  const total = Number(lesson.nbPages || 0) || 0;
  const clamp = (arr) => [...new Set(arr)]
    .filter((p) => Number.isInteger(p) && p >= 1 && (total === 0 || p <= total));
  if (Array.isArray(parsed.explicit) && parsed.explicit.length) {
    return clamp(parsed.explicit);
  }
  if (parsed.relative) {
    const memPages = coursMemoryPagesFor(memory, lesson);
    const last = memPages.length ? Math.max(...memPages) : 1;
    if (parsed.relative === "next1") return clamp([last + 1]);
    if (parsed.relative === "next2") return clamp([last + 1, last + 2]);
    if (parsed.relative === "prev1") return clamp([last - 1]);
    if (parsed.relative === "prev2") return clamp([last - 2, last - 1]);
  }
  return [];
}

/* Mémoire de cours de la conversation (sauvegardée avec l'historique) :
   leçons vues, leçon au centre et pages réellement jointes, pour que les
   questions suivantes (« explique la page 5 », « et la suivante ? »)
   repartent du même cours. */
function coursMemoryFromPlan(plan) {
  if (!plan || !Array.isArray(plan.lessons) || !plan.lessons.length) return null;
  const lessons = plan.lessons.map(coursLessonToMemory).filter(Boolean);
  const pagesByKey = {};
  (plan.images || []).forEach((a) => {
    const lesson = plan.lessons.find((l) => l.titre === a.lessonTitre)
      || (plan.lessons.length === 1 ? plan.lessons[0] : null);
    if (!lesson || !Number.isInteger(a.page)) return;
    const key = coursLessonKey(lesson);
    if (!pagesByKey[key]) pagesByKey[key] = [];
    if (!pagesByKey[key].includes(a.page)) pagesByKey[key].push(a.page);
  });
  const focus = plan.lessons.length === 1 ? plan.lessons[0] : plan.lessons[0];
  const focusKey = coursLessonKey(focus);
  return {
    lessons,
    focusKey,
    focusTitre: focus.titre || "",
    pages: pagesByKey[focusKey] ? [...pagesByKey[focusKey]] : [],
    pagesByKey,
    subjectLabel: plan.subjectLabel || (focus && focus.subjectLabel) || "",
    updatedAt: Date.now(),
  };
}

function clearCoursMemory(conv) {
  if (!conv) return;
  delete conv.cours;
  if (typeof conv.lastImageRef === "number" && conv.messages) {
    const msg = conv.messages[conv.lastImageRef];
    if (msg && msg.coursPages && msg.coursPages.length) conv.lastImageRef = undefined;
  }
  try { saveHistory(); } catch (e) { /* noop */ }
  if (typeof document !== "undefined" && document.getElementById) renderAttachmentTray();
}

function coursRelatedExos(all, lessons, promptTokens, userClass) {
  const lessonTokens = new Set();
  lessons.forEach((l) => coursTokenSet(l.titre).forEach((t) => lessonTokens.add(t)));
  return all
    .filter((item) => item.kind === "exo" && lessons.some((l) => l.subjectKey === item.subjectKey))
    .map((item) => {
      const classOk = !userClass || item.classes.has(userClass)
        || lessons.some((l) => [...item.classes].some((c) => l.classes.has(c)));
      let overlap = 0;
      coursTokenSet(item.titre).forEach((t) => {
        if (promptTokens.has(t) || lessonTokens.has(t)) overlap++;
      });
      return { item, overlap, classOk };
    })
    .filter((x) => x.classOk || x.overlap > 0)
    .sort((a, b) => (b.overlap - a.overlap) || (a.item.titre.localeCompare(b.item.titre)))
    .slice(0, 3)
    .map((x) => x.item);
}

function buildCoursContextNote(plan) {
  // Mode compact (API par défaut, limite de contexte avec images) : note
  // courte calibrée pour rester sous la limite serveur avec 2 pages jointes.
  const compact = !!plan.compact;
  const lines = [];
  lines.push("[COURS DU SITE ÉDUCATIF — à utiliser en priorité pour cette demande]");
  if (plan.mode === "single" && plan.lessons.length === 1) {
    const l = plan.lessons[0];
    lines.push(`Matière : ${l.subjectLabel} — Classe : ${l.classe || plan.userClass || "non précisée"}`);
    lines.push(`Leçon : ${l.titre}`);
    if (l.contenuText) lines.push(`Contenu du site : ${coursClip(l.contenuText, compact ? (plan.focusPageOnly ? 260 : 520) : 1500)}`);
  } else {
    lines.push(`Demande large (${plan.subjectLabel}${plan.userClass ? " " + plan.userClass : ""}) : leçons du site concernées :`);
    plan.lessons.forEach((l) => {
      lines.push(`- ${l.titre} (${l.classe}) : ${coursClip(l.contenuText || l.statement, compact ? 115 : 320)}`);
    });
  }
  if (plan.requestedPages && plan.requestedPages.length) {
    lines.push(`Pages demandées par l'élève : ${coursPagesLabel(plan.requestedPages)}.`);
  }
  if (plan.images.length) {
    const names = plan.images.map((a) => a.name).join(", ");
    lines.push(compact
      ? `Pages jointes : ${names}. Lis-les en priorité, sans inventer ce qui n'y figure pas.`
      : `Pages scannées du cours jointes en images : ${names}. Lis ces pages et fonde-toi dessus en priorité ; si une information n'est pas visible sur les pages jointes, dis-le au lieu de l'inventer.`);
    if (plan.requestedPages && plan.requestedPages.length && plan.attachedPages
      && plan.attachedPages.length < plan.requestedPages.length) {
      lines.push(`Attention : seules ces pages sont jointes ici (${coursPagesLabel(plan.attachedPages)}) ; ne décris pas les autres pages demandées comme si tu les avais lues.`);
    }
  } else if (plan.requestedPages && plan.requestedPages.length && plan.lessons.length === 1 && !plan.lessons[0].pagesDir) {
    lines.push("Aucune page scannée n'existe pour ce cours sur le site : appuie-toi sur le contenu ci-dessus et dis-le si une page précise est demandée.");
  } else if (plan.requestedPages && plan.requestedPages.length && !plan.images.length && plan.lessons.length === 1 && plan.lessons[0].pagesDir) {
    lines.push(`La page demandée (${coursPagesLabel(plan.requestedPages)}) n'existe pas dans ce cours${plan.lessons[0].nbPages ? ` (${plan.lessons[0].nbPages} pages)` : ""} : dis-le clairement à l'élève, puis explique la leçon à partir du contenu ci-dessus.`);
  } else if (plan.lessons.length === 1 && plan.lessons[0].pdf) {
    lines.push(`Ce cours existe en PDF complet sur le site (${plan.lessons[0].pdfLabel || plan.lessons[0].pdf}), mais aucune page n'est jointe ici : appuie-toi sur le contenu ci-dessus.`);
  }
  if (!compact && plan.intent === "exercises" && plan.relatedExos.length) {
    lines.push("Exercices déjà présents sur le site (inspire-toi de leur niveau et de leur style, sans les recopier) : "
      + plan.relatedExos.map((e) => `« ${e.titre} » (${e.classe}) : ${coursClip(e.statement, 260)}`).join(" | "));
  }
  if (plan.intent === "exercises") {
    if (plan.mode === "single") {
      if (plan.focusPageOnly) {
        lines.push(compact
          ? "Consigne : crée 3 exercices nouveaux à partir de la page jointe. Énoncés d'abord sans réponses, puis corrigé détaillé."
          : "Consigne : crée des exercices NOUVEAUX inspirés de la page jointe (notions et méthodes visibles sur cette page uniquement). Énoncés numérotés sans réponses, puis corrigé détaillé, étape par étape.");
      } else {
        lines.push(compact
          ? "Consigne : crée 4 exercices nouveaux progressifs sur cette leçon, d'après les pages jointes et le contenu ci-dessus. Énoncés d'abord sans réponses, puis corrigé détaillé."
          : "Consigne : crée 5 exercices NOUVEAUX et progressifs sur cette leçon, en t'inspirant des pages jointes et du contenu ci-dessus (pas de recopie du corrigé du site). Présente d'abord les énoncés numérotés sans réponses, puis une section « Corrigé » détaillée, étape par étape. Varie les types : calculs d'application, utilisation d'une formule ou d'un théorème, petit problème. Adapte-toi au niveau de la classe.");
      }
    } else {
      lines.push(compact
        ? "Consigne : crée 2 exercices nouveaux par leçon ci-dessus, d'après le contenu et les pages jointes. Énoncés numérotés sans réponses, puis corrigé détaillé."
        : "Consigne : crée un entraînement NOUVEAU à partir du contenu ci-dessus (et des pages jointes s'il y en a) : 2 exercices courts par leçon retenue, du plus simple au plus appliqué. Présente d'abord tous les énoncés numérotés sans réponses, puis une section « Corrigé » détaillée. Termine en proposant de continuer sur une leçon précise ou de refaire un autre entraînement.");
    }
  } else if (plan.mode === "single") {
    if (plan.focusPageOnly) {
      lines.push(compact
        ? "Consigne : explique en détail ce qui est écrit sur la page jointe (définitions, formules, exemples), simplement et dans l'ordre de la page. Termine par 2 questions de vérification sur cette page."
        : "Consigne : explique en détail le contenu de la page jointe, dans l'ordre de la page : ce qui s'y trouve (définitions, propriétés, formules, exemples), comment l'utiliser, puis un exemple concret. Reste fidèle à cette page : n'invente pas de notion absente. Termine par 2 questions de vérification sur cette page, réponses en fin de message.");
    } else {
      lines.push(compact
        ? "Consigne : explique cette leçon simplement (à quoi ça sert, définitions et formules, méthode, exemple corrigé, pièges), d'après les pages jointes et le contenu ci-dessus. Termine par 3 questions de vérification, réponses à la fin."
        : "Consigne : explique cette leçon à un élève de cette classe, en t'appuyant d'abord sur le contenu et les pages ci-dessus. Structure claire : 1) à quoi ça sert en une phrase, 2) définitions et formules essentielles, 3) méthode pas à pas, 4) un exemple concret corrigé, 5) les pièges classiques. Termine par 3 questions de vérification (réponses après un séparateur « Réponses » en fin de message). Reste fidèle au contenu du cours : n'invente pas de notion absente des pages jointes.");
    }
  } else {
    lines.push("Consigne : présente une vue d'ensemble utile de ces leçons (pour chaque : l'objectif en une phrase et 3 points clés maximum), puis demande à l'élève quelle leçon il veut expliquer en détail ou travailler en exercices. Ne prétends pas avoir lu en entier les PDF dont seules les premières pages sont jointes.");
  }
  return lines.join("\n").slice(0, compact ? 760 : COURS_CONTEXT_MAX_CHARS);
}

async function buildCoursPlan(rawText, opts = {}) {
  const chatFreeLimit = !!(opts && opts.chatFreeLimit);
  const memory = (opts && opts.memory && typeof opts.memory === "object") ? opts.memory : null;
  const text = String(rawText || "").trim();
  if (text.length < 3) return null;
  const norm = normalizeCoursText(text);
  const wantsExercise = /(exercices?|exos?\b|entrain|quiz|interroge|teste[- ]moi)/.test(norm);
  const wantsExplain = /(explique|explication|lecon|cours|apprend|comprendre|resume|presente|detaille|revision|reviser|revoir)/.test(norm);
  const mentionsPdf = /(pdf|pages?\b|chapitre|document)/.test(norm);
  const hasMath = /(mathematiques|mathematique|maths?\b|algebre)/.test(norm);
  const hasPC = /(physique|chimie)/.test(norm)
    || /(^| )pc( |$)/.test(" " + norm.replace(/[^a-z0-9]+/g, " ") + " ");
  const userClass = detectCoursClass(norm);
  const parsedPages = parseCoursPages(text);
  const hasPageRequest = parsedPages.explicit.length > 0 || !!parsedPages.relative;
  const normSpace = " " + norm.replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim() + " ";
  const hasCourseRef = parsedPages.wantsPages
    || /(^|\s)(ca|cela|ceci|cette|cet|ces|dessus|suite|encore)(\s|$)/.test(normSpace)
    || /\b(lecon|cours|chapitre)\b/.test(norm);
  if (!wantsExplain && !wantsExercise && !mentionsPdf && !hasMath && !hasPC && !userClass && !hasPageRequest && !hasCourseRef) return null;

  const catalog = await loadCoursCatalog();
  let all = catalog ? flattenCoursCatalog(catalog) : [];
  // Mémoire de la conversation : leçons déjà vues dans ce fil. Si le
  // catalogue est disponible, on retrouve les objets complets ; sinon on
  // réutilise les copies gardées en mémoire (repli hors ligne).
  let memoryLessons = [];
  if (memory && Array.isArray(memory.lessons) && memory.lessons.length) {
    memoryLessons = memory.lessons.map((mem) => {
      const full = all.find((i) => i.kind === "lecon"
        && i.subjectKey === mem.subjectKey && i.titre === mem.titre && i.classe === mem.classe);
      return full || coursLessonFromMemory(mem);
    }).filter(Boolean);
    if (!all.length) all = memoryLessons;
  }
  if (!all.length) return null;

  let pool = all.filter((i) => i.kind === "lecon");
  if (hasMath && !hasPC) pool = pool.filter((i) => i.subjectKey === "math");
  else if (hasPC && !hasMath) pool = pool.filter((i) => i.subjectKey === "pc");
  if (!pool.length) return null;

  const promptTokens = coursTokenSet(text);
  const promptSpace = norm.replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
  const scored = pool.map((item) => {
    const titleTokens = coursTokenSet(item.titre);
    let overlap = 0;
    titleTokens.forEach((t) => { if (promptTokens.has(t)) overlap++; });
    const titleSpace = normalizeCoursText(item.titre).replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    const exact = !!titleSpace && promptSpace.includes(titleSpace);
    let contentOverlap = 0;
    coursTokenSet(item.contenuText + " " + item.statement).forEach((t) => {
      if (t.length >= 4 && promptTokens.has(t)) contentOverlap++;
    });
    let score = exact ? 14 : overlap * 6;
    score += Math.min(contentOverlap, 4) * 2;
    if (userClass) score += item.classes.has(userClass) ? 5 : -5;
    if (item.pdf && (mentionsPdf || wantsExplain)) score += 2;
    if (item.subjectKey === "math" && hasMath) score += 2;
    if (item.subjectKey === "pc" && hasPC) score += 2;
    return { item, score, overlap, contentOverlap, exact };
  }).sort((a, b) => (b.score - a.score) || (b.overlap - a.overlap) || (b.contentOverlap - a.contentOverlap));

  if (!scored.length) return null;
  const top = scored[0];
  const second = scored[1] || { score: -Infinity, exact: false, overlap: 0, contentOverlap: 0 };
  const intent = wantsExercise ? "exercises" : "explain";
  const contentSpecific = top.contentOverlap >= 2
    || (top.contentOverlap >= 1 && second.contentOverlap < top.contentOverlap);
  const looksSpecific = top.exact || top.overlap >= 1 || contentSpecific;

  // Suivi dans la même conversation : si l'élève parle d'une page ou du
  // cours en mémoire (« explique la page 5 », « et la suivante ? ») sans
  // redonner la matière ou le titre, on reprend la leçon mémorisée.
  let memoryFocusLesson = null;
  let useMemoryPlan = false;
  if (memoryLessons.length && (hasPageRequest || hasCourseRef) && !looksSpecific) {
    let memPool = memoryLessons;
    if (hasMath && !hasPC) memPool = memPool.filter((l) => l.subjectKey === "math");
    else if (hasPC && !hasMath) memPool = memPool.filter((l) => l.subjectKey === "pc");
    if (memPool.length) {
      const scoredMem = memPool.map((item) => {
        const titleTokens = coursTokenSet(item.titre);
        let overlap = 0;
        titleTokens.forEach((t) => { if (promptTokens.has(t)) overlap++; });
        const titleSpace = normalizeCoursText(item.titre).replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
        const exact = !!titleSpace && promptSpace.includes(titleSpace);
        let contentOverlap = 0;
        coursTokenSet(item.contenuText + " " + item.statement).forEach((t) => {
          if (t.length >= 4 && promptTokens.has(t)) contentOverlap++;
        });
        return { item, overlap, exact, contentOverlap };
      }).sort((a, b) => (b.overlap - a.overlap) || (b.contentOverlap - a.contentOverlap));
      const bestMem = scoredMem[0];
      if (bestMem && (bestMem.exact || bestMem.overlap >= 1 || bestMem.contentOverlap >= 1)) {
        memoryFocusLesson = bestMem.item;
      } else {
        const focus = memPool.find((l) => coursLessonKey(l) === (memory && memory.focusKey)) || memPool[0];
        if (focus && (!userClass || focus.classes.has(userClass))) memoryFocusLesson = focus;
      }
      useMemoryPlan = !!memoryFocusLesson;
    }
  }

  let mode = "single";
  let lessons = null;
  if (useMemoryPlan) {
    mode = "single";
    lessons = [memoryFocusLesson];
  } else if (looksSpecific) {
    const near = scored.filter((s) => s.score >= top.score - 2 && (s.exact || s.overlap >= 1));
    if (near.length > 1 && top.score - second.score <= 2 && !(top.exact && !second.exact) && !hasPageRequest) {
      mode = "broad";
      lessons = near.slice(0, 4).map((s) => s.item);
    } else {
      lessons = [top.item];
    }
  } else if (hasPageRequest && (hasMath || hasPC || userClass)) {
    // Page précise mais leçon non nommée (et pas de mémoire) : travailler
    // sur la meilleure leçon restante plutôt qu'une vue d'ensemble.
    mode = "single";
    lessons = [top.item];
  } else if ((hasMath || hasPC) && (wantsExplain || wantsExercise || userClass)) {
    mode = "broad";
    let candidates = scored
      .filter((s) => !userClass || s.item.classes.has(userClass))
      .map((s) => s.item);
    if (hasMath && !hasPC) candidates = candidates.filter((i) => i.subjectKey === "math");
    if (hasPC && !hasMath) candidates = candidates.filter((i) => i.subjectKey === "pc");
    lessons = candidates.slice(0, intent === "exercises" ? 3 : 6);
    if (!lessons.length) { mode = "single"; lessons = [top.item]; }
  } else {
    return null;
  }
  if (!lessons.length) return null;

  const focusLesson = lessons[0];
  let requestedPages = [];
  let focusPageOnly = false;
  let images = [];
  if (mode === "single") {
    if (hasPageRequest) {
      // L'élève a choisi sa page (« page 5 », « pages 3 et 4 », « la
      // suivante ») : on joint exactement ces pages de la leçon retenue.
      requestedPages = resolveCoursRequestedPages(focusLesson, parsedPages, memory);
      if (!requestedPages.length && parsedPages.explicit.length) {
        // Numéro hors du cours : on le garde dans la note pour le signaler,
        // mais aucune image inexistante n'est jointe.
        requestedPages = [...parsedPages.explicit];
      }
      focusPageOnly = true;
      images = coursPageAttachmentsForPages(focusLesson, requestedPages);
    } else if (useMemoryPlan) {
      // Question de suivi sur le cours en mémoire : on re-joint les pages
      // déjà mises en mémoire pour cette leçon.
      const memPages = coursMemoryPagesFor(memory, focusLesson);
      images = memPages.length
        ? coursPageAttachmentsForPages(focusLesson, memPages)
        : coursPageAttachments(focusLesson, intent === "exercises" ? 4 : 3);
    } else {
      images = coursPageAttachments(focusLesson, intent === "exercises" ? 4 : 3);
    }
  } else if (intent === "exercises") {
    for (const l of lessons) {
      images.push(...coursPageAttachments(l, 1));
      if (images.length >= 3) break;
    }
  } else {
    for (const l of lessons) {
      images.push(...coursPageAttachments(l, 1));
      if (images.length >= MAX_IMAGES_PER_REQUEST) break;
    }
  }
  images = images.slice(0, MAX_IMAGES_PER_REQUEST);

  // API par défaut (chat-free-gpt) : limite de contexte serveur quand des
  // images sont jointes (vérifié en réel) — leçon précise : 2 pages +
  // contexte court ; entraînement large : 2 pages + contexte court ;
  // vue d'ensemble large : pas d'image, contexte complet en texte seul.
  let compact = false;
  if (chatFreeLimit) {
    if (mode === "single") {
      images = images.slice(0, 2);
      compact = images.length > 0;
    } else if (intent === "exercises") {
      images = images.slice(0, 2);
      compact = images.length > 0;
    } else {
      images = [];
    }
  }
  const attachedPages = images
    .filter((a) => !a.lessonTitre || a.lessonTitre === focusLesson.titre)
    .map((a) => a.page)
    .filter((p) => Number.isInteger(p));

  const plan = {
    intent, mode, lessons, images, userClass, compact,
    requestedPages, attachedPages, focusPageOnly,
    fromMemory: useMemoryPlan,
    relatedExos: coursRelatedExos(all, lessons, promptTokens, userClass),
    subjectLabel: lessons[0] ? lessons[0].subjectLabel : (hasPC && !hasMath ? "Physique-Chimie" : "Mathématiques"),
    note: "",
  };
  plan.note = buildCoursContextNote(plan);
  return plan;
}

// Petit crochet de test/debug (utilisé par les tests automatisés du dépôt).
if (typeof window !== "undefined") {
  window.BrunoCours = { loadCatalog: loadCoursCatalog, buildPlan: buildCoursPlan, flatten: flattenCoursCatalog, parsePages: parseCoursPages, memoryFromPlan: coursMemoryFromPlan };
}

/* ---------- Modèles (liste authentique testée le 2026-09-05) ----------
   ⚠️ L'API historique chat-free-gpt ne fait tourner qu'UN modèle gratuit
   authentique : gpt-5.6-luna (ChatGPT). Les 37 autres noms (gpt-5.x,
   gpt-4.x, o1/o3, claude-*, gemini-*, deepseek-*, llama, grok, qwen,
   mixtral) répondaient tous « ChatGPT / créé par OpenAI » quand on leur
   demandait « qui es-tu ? » : le backend les acceptait mais retombait
   silencieusement sur le même moteur → retirés (HTTP 400 désormais).
   Les groupes UnlimitedAI / ChatiPro / Lumo utilisent d'AUTRES APIs
   (bon-api-fiable, chatipro, lumo) qui, elles, font tourner les modèles
   annoncés (vérifié le 2026-09-05). */
const MODELS = {
  "ChatGPT": [
    ["gpt-5.6-luna", "gpt-5.6-luna (défaut)"],
  ],
  "Mercury · Inception": [
    ["mercury-3", "Mercury 3 · rapide + vision"],
  ],
  "ZenMux · Gratuit": [
    ["z-ai/glm-4.6v-flash-free", "GLM 4.6V Flash · vision (secours Dots3)"],
    ["dots-studio/dots3-note-prev", "Dots3-Note Preview · gratuit + vision"],
  ],
  "Poe · Gratuit": [
    ["gemma-4-31b", "Gemma 4 31B · gratuit + vision"],
    ["gemma-4-26b-a4b-el", "Gemma 4 26B · rapide + vision"],
    ["nova-lite-1.0", "Nova Lite 1.0 · vision"],
    ["nova-micro-1.0", "Nova Micro 1.0 · texte seul"],
    ["nova-lite-2", "Nova Lite 2 · vision"],
    ["grok-imagine-video", "🎬 Grok Imagine Video · crédit Poe requis"],
  ],
  "ChatiPro": [
    ["gpt-6-luna", "GPT-6 Luna · smart"],
    ["gemini-3.1-flash-lite", "Gemini 3.1 Flash-Lite · rapide"],
    ["anthropic/claude-haiku-5.5", "Claude Haiku 5.5 · naturel"],
    ["deepseek/deepseek-v4.1-flash", "DeepSeek V4.1 Flash · documents longs"],
    ["qwen/qwen3.7-flash", "Qwen 3.7 Flash · contexte énorme"],
    ["meta-llama/llama-4-scout", "Llama 4 Scout · open-source"],
    ["mistralai/mistral-small-2603", "Mistral Small · européen"],
  ],
  "Lumo (Proton)": [
    ["lumo-max", "Lumo 2.0 Max"],
    ["lumo", "Lumo 2.0 (léger)"],
  ],
  "InfinityRouter · Illimité ♾️": [
    ["infinity-deepseek", "DeepSeek V4.1 Flash · illimité"],
    ["infinity-minimax", "MiniMax M3 · illimité"],
    ["infinity-claude", "Claude Haiku 5.5 · illimité + Vision + SVG"],
  ],
  "Bansos · Gratuit ♾️ (12 modèles)": [
    ["claude-fable-5.2", "Claude Fable 5.2 · rapide"],
    ["claude-opus-5.5", "Claude Opus 5.5 · avancé + vision"],
    ["gpt-6.3-astra", "GPT-6.3 Astra · récent + vision"],
    ["gpt-6.2-sol", "GPT-6.2 Sol · + vision"],
    ["gemini-4-carbon", "Gemini 4 Carbon · + vision"],
    ["gemini-4-neon", "Gemini 4 Neon · + vision"],
    ["qwen4-max", "Qwen 4 Max · + vision"],
    ["kimi-k3.1-pro", "Kimi K3.1 Pro · + vision"],
    ["glm-5.4", "GLM 5.4 · + vision"],
    ["minimax-m4", "MiniMax M4 · + vision"],
    ["deepseek-v4.1-flash-1017", "DeepSeek V4.1 Flash (1017) · rapide + vision"],
    ["deepseek-v4.1-flash-1214", "DeepSeek V4.1 Flash (1214) · rapide + vision"],
  ],
  "FreeModel · Gratuit ♾️ (6 modèles)": [
    ["fm-claude-haiku-5.5", "Claude Haiku 5.5 · gratuit + vision"],
    ["fm-gpt-6.2-astra", "GPT-6.2 Astra · gratuit + vision"],
    ["fm-gpt-6-luna", "GPT-6 Luna · gratuit + vision"],
    ["fm-grok-4.7", "Grok 4.7 · gratuit + vision"],
    ["fm-glm-5.3-flash", "GLM-5.3 Flash · gratuit, texte seul"],
    ["fm-deepseek-v4.1-flash-1017", "DeepSeek V4.1 Flash (1017) · gratuit + vision"],
  ],
  "Groq · Gratuit (chat + vision)": [
    ["groq-qwen3.8", "Qwen 3.8 27B · vision (Groq, préversion)"],
    ["groq-gpt-oss-120b", "GPT-OSS 120B · texte (Groq)"],
    ["groq-gpt-oss-20b", "GPT-OSS 20B · rapide (Groq)"],
    ["groq-safeguard", "GPT-OSS Safeguard 20B · modération (Groq)"],
  ],
  "🖼️ Images": [
    ["__img_gen__", "🎨 générer une image"],
    ["__img_edit__", "🖌️ modifier une image jointe"],
    ["__picyep_gen__", "🎨 PicYep · générer (anonyme)"],
    ["__picyep_edit__", "🖌️ PicYep · modifier (anonyme)"],
  ],
  "Réservés PRO 🔒": [
    ["gpt-5.6-terra", "gpt-5.6-terra (PRO)"],
    ["gpt-4o", "gpt-4o (PRO)"],
  ],
};
const PRO_MODELS = new Set(["gpt-5.6-terra", "gpt-4o"]);

/* Modèles servis par l'API UnlimitedAI Bridge (API_URL_2).
   RETIRÉS DU MENU le 2026-12-23 : unlimitedai.org exige une vérification humaine,
   les 8 modèles ne répondent plus. Le routage reste prêt si le service rouvre :
   il suffira de remettre le groupe dans MODELS (et la vision dans VISION_MODELS). */
const UAI_MODELS = new Set([
  "claude", "chatgpt", "gemini", "deepseek",
  "grok", "perplexity", "meta", "qwen",
]);

/* Modèles servis par Mercy API (Inception Labs). */
const MERCURY_MODELS = new Set(["mercury-3"]);

/* Modèles multimodaux gratuits servis par Zemux API (passerelle ZenMux). */
const ZENMUX_MODELS = new Set([
  "z-ai/glm-4.6v-flash-free",
  "dots-studio/dots3-note-prev",
]);

/* AJOUT — modèles servis par l'API Poe (API_URL_POE). */
const POE_VIDEO_MODEL = "grok-imagine-video";
const POE_MODELS = new Set([
  "gemma-4-31b", "gemma-4-26b-a4b-el",
  "nova-lite-1.0", "nova-micro-1.0", "nova-lite-2",
  POE_VIDEO_MODEL,
]);

/* AJOUT — Groq (Cloudflare Worker groq-api). Clés de menu préfixées « groq- »
   traduites vers les identifiants réels Groq côté site. Vision : qwen3.8 seul.
   Images : 3 max, 4 Mo max chacune (limites Groq). */
const API_BASE_GROQ = "https://groq-api.brunorakotomalala859.workers.dev";
const API_URL_GROQ = `${API_BASE_GROQ}/prompt`;
const GROQ_MODEL_MAP = {
  "groq-qwen3.8": "qwen/qwen3.8-27b",
  "groq-gpt-oss-120b": "openai/gpt-oss-120b",
  "groq-gpt-oss-20b": "openai/gpt-oss-20b",
  "groq-safeguard": "openai/gpt-oss-safeguard-20b",
};
const GROQ_MODELS = new Set(Object.keys(GROQ_MODEL_MAP));
const GROQ_VISION_MODELS = new Set(["groq-qwen3.8"]);
const GROQ_MAX_IMAGES = 3;

/* InfinityRouter — modèles illimités via wrapper Vercel */
const INFINITY_MODELS = new Set([
  "infinity-deepseek",
  "infinity-minimax",
  "infinity-claude",
]);
const INFINITY_MODEL_MAP = {
  "infinity-deepseek": "deepseek-v4.1-flash-1017",
  "infinity-minimax": "minimax-m3",
  "infinity-claude": "claude-haiku-5-5",
};
/* Modèles InfinityRouter confirmés par /api/status (vide = groupe masqué). */
const infinityReady = new Set();

/* AJOUT — Bansos : 12 modèles gratuits via wrapper Vercel. La continuité de
   conversation est gérée par l'API elle-même (uid par conversation du site,
   historique Redis côté serveur) : le prompt n'embarque jamais l'historique. */
const BANSOS_MODELS = new Set([
  "claude-fable-5.2", "claude-opus-5.5", "gpt-6.3-astra", "gpt-6.2-sol",
  "gemini-4-carbon", "gemini-4-neon", "qwen4-max", "kimi-k3.1-pro",
  "glm-5.4", "minimax-m4", "deepseek-v4.1-flash-1017", "deepseek-v4.1-flash-1214",
]);

/* AJOUT — FreeModel (via wrapper, cles FREEMODEL_* cote serveur) : les
   6 modeles du plan gratuit, verifies en reel le 26/12/2026. Cles de menu
   prefixees "fm-" (ids reels dans FREEMODEL_MODEL_MAP) pour eviter les
   collisions avec Bansos (deepseek-v4.1-flash-1017) et ChatiPro (gpt-6-luna).
   glm-5.3-flash est le seul sans vision sur les 6. */
const FREEMODEL_MODELS = new Set([
  "fm-claude-haiku-5.5", "fm-gpt-6.2-astra", "fm-gpt-6-luna",
  "fm-grok-4.7", "fm-glm-5.3-flash", "fm-deepseek-v4.1-flash-1017",
]);
const FREEMODEL_MODEL_MAP = {
  "fm-claude-haiku-5.5": "claude-haiku-5.5",
  "fm-gpt-6.2-astra": "gpt-6.2-astra",
  "fm-gpt-6-luna": "gpt-6-luna",
  "fm-grok-4.7": "grok-4.7",
  "fm-glm-5.3-flash": "glm-5.3-flash",
  "fm-deepseek-v4.1-flash-1017": "deepseek-v4.1-flash-1017",
};
const FREEMODEL_VISION_MODELS = new Set([
  "fm-claude-haiku-5.5", "fm-gpt-6.2-astra", "fm-gpt-6-luna",
  "fm-grok-4.7", "fm-deepseek-v4.1-flash-1017",
]);

/* Modèles compatibles IMAGE (vision) : gpt-5.6-luna (API historique),
   Mercury via mercury-decide, GLM 4.6V et Dots3-Note via ZenMux, Poe et Lumo. */
const VISION_MODELS = new Set([
  "gpt-5.6-luna", "mercury-3",
  "infinity-deepseek", "infinity-minimax", "infinity-claude",
  "z-ai/glm-4.6v-flash-free", "dots-studio/dots3-note-prev",
  "lumo-max", "lumo",
  "gemma-4-31b", "gemma-4-26b-a4b-el", "nova-lite-1.0", "nova-lite-2", POE_VIDEO_MODEL,
  ...BANSOS_MODELS,
  ...FREEMODEL_VISION_MODELS,
  ...GROQ_VISION_MODELS,
]);

/* Modèles servis par l'API ChatiPro (API_URL_3). */
const CHATI_MODELS = new Set([
  "gpt-6-luna", "gemini-3.1-flash-lite", "anthropic/claude-haiku-5.5",
  "deepseek/deepseek-v4.1-flash", "qwen/qwen3.7-flash",
  "meta-llama/llama-4-scout", "mistralai/mistral-small-2603",
]);

/* Modèles « image » ChatiPro — entrées spéciales du sélecteur : la génération
   (🎨) et la modification (🖌️) sont deux modèles séparés, visibles dans le menu. */
/* Modèles servis par l'API Lumo (API_URL_LUMO) — Lumo 2.0 Max (Proton). */
const LUMO_MODELS = new Set(["lumo-max", "lumo"]);

const IMG_GEN_MODEL = "__img_gen__";
const IMG_EDIT_MODEL = "__img_edit__";
const IMAGE_MODELS = new Set([IMG_GEN_MODEL, IMG_EDIT_MODEL]);

/* AJOUT — PicYep : génération / modification d'image (flux visiteur anonyme).
   Servi par chatipro.vercel.app/api/picyep/* (module PicYep du dépôt chatipro).
   La logique ChatiPro existante (runImageRequest) n'est pas touchée : PicYep
   est un flux dédié, sélectionné via deux nouvelles entrées du menu « 🖼️ Images ». */
const API_BASE_PICYYEP = "https://chatipro.vercel.app";
const API_PICYYEP_IMAGE = `${API_BASE_PICYYEP}/api/picyep/image`;
const API_PICYYEP_IMAGE_EDIT = `${API_BASE_PICYYEP}/api/picyep/image/edit`;
const PICYYEP_GEN_MODEL = "__picyep_gen__";
const PICYYEP_EDIT_MODEL = "__picyep_edit__";
const PICYYEP_IMAGE_MODELS = new Set([PICYYEP_GEN_MODEL, PICYYEP_EDIT_MODEL]);
// Étend le set IMAGE_MODELS (const Set mutable) : les modèles PicYep sont
// traités comme des modèles « image » pour la restauration du modèle de chat.
IMAGE_MODELS.add(PICYYEP_GEN_MODEL);
IMAGE_MODELS.add(PICYYEP_EDIT_MODEL);
function resolvePicYepMode(selModel) {
  if (selModel === PICYYEP_GEN_MODEL) return "gen";
  if (selModel === PICYYEP_EDIT_MODEL) return "edit";
  return null;
}

/* ---------- État ---------- */
const store = {
  uid: "",
  history: [],          // conversations
  activeId: null,
  sending: false,
  attachments: [],      // {type:'data'|'url', name, value}
  pdfs: [],             // AJOUT : PDF joints {name, text, pages} — texte extrait dans le navigateur
  mode: "chat",         // "chat" | "gen" (🎨 générer) | "edit" (🖼️ modifier)
  lastChatModel: null,  // dernier modèle de chat (restauré après une image)
};

const LS_HISTORY = "lumina.chat.history.v1";
const LS_UID = "lumina.chat.uid";
const LS_ACTIVE = "lumina.chat.active.v1";

/* ---------- Helpers DOM ---------- */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const el = (tag, cls, html) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html !== undefined) node.innerHTML = html;
  return node;
};

function uid() {
  try {
    if (crypto.randomUUID) return crypto.randomUUID();
  } catch (e) { /* noop */ }
  return "u-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/* ---------- Stockage ---------- */
function saveHistory() {
  try {
    localStorage.setItem(LS_HISTORY, JSON.stringify(store.history));
    localStorage.setItem(LS_ACTIVE, store.activeId || "");
  } catch (e) { /* quota */ }
}
function loadHistory() {
  try {
    store.history = JSON.parse(localStorage.getItem(LS_HISTORY)) || [];
    store.activeId = localStorage.getItem(LS_ACTIVE) || null;
  } catch (e) {
    store.history = [];
    store.activeId = null;
  }
}

function getConversation(id) {
  return store.history.find((c) => c.id === id) || null;
}

/* Les anciennes conversations peuvent encore mémoriser un modèle Mercury
   retiré du sélecteur. Elles basculent silencieusement vers le seul modèle
   Mercury désormais proposé, sans modifier l'attribution des anciens messages. */
function migrateRemovedMercurySelections() {
  let historyChanged = false;
  for (const conv of store.history) {
    const model = String(conv && conv.model || "");
    if (model.startsWith("mercury-") && !MERCURY_MODELS.has(model)) {
      conv.model = "mercury-3";
      historyChanged = true;
    }
  }
  if (historyChanged) saveHistory();
  try {
    const vision = localStorage.getItem(LS_VISION_MODEL) || "";
    if (vision.startsWith("mercury-") && !MERCURY_MODELS.has(vision)) {
      localStorage.setItem(LS_VISION_MODEL, "mercury-3");
    }
  } catch (e) { /* stockage indisponible : aucune migration nécessaire */ }
}

/* ---------- Rendu Markdown sécurisé ---------- */
function escapeHtml(s) {
  return s
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function renderInline(text) {
  let s = escapeHtml(text);
  // images ![alt](url)
  s = s.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g,
    (_m, alt, url) => `<img src="${url}" alt="${alt}" loading="lazy" onclick="window.Lumina.openImage('${url.replace(/'/g, "\\'")}')" />`);
  // liens [texte](url)
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    (_m, label, url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`);
  // gras
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  // italique
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  // code inline
  s = s.replace(/`([^`\n]+)`/g, "<code class='inline'>$1</code>");

  // AJOUT — exposants/indices Unicode (x², n₀, x⁻¹…) : vrais <sup>/<sub>
  // pour un rendu net et uniforme, y compris dans les réponses qui n'utilisent
  // pas LaTeX. Les segments <code> sont préservés (un « x^2 » en code reste).
  s = unicodeSupSubToHtml(s);
  return s;
}

/* ---------- AJOUT — exposants / indices Unicode → <sup> / <sub> ---------- */
const SUP_CHARS = {
  "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5",
  "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9",
  "⁺": "+", "⁻": "−", "⁼": "=", "⁽": "(", "⁾": ")",
};
const SUB_CHARS = {
  "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5",
  "₆": "6", "₇": "7", "₈": "8", "₉": "9",
  "₊": "+", "₋": "−", "₌": "=", "₍": "(", "₎": ")",
};

function unicodeSupSubToHtml(s) {
  const codes = [];
  let t = String(s).replace(
    /<code[^>]*>[\s\S]*?<\/code>/g,
    (m) => "\u0002" + (codes.push(m) - 1) + "\u0002"
  );
  t = t.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾]+/g,
    (m) => "<sup>" + m.replace(/./g, (c) => SUP_CHARS[c] || c) + "</sup>");
  t = t.replace(/[₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎]+/g,
    (m) => "<sub>" + m.replace(/./g, (c) => SUB_CHARS[c] || c) + "</sub>");
  return t.replace(/\u0002(\d+)\u0002/g, (_m, i) => codes[+i]);
}

const LATEX_ENV_RE = /(?<!\$)\\begin\{(array|matrix|pmatrix|bmatrix|vmatrix|Vmatrix|smallmatrix|cases|dcases|rcases|aligned|alignedat|gathered|split|equation|align|eqnarray)\}[\s\S]*?\\end\{\1\}(?!\$)/g;

/* Enveloppe en mode display \[ … \] les environnements LaTeX sans
   délimiteurs (\begin{array}…\end{array} seul, sans $ ni \[ … \]). */
function wrapBareEnvironments(content) {
  return String(content).replace(LATEX_ENV_RE, (m) => "\\[" + m + "\\]");
}

/* AJOUT — formule LaTeX « nue » sur une ligne dédiée : certains modèles
   (Lumo en tête) écrivent parfois \frac{x}{y} SANS délimiteurs. La ligne
   reste alors en texte brut (backslashes visibles). Si la ligne contient
   une commande LaTeX et n'est PAS une phrase en clair (≤ 2 mots hors
   commandes), on l'enveloppe en display (deux dollars) pour que KaTeX la
   rende (barre de fraction horizontale, puissances, indices…). */
function isBareLatexFormulaLine(t) {
  if (!t || t.length > 300) return false;
  // déjà délimité (ou environnement) : KaTeX s'en charge
  if (/\$|\\\[|\\\]|\\\(|\\\)|\\begin\{/.test(t)) return false;
  // pas de commande LaTeX → rien à envelopper
  if (!/\\[A-Za-z]{2,}/.test(t)) return false;
  // mots « en clair » restants (≥ 2 lettres, commandes et symboles retirés) :
  // une vraie phrase (≥ 3 mots) n'est pas une formule à envelopper entière.
  const stripped = t
    .replace(/\\[A-Za-z]+/g, " ")
    .replace(/[0-9{}^_=+\-*/÷×.,;:()\[\]|<>~!?'"’`′″→−–—%√∫∑∏∞∈≈≠±]/g, " ");
  const words = stripped.split(/\s+/).filter((w) => w.length >= 2);
  return words.length <= 2;
}

/* AJOUT — rendu fiable des maths des différentes API :
   - normalise les backslashes doublés des commandes (\\frac → \frac) ;
   - Mercury 3 double aussi les délimiteurs et échappements LaTeX
     (\\[...\\], \\(...\\), \\{...\\}, \\,), qu'il faut ramener à un seul
     backslash pour que KaTeX les reconnaisse ;
   - préserve les doubles backslashes suivis d'un espace ou d'un saut de ligne,
     qui sont de vrais séparateurs de lignes dans les tableaux LaTeX. */
function normalizeMathBackslashes(content) {
  return String(content)
    .replace(/\\(?=\\(?=[a-zA-Z]))/g, "")
    .replace(/\\\\(?=[\[\](){}%,;:!_#$&|])/g, "\\");
}

function ensureMathDelimiters(content) {
  const s = String(content);
  return /\$|\\\[|\\\(/.test(s) ? s : "\\[" + s + "\\]";
}

/* ===================== AJOUT — maths toujours bien rendues =====================
   Le modèle écrit parfois des formules SANS délimiteurs (« La réponse est
   \frac{1}{2} »), avec des puissances/indices en clair (« x^2 », « x_1 »),
   des radicaux Unicode (« √9 ») ou des fractions obliques (« 17/20 »).
   Ces extraits resteraient en texte brut (backslashes, caret, barre oblique).
   extractInlineMath les enveloppe en LaTeX délimité pour que KaTeX les rende :
   fractions à barre horizontale, puissances, indices, racines, symboles. */

/* Normalise le contenu d'une formule déjà délimitée (ou extraite) :
   - √9 / sqrt(16) → \sqrt{…} (radical avec barre horizontale) ;
   - x^(2) → x^{(2)} ; x^12 → x^{12} (sinon KaTeX rend x¹ suivi de 2) ;
   - a/b, 17/20, (x+1)/2 → \frac{…}{…} (barre horizontale) — les dates
     (12/05/2026), les années (2025/2026) et les fonctions (sin(x)/cos(x))
     ne sont pas touchées. */
function normalizeMathContent(s) {
  s = String(s);
  s = s.replace(/√\s*\(([^()]*)\)/g, "\\sqrt{$1}")
    .replace(/√\s*\{([^{}]*)\}/g, "\\sqrt{$1}")
    .replace(/√\s*([A-Za-z0-9]+)/g, "\\sqrt{$1}")
    .replace(/(^|[^A-Za-z\\])sqrt\s*\(([^()]*)\)/g, "$1\\sqrt{$2}");
  s = s.replace(/([\^_])\(([^()]*)\)/g, "$1{($2)}");
  s = s.replace(/([\^_])(\d{2,})/g, "$1{$2}");
  s = s.replace(
    /(?<![\dA-Za-z\/])(\d+(?:[.,]\d+)?[A-Za-z0-9]*|[A-Za-z]|\([^()\n]*\))\s*\/\s*(\d+(?:[.,]\d+)?[A-Za-z0-9]*|[A-Za-z])(?![\dA-Za-z\/])/g,
    (m, a, b) => {
      if (/^\d{4}$/.test(a) && /^\d{4}$/.test(b)) return m; // année : 2025/2026
      if (/^\d{2,}[A-Za-z]/.test(a) || /^\d{2,}[A-Za-z]/.test(b)) return m; // 24/48h, 72h
      if (a[0] === "(") a = a.slice(1, -1);
      return "\\frac{" + a + "}{" + b + "}";
    }
  );
  return s;
}

/* Heuristique « ce dollar-délimiteur est une formule, pas un prix » :
   $10 et $20 (prix) restent du texte ; $x^2$, $17/20$, $E = mc^2$ sont
   des maths. Le dollar reste ensuite géré par KaTeX auto-render. */
function looksLikeInlineMath(inner) {
  const s = String(inner).trim();
  if (!s || s.length > 600) return false;
  if (/[\\^_{}=<>|]/.test(s)) return true;                       // LaTeX, puissances, indices, égalités
  if (/[∑∏∫√∞≤≥≈≠±×÷→←∈∀∃⋅·′″°π]/.test(s)) return true;         // symboles mathématiques
  if (/(?<![\d\/])\d+(?:[.,]\d+)?\s*\/\s*\d+(?![\d\/])/.test(s)) return true; // 17/20, 1/2
  if (/(?:^|[^A-Za-z0-9])[A-Za-z]\s*\/\s*[A-Za-z0-9]/.test(s)) return true;   // x/2, a/b
  if (/[+\-*/×÷=]/.test(s) && !/[A-Za-zàâäéèêëïîôöùûüçœ]{3,}/i.test(s)) return true; // « 2 + 2 » sans phrase
  if (/^[A-Za-zπαβγθμσωΔλφψεηκρτξζδ](?:\s*\(\s*[A-Za-z0-9]\s*\))?$/.test(s)) return true; // $x$, $f(x)$
  return false;
}

/* Lecture d'un groupe {…} équilibré (i pointe sur '{') → index après '}'. */
function readBraceGroup(s, i) {
  if (s[i] !== "{") return -1;
  let d = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === "{") d++;
    else if (s[k] === "}") { d--; if (!d) return k + 1; }
  }
  return -1;
}

const LATEX_SKIP_CMDS = new Set([
  "begin", "end", "label", "ref", "cite", "tag", "nonumber",
  "displaystyle", "textstyle", "scriptstyle", "limits", "nolimits",
  "right", "middle",
]);
const LATEX_TWO_ARG = new Set(["frac", "dfrac", "tfrac", "cfrac", "binom", "dbinom", "tbinom"]);
const LATEX_ONE_ARG = new Set([
  "text", "textrm", "textbf", "textit", "texttt", "mathrm", "mathbf", "mathit",
  "mathsf", "mathtt", "mathbb", "mathcal", "mathfrak", "boldsymbol",
  "hat", "bar", "vec", "overline", "underline", "tilde", "widehat", "widetilde",
  "dot", "ddot", "operatorname", "stackrel", "substack", "color", "boxed", "phantom",
]);
const LATEX_TOKEN_ARG = new Set([
  "hat", "bar", "vec", "tilde", "dot", "ddot", "widehat", "widetilde",
  "overline", "underline",
]);
const LATEX_BIG = /^(big|Big|bigg|Bigg)[lrm]?$/;

/* Enveloppe en $…$ les commandes LaTeX nues : \frac{1}{2}, \sqrt{x},
   \pi, \left( … \right), \big( … push() crée le bloc maths (délimité). */
function wrapBareCommands(s, push) {
  let out = "", i = 0;
  while (i < s.length) {
    if (s[i] !== "\\") { out += s[i]; i++; continue; }
    const m = /^\\([A-Za-z]+)/.exec(s.slice(i));
    if (!m) { out += s[i]; i++; continue; }
    const name = m[1];

    // \left( … \right) : étendue jusqu'au \right apparié (sinon on n'y touche pas)
    if (name === "left") {
      const re = /\\(left|right)/g;
      re.lastIndex = i + m[0].length;
      let depth = 1, end = -1, mm;
      while ((mm = re.exec(s))) {
        if (mm[1] === "left") depth++;
        else { depth--; if (!depth) { end = re.lastIndex; break; } }
      }
      if (end > 0) {
        // délimiteur éventuel après \right ( ) ] . \{ …
        if (s[end] && /[()\[\].|]/.test(s[end])) end++;
        else if (s[end] === "\\") { const d = /^\\[A-Za-z]+/.exec(s.slice(end)); if (d) end += d[0].length; }
        out += push("math-inline", "$" + s.slice(i, end) + "$");
        i = end;
        continue;
      }
      out += s[i]; i++; continue; // \left sans \right : on laisse tel quel
    }
    if (LATEX_SKIP_CMDS.has(name)) { out += s[i]; i++; continue; }

    let j = i + m[0].length;
    // [n] optionnel (\sqrt[3]{8})
    if (s[j] === "[") {
      const e = s.indexOf("]", j);
      if (e > 0 && e - j <= 6) j = e + 1;
    }
    if (LATEX_TWO_ARG.has(name)) {
      if (s[j] === "{") { const e = readBraceGroup(s, j); if (e > 0) j = e; }
      else if (j < s.length && !/\s/.test(s[j])) j++;              // \frac12 (jetons nus)
      if (j < s.length && !/\s/.test(s[j])) {
        if (s[j] === "{") { const e = readBraceGroup(s, j); if (e > 0) j = e; else j++; }
        else j++;
      }
    } else if (name === "sqrt") {
      if (s[j] === "{") { const e = readBraceGroup(s, j); if (e > 0) j = e; }
      else if (j < s.length && !/\s/.test(s[j])) j++;              // \sqrt9
    } else if (LATEX_ONE_ARG.has(name)) {
      if (s[j] === "{") { const e = readBraceGroup(s, j); if (e > 0) j = e; }
      else if (LATEX_TOKEN_ARG.has(name) && j < s.length && !/\s/.test(s[j])) j++; // \hat x
    } else if (LATEX_BIG.test(name)) {
      if (s[j] && /[()\[\].|]/.test(s[j])) j++;                    // \big(
      else if (s[j] === "\\") { const d = /^\\[A-Za-z]+/.exec(s.slice(j)); if (d) j += d[0].length; }
    }
    out += push("math-inline", "$" + s.slice(i, j) + "$");
    i = j;
  }
  return out;
}

/* √9, √(x+1), sqrt(16) en texte courant → $\sqrt{…}$ (barre horizontale). */
function wrapBareRadicals(s, push) {
  return s
    .replace(/√\s*(?:\(([^()\n]*)\)|\{([^{}\n]*)\}|([A-Za-z0-9]+))/g,
      (_m, p, b, w) => push("math-inline", "$\\sqrt{" + (p !== undefined ? p : b !== undefined ? b : w) + "}$"))
    .replace(/(^|[^A-Za-z\\])sqrt\s*\(([^()\n]*)\)/g,
      (m, pre, inner) => pre + push("math-inline", "$\\sqrt{" + inner + "}$"));
}

/* Puissances et indices nus : x^2, (x+1)^2, e^{-x}, x_1, v_{max} →
   $…$ pour KaTeX. Garde-fous : les identifiants (file_name, some_key) et
   les mots français à lettres multiples (est_x) ne sont pas transformés. */
function wrapBarePowers(s, push) {
  s = s.replace(/([\^_])\(([^()\n]*)\)/g, "$1{($2)}");   // x^(2) → x^{(2)}
  s = s.replace(/([\^_])(\d{2,})/g, "$1{$2}");            // x^12 → x^{12}
  const spans = [];
  const re = /(?<=[A-Za-z0-9}\])])(\^|_)(\{[^{}\n]*\}|[0-9]|[A-Za-z]+)/g;
  let m;
  while ((m = re.exec(s))) {
    if (m[1] === "_") {
      // base : au plus 2 lettres avant l'indice (x_1 ✓, AB_1 ✓, file_name ✗)
      let k = m.index - 1, letters = 0;
      while (k >= 0 && /[A-Za-z]/.test(s[k])) { letters++; k--; }
      const base = s[m.index - 1];
      if (letters > 2 && base !== "}" && base !== ")") continue;
    }
    spans.push([m.index, m.index + m[0].length]);
  }
  if (!spans.length) return s;
  const isRun = (c) => c !== undefined && /[A-Za-z0-9(){}\[\].,+*=<>×÷≤≥≠π∞\-−^_]/.test(c);
  const runs = spans.map(([si, ei]) => {
    let a = si, b = ei;
    while (a - 1 >= 0 && isRun(s[a - 1])) a--;
    while (b < s.length && isRun(s[b])) b++;
    return [a, b];
  });
  runs.sort((x, y) => x[0] - y[0]);
  const merged = [];
  for (const r of runs) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  for (let k = merged.length - 1; k >= 0; k--) {
    let [a, b] = merged[k];
    // la ponctuation de fin de phrase reste HORS formule : « x_1. » → $x_{1}$.
    while (b > a && /[.,;:!?]/.test(s[b - 1])) b--;
    let raw = s.slice(a, b);
    if (raw.includes("$") || raw.includes("\u0001")) continue; // jamais à cheval sur une formule / un lien
    // tout l'exposant/l'indice entre accolades : x^12 → x^{12}, v_max → v_{max},
    // mais la forme TeX x^2a reste x^{2}a (chiffres puis lettres séparément).
    raw = raw.replace(/\^(\d+)/g, "^{$1}")
      .replace(/_([A-Za-z]+)/g, "_{$1}")
      .replace(/\^([A-Za-z]+)/g, "^{$1}")
      .replace(/_(\d+)/g, "_{$1}");
    s = s.slice(0, a) + push("math-inline", "$" + raw + "$") + s.slice(b);
  }
  return s;
}

/* Fractions obliques en texte courant : « 17/20 », « 1/2 + 1/4 », « x/2 » →
   $\frac{…}{…}$ (barre horizontale). Dates 12/05/2026, années et km/h
   exclus ; « ab/cd » multi-lettres et fonctions non touchés. */
function wrapBareFractions(s, push) {
  return s.replace(
    /(?<![\dA-Za-z\/])(\d+(?:[.,]\d+)?[A-Za-z0-9]*|[A-Za-z]|\([^()\n]*\))\s*\/\s*(\d+(?:[.,]\d+)?[A-Za-z0-9]*|[A-Za-z])(?![\dA-Za-z\/])/g,
    (m, a, b) => {
      if (/^\d{4}$/.test(a) && /^\d{4}$/.test(b)) return m;      // année : 2025/2026
      if (/^\d{2,}[A-Za-z]/.test(a) || /^\d{2,}[A-Za-z]/.test(b)) return m; // 24/48h, 72h
      if (a[0] === "(") a = a.slice(1, -1);
      return push("math-inline", "$\\frac{" + a + "}{" + b + "}$");
    }
  );
}

/* Pipeline complet appelé par renderMarkdown (étape 3c) : protège code/liens/
   URL, extrait \(…\) et $…$, enveloppe commandes, radicaux, puissances et
   fractions nus en blocs maths délimités, puis restaure les protections. */
function extractInlineMath(text, blocks) {
  const saved = [];
  const hold = (m) => "\u0001" + (saved.push(m) - 1) + "\u0001";
  const free = (s) => String(s).replace(/\u0001(\d+)\u0001/g, (_m, i) => saved[+i]);
  const push = (kind, content) => {
    const token = `@@BLOCK${blocks.length}@@`;
    blocks.push({ kind, content: free(normalizeMathContent(content)) });
    return token;
  };

  let s = String(text);
  // 1. protections : code inline, images/liens Markdown, URL nues
  s = s.replace(/`[^`\n]+`/g, hold);
  s = s.replace(/!?\[[^\]\n]*\]\([^)\n]+\)/g, hold);
  s = s.replace(/(?:https?:\/\/|www\.)[^\s<>()\[\]{}]+/g, hold);

  // 2. délimiteurs explicites \( … \)
  s = s.replace(/\\\([\s\S]*?\\\)/g, (m) => push("math-inline", m));

  // 3. $ … $ : formules inline (prix et phrases restent du texte)
  s = s.replace(/\$([^$\n]+)\$/g, (m, inner) => {
    if (!looksLikeInlineMath(inner)) return m;
    return push("math-inline", "$" + String(inner).trim() + "$");
  });

  // 4. commandes LaTeX nues (\frac, \sqrt, \pi, \left…\right…)
  s = wrapBareCommands(s, push);
  // 5. radicaux Unicode / sqrt()
  s = wrapBareRadicals(s, push);
  // 6. puissances et indices en clair (x^2, x_1)
  s = wrapBarePowers(s, push);
  // 7. fractions obliques (17/20) → barre horizontale
  s = wrapBareFractions(s, push);

  return free(s);
}

/* Consigne LaTeX pour les backends qui ne l'imposent pas toujours eux-mêmes
   (UnlimitedAI, ChatiPro, Mercury et ZenMux) sur les questions mathématiques :
   fractions horizontales, puissances, indices et symboles rendus par KaTeX. */
const MATH_PROMPT_HINT = "\n\n(Consigne de formatage mathématique IMPORTANTE : écris TOUTES tes formules en notation LaTeX entre délimiteurs — $...$ dans une phrase, $$...$$ ou \\[...\\] pour une formule seule sur sa ligne. Fractions avec \\frac{num}{dén} (barre horizontale, jamais a/b). Puissances : x^{2}. Indices : x_{1}. Racines : \\sqrt{...}. Symboles : ≤ ≥ ≠ ± × ÷ ∫ ∑ π √ en LaTeX. Ne mets JAMAIS de ^, _ ou \\frac sans délimiteurs.)";

/* Consigne renforcée pour Lumo : Lumo omet parfois les délimiteurs autour
   d'une équation isolée (\frac nu) → elle resterait en texte brut. On exige
   des délimiteurs systématiques, comme pour les autres modèles. */
const LUMO_MATH_PROMPT_HINT = String.raw`
(Consigne de formatage mathématique IMPORTANTE : si ta réponse contient des formules, écris-les TOUJOURS en LaTeX ET entre délimiteurs — $...$ pour une formule dans une phrase, \[ ... \] ou $$...$$ pour une formule seule sur sa ligne. Fractions à barre horizontale : \frac{num}{dén}. Puissances : x^2. Indices : x_1. Ne mets JAMAIS de commande LaTeX (\frac, ^, _) sans délimiteurs : chaque formule doit être intégralement entre $...$ ou \[...\].)
`;

function looksMathy(text) {
  return /(calcul|résoud|resoud|équation|equation|inéquation|inequation|intégrale|integrale|intégr|integr|dériv|derive|primitive|limite|limites|polyn|trin|bin[oô]m|mon[oô]m|fraction|racine|math|algèbre|algebre|somme|matrice|vecteur|trigonom|suite arithm|suite g[ée]om[ée]trique|fonction (f|g|h)|variations|[0-9]\s*[+\-*/÷×]\s*[0-9]|\d\s*\/\s*\d|frac\{|\\sqrt|\\frac|\^|_[0-9a-zA-Z]|[²³√∫≤≥≠±×÷]|f\(x\)|g\(x\)|h\(x\)|ln\(|log\(|exp\(|sin\(|cos\(|tan\(|√|∫)/i.test(text);
}

function renderMarkdown(src) {
  if (!src) return "";
  const blocks = [];
  let text = src;

  // 1. extraire les blocs de code (protégés : jamais touchés par la suite).
  //    Les blocs ```latex / ```tex / ```math contiennent du LaTeX à RENDRE
  //    (KaTeX ignore <pre>/<code>), pas du code à afficher.
  text = text.replace(/```([\w-]*)\n?([\s\S]*?)```/g, (_m, lang, code) => {
    const token = `@@BLOCK${blocks.length}@@`;
    const l = String(lang || "").toLowerCase();
    if (l === "latex" || l === "tex" || l === "math" || l === "katex") {
      blocks.push({ kind: "math",
        content: ensureMathDelimiters(normalizeMathContent(normalizeMathBackslashes(wrapBareEnvironments(code)))) });
    } else {
      blocks.push({ kind: "code", lang, code });
    }
    return token;
  });

  // 2. normaliser le LaTeX : certains modèles doublent les backslashes des
  //    commandes, délimiteurs et symboles. Les vrais séparateurs de lignes
  //    des tableaux (\\ suivi d'un espace/saut de ligne) restent intacts.
  text = normalizeMathBackslashes(text);

  // 3. extraire les maths « display » multi-lignes ($ … $ et \[ … \])
  text = text.replace(/\$\$[\s\S]*?\$\$/g, (m) => {
    const token = `@@BLOCK${blocks.length}@@`;
    blocks.push({ kind: "math", content: normalizeMathContent(m) });
    return token;
  });
  text = text.replace(/\\\[[\s\S]*?\\\]/g, (m) => {
    const token = `@@BLOCK${blocks.length}@@`;
    blocks.push({ kind: "math", content: normalizeMathContent(m) });
    return token;
  });

  // 3b. environnements LaTeX SANS délimiteurs dans le texte courant
  text = text.replace(LATEX_ENV_RE, (m) => {
    const token = `@@BLOCK${blocks.length}@@`;
    blocks.push({ kind: "math", content: "\\[" + normalizeMathContent(m) + "\\]" });
    return token;
  });

  // 3c. AJOUT — délimiteurs mathématiques automatiques : \(…\), $…$,
  //     \frac{…} nu, x^2, x_1, √9, 17/20 → formules KaTeX délimitées.
  text = extractInlineMath(text, blocks);

  // 4. lignes
  const lines = text.split("\n");
  const out = [];
  let para = [];

  const flush = () => {
    if (para.length) {
      out.push("<p>" + para.map(renderInline).join("<br/>") + "</p>");
      para = [];
    }
  };

  for (let line of lines) {
    const t = line.trim();
    if (!t) { flush(); continue; }
    const m = t.match(/^@@BLOCK(\d+)@@$/);
    if (m) {
      flush();
      const b = blocks[+m[1]];
      if (b.kind === "math-inline") {
        // formule inline SEULE sur sa ligne → on la passe en display ($$…$$)
        const c = b.content;
        const disp = c.startsWith("$$") || c.startsWith("\\[") ? c
          : c.startsWith("\\(") ? "\\[" + c.slice(2, -2) + "\\]"
          : "$$" + c.replace(/^\$|\$$/g, "") + "$$";
        out.push(`<div class="math-block">${escapeHtml(disp)}</div>`);
      } else {
        out.push(buildBlock(b));
      }
      continue;
    }
    // Formule LaTeX « nue » (modèle sans délimiteurs) → bloc maths display
    if (isBareLatexFormulaLine(t)) {
      flush();
      out.push(buildBlock({ kind: "math", content: "$" + "$" + t + "$" + "$" }));
      continue;
    }
    if (/^#{1,3}\s/.test(t)) {
      flush();
      const level = t.match(/^#+/)[0].length;
      out.push(`<h${level}>${renderInline(t.replace(/^#{1,3}\s*/, ""))}</h${level}>`);
    } else if (/^---+$/.test(t)) {
      flush(); out.push("<hr/>");
    } else if (/^>\s?/.test(t)) {
      flush();
      out.push(`<blockquote>${renderInline(t.replace(/^>\s?/, ""))}</blockquote>`);
    } else if (/^[-*]\s+/.test(t)) {
      flush();
      out.push(`<ul><li>${renderInline(t.replace(/^[-*]\s+/, ""))}</li></ul>`);
    } else if (/^\d+\.\s+/.test(t)) {
      flush();
      out.push(`<ol><li>${renderInline(t.replace(/^\d+\.\s+/, ""))}</li></ol>`);
    } else if (/^#{4,}\s/.test(t)) {
      // AJOUT — titres Markdown de niveau 4+ (#### / ##### …). Le rendu ne
      // gérait que #/##/### : les dièses restaient visibles dans le texte.
      // On les transforme en titre « fond rouge » (sans les dièses).
      flush();
      const level = Math.min(t.match(/^#+/)[0].length, 6);
      out.push(`<h${level} class="md-h-red">${renderInline(t.replace(/^#{4,}\s*/, ""))}</h${level}>`);
    } else {
      para.push(t);
    }
  }
  flush();
  // blocs restants (ex. collés à du texte)
  return out.join("\n").replace(/@@BLOCK(\d+)@@/g, (_m, i) => buildBlock(blocks[+i]));
}

function buildBlock(b) {
  if (b.kind === "code") return buildCodeBlock(b.code, b.lang);
  // AJOUT : les maths sont échappées (un « x<10 » dans une formule ne doit
  // pas casser le HTML) — KaTeX auto-render lit le texte déjà décodé.
  const content = escapeHtml(b.content);
  if (b.kind === "math-inline") return `<span class="math-inline">${content}</span>`;
  return `<div class="math-block">${content}</div>`;
}

function buildCodeBlock(code, lang) {
  const esc = escapeHtml(code.replace(/\n$/, ""));
  return `<pre><code class="language-${escapeHtml(lang || "text")}">${esc}</code>` +
    `<button class="code-copy" data-code="${encodeURIComponent(code)}">Copier</button></pre>`;
}

/* ---------- Rendu mathématique (KaTeX) ----------
   Ordre important : le délimiteur display (deux dollars accolés) doit être
   testé AVANT le dollar simple, sinon KaTeX auto-render découpe le bloc
   display en deux paires vides et la formule s'affiche en LaTeX brut. */
const DOLLAR2 = "$" + "$"; // deux dollars accolés, pour le mode display
const MATH_DELIMITERS = [
  { left: DOLLAR2, right: DOLLAR2, display: true },
  { left: "\\[", right: "\\]", display: true },
  { left: "\\(", right: "\\)", display: false },
  { left: "$", right: "$", display: false },
];

function renderMath(root) {
  if (!window.renderMathInElement) {
    // KaTeX pas encore chargé (CDN lent/indisponible) : file d'attente,
    // l'application continue de fonctionner normalement.
    (window.__mathQueue || (window.__mathQueue = [])).push(root);
    return;
  }
  try {
    window.renderMathInElement(root, {
      delimiters: MATH_DELIMITERS,
      throwOnError: false,
      ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code", "option"],
    });
  } catch (e) { /* KaTeX en erreur : le LaTeX reste affiché en texte brut */ }
}

function flushMathQueue() {
  if (!window.renderMathInElement || !window.__mathQueue || !window.__mathQueue.length) return;
  const q = window.__mathQueue;
  window.__mathQueue = [];
  q.forEach(renderMath);
}
document.addEventListener("DOMContentLoaded", flushMathQueue);
window.addEventListener("load", flushMathQueue);
setTimeout(flushMathQueue, 5000); // filet de sécurité (CDN très lent)

/* ---------- Thèmes dynamiques pour les réponses du bot ----------
   Chaque réponse de l'API reçoit une palette de couleurs calculée
   selon son contenu (mots-clés + empreinte du texte) : les titres,
   sous-titres, gras, puces et la barre de la bulle prennent les
   couleurs du thème. Résultat : une réponse colorée, vivante et
   différente à chaque fois. */
const THEME_KEYWORDS = [
  [/conseil|astuce|routine|guide|méthode|étape/i, "emerald"],
  [/erreur|impossible|échou|refus|⚠|❌|échec|problème/i, "flame"],
  [/explique|défin|qu'est-ce|c'est quoi|histoire|origine/i, "ocean"],
  [/analys|compar|différence|tableau|avantage|inconvénient/i, "royal"],
  [/prix|coût|tarif|€|ariary|\$|budget|💰/i, "gold"],
];
const THEMES = ["aurora", "flame", "ocean", "emerald", "royal", "gold"];

function pickTheme(text) {
  if (!text) return "aurora";
  for (const [re, theme] of THEME_KEYWORDS) {
    if (re.test(text)) return theme;
  }
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return THEMES[h % THEMES.length];
}

/* ---------- Rendu des messages ---------- */
function msgImagesGrid(images) {
  if (!images || !images.length) return "";
  const n = images.length;
  const cls = n === 1 ? "grid-1" : n === 2 ? "grid-2" : "grid-3";
  const imgs = images.slice(0, 12).map((u) =>
    `<img src="${u}" alt="Image générée" loading="lazy" onclick="window.Lumina.openImage(this.src)" />`
  ).join("");
  return `<div class="msg-images ${cls}">${imgs}</div>`;
}

/* Pages scannées du cours du site : affichées entières (portrait, sans
   recadrage) avec leur légende « titre — page N », cliquables en plein écran. */
function msgCoursPagesGrid(pages) {
  if (!pages || !pages.length) return "";
  const n = pages.length;
  const cls = n === 1 ? "grid-1" : n === 2 ? "grid-2" : "grid-3";
  const figs = pages.slice(0, 12).map((p) => {
    const label = escapeHtml(p.name || (p.page ? `Page ${p.page}` : "Page du cours"));
    return `<figure class="cours-page"><img src="${escapeHtml(p.value)}" alt="${label}" loading="lazy" onclick="window.Lumina.openImage(this.src)"><figcaption>${label}</figcaption></figure>`;
  }).join("");
  return `<div class="msg-images cours-pages ${cls}">${figs}</div>`;
}

function renderMessage(m) {
  const role = m.role;
  const msg = el("div", `msg ${role}${m.error ? " error" : ""}`);
  if (role === "assistant") msg.classList.add("theme-" + pickTheme(m.text));

  const bubble = el("div", "msg-bubble");
  if (m.text) {
    bubble.innerHTML = renderMarkdown(m.text);
    renderMath(bubble);
  }
  // AJOUT — pages du cours du site : grille dédiée avec légendes (les mêmes
  // images sont aussi dans m.images pour la mémoire de conversation).
  if (m.coursPages && m.coursPages.length) bubble.insertAdjacentHTML("beforeend", msgCoursPagesGrid(m.coursPages));
  else if (m.images && m.images.length) bubble.insertAdjacentHTML("beforeend", msgImagesGrid(m.images));
  // AJOUT : PDF joints (affichés comme pièces jointes, sans image)
  if (m.pdfs && m.pdfs.length) bubble.insertAdjacentHTML("beforeend", msgPdfsHtml(m.pdfs));
  if (m.figure && m.figure.svg) bubble.appendChild(buildFigureBlock(m.figure.svg, m.figure.title));

  const meta = el("div", "msg-meta");
  const time = m.time ? new Date(m.time).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "";
  if (m.model) meta.appendChild(el("span", "m-model", m.model));
  if (time) meta.appendChild(el("span", "m-time", time));
  const tokenTotal = Number(m.tokens && m.tokens.request && m.tokens.request.total);
  if (Number.isFinite(tokenTotal) && tokenTotal > 0) {
    const tokenBadge = el("span", "m-tokens", `⚡ ${tokenTotal.toLocaleString("fr-FR")} tokens`);
    const input = Number(m.tokens.request.input);
    const output = Number(m.tokens.request.output);
    const reasoning = Number(m.tokens.chat && m.tokens.chat.reasoning);
    const similar = Number(m.tokens && m.tokens.free_tier_projection && m.tokens.free_tier_projection.similar_requests);
    const details = ["Consommation de cette requête"];
    if (Number.isFinite(input)) details.push(`entrée : ${input.toLocaleString("fr-FR")}`);
    if (Number.isFinite(output)) details.push(`sortie : ${output.toLocaleString("fr-FR")}`);
    if (Number.isFinite(reasoning)) details.push(`raisonnement : ${reasoning.toLocaleString("fr-FR")} (inclus dans la sortie)`);
    if (Number.isFinite(similar)) details.push(`≈ ${similar.toLocaleString("fr-FR")} requêtes similaires pour 100 M tokens`);
    tokenBadge.title = details.join(" · ");
    meta.appendChild(tokenBadge);
  }
  if (m.note) meta.appendChild(el("span", "m-note", m.note));
  if (m.completed) meta.appendChild(el("span", "m-note", "✂️ réponse complétée"));
  if (m.images && m.images.length) meta.appendChild(el("span", "m-vision", "🖼️ vision"));
  // AJOUT — mode vocal : bouton « réécouter » sur les réponses du bot.
  // Purement additif : n'affecte ni le rendu ni la logique des messages.
  if (role === "assistant" && m.text && !m.error) {
    const sayBtn = el("button", "msg-say", "🔊");
    sayBtn.type = "button";
    sayBtn.title = "Lire cette réponse à voix haute";
    sayBtn.setAttribute("aria-label", "Lire cette réponse à voix haute");
    sayBtn.onclick = (e) => { e.stopPropagation(); voiceSpeak(m.text); };
    meta.appendChild(sayBtn);
  }
  bubble.appendChild(meta);

  msg.appendChild(bubble);
  return msg;
}

function renderTyping() {
  const msg = el("div", "msg assistant");
  const bubble = el("div", "msg-bubble");
  bubble.appendChild(el("div", "typing", "<span></span><span></span><span></span>"));
  msg.appendChild(bubble);
  return msg;
}

function scrollToBottom(smooth = true) {
  const area = $("#chatArea");
  area.scrollTo({ top: area.scrollHeight, behavior: smooth ? "smooth" : "auto" });
}

/* ============================================================
   Figures construites — courbes mathématiques & schémas SVG
   ------------------------------------------------------------
   Quand la demande contient une consigne de dessin (« trace la
   courbe de f(x)=… », « fais le schéma d'un circuit… », ou une
   photo d'exercice avec ce type de question), le site appelle la
   route /api/plot de l'API chat-free-gpt et affiche l'image de la
   figure construite (SVG) à la fin de la réponse du bot, avec une
   petite légende. Deux modes, comme l'API :
     • expression=  → courbe mathématique (déterministe, instantané)
     • subject=     → n'importe quelle figure par IA (schéma…)
   ============================================================ */
const FIGURE_INTENT_RE = /courbe|courbes|trac(er|é|e)|graphe|graphique|représent(er|ation|ative|e)|schéma|schématis|figure|figures|dessin(er|e)?|diagramme|croquis|parabole|hyperbole|allure|montage|circuit|construis|construire/i;
const MATH_FN_RE = /(?:ln|log10|log2|log|exp|sqrt|cbrt|abs|sign|floor|ceil|round|sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|min|max)\s*\(/gi;
const EXPR_STOP_WORDS = /\s+(?:où|avec|sur|dans|pour|quand|et|alors|est|soit|telle? que)\b/i;

function hasFigureIntent(text) {
  return FIGURE_INTENT_RE.test(String(text || ""));
}

/* Normalise une expression « scolaire » vers la syntaxe de l'API :
   f(x)=…, y=…, x²/x³ (exposants Unicode), √x, −, ×, ÷, π, virgule décimale. */
function normalizeExpression(raw) {
  let s = String(raw || "").trim();
  s = s.replace(/^[a-z]\s*\(\s*x\s*\)\s*[:=]\s*/i, ""); // f(x)= / g(x): …
  s = s.replace(/^y\s*[:=]\s*/i, "");                    // y =
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (m) => "^" + "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(m));
  s = s.replace(/√\s*\(/g, "sqrt(");                    // √(x+1) → sqrt(x+1)
  s = s.replace(/√\s*([a-zA-Z0-9π]+)/g, "sqrt($1)");    // √x → sqrt(x)
  s = s.replace(/−/g, "-").replace(/×/g, "*").replace(/÷/g, "/").replace(/π/g, "pi");
  s = s.replace(/(\d),(\d)/g, "$1.$2");                  // 2,5x → 2.5x
  s = s.replace(/\*\*/g, "^");
  return s.replace(/\s+/g, "");
}

/* Vérifie qu'une chaîne ressemble à une expression en x utilisable
   (noms de fonctions connues + constantes pi/e + variable x uniquement). */
function looksLikeExpression(s) {
  if (!s || !/x/i.test(s) || /[=<>]/.test(s)) return false;
  let t = s.replace(MATH_FN_RE, "(");
  t = t.replace(/\b(?:pi|e)\b/g, " ");
  const ids = t.match(/[a-zA-Z]+/g) || [];
  return ids.length > 0 && ids.every((id) => id.toLowerCase() === "x");
}

/* Extrait une expression mathématique d'un texte (mode courbe). */
function extractExpression(text) {
  if (!text) return null;
  const src = String(text);
  let m = src.match(/(?:[a-z]\s*\(\s*x\s*\)\s*[:=]\s*)([^,;.!?…\n]+)/i);   // f(x)=…
  if (!m) m = src.match(/(?:^|[^a-z])y\s*[:=]\s*([^,;.!?…\n]+)/i);       // y = …
  if (!m) m = src.match(/d['’]équation\s+([^,;.!?…\n]+)/i);              // d'équation …
  if (!m) return null;
  const raw = m[1].trim().split(EXPR_STOP_WORDS)[0];
  const send = normalizeExpression(raw);
  if (!looksLikeExpression(send)) return null;
  return { send, display: send };
}

/* Nettoie la question utilisateur pour en faire un sujet de figure IA. */
function cleanSubject(text) {
  let s = String(text || "").trim().replace(/[?!.]+$/, "");
  // 1) ouvertures polies : « peux-tu », « je veux que tu »…
  s = s.replace(/^(?:peux[- ]?tu|pourrais[- ]?tu|peut[- ]?tu|est[- ]?ce que tu peux|tu peux|je veux(?: que tu)?|j'aimerais(?: que tu)?)\s+/i, "");
  // 2) impératifs : « fais-moi », « dessine », « trace »…
  s = s.replace(/^(?:fais[- ]?(?:moi|nous)?|dessine[- ]?(?:moi|nous)?|montre[- ]?(?:moi|nous)?|trace[- ]?(?:moi|nous)?|construis[- ]?(?:moi|nous)?|repr[ée]sente[- ]?(?:moi|nous)?|sch[ée]matise[- ]?(?:moi|nous)?)\s+/i, "");
  // 3) infinitifs précédés d'un pronom : « me dessiner », « nous montrer »…
  s = s.replace(/^(?:me|nous|toi|moi)\s*(?:faire|dessiner|montrer|tracer|construire|repr[ée]senter|sch[ée]matiser)\s+/i, "");
  s = s.replace(/\b(?:s'il te plaît|svp|stp|merci(?: beaucoup)?|please)\b/gi, "");
  s = s.replace(/\s+(?:suivant|suivante|suivants|suivantes|ci-dessous|ci-dessus|ci-contre)\s*$/i, "");
  s = s.replace(/\s{2,}/g, " ").trim();
  return s.slice(0, 300);
}

/* Extrait de la réponse du bot la phrase contenant la consigne de dessin
   (cas photo d'exercice : la question est dans l'image, le bot la reformule). */
function subjectFromReply(replyText) {
  const t = String(replyText || "");
  const sentences = t.split(/\n+|(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  for (const s of sentences) {
    if (hasFigureIntent(s)) {
      return cleanSubject(s.replace(/^\s*(?:\d+[.)]\s*|[a-z][.)]\s*|[-*•]\s+)/i, ""));
    }
  }
  return null;
}

/* ============================================================
   Construction géométrique (moteur déterministe /api/geo)
   ------------------------------------------------------------
   Quand l'énoncé contient des constructions de géométrie (« Tracer
   la droite (AB) », « Placer un point P sur (AB) », « perpendiculaire
   à (AB) passant par P »…) — questions successives d'un exercice —
   le site appelle /api/geo : le moteur CALCULE chaque construction
   (coordonnées exactes, aucune hallucination) et renvoie UNE figure
   cumulative qui les montre toutes.
   ============================================================ */
/* Détecte un énoncé de géométrie (texte utilisateur ou réponse du bot) :
   toutes les constructions (droites, cercles, angles, transformations,
   polygones, concurrence…) → le moteur /api/geo construit la figure exacte,
   ou l'IA en repli si la construction n'est pas reconnue. */
const GEO_INTENT_RE = /construi(?:re|s)\s+(?:un|le|l')?\s*angle|angle\s+[A-Z]{3}|angle\s+(?:de|d')|sym[eé]trique|sym[eé]trie\s+(?:axiale|centrale|orthogonale|par\s+rapport)|translation|rotation|homoth[eé]tie|image\s+de\s+[A-Z]\s+par|tangente\s+au\s+cercle|trap[eè]ze|pentagone|hexagone|droite\s+des\s+milieux|[A-Z]{2}\s*=\s*\d+\s*cm|passant\s+par\s+[A-Z]\s+et\s+[A-Z]|perpendiculaire|parall[eè]le|m[eé]diatrice|m[eé]diane\s+issue|hauteur\s+issue|bissectrice|cercle\s+de\s+(?:centre|diam|rayon)|cercle\s+(?:circonscrit|inscrit)|triangle\s+[A-Z]{3}|triangle\s+(?:[eé]quilat[eé]ral|isoc[eè]le|rectangle)|carr[eé]\s+[A-Z]{4}|rectangle\s+[A-Z]{4}|losange|parall[eé]logramme|quadrilat[eè]re\s+[A-Z]{4}|segment\s*\[[A-Z]{2}\]|demi[- ]droite|milieu\s+de\s+\[?[A-Z]{2}\]?|se\s+coupent\s+en|\([A-Z]{2}\)\s*(?:et\s+\([A-Z]{2}\)|passant)?|placer\s+(?:(?:le|un)\s+)?point\s+[A-Z]\s+sur|soi(?:t|ent)\s+[A-Z].{0,40}points?|appartient\s+[àa]\s+(?:la\s+droite|le\s+segment)/i;

/* Détecte un énoncé de géométrie (texte utilisateur ou réponse du bot) et
   renvoie le texte à envoyer au moteur /api/geo (ou null). */
function detectGeometryRequest(userText, replyText) {
  const user = String(userText || "");
  const reply = String(replyText || "");
  if (GEO_INTENT_RE.test(user)) return user;
  if (reply && GEO_INTENT_RE.test(reply)) return reply;
  return null;
}

/* Appelle /api/geo et renvoie { svg, mode, verification, steps } :
   - mode "exact" : figure construite par le moteur déterministe (calculée,
     vraie), vérifiée par l'IA (verification.complet) ;
   - mode "ia"    : l'IA a dessiné la figure — soit en repli (construction
     non reconnue), soit après vérification pour COMPLÉTER ce qui manquait
     (verification.complet === false + verification.manquant). */
async function fetchGeoFigure(text) {
  const params = new URLSearchParams();
  params.set("text", String(text || "").slice(0, 3000));
  params.set("width", "760");
  params.set("height", "540");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 75000);
  try {
    const res = await fetch(`${API_BASE}/api/geo?${params.toString()}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    const data = await res.json().catch(() => null);
    if (!data || !data.success || !data.svg) {
      throw new Error((data && data.error) || `Erreur HTTP ${res.status}`);
    }
    return {
      svg: data.svg,
      mode: data.mode === "ia" ? "ia" : "exact",
      verification: data.verification && typeof data.verification.complet === "boolean"
        ? data.verification
        : null,
      steps: Array.isArray(data.steps) ? data.steps : [],
    };
  } finally {
    clearTimeout(timer);
  }
}

/* Extrait l'abscisse du point de tangence demandé (ex. « tangente au point
   d'abscisse 2 », « tangente en x = -1 », « tangente au point A(2 ; 4) »,
   « tangente en x = π/2 »).
   Renvoie un nombre (fraction 1/2 → 0.5, π/2 → π/2) ou null si aucune
   tangente n'est demandée. La tangente n'est tracée QUE si ce point est donné. */
function extractTangent(text) {
  if (!text || !/tangente/i.test(String(text))) return null;
  const src = String(text);
  const num = "([+-]?\\d+\\s*\\/\\s*\\d+|[+-]?\\d+(?:[.,]\\d+)?|[+-]?π(?:\\s*\\/\\s*\\d+)?)";
  const toNum = (raw) => {
    const s = raw.replace(/\s+/g, "");
    if (s.includes("π")) {
      const parts = s.split("/");
      const base = parts[0].replace(/π/g, "");
      const num = base === "" || base === "+" ? Math.PI : base === "-" ? -Math.PI : Number(base) * Math.PI;
      const den = parts[1] ? Number(parts[1]) : 1;
      return den && Number.isFinite(num / den) ? num / den : null;
    }
    if (s.includes("/")) {
      const [a, b] = s.split("/").map(Number);
      if (b && Number.isFinite(a / b)) return a / b;
      return null;
    }
    const v = Number(s.replace(",", "."));
    return Number.isFinite(v) ? v : null;
  };
  let m = src.match(new RegExp("abscisse\\s*" + num, "i"));            // d'abscisse 2
  if (!m) m = src.match(new RegExp("point\\s*[A-Za-z]?\\s*\\(\\s*" + num, "i")); // A(2 ; 4)
  if (!m) m = src.match(new RegExp("tangente\\s+(?:à\\s+la\\s+courbe\\s+)?en\\s*x\\s*=\\s*" + num, "i"));
  if (!m) m = src.match(new RegExp("tangente\\s+en\\s*" + num, "i"));  // tangente en 2
  if (!m) return null;
  const v = toNum(m[1]);
  return v === null ? null : Number(v.toFixed(6));
}

/* Extrait une droite d'équation y = ax+b donnée directement par l'exercice
   (« la droite d'équation y = 2x-3 », « (d) : y = -x + 1 », « la droite y = … »).
   Renvoie { display, expression } (affine validée) ou null. */
function extractLine(text) {
  if (!text || !/droite/i.test(String(text))) return null;
  const src = String(text);
  let m = src.match(/droite\s*(?:\([a-z]\)\s*)?(?::\s*|\s+d['’]équation\s+)?y\s*=\s*([^,;.!?…\n]+)/i);
  if (!m) return null;
  const raw = m[1].trim().split(EXPR_STOP_WORDS)[0];
  const send = normalizeExpression(raw);
  // validation affine : ax+b ou b (pas de x², de sin(x), de produit…)
  if (!/^[+-]?(?:\d*\.?\d+)?x(?:[+-]\d*\.?\d+)?$|^[+-]?\d*\.?\d+$/.test(send)) return null;
  return { display: send, expression: send };
}

/* Détecte si la demande (texte utilisateur + réponse du bot) appelle une figure. */
function detectFigureRequest(userText, replyText, hasImages) {
  const user = String(userText || "");
  const reply = String(replyText || "");
  const intentUser = hasFigureIntent(user);
  const exprUser = extractExpression(user);
  const tangentUser = extractTangent(user);
  const lineUser = extractLine(user);

  // 1) courbe avec expression : « trace la courbe de f(x)=… », « étudie f(x)=… »,
  //    « … et la tangente au point d'abscisse 2 », « … et la droite d'équation y=2x-3 »
  if (exprUser && (intentUser || /étudi/i.test(user) || tangentUser || lineUser)) {
    // si l'expression extraite EST la droite demandée (ex. « la droite d'équation
    // y = 2x-3 »), on ne trace que la droite — pas de doublon courbe+droite
    const lineIsExpression = lineUser && exprUser.send === lineUser.expression;
    const req = {
      expression: lineIsExpression ? undefined : exprUser.send,
      display: exprUser.display,
      subject: cleanSubject(user),
    };
    if (tangentUser !== null) req.tangent = tangentUser;
    if (lineUser) req.line = lineUser.expression;
    return req;
  }
  // 1b) droite y=ax+b donnée directement, sans fonction → figure « droite »
  if (lineUser) {
    const req = { line: lineUser.expression, display: lineUser.display, subject: cleanSubject(user) };
    if (tangentUser !== null) req.tangent = tangentUser;
    return req;
  }
  // 2) figure / schéma demandé sans expression → dessin par IA
  if (intentUser) {
    const subject = cleanSubject(user);
    return { subject, display: subject };
  }
  // 3) photo d'exercice : la consigne de figure est reformulée par le bot
  if (hasImages && reply) {
    const exprReply = extractExpression(reply);
    const intentReply = hasFigureIntent(reply);
    const tangentReply = extractTangent(reply);
    const lineReply = extractLine(reply);
    if (exprReply && (intentReply || tangentReply || lineReply)) {
      const req = { expression: exprReply.send, display: exprReply.display, subject: subjectFromReply(reply) };
      if (tangentReply !== null) req.tangent = tangentReply;
      if (lineReply) req.line = lineReply.expression;
      return req;
    }
    if (lineReply) {
      return { line: lineReply.expression, display: lineReply.display, subject: subjectFromReply(reply) };
    }
    if (intentReply) {
      const subject = subjectFromReply(reply) || cleanSubject(user);
      return { subject, display: subject };
    }
  }
  return null;
}

/* Appelle /api/plot et renvoie { svg, expression | subject, … }.
   Les asymptotes / branches infinies sont détectées par l'API ; la tangente
   n'est demandée que si un point de tangence a été fourni ; la droite y=ax+b
   donnée directement est tracée via le paramètre line. */
async function fetchFigure(req) {
  const params = new URLSearchParams();
  params.set("format", "json");
  params.set("width", "760");
  params.set("height", "520");
  if (req.expression) params.set("expression", req.expression);
  if (req.line) params.set("line", req.line);
  if (!req.expression && !req.line && req.subject) params.set("subject", req.subject);
  if (req.tangent !== undefined && req.tangent !== null) {
    params.set("tangent", req.tangent);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 75000);
  try {
    const res = await fetch(`${API_PLOT_URL}?${params.toString()}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    const data = await res.json().catch(() => null);
    if (!data || !data.success || !data.svg) {
      throw new Error((data && data.error) || `Erreur HTTP ${res.status}`);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

/* SVG → data-URI image (affiché en <img> : aucun script ne peut s'exécuter). */
function figureSvgToDataUri(svg) {
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

/* Dimensions de la figure (width/height ou viewBox). */
function svgSize(svg) {
  const s = String(svg || "");
  let width = 0, height = 0;
  const w = s.match(/width="(\d+)"/);
  const h = s.match(/height="(\d+)"/);
  const vb = s.match(/viewBox="([\d.\s-]+)"/);
  if (w) width = +w[1];
  if (h) height = +h[1];
  if ((!width || !height) && vb) {
    const p = vb[1].trim().split(/\s+/).map(Number);
    if (p.length === 4) {
      width = width || p[2] - p[0];
      height = height || p[3] - p[1];
    }
  }
  return { width: width || 800, height: height || 600 };
}

function ensureSvgSize(svg, width, height) {
  const s = String(svg);
  if (/width="\d+"/.test(s) && /height="\d+"/.test(s)) return s;
  return s.replace(/<svg\b/, `<svg width="${width}" height="${height}"`);
}

/* Rasterise un SVG en PNG (data-URI) via canvas — fond blanc.
   Renvoie null si le canvas est indisponible (environnement limité). */
async function svgToPngDataUri(svg) {
  try {
    const size = svgSize(svg);
    const img = new Image();
    img.src = figureSvgToDataUri(ensureSvgSize(svg, size.width, size.height));
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = () => rej(new Error("SVG illisible"));
    });
    const canvas = document.createElement("canvas");
    if (!canvas.getContext) return null;
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size.width, size.height);
    ctx.drawImage(img, 0, 0, size.width, size.height);
    return canvas.toDataURL("image/png");
  } catch (err) {
    return null;
  }
}

/* Télécharge la figure en PNG (rasterisation via canvas). */
async function downloadFigurePng(svg, baseName) {
  try {
    const png = await svgToPngDataUri(svg);
    if (!png) throw new Error("canvas indisponible");
    const a = document.createElement("a");
    a.href = png;
    a.download = "figure_" + String(baseName || "construite").replace(/[^\w-]+/g, "_").slice(0, 60) + ".png";
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch (err) {
    toast("Téléchargement PNG impossible.", "error");
  }
}

/* Bloc figure : légende (petit titre) + image + bouton PNG.
   opts.mode === "ia" → figure générée par IA (approximative), signalée
   honnêtement ; sinon figure construite exactement (moteur déterministe). */
function buildFigureBlock(svg, title, opts) {
  const wrap = document.createElement("figure");
  wrap.className = "figure-block" + (opts && opts.mode === "ia" ? " figure-ia" : "");
  const cap = document.createElement("figcaption");
  if (opts && opts.mode === "ia") {
    cap.appendChild(el("span", "fig-emoji", "🧠"));
    cap.appendChild(el("span", "fig-label", "Figure générée par IA"));
    cap.appendChild(el("span", "fig-note", " (approximative — vérifiez avec l'énoncé)"));
  } else {
    cap.appendChild(el("span", "fig-emoji", "📐"));
    cap.appendChild(el("span", "fig-label", "Figure construite"));
  }
  if (title) cap.appendChild(el("span", "fig-title", "— " + escapeHtml(title)));
  wrap.appendChild(cap);

  const img = document.createElement("img");
  img.className = "figure-img";
  img.alt = "Figure construite" + (title ? " : " + String(title).replace(/<[^>]*>/g, "") : "");
  img.loading = "lazy";
  img.src = figureSvgToDataUri(svg);
  wrap.appendChild(img);

  const dl = el("button", "figure-download", "⬇️ Télécharger en PNG");
  dl.type = "button";
  dl.onclick = () => downloadFigurePng(svg, title);
  wrap.appendChild(dl);
  return wrap;
}

/* Construction asynchrone de la figure, à la fin de la réponse du bot. */
/* ----------------------------------------------------------------
 * Remarques de modification de la figure
 * ----------------------------------------------------------------
 * Si l'utilisateur veut RETOUCHER la figure construite (« ajoute la zone
 * de solution », « colorie le triangle ABC », « trace aussi la droite
 * y=x », « change la couleur »…), l'IA REFERA la figure en tenant compte
 * de la remarque, et le nouveau dessin REMPLACE l'ancien en place.
 * ---------------------------------------------------------------- */

/* Détecte une remarque de modification de la figure existante.
   Renvoie le texte de la remarque, ou null. */
function detectFigureRemark(userText, conv) {
  const u = String(userText || "");
  if (!conv || !conv.lastFigure) return null;
  // action de modification (sans « trace » seul : nouvelle courbe = nouveau dessin)
  const action = /ajout|rajout|enl[eè]v|retir|supprim|modifi|chang|compl[eè]t|corrig|refais|refaire|colorie|hachur|ombrag|[ée]paiss|pointill|d[ée]plac|agrandi|r[ée]duit|invers|trace\s+aussi|dessine\s+aussi|mets\s+en/i;
  // le sujet concerne la figure / son contenu
  const subject = /figure|graphique|courb|droite|tangent|asymptot|axe|point|triangle|cercle|zone|r[ée]gion|intervalle|solution|hachur|color|parabole|repr[ée]sentation|construction/i;
  if (!action.test(u) || !subject.test(u)) return null;
  return u;
}

async function maybeBuildFigure(userText, replyText, conv, replyMsg, replyEl, hasImages) {
  // 0) Remarque de modification de la figure existante → l'IA REFERA la
  //    figure en tenant compte de la remarque (remplacement en place).
  const remark = detectFigureRemark(userText, conv);
  if (remark) {
    const blocks = document.querySelectorAll("#chatArea .figure-block");
    const oldBlock = blocks[blocks.length - 1];
    const loading = el("div", "figure-block loading",
      "<span class='fig-emoji'>✏️</span> Modification de la figure…");
    if (oldBlock && oldBlock.isConnected) oldBlock.replaceWith(loading);
    try {
      const base = (conv.lastFigure && conv.lastFigure.desc) || "figure construite précédemment";
      const subject = `figure de géométrie : ${String(base).slice(0, 300)} — modification demandée : ${String(remark).slice(0, 180)}`;
      const data = await fetchFigure({ subject });
      const svg = String(data && data.svg || "").trim();
      if (!svg) throw new Error("SVG vide");
      const title = "figure modifiée par l'IA";
      // mémoire : la nouvelle figure remplace l'ancienne
      rememberFigure(conv, svg, title, "Figure modifiée par l'IA selon la remarque : " + String(remark).slice(0, 200));
      // persistance : remplace la figure du dernier message qui en avait une
      const lastFigMsg = [...(conv.messages || [])].reverse().find((m) => m.figure && m.figure.svg);
      if (lastFigMsg) lastFigMsg.figure = { svg, title };
      touchConversation(conv.id);
      saveHistory();
      const newBlock = buildFigureBlock(svg, title, { mode: "ia" });
      if (loading.isConnected) loading.replaceWith(newBlock);
      else {
        const bubble = replyEl.querySelector(".msg-bubble");
        if (bubble) bubble.appendChild(newBlock);
      }
      scrollToBottom();
      return; // figure modifiée
    } catch (err) {
      if (loading.isConnected) loading.remove();
      // repli : la remarque n'a pas abouti → rien de plus (le bot a répondu en texte)
    }
  }

  // Question sur la figure EXISTANTE (« explique-moi cette figure »,
  // « pourquoi la tangente… ? ») sans demande de nouveau dessin → on ne
  // reconstruit pas une figure par-dessus l'ancienne (la question partira
  // avec l'image de la figure mémorisée).
  const hasFig = !!(conv && (conv.lastFigure || (conv.messages || []).some((m) => m.figure)));
  const u = String(userText || "");
  if (hasFig && /expliqu|pourquoi|comment|que\s+repr|quel|quelle|question|signifi|aide/i.test(u) &&
      !/trace|dessine|construi|graphique|courbe/i.test(u)) {
    return;
  }

  // 0) Géométrie (/api/geo) : énoncé avec constructions successives
  //    (droites, perpendiculaires, cercles, transformations…) → UNE figure
  //    cumulative. Moteur déterministe exact d'abord, repli IA sinon.
  const geoText = detectGeometryRequest(userText, replyText);
  if (geoText) {
    const bubble = replyEl.querySelector(".msg-bubble");
    if (bubble) {
      const placeholder = el("div", "figure-block loading",
        "<span class='fig-emoji'>✏️</span> Construction de la figure…");
      bubble.appendChild(placeholder);
      scrollToBottom();
      try {
        const res = await fetchGeoFigure(geoText);
        // mode "ia" + vérification incomplète → l'IA a complété la figure ;
        // mode "ia" seul → repli IA ; sinon figure exacte vérifiée.
        const complete = res.verification && res.verification.complet === false;
        const title = res.mode === "ia"
          ? (complete ? "construction géométrique complétée par l'IA" : "construction géométrique (IA)")
          : "construction géométrique";
        replyMsg.figure = { svg: res.svg, title };
        // mémoire de la figure : le bot pourra répondre aux questions dessus
        const desc = res.mode === "exact" && res.steps && res.steps.length
          ? "Figure de géométrie (constructions calculées) : " + res.steps.map((s) => s.label || s.raw).join(" ; ")
          : "Figure de géométrie générée par IA pour l'énoncé : " + geoText;
        rememberFigure(conv, res.svg, title, desc);
        touchConversation(conv.id);
        saveHistory();
        if (placeholder.isConnected) {
          placeholder.replaceWith(
            res.mode === "ia"
              ? buildFigureBlock(res.svg, title, { mode: "ia" })
              : buildFigureBlock(res.svg, title)
          );
          scrollToBottom();
        }
        return; // géométrie traitée
      } catch (err) {
        // énoncé non reconnu par le moteur ni par l'IA → repli sur la détection classique
        if (placeholder.isConnected) placeholder.remove();
      }
    }
  }

  let req = null;
  try {
    req = detectFigureRequest(userText, replyText, hasImages);
  } catch (e) { return; }
  if (!req) return;

  const bubble = replyEl.querySelector(".msg-bubble");
  if (!bubble) return;
  const placeholder = el("div", "figure-block loading",
    "<span class='fig-emoji'>✏️</span> Construction de la figure…");
  bubble.appendChild(placeholder);
  scrollToBottom();

  let svg = "";
  let title = req.line && !req.expression
    ? `Droite : y = ${req.line}`
    : (req.display || req.subject || "");
  try {
    if (req.expression) {
      try {
        svg = (await fetchFigure({ expression: req.expression, tangent: req.tangent, line: req.line })).svg;
      } catch (err) {
        // expression invalide → repli : dessin IA du sujet
        if (req.subject) {
          svg = (await fetchFigure({ subject: req.subject, tangent: req.tangent, line: req.line })).svg;
          title = req.subject;
        } else throw err;
      }
    } else {
      svg = (await fetchFigure({ subject: req.subject, tangent: req.tangent, line: req.line })).svg;
    }
    svg = String(svg || "").trim();
    if (!svg) throw new Error("SVG vide");

    // persistance dans la conversation (re-rendu de l'historique)
    replyMsg.figure = { svg, title };
    // mémoire de la figure : le bot pourra répondre aux questions dessus
    const desc = req.expression
      ? `Figure : courbe de f(x)=${req.expression}` + (req.tangent !== undefined && req.tangent !== null ? `, tangente en x=${req.tangent}` : "") + (req.line ? `, droite y=${req.line}` : "")
      : `Figure générée par IA pour le sujet : ${req.subject || ""}`;
    rememberFigure(conv, svg, title, desc);
    touchConversation(conv.id);
    saveHistory();

    if (placeholder.isConnected) {
      placeholder.replaceWith(buildFigureBlock(svg, title));
      scrollToBottom();
    }
  } catch (err) {
    if (placeholder.isConnected) {
      placeholder.replaceWith(
        el("div", "figure-block error",
          "⚠️ Impossible de construire la figure automatiquement. Réessayez dans quelques secondes.")
      );
    }
  }
}

/* ---------- Rendu de la conversation courante ---------- */
function renderConversation() {
  const area = $("#messages");
  area.innerHTML = "";
  const conv = getConversation(store.activeId);
  const empty = $("#emptyState");

  // Les envois en direct ajoutent leurs bulles dans #chatArea (et non dans
  // #messages). Sans ce nettoyage, « Supprimer toutes les conversations »
  // (ou supprimer la conversation active) laissait le dernier échange affiché
  // à l'écran : seul #messages était vidé. #chatArea ne doit contenir que
  // #emptyState et #messages.
  const chatArea = $("#chatArea");
  if (chatArea) {
    [...chatArea.children].forEach((child) => {
      if (child !== area && child !== empty) child.remove();
    });
  }

  if (!conv || !conv.messages.length) {
    empty.style.display = "";
    return;
  }
  empty.style.display = "none";
  conv.messages.forEach((m) => area.appendChild(renderMessage(m)));
  scrollToBottom(false);
}

/* ============================================================
   Menus déroulants personnalisés (HTML pur)
   ------------------------------------------------------------
   Les anciens <select> natifs déclenchent le sélecteur SYSTÈME Android
   dans la WebView de l'APK → sortie du plein écran (heure/batterie
   réaffichées). On les remplace par un menu 100 % HTML/CSS/JS : aucun
   composant natif n'est ouvert, le plein écran est conservé partout.
   Le <select> natif reste présent mais caché (hors écran) : il sert
   uniquement de source de valeur pour tout le code existant.
   ============================================================ */

/** Construit le menu HTML à partir d'une liste de groupes {label, options:[{value,label}]}. */
function buildCustomMenu(menuId, btnId, labelId, selectId, groups) {
  const menu = document.getElementById(menuId);
  if (!menu) return;
  menu.innerHTML = "";
  groups.forEach((g) => {
    if (g.label) {
      const h = document.createElement("div");
      h.className = "model-menu-group";
      h.textContent = g.label;
      menu.appendChild(h);
    }
    g.options.forEach(({ value, label }) => {
      const o = document.createElement("button");
      o.type = "button";
      o.className = "model-menu-opt";
      o.dataset.value = value;
      o.textContent = label;
      o.addEventListener("click", () => pickCustomOption(value, selectId, menuId, btnId, labelId));
      menu.appendChild(o);
    });
  });
}

/** Sélectionne une option : met à jour le select caché + déclenche 'change'
 *  (toute la logique existante — historique, toast PRO, modèle par défaut —
 *  est branchée sur cet événement), puis ferme et resynchronise le bouton. */
function pickCustomOption(value, selectId, menuId, btnId, labelId) {
  const sel = document.getElementById(selectId);
  if (!sel || !sel.querySelector(`option[value="${CSS.escape(value)}"]`)) return;
  sel.value = value;
  closeCustomMenus();
  syncSelectButton(selectId, btnId, labelId);
  sel.dispatchEvent(new Event("change", { bubbles: true }));
}

/** Met le libellé du bouton + style PRO en phase avec le select caché. */
function syncSelectButton(selectId, btnId, labelId) {
  const sel = document.getElementById(selectId);
  const btn = document.getElementById(btnId);
  const lab = document.getElementById(labelId);
  if (!sel || !btn) return;
  const opt = sel.options[sel.selectedIndex];
  if (lab && opt) lab.textContent = opt.textContent;
  const isPro = PRO_MODELS.has(sel.value);
  btn.classList.toggle("pro-selected", isPro);
}

/** Ouvre un menu positionné au-dessus du bouton (fixed : jamais rogné). */
function openCustomMenu(menuId, btnId) {
  closeCustomMenus();
  const menu = document.getElementById(menuId);
  const btn = document.getElementById(btnId);
  if (!menu || !btn) return;
  const r = btn.getBoundingClientRect();
  const mw = Math.max(r.width, 250);
  menu.style.minWidth = mw + "px";
  menu.style.left = Math.max(6, Math.min(r.left, window.innerWidth - mw - 6)) + "px";
  // Mesure la hauteur réelle pour choisir haut ou bas.
  menu.style.visibility = "hidden";
  menu.hidden = false;
  const mh = menu.offsetHeight;
  const spaceUp = r.top - 6;
  const spaceDown = window.innerHeight - r.bottom - 6;
  if (spaceUp >= mh || spaceUp >= spaceDown) {
    menu.style.top = "auto";
    menu.style.bottom = Math.max(6, window.innerHeight - r.top + 6) + "px";
  } else {
    menu.style.bottom = "auto";
    menu.style.top = Math.min(window.innerHeight - mh - 6, r.bottom + 6) + "px";
  }
  menu.style.visibility = "";
  btn.setAttribute("aria-expanded", "true");
}

function closeCustomMenus() {
  document.querySelectorAll(".model-menu").forEach((m) => { m.hidden = true; });
  document.querySelectorAll(".model-select-btn").forEach((b) => b.setAttribute("aria-expanded", "false"));
}

function toggleCustomMenu(menuId, btnId) {
  const menu = document.getElementById(menuId);
  if (!menu) return;
  if (menu.hidden) openCustomMenu(menuId, btnId);
  else closeCustomMenus();
}

/* ---------- Modèles : sélecteur ---------- */
function populateModelSelect() {
  const sel = $("#modelSelect");
  sel.innerHTML = "";
  const groups = [];
  for (const [group, list] of Object.entries(MODELS)) {
    const og = document.createElement("optgroup");
    og.label = group;
    const items = [];
    list.forEach(([value, label]) => {
      if (INFINITY_MODELS.has(value) && !infinityReady.has(value)) return; // pas disponible
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = label;
      if (value === DEFAULT_MODEL) opt.selected = true;
      og.appendChild(opt);
      items.push({ value, label });
    });
    if (!items.length) continue;
    sel.appendChild(og);
    groups.push({ label: group, options: items });
  }
  buildCustomMenu("modelSelectMenu", "modelSelectBtn", "modelSelectLabel", "modelSelect", groups);
  syncSelectButton("modelSelect", "modelSelectBtn", "modelSelectLabel");
}

/* Demande à l'API InfinityRouter quels modèles répondent, puis les ajoute au
   menu sans changer le choix en cours. En cas d'échec, le groupe reste masqué. */
async function refreshInfinityModels() {
  try {
    const res = await fetch(API_STATUS_INFINITY, { headers: { Accept: "application/json" } });
    const data = await res.json();
    const usable = new Set(Array.isArray(data.models) ? data.models : []);
    for (const [key, real] of Object.entries(INFINITY_MODEL_MAP)) {
      if (usable.has(real)) infinityReady.add(key);
    }
  } catch (e) { return; }
  if (!infinityReady.size) return;
  const sel = $("#modelSelect");
  const before = sel.value;
  populateModelSelect();
  const conv = getConversation(store.activeId);
  // Conversation ouverte avec un modèle InfinityRouter : on le resélectionne.
  sel.value = conv && infinityReady.has(conv.model) ? conv.model : before;
  updateModelPill();
}

function currentModel() {
  return $("#modelSelect").value || DEFAULT_MODEL;
}

/* Sélecteur vision : modèles compatibles image (gpt-5.6-luna + UnlimitedAI
   + Lumo), pour le repli quand le modèle texte choisi n'est pas vision. */
function populateVisionSelect() {
  const sel = $("#visionSelect");
  if (!sel) return;
  const current = sel.value;
  sel.innerHTML = "";
  const seen = new Set();
  const items = [];
  for (const v of ["gpt-5.6-luna", "mercury-3",
                   "z-ai/glm-4.6v-flash-free", "dots-studio/dots3-note-prev",
                   "lumo-max", "lumo",
                   "gemma-4-31b", "gemma-4-26b-a4b-el", "nova-lite-1.0", "nova-lite-2",
                   "gpt-6.2-sol", "gemini-4-carbon", "claude-opus-5.5", "qwen4-max",
                   "deepseek-v4.1-flash-1017",
                   "fm-deepseek-v4.1-flash-1017", "fm-claude-haiku-5.5",
                   "fm-gpt-6-luna", "fm-grok-4.7", "fm-gpt-6.2-astra"]) {
    if (seen.has(v)) continue;
    seen.add(v);
    const opt = document.createElement("option");
    opt.value = v;
    opt.textContent = v;
    sel.appendChild(opt);
    items.push({ value: v, label: v });
  }
  if (current && document.querySelector(`#visionSelect option[value="${CSS.escape(current)}"]`)) {
    sel.value = current;
  }
  buildCustomMenu("visionSelectMenu", "visionSelectBtn", "visionSelectLabel", "visionSelect",
                  [{ label: "", options: items }]);
  syncSelectButton("visionSelect", "visionSelectBtn", "visionSelectLabel");
}

/* Modèle de VISION : sélectionnable dans le sélecteur vision (gpt-5.6-luna par
   défaut, ou un modèle vision UnlimitedAI / Lumo). */
const LS_VISION_MODEL = "lumina.chat.visionmodel";
function visionModel() {
  const sel = $("#visionSelect");
  const v = sel ? sel.value : null;
  return v || DEFAULT_MODEL;
}
function saveVisionModel() {
  try { localStorage.setItem(LS_VISION_MODEL, $("#visionSelect").value); } catch (e) { /* noop */ }
}
function loadVisionModel() {
  try {
    const v = localStorage.getItem(LS_VISION_MODEL);
    if (v && document.querySelector(`#visionSelect option[value="${CSS.escape(v)}"]`)) {
      $("#visionSelect").value = v;
      syncSelectButton("visionSelect", "visionSelectBtn", "visionSelectLabel");
    }
  } catch (e) { /* noop */ }
}

function updateModelPill() {
  syncSelectButton("modelSelect", "modelSelectBtn", "modelSelectLabel");
}

/* ---------- Historique (sidebar) ---------- */
function renderHistory() {
  const list = $("#historyList");
  list.innerHTML = "";
  if (!store.history.length) {
    list.appendChild(el("div", "history-empty", "Aucune conversation pour le moment.<br/>Cliquez sur « Nouvelle conversation » ✨"));
    return;
  }
  [...store.history].sort((a, b) => b.updatedAt - a.updatedAt).forEach((c) => {
    const item = el("div", "history-item" + (c.id === store.activeId ? " active" : ""));
    const icon = el("div", "h-icon", c.id === store.activeId ? "💬" : "📄");
    const body = el("div", "h-body");
    body.appendChild(el("div", "h-title", escapeHtml(c.title || "Sans titre")));
    const meta = el("div", "h-meta");
    meta.appendChild(el("span", "h-date", new Date(c.updatedAt).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })));
    if (c.model) meta.appendChild(el("span", "h-model", c.model));
    body.appendChild(meta);
    const del = el("button", "h-del", "✕");
    del.setAttribute("aria-label", "Supprimer la conversation");
    del.onclick = (e) => {
      e.stopPropagation();
      deleteConversation(c.id);
    };
    item.append(icon, body, del);
    item.onclick = () => selectConversation(c.id);
    list.appendChild(item);
  });
}

function selectConversation(id) {
  store.activeId = id;
  const conv = getConversation(id);
  if (conv && conv.model && document.querySelector(`#modelSelect option[value="${CSS.escape(conv.model)}"]`)) {
    $("#modelSelect").value = conv.model;
    updateModelPill();
  }
  saveHistory();
  renderConversation();
  renderHistory();
  closeSidebar();
}

function deleteConversation(id) {
  // AJOUT Bansos : libère la mémoire serveur (Redis) de cette conversation.
  // Fire-and-forget : l'échec éventuel n'affecte jamais la suppression locale.
  try {
    const bansosUid = `lumina-${id}`;
    fetch(`${API_URL_BANSOS}?uid=${encodeURIComponent(bansosUid)}`, { method: "DELETE" }).catch(() => {});
  } catch (e) { /* noop */ }
  store.history = store.history.filter((c) => c.id !== id);
  if (store.activeId === id) {
    store.activeId = store.history.length ? store.history[0].id : null;
    if (store.activeId) selectConversation(store.activeId);
    else { renderConversation(); }
  }
  saveHistory();
  renderHistory();
}

/* ---------- Boîte de confirmation personnalisée ----------
   Remplace window.confirm() (boîte native) : dans les WebView Android la
   boîte native peut afficher l'URL de la page au lieu du message, ou être
   bloquée. Cette modale HTML fonctionne partout, dans le style du site.
   Utilisation : showConfirmDialog(message, () => { …si OK… }) */
let confirmCallback = null;
function showConfirmDialog(message, onOk) {
  const modal = $("#confirmModal");
  const msg = $("#confirmMsg");
  if (!modal) return;
  msg.textContent = message || "Confirmer ?";
  confirmCallback = typeof onOk === "function" ? onOk : null;
  modal.hidden = false;
  const okBtn = $("#confirmOk");
  if (okBtn) okBtn.focus();
}
function closeConfirmDialog() {
  const modal = $("#confirmModal");
  if (modal) modal.hidden = true;
  confirmCallback = null;
}

/* ---------- Suppression de TOUTES les conversations ----------
   Bouton du menu hamburger. Réutilise uniquement la logique existante
   (saveHistory / renderConversation / renderHistory / closeSidebar) :
   aucune fonction existante n'est modifiée. */
function deleteAllConversations() {
  const count = store.history.length;
  if (!count) {
    toast("Aucune conversation à supprimer.", "error");
    return;
  }
  // Confirmation via la modale du site (window.confirm natif remplacé).
  showConfirmDialog(
    `Supprimer ${count} conversation${count > 1 ? "s" : ""} ?\nCette action est irréversible.`,
    () => {
      // AJOUT Bansos : libère la mémoire serveur (Redis) de chaque conversation.
      try {
        for (const c of store.history) {
          if (c && c.id) {
            fetch(`${API_URL_BANSOS}?uid=${encodeURIComponent("lumina-" + c.id)}`, { method: "DELETE" }).catch(() => {});
          }
        }
      } catch (e) { /* noop */ }
      store.history = [];
      store.activeId = null;
      saveHistory();
      renderConversation();
      renderHistory();
      closeSidebar();
      toast("Toutes les conversations ont été supprimées.", "success");
      $("#input").focus();
    }
  );
}

function newConversation() {
  const conv = {
    id: uid(),
    title: "",
    model: currentModel(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    messages: [],
  };
  store.history.push(conv);
  store.activeId = conv.id;
  saveHistory();
  renderConversation();
  renderHistory();
  closeSidebar();
  $("#input").focus();
}

function touchConversation(id) {
  const conv = getConversation(id);
  if (!conv) return;
  conv.updatedAt = Date.now();
  if (!conv.model) conv.model = currentModel();
  saveHistory();
}

/* ---------- Réponses coupées par le backend gratuit ----------
   Le service gratuit (aichatting.net) plafonne les réponses longues
   (~4 600 caractères, vérifié). On détecte la coupure et on enchaîne
   automatiquement des demandes « continue » pour compléter la réponse
   (jusqu'à 5 enchaînements : convient aux longues résolutions de maths,
   code, etc.). */
function isTruncated(text) {
  const t = (text || "").trim();
  if (t.length < 1200) return false;           // réponse courte : considérée complète
  const last = t[t.length - 1];
  if (".?!…»\"'$".includes(last)) return false; // fin de phrase/formule normale
  const fences = (t.match(/```/g) || []).length;
  if (fences % 2 === 1) return true;            // bloc de code non fermé
  return true;                                  // fin brutale (lettre, virgule, tiret…)
}

function buildContinuePrompt(partial) {
  const tail = partial.slice(-1800);
  return "Continue directement ce texte sans rien répéter, commence exactement là où il s'arrête, garde le même style, la même langue et la même notation (si le texte contient du LaTeX, continue en LaTeX avec les mêmes délimiteurs, \\frac pour les fractions, ^ pour les puissances, _ pour les indices) :\n\n" + tail + "\n\nSuite :";
}

async function completeTruncatedReply(replyText, modelForContinuation) {
  let text = replyText || "";
  let completed = false;
  let guard = 0;
  while (isTruncated(text) && guard < 5) {     // jusqu'à 5 enchaînements
    guard++;
    let cont = await callApi(buildContinuePrompt(text), [], modelForContinuation);
    if (!cont.success) {
      // échec (ex. modèle PRO) : on retente avec le modèle gratuit par défaut
      cont = await callApi(buildContinuePrompt(text), [], modelForContinuation || DEFAULT_MODEL);
    }
    if (!cont.success || !cont.reply || !cont.reply.trim()) break;
    const addition = cont.reply.trim();
    text = text + "\n" + addition;             // on ajoute TOUJOURS la suite
    completed = true;
    // la suite est courte ET se termine proprement → réponse finie
    if (addition.length < 120 && !isTruncated(addition)) break;
  }
  return { text, completed };
}

/* ---------- Rejet de modération / réponse vide du backend ----------
   Le backend gratuit (aichatting.net) rejette parfois les images avec un
   message de modération anglais, ou renvoie une réponse vide. On retente
   une fois, puis on affiche un message clair en français. */
const MODERATION_RE = /sorry|risk level|rephrase|inappropriate|modération|contenu.*risque|immodest/i;

function isModerationRejection(text) {
  return typeof text === "string" && MODERATION_RE.test(text);
}

async function handleVisionOrEmpty(data, text, toSend) {
  const conv = getConversation(store.activeId);
  const chatArea = $("#chatArea");
  const pushError = (msg) => {
    conv.messages.push(msg);
    chatArea.appendChild(renderMessage(msg));
  };
  const mod = isModerationRejection(data.reply) && toSend.length;

  if (mod || !data.reply || !data.reply.trim()) {
    // 1 seule nouvelle tentative (le backend est instable)
    const retry = await callApi(text, toSend).catch(() => null);
    const ok = retry && retry.success &&
      (!isModerationRejection(retry.reply)) &&
      retry.reply && retry.reply.trim();
    if (ok) return retry;

    if (mod) {
      pushError({
        role: "assistant",
        text: "⚠️ **Image refusée par le service gratuit** (filtre de modération de aichatting.net).\n\nRéessayez avec une autre photo ou plus tard — la vision du backend gratuit est parfois instable.",
        error: true,
        model: data.model || currentModel(),
        time: Date.now(),
      });
    } else {
      pushError({
        role: "assistant",
        text: "⚠️ Le service gratuit a renvoyé une **réponse vide**. Réessayez dans quelques secondes.",
        error: true,
        model: data.model || currentModel(),
        time: Date.now(),
      });
    }
    return null;
  }
  return data;
}

/* ---------- Envoi de message ---------- */
/* ----------------------------------------------------------------
 * Mémoire des photos d'exercice + mémoire de la figure construite
 * ----------------------------------------------------------------
 * - Photos : quand l'utilisateur envoie une photo, elle est CONSERVÉE
 *   dans la conversation : les questions suivantes (« dans cette photo,
 *   où est la solution ? »…) renvoient automatiquement la photo au bot —
 *   sinon il répond « je ne vois pas de photo jointe ».
 * - Figure : quand le bot construit une figure (courbe, géométrie, IA),
 *   son image (PNG) + une description textuelle sont mémorisées : les
 *   questions suivantes (« explique la figure », « pourquoi cette
 *   asymptote ? »…) sont envoyées AVEC la figure → le bot la voit.
 * Une nouvelle photo remplace la mémoire photo ; une nouvelle figure
 * remplace la figure mémorisée ; les boutons ✕ des pilules les oublient.
 * ---------------------------------------------------------------- */

/* Images à envoyer : les nouvelles jointes, sinon la mémoire de la
   conversation (dernière photo, jusqu'à MAX_IMAGES_PER_REQUEST).
   Avec opts.figure=true, l'image de la figure construite précédemment est
   ajoutée (dans la limite de MAX_IMAGES_PER_REQUEST au total). */
function resolveSendImages(attachments, conv, opts) {
  const out = [];
  if (attachments && attachments.length) {
    out.push(...attachments);
  } else if (conv && conv.messages && typeof conv.lastImageRef === "number") {
    const msg = conv.messages[conv.lastImageRef];
    if (msg && msg.coursPages && msg.coursPages.length) {
      // Pages du cours du site mises en mémoire : on les renvoie avec leur
      // vrai nom (« titre — page N ») pour les questions suivantes.
      out.push(...msg.coursPages.slice(0, MAX_IMAGES_PER_REQUEST)
        .map((p) => ({ type: "url", name: p.name || "page du cours (mémoire)", value: p.value, page: p.page, lessonTitre: p.titre })));
    } else if (msg && msg.images && msg.images.length) {
      out.push(...msg.images.slice(0, MAX_IMAGES_PER_REQUEST)
        .map((v) => ({ type: "data", name: "photo (mémoire)", value: v })));
    }
  }
  if (opts && opts.figure && !(attachments && attachments.length) && conv && conv.lastFigure && conv.lastFigure.png) {
    out.push({ type: "data", name: "figure (mémoire)", value: conv.lastFigure.png });
  }
  return out.slice(0, MAX_IMAGES_PER_REQUEST);
}

/* Images mémorisées de la conversation (affichage pilule). */
function rememberedImages(conv) {
  return resolveSendImages([], conv);
}

function clearImageMemory(conv) {
  if (conv) {
    // Si la photo oubliée est en fait une page du cours en mémoire, on
    // oublie aussi le cours de la conversation.
    if (typeof conv.lastImageRef === "number" && Array.isArray(conv.messages)) {
      const msg = conv.messages[conv.lastImageRef];
      if (msg && msg.coursPages && msg.coursPages.length) delete conv.cours;
    }
    conv.lastImageRef = undefined;
    try { saveHistory(); } catch (e) { /* noop */ }
  }
  if (typeof document !== "undefined" && typeof document.getElementById === "function") {
    renderAttachmentTray();
  }
}

function clearFigureMemory(conv) {
  if (conv) conv.lastFigure = undefined;
  if (typeof document !== "undefined" && typeof document.getElementById === "function") {
    renderAttachmentTray();
  }
}

/* Pilules « 📚 Cours en mémoire » / « 📷 Exercice en mémoire » /
   « 📐 Figure en mémoire » dans la barre de saisie (éléments renvoyés
   automatiquement avec les questions suivantes). */
function renderImageMemoryPill(conv) {
  const tray = $("#attachmentTray");
  if (!tray || !tray.querySelector || !tray.prepend) return;
  tray.querySelectorAll(".attach-chip.memory").forEach((n) => n.remove());
  const mem = rememberedImages(conv);
  const lastMsg = conv && typeof conv.lastImageRef === "number" && Array.isArray(conv.messages)
    ? conv.messages[conv.lastImageRef] : null;
  const lastIsCours = !!(lastMsg && lastMsg.coursPages && lastMsg.coursPages.length);
  // AJOUT — cours du site en mémoire : leçon + pages jointes après la
  // question de l'utilisateur, réutilisables (« explique la page 5 »…).
  if (conv && conv.cours) {
    const chip = el("div", "attach-chip memory cours", "");
    if (mem.length && lastIsCours) {
      chip.appendChild(el("img", "", ""));
      chip.querySelector("img").src = mem[0].value;
    } else {
      chip.appendChild(el("span", "ac-name", "📚"));
    }
    const focusTitre = conv.cours.focusTitre
      || (Array.isArray(conv.cours.lessons) && conv.cours.lessons[0] && conv.cours.lessons[0].titre)
      || "Cours du site";
    const pages = Array.isArray(conv.cours.pages) ? conv.cours.pages : [];
    const label = pages.length
      ? `${focusTitre} — ${coursPagesLabel(pages)} en mémoire`
      : `${focusTitre} en mémoire`;
    chip.appendChild(el("span", "ac-name", escapeHtml(label)));
    chip.title = "Ce cours (et ses pages) sera réutilisé pour vos prochaines questions sur cette leçon, par exemple : « explique la page 5 ».";
    const rm = el("button", "ac-remove", "✕");
    rm.setAttribute("aria-label", "Oublier le cours en mémoire");
    rm.title = "Oublier le cours en mémoire";
    rm.onclick = () => clearCoursMemory(conv);
    chip.appendChild(rm);
    tray.prepend(chip);
  }
  if (mem.length && !lastIsCours) {
    const chip = el("div", "attach-chip memory photo", "");
    chip.appendChild(el("img", "", ""));
    chip.querySelector("img").src = mem[0].value;
    chip.appendChild(el("span", "ac-name", escapeHtml("Exercice en mémoire")));
    const rm = el("button", "ac-remove", "✕");
    rm.setAttribute("aria-label", "Oublier la photo (ne plus la renvoyer)");
    rm.title = "Oublier la photo";
    rm.onclick = () => clearImageMemory(conv);
    chip.appendChild(rm);
    tray.prepend(chip);
  }
  if (conv && conv.lastFigure && conv.lastFigure.png) {
    const chip = el("div", "attach-chip memory figure", "");
    chip.appendChild(el("img", "", ""));
    chip.querySelector("img").src = conv.lastFigure.png;
    chip.appendChild(el("span", "ac-name", escapeHtml("Figure en mémoire")));
    const rm = el("button", "ac-remove", "✕");
    rm.setAttribute("aria-label", "Oublier la figure (ne plus la renvoyer)");
    rm.title = "Oublier la figure";
    rm.onclick = () => clearFigureMemory(conv);
    chip.appendChild(rm);
    tray.prepend(chip);
  }
}

/* Mémorise la figure construite : { png, desc, title }. Le PNG est
   l'image qui sera renvoyée au bot ; desc est un résumé textuel précis
   (étapes, asymptotes, tangente…) ajouté au contexte. */
async function rememberFigure(conv, svg, title, desc) {
  if (!conv) return;
  const png = await svgToPngDataUri(svg);
  conv.lastFigure = {
    png,
    title: String(title || ""),
    desc: String(desc || "").slice(0, 300),
  };
  // affiche la pilule « 📐 Figure en mémoire » dès la construction
  try { renderAttachmentTray(); } catch (e) { /* environnement limité */ }
}

/* ============================================================
   Conversation continue — mémoire de l'échange précédent
   ------------------------------------------------------------
   Les API ne reçoivent qu'un prompt (aucun historique) : on
   reconstruit donc côté client un mini-contexte quand la demande
   de l'utilisateur ENCHAÎNE sur l'échange précédent (« continue »,
   « plus de détails », question courte, mêmes mots-clés…). Si la
   discussion change de thème, aucun contexte n'est ajouté et le
   bot repart d'une page blanche.
   ============================================================ */
const CONTEXT_TURNS = 2;         // échanges (Q+R) texte mémorisés au maximum
const CONTEXT_Q_MAX = 240;       // caractères max par question rappelée
const CONTEXT_A_MAX = 460;       // caractères max par réponse rappelée
const FOLLOW_UP_MAX_LEN = 60;    // message plus court que ça ⇒ enchaînement
const CONTEXT_BUDGET = 3600;     // budget total du bloc de contexte

/* Amorces qui montrent que l'utilisateur POURSUIT le sujet en cours. */
const FOLLOW_UP_RE = /(continue|poursuis|poursuit|la suite|et ensuite|plus de détails|détail(le|les|ler|lons)?|précise|précisions|approfondis|approfondir|développe|développer|explique encore|réexplique|ré-explique|reformule|autre exemple|un exemple|exemple concret|pas compris|comprends pas|n'ai pas compris|en savoir plus|vas-y|vas y|qu'?est-ce que tu (veux|voulais) dire)/i;

/* Formules qui signalent un NOUVEAU sujet : on coupe la mémoire. */
const NEW_TOPIC_RE = /^(chang(eons|er|e)( de)?|on (change|passe)|passons à|autre (sujet|thème|theme|question)|nouveau (sujet|thème|theme)|nouvelle question|oublie (ma |la |toute |tout |ça |cette )?(question|conversation|discussion|sujet)|ignore (ma |la |toute |tout |ça |cette )?(question|conversation|discussion|sujet)|parlons d'autre chose|repartons de zéro|question sans rapport|sujet sans rapport)/i;

/* Verbes qui introduisent une demande complète (nouvelle question). */
const FRESH_ASK_RE = /^(explique|donne|raconte|décris|présente|parle|que sais|c'?est quoi|qu'?est-ce que|quel|quelle|quels|quelles|liste|montre|trace|calcule|résume|compare|définis)/i;

const CONTEXT_STOPWORDS = new Set([
  "avec", "dans", "pour", "mais", "donc", "alors", "quand", "quoi", "comment",
  "pourquoi", "est", "sont", "être", "avoir", "avez", "votre", "vous", "moi",
  "toi", "nous", "elle", "elles", "sur", "sous", "entre", "chez", "une",
  "des", "les", "aux", "pas", "plus", "très", "bien", "faire", "fait",
  "peux", "peut", "sais", "sait", "dire", "dis", "explique", "donne",
  "trouve", "montre", "trace", "calcule", "écris", "resume", "résume",
  "décris", "qui", "que", "quel", "quelle", "quels", "quelles", "ses",
  "son", "sa", "leur", "leurs", "tout", "tous", "toute", "toutes", "aussi",
  "encore", "ainsi", "comme", "sans", "depuis", "pendant", "avant", "après",
  "deux", "trois", "premier", "voici", "voilà", "sujet", "question", "merci",
  "ligne", "lignes", "maintenant",
]);

/* Mots significatifs (≥ 4 lettres, sans accents ni mots-outils, pluriels
   ramenés au singulier pour comparer « voiture » et « voitures »). */
function sigWords(text) {
  const plain = String(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const words = (plain.match(/[a-z0-9]{4,}/g) || [])
    .map((w) => (w.endsWith("s") && w.length > 4 ? w.slice(0, -1) : w))
    .filter((w) => !CONTEXT_STOPWORDS.has(w));
  return new Set(words);
}

/* Derniers échanges texte « propres » (sans erreur, sans génération
   d'image), du plus récent au plus ancien — au plus CONTEXT_TURNS. */
function lastUsableExchanges(conv) {
  const out = [];
  if (!conv || !Array.isArray(conv.messages)) return out;
  const msgs = conv.messages;
  for (let i = msgs.length - 1; i >= 1 && out.length < CONTEXT_TURNS; i--) {
    const m = msgs[i];
    if (!m || m.role !== "assistant") continue;
    const t = (m.text || "").trim();
    if (!t || m.error) continue;                       // pas d'erreur
    if (m.images && m.images.length) continue;         // pas de réponse image
    if (/^[🎨🖼️]|ChatiPro/.test(t + " " + (m.model || ""))) continue;
    const q = msgs[i - 1];
    if (!q || q.role !== "user") continue;
    const qt = (q.text || "").replace(/^[🎨🖼️]\s*/, "").trim();
    if (!qt) continue;
    out.push({ q: qt, a: t });
  }
  return out;
}

/* Fabrique le prompt avec le mini-contexte quand la demande enchaîne.
   kind : "follow" → contexte ajouté ; "new" → nouveau sujet (contexte
   ignoré) ; null → pas d'échange antérieur exploitable. */
function buildContinuationPrompt(conv, userText) {
  const ex = lastUsableExchanges(conv);
  if (!ex.length) return { kind: null, prompt: null };
  const text = (userText || "").trim();
  if (!text) return { kind: null, prompt: null };
  const low = text.toLowerCase();

  if (NEW_TOPIC_RE.test(low)) return { kind: "new", prompt: null };

  const a = sigWords(text);
  // Vocabulaire du sujet précédent = question + réponse (l'utilisateur peut
  // référencer des mots de la RÉPONSE : « et les rois merina ? »…).
  const b = new Set([...sigWords(ex[0].q), ...sigWords(ex[0].a)]);
  let overlap = 0;
  for (const w of a) if (b.has(w)) overlap++;

  const kwFollow = FOLLOW_UP_RE.test(low);
  let follow = kwFollow;
  if (!follow) {
    // Question courte sans amorce : enchaînement — sauf si c'est une nouvelle
    // demande complète (verbe introducteur + ≥ 2 mots + aucun lien lexical).
    const freshAsk = FRESH_ASK_RE.test(low) && a.size >= 2 && overlap === 0;
    // Message plus long : le vocabulaire commun décide — 1 mot partagé suffit
    // pour une demande courte/moyenne, 2 mots pour une longue.
    const needOverlap = text.length <= 160 ? 1 : 2;
    follow = (text.length <= FOLLOW_UP_MAX_LEN && !freshAsk) || overlap >= needOverlap;
  }
  if (!follow) return { kind: "new", prompt: null };

  // Construit le bloc de contexte (échanges du plus ancien au plus récent).
  const parts = ex.slice().reverse();
  const lines = ["[Contexte — conversation en cours. Répondez à la dernière demande de l'utilisateur en vous appuyant sur l'échange ci-dessous, SANS répéter ce qui a déjà été répondu. Si la dernière demande porte sur un sujet DIFFÉRENT, ignorez le contexte et répondez-y comme à une nouvelle question.]"];
  for (const e of parts) {
    lines.push("— Question de l'utilisateur : « " + e.q.slice(0, CONTEXT_Q_MAX) + " »");
    lines.push("— Réponse déjà donnée : « " + e.a.slice(0, CONTEXT_A_MAX) + " »");
  }
  const header = lines.join("\n");
  // Dernière demande toujours présente (jamais tronquée par la limite API).
  let block = header;
  let demand = "— Dernière demande : « " + text + " »";
  // Texte démesuré : on n'attache pas de contexte (la demande domine le prompt).
  if (text.length > CONTEXT_BUDGET - 250) return { kind: null, prompt: null };
  const hardCap = CONTEXT_BUDGET - demand.length - 80;
  if (block.length > hardCap) block = block.slice(0, Math.max(0, hardCap));
  return { kind: "follow", prompt: block + "\n" + demand };
}

async function sendMessage(text, attachments) {
  const input = $("#input");
  const sendBtn = $("#sendBtn");
  const chatArea = $("#chatArea");
  const empty = $("#emptyState");

  if (store.sending) return;
  // AJOUT : un PDF joint seul suffit à envoyer (texte extrait plus bas).
  if (!text.trim() && (!attachments || !attachments.length) && !(store.pdfs && store.pdfs.length)) return;

  // AJOUT : le mode image (🎨 générer / 🖼️ modifier) vient soit du modèle
  // choisi dans le sélecteur (« 🖼️ Images (ChatiPro) »), soit des boutons
  // 🎨/🖌️ ; il est capturé AVANT que les pièces jointes soient vidées.
  const selModel = currentModel();
  let imageMode = store.mode;
  if (selModel === IMG_GEN_MODEL) imageMode = "gen";
  else if (selModel === IMG_EDIT_MODEL) imageMode = "edit";

  // conversation courante
  let conv = getConversation(store.activeId);
  if (!conv) {
    conv = {
      id: uid(), title: "", model: currentModel(),
      createdAt: Date.now(), updatedAt: Date.now(), messages: [],
    };
    store.history.push(conv);
    store.activeId = conv.id;
  }

  // Compression au budget POST (qualité haute : ≤ 1024 px, q 0.8).
  // Le repli GET (ancienne API) re-compressera au budget URL si besoin.
  // Sans nouvelle photo, la DERNIÈRE photo de la conversation est
  // automatiquement renvoyée (mémoire des photos d'exercice) ; la figure
  // construite précédemment est jointe aussi (questions sur la figure).
  // AJOUT — Cours Maths/PC du site éducatif : si la demande vise une leçon
  // ou des exercices du site (et qu'aucune pièce jointe/PDF n'est envoyé),
  // on retrouve la leçon, on joindra ses premières pages scannées et son
  // contenu sera injecté dans le texte envoyé (plus bas). Nouveau sujet :
  // la mémoire photo/figure précédente n'est pas mélangée à ce cours.
  let coursPlan = null;
  if (imageMode === "chat" && !(attachments && attachments.length) && !(store.pdfs && store.pdfs.length)) {
    try {
      const selForPlan = currentModel();
      const effForPlan = VISION_MODELS.has(selForPlan) ? selForPlan : visionModel();
      const planViaChatFree =
        !UAI_MODELS.has(effForPlan) && !CHATI_MODELS.has(effForPlan) &&
        !LUMO_MODELS.has(effForPlan) && !MERCURY_MODELS.has(effForPlan) &&
        !ZENMUX_MODELS.has(effForPlan) && !POE_MODELS.has(effForPlan) &&
        !BANSOS_MODELS.has(effForPlan) && !FREEMODEL_MODELS.has(effForPlan) &&
        !GROQ_MODELS.has(effForPlan) && !INFINITY_MODELS.has(effForPlan);
      coursPlan = await buildCoursPlan(text, { chatFreeLimit: planViaChatFree, memory: conv.cours || null });
    } catch (e) { coursPlan = null; }
    if (coursPlan) {
      const label = coursPlan.mode === "broad"
        ? `${coursPlan.subjectLabel} ${coursPlan.userClass || ""}`.trim()
        : `${coursPlan.subjectLabel} ${coursPlan.lessons[0].classe} — ${coursPlan.lessons[0].titre}`;
      const pagesDetail = coursPlan.requestedPages && coursPlan.requestedPages.length
        ? ` — ${coursPagesLabel(coursPlan.requestedPages)}`
        : "";
      toast(`📚 Cours du site trouvé : ${label}${pagesDetail}${coursPlan.images.length ? ` (${coursPlan.images.length} page(s) jointe(s), mise(s) en mémoire)` : ""}`, "success");
    }
  }

  const toSend = (coursPlan && !(attachments && attachments.length))
    ? coursPlan.images.map((a) => ({ ...a }))
    : resolveSendImages(attachments, conv, { figure: true }).map((a) => ({ ...a }));
  await fitAttachmentsToBudget(toSend, BODY_BUDGET, BODY_COMBOS, PER_IMAGE_BODY);

  // AJOUT — Vision PDF (court document) : les pages du/des document(s) PDF
  // joints rendues en images (voir addPdfFiles) sont jointes à la demande.
  // Les modèles VISION lisent le PDF directement — idéal pour les documents
  // numérisés et les mises en page — au lieu d'injecter le texte extrait.
  // Si le modèle choisi n'est pas vision, le repli sur le modèle vision
  // dédié s'applique plus loin (hasImages && !VISION_MODELS.has(model) → visionModel()).
  // Seuil : les PDF longs (> 4 pages) continuent par le chemin TEXTE (texte
  // extrait, découpage en morceaux) pour ne pas perdre le reste du contenu.
  const pdfVisionImgs = [];
  let totalPdfPages = 0;
  if (imageMode === "chat" && store.pdfs && store.pdfs.length) {
    for (const d of store.pdfs) {
      totalPdfPages += (d.pages || 0);
      for (const img of (d.pagesImgs || [])) {
        if (pdfVisionImgs.length >= MAX_IMAGES_PER_REQUEST) break;
        pdfVisionImgs.push({ type: "data", name: d.name, value: img });
      }
      if (pdfVisionImgs.length >= MAX_IMAGES_PER_REQUEST) break;
    }
  }
  const visionPdf = pdfVisionImgs.length > 0 && totalPdfPages <= MAX_IMAGES_PER_REQUEST;
  if (visionPdf) {
    // Les pages du PDF priment sur les images en mémoire de la conversation ;
    // on respecte ensuite la limite d'images par envoi.
    toSend.unshift(...pdfVisionImgs);
    if (toSend.length > MAX_IMAGES_PER_REQUEST) toSend.length = MAX_IMAGES_PER_REQUEST;
    await fitAttachmentsToBudget(toSend, BODY_BUDGET, BODY_COMBOS, PER_IMAGE_BODY);
  }

  // Note de contexte ajoutée à la question quand la figure mémorisée est
  // jointe (le bot sait ce que représente l'image) — le texte affiché
  // dans la bulle reste celui de l'utilisateur.
  let sendText = text.trim();
  const fig = conv.lastFigure;
  let figNote = "";
  if (fig && fig.png && fig.desc && !(attachments && attachments.length) && !visionPdf) {
    figNote = `\n\n(Contexte — figure construite précédemment, jointe en image : ${fig.desc})`;
  }

  // AJOUT — conversation continue : quand la demande enchaîne sur l'échange
  // précédent (« plus de détails », question courte, mêmes mots-clés…).
  // Deux stratégies selon le backend de la demande :
  //   - API chat-free-gpt (modèles GPT/DeepSeek/Claude/Gemini « site »…) :
  //     la continuité est gérée PAR L'API (paramètres history/reset) — on
  //     n'enveloppe PAS le prompt ici (éviter un double contexte).
  //   - Autres backends (UnlimitedAI, ChatiPro, Lumo) : mini-contexte
  //     embarqué côté client dans le prompt.
  // Si l'utilisateur change de thème, aucun contexte n'est transmis et le
  // bot repart de zéro. Pas appliqué à la génération d'image.
  let contNote = null;
  let convCtx = null; // { history, reset } pour l'API chat-free-gpt
  if (imageMode === "chat") {
    const selForApi = currentModel();
    const effForApi = (toSend.length && !VISION_MODELS.has(selForApi)) ? visionModel() : selForApi;
    const chatFreeGptHandles =
      !UAI_MODELS.has(effForApi) && !CHATI_MODELS.has(effForApi) &&
      !LUMO_MODELS.has(effForApi) && !MERCURY_MODELS.has(effForApi) &&
      !ZENMUX_MODELS.has(effForApi) && !POE_MODELS.has(effForApi) &&
      !BANSOS_MODELS.has(effForApi) && !FREEMODEL_MODELS.has(effForApi) &&
      !GROQ_MODELS.has(effForApi); // AJOUT : mémoire gérée côté serveur wrapper (Bansos/FreeModel, uid), prompt non enrichi
    const firstMsg = !(conv.messages || []).some((m) => m.role === "assistant");

    if (chatFreeGptHandles) {
      // Historique de CETTE conversation (les échanges y sont déjà en clair) ;
      // reset=1 au premier message / quand on joint de nouvelles photos :
      // la mémoire serveur d'un autre sujet ne doit pas polluer la demande.
      const past = (!attachments || !attachments.length) ? lastUsableExchanges(conv) : [];
      // AJOUT : joindre un PDF = nouveau sujet (comme de nouvelles photos).
      convCtx = { history: past, reset: firstMsg || (attachments && attachments.length > 0) || (store.pdfs && store.pdfs.length > 0) };
      if (!attachments || !attachments.length) {
        const cont = buildContinuationPrompt(conv, sendText);
        contNote = cont.kind === "follow" ? "🔁 suite de la conversation"
          : cont.kind === "new" ? "💬 nouveau sujet" : null;
      }
      if (figNote) sendText += figNote;
    } else if (!attachments || !attachments.length) {
      const cont = buildContinuationPrompt(conv, sendText);
      if (cont.kind === "follow" && cont.prompt) {
        // AJOUT Bansos : la mémoire est déjà côté serveur (uid) → on garde le
        // texte original, sans doubler l'historique dans le prompt.
        if (!BANSOS_MODELS.has(selForApi) && !FREEMODEL_MODELS.has(selForApi)) sendText = cont.prompt;
        contNote = "🔁 suite de la conversation";
      } else if (cont.kind === "new") {
        contNote = "💬 nouveau sujet";
        // AJOUT Bansos : nouveau sujet → la mémoire serveur de l'ancien sujet
        // est effacée (DELETE uid) avant l'envoi, pour repartir de zéro.
        if (BANSOS_MODELS.has(selForApi) || FREEMODEL_MODELS.has(selForApi)) convCtx = { bansosReset: true };
      }
      if (figNote) sendText += figNote;
    }
    // AJOUT Bansos : nouvelles pièces jointes (photos) ou PDF = nouveau sujet
    // (même règle que le reset de chat-free-gpt) → mémoire serveur effacée.
    if ((BANSOS_MODELS.has(effForApi) || FREEMODEL_MODELS.has(effForApi)) &&
        ((attachments && attachments.length) || (store.pdfs && store.pdfs.length))) {
      convCtx = { bansosReset: true };
    }
  } else if (figNote) {
    sendText += figNote;
  }

  // AJOUT — Cours Maths/PC : la demande repart de zéro sur la leçon du site
  // (pas de contexte d'un autre sujet) avec le contenu de la leçon et, le
  // cas échéant, ses pages scannées jointes comme images ci-dessus.
  if (coursPlan) {
    sendText = text.trim() + "\n\n" + coursPlan.note;
    convCtx = { history: [], reset: true, bansosReset: true };
    contNote = "📚 cours du site";
  }

  // AJOUT — PDF joint : le texte extrait (dans le navigateur) est ajouté à la
  // demande envoyée à l'API. Le PDF n'est jamais transmis tel quel : la
  // logique texte + images de l'API reste donc inchangée.
  //   • PDF court → un seul appel (texte ajouté au prompt).
  //   • PDF trop long → DÉCOUPAGE en morceaux, un appel par morceau, puis
  //     RECOMBINAISON de toutes les réponses (voir callPdfChunks).
  let pdfChunks = null;
  if (store.pdfs && store.pdfs.length) {
    if (visionPdf) {
      // MODE VISION : les pages du PDF sont jointes comme images (ci-dessus).
      // Pas de texte injecté ni de découpage en morceaux : le modèle vision
      // lit les pages. On ajoute juste une note d'intention à la question.
      if (!sendText) sendText = "Résume ce document.";
      const names = store.pdfs.map((d) => `« ${d.name} »`).join(", ");
      const shown = Math.min(totalPdfPages, pdfVisionImgs.length);
      const shownNote = (totalPdfPages > shown)
        ? `Seuls les ${shown} premières pages sont jointes en images. `
        : `Toutes les ${shown} pages sont jointes en images. `;
      sendText += `\n\n(Document PDF joint — ${names} ; ${totalPdfPages} page${totalPdfPages > 1 ? "s" : ""}. ${shownNote}Réponds en te fondant sur leur contenu. Ne déduis rien d'une page non visible.)`;
      toast(`📄 Document joint en images — mode vision (${shown}/${totalPdfPages} pages)…`, "success");
    } else {
      // MODE TEXTE (modèles non vision) : extraction injectée dans le prompt
      const hasExtractedText = (store.pdfs || []).some((d) => (d.text || "").trim());
      if (!hasExtractedText) {
        toast("📄 Aucune page lisible par le modèle choisi (PDF scanné ?) : choisissez un modèle vision pour lire ce PDF.", "error");
        return;
      }
      if (!sendText) sendText = "Résume ce document.";
      const plan = buildPdfChunks();
      if (plan) {
        pdfChunks = plan.chunks;
        if (plan.truncated) {
          toast(`📄 Document long : les ${plan.chunks.length} premières parties sur ${plan.totalChunks} seront analysées.`, "success");
        } else {
          toast(`📄 Document long : découpage en ${plan.chunks.length} parties, analyse puis recombinaison…`, "success");
        }
      } else {
        const pdf = buildPdfNote();
        sendText += pdf.note;
        if (pdf.truncated) toast("Texte du PDF tronqué pour tenir dans la limite de l'API.", "success");
      }
    }
  }

  empty.style.display = "none";

  // AJOUT : pour le mode « 🖼️ modifier » (image-to-image), l'image source est
  // la première pièce jointe de l'utilisateur (dataURL ou URL).
  const editSrc = (attachments && attachments.length) ? attachments[0].value : null;

  const userMsg = {
    role: "user",
    text: (imageMode === "gen" ? "🎨 " : imageMode === "edit" ? "🖼️ " : "") + text.trim(),
    images: [...(attachments || []), ...(visionPdf ? pdfVisionImgs : []), ...(coursPlan ? coursPlan.images : [])].map((a) => a.value), // nouvelles photos (+ pages PDF si chemin vision / pages du cours du site)
    // AJOUT — pages du cours du site affichées avec légendes et gardées en
    // mémoire de la conversation (relues par resolveSendImages ensuite).
    coursPages: coursPlan ? coursPlan.images.map((a) => ({
      name: a.name,
      value: a.value,
      page: Number.isInteger(a.page) ? a.page : null,
      titre: a.lessonTitre || (coursPlan.lessons[0] && coursPlan.lessons[0].titre) || "",
    })) : undefined,
    pdfs: (store.pdfs || []).map((d) => ({ name: d.name, pages: d.pages })), // AJOUT : PDF joints (affichage)
    model: imageMode === "gen" ? "🎨 ChatiPro"
      : imageMode === "edit" ? "🖌️ ChatiPro"
      : (toSend.length && !VISION_MODELS.has(currentModel()) ? visionModel() : currentModel()), // vision : modèle choisi s'il est compatible image, sinon repli vision
    time: Date.now(),
  };
  if (contNote) userMsg.note = contNote;
  conv.messages.push(userMsg);
  if (userMsg.images.length) conv.lastImageRef = conv.messages.length - 1;
  // AJOUT — mise en mémoire du cours du site dès la question de l'utilisateur :
  // leçon(s), leçon au centre et pages jointes sont conservées dans la
  // conversation (sauvegardée) pour les suivis (« page 5 », « la suivante »…).
  if (coursPlan) {
    const mem = coursMemoryFromPlan(coursPlan);
    if (mem) conv.cours = mem;
  }
  if (!conv.title) conv.title = text.trim().slice(0, 46) || "Conversation";
  conv.model = imageMode !== "chat" ? (store.lastChatModel || DEFAULT_MODEL) : currentModel();
  touchConversation(conv.id);
  saveHistory();
  renderHistory();

  chatArea.appendChild(renderMessage(userMsg));
  input.value = "";
  autoResize(input);
  store.attachments = [];
  store.pdfs = []; // AJOUT : le PDF a été injecté dans la demande → on vide la pièce jointe
  renderAttachmentTray();
  scrollToBottom();

  // indicateur de frappe
  const typing = renderTyping();
  chatArea.appendChild(typing);
  scrollToBottom();

  store.sending = true;
  sendBtn.disabled = true;
  sendBtn.classList.add("sending");

  try {
    // AJOUT — PicYep (🎨 générer / 🖼️ modifier) : flux dédié, sélectionné via
    // les entrées « 🖼️ Images ». La logique ChatiPro existante n'est pas touchée.
    const picyepMode = resolvePicYepMode(selModel);
    if (picyepMode === "gen" || picyepMode === "edit") {
      if (picyepMode === "edit" && !editSrc) {
        throw new Error("Joignez d'abord une image (📎 ou 🔗) à modifier.");
      }
      const picyepRes = await runPicYepRequest(text.trim(), editSrc, picyepMode);
      typing.remove();
      if (picyepRes && picyepRes.dataUrl) {
        const reply = {
          role: "assistant",
          text: (picyepMode === "edit" ? "🖼️ Image PicYep modifiée" : "🎨 Image PicYep générée"),
          images: [picyepRes.dataUrl],
          model: "PicYep 🎨",
          time: Date.now(),
        };
        conv.messages.push(reply);
        chatArea.appendChild(renderMessage(reply));
      } else {
        // AJOUT : erreur PicYep rendue DIRECTEMENT (sans passer par le catch générique
        // qui la relabelrait en « Impossible de joindre l'API / réseau »). On distingue
        // le quota épuisé (limite anonyme 5/jour) des autres erreurs. La logique
        // existante (catch commun) n'est pas touchée.
        const picyepErr = String((picyepRes && picyepRes.error) || "Génération PicYep échouée.");
        const isQuota = /quota épuisé|insufficient|credits|quota|429/i.test(picyepErr);
        const errMsg = {
          role: "assistant",
          text: "❌ " +
            (isQuota
              ? "Quota PicYep épuisé — la limite anonyme (5 images/jour par identité) est atteinte. Réessayer demain, ou utiliser le mode ChatiPro."
              : "Génération PicYep échouée.") +
            "\n\n`" + escapeHtml(picyepErr) + "`",
          error: true,
          model: "PicYep 🎨",
          time: Date.now(),
        };
        conv.messages.push(errMsg);
        chatArea.appendChild(renderMessage(errMsg));
      }
      setComposerMode("chat");
      // AJOUT : pour PicYep, on CONSERVE le modèle PicYep sélectionné (on ne
      // restaure pas le modèle de chat précédent). On rafraîchit juste le
      // pill en bas. La logique ChatiPro (restoreModelAfterImage) n'est pas
      // touchée — elle s'applique uniquement à la branche ChatiPro plus bas.
      const modelSel = $("#modelSelect");
      modelSel.dataset.prevModel = modelSel.value;
      updateModelPill();
      return; // le bloc finally fait le ménage (sending, historique, scroll…)
    }

    // AJOUT : modes image ChatiPro (🎨 générer / 🖼️ modifier) — flux dédié,
    // la logique de chat existante n'est pas touchée.
    if (imageMode === "gen" || imageMode === "edit") {
      if (imageMode === "edit" && !editSrc) {
        throw new Error("Joignez d'abord une image (📎 ou 🔗) à modifier.");
      }
      const imgRes = await runImageRequest(text.trim(), editSrc, imageMode);
      typing.remove();
      if (imgRes && imgRes.dataUrl) {
        const reply = {
          role: "assistant",
          text: (imageMode === "edit" ? "🖼️ Image modifiée" : "🎨 Image générée"),
          images: [imgRes.dataUrl],
          model: "ChatiPro 🎨",
          time: Date.now(),
        };
        conv.messages.push(reply);
        chatArea.appendChild(renderMessage(reply));
      } else {
        throw new Error((imgRes && imgRes.error) || "Génération d'image échouée.");
      }
      setComposerMode("chat");
      restoreModelAfterImage();
      return; // le bloc finally fait le ménage (sending, historique, scroll…)
    }

    // AJOUT PDF long : un appel par partie, puis recombinaison des réponses
    // complètes (callPdfChunks) ; le PDF court garde l'appel unique habituel.
    liveStreamTarget = pdfChunks ? null : typing; // texte en direct (Bansos)
    const data = pdfChunks
      ? await callPdfChunks(sendText, pdfChunks, toSend, typing)
      : await callApi(sendText, toSend, undefined, convCtx);
    liveStreamTarget = null;
    // retirer l'indicateur
    typing.remove();

    if (data.success) {
      // gérer rejet de modération / réponse vide (avec 1 retentative)
      const finalData = await handleVisionOrEmpty(data, sendText, toSend);
      if (!finalData) { /* erreur déjà affichée */ }
      else {
        // compléter automatiquement si le backend a coupé la réponse
        // (même modèle que la réponse, y compris pour la vision)
        const { text: fullText, completed } = await completeTruncatedReply(finalData.reply, finalData.model);
        // AJOUT — l'API renvoie en écho les images envoyées (pages du cours,
        // photos…) : ne pas les réafficher en double sous la réponse (en
        // recadrage carré, illisible pour des pages). Seules de vraies
        // images nouvelles renvoyées par le modèle sont affichées ici.
        const sentImageValues = new Set(toSend.map((a) => a.value));
        const newImages = (finalData.images || []).filter((u) => !sentImageValues.has(u));
        const reply = {
          role: "assistant",
          text: fullText || "(réponse vide)",
          images: newImages.length ? newImages : undefined,
          model: finalData.model || currentModel(),
          time: Date.now(),
          completed,
          tokens: finalData.tokens || undefined,
        };
        // AJOUT InfinityRouter : si la réponse contient déjà un SVG (auto-figure), l'attacher directement
        if (finalData.svg && finalData.hasSvg) {
          reply.figure = { svg: finalData.svg, title: finalData.figureDetected ? "Figure InfinityRouter" : "Figure" };
          // Mémoriser pour questions suivantes
          try {
            const desc = "Figure InfinityRouter : " + String(text || "").slice(0, 120);
            await rememberFigure(conv, finalData.svg, reply.figure.title, desc);
          } catch (e) { /* ignore */ }
        }
        // AJOUT — Figure SVG servie par l'API Bansos/FreeModel (champ figure_svg du wrapper).
        // Ajout PUR : le message est attaché à reply.figure comme pour InfinityRouter ;
        // la logique existante (maybeBuildFigure, détection locale) n'est PAS modifiée —
        // le garde-fou « if (reply.figure) » présent dans le flux sauté la construction
        // redondante pour ce message.
        if (!reply.figure && finalData.figure_svg) {
          const figProvider = /freemodel/i.test(String(finalData.source || "")) ? "FreeModel" : "Bansos";
          reply.figure = { svg: finalData.figure_svg, title: `Figure générée par l'API ${figProvider}` };
          try {
            const desc = `Figure produite par l'API ${figProvider} pour l'énoncé : ` + String(text || "").slice(0, 120);
            await rememberFigure(conv, finalData.figure_svg, reply.figure.title, desc);
          } catch (e) { /* ignore */ }
        }
        conv.messages.push(reply);
        const replyEl = renderMessage(reply);
        chatArea.appendChild(replyEl);
        // AJOUT — mode vocal : lire la réponse à voix haute si activé (🔊).
        maybeSpeakReply(reply);
        // Si figure Infinity déjà présente, ne pas relancer maybeBuildFigure (évite doublon)
        if (reply.figure && reply.figure.svg) {
          // figure déjà affichée via InfinityRouter
        } else {
          // Figures : si la demande contient une consigne de dessin (courbe,
        // schéma…) — y compris dans une photo d'exercice — on construit la
        // figure et on l'affiche à la fin de la réponse du bot.
        maybeBuildFigure(text, fullText || finalData.reply, conv, reply, replyEl, toSend.length > 0);
        }
      }
    } else {
      const errMsg = {
        role: "assistant",
        text: "❌ " + (data.error || "Erreur inconnue du serveur."),
        error: true,
        model: data.model || currentModel(),
        time: Date.now(),
      };
      conv.messages.push(errMsg);
      chatArea.appendChild(renderMessage(errMsg));
    }
  } catch (err) {
    typing.remove();
    const errMsgRaw = String(err.message || "");
    const errText = /joignez d'abord/i.test(errMsgRaw)
      ? errMsgRaw
      : (CHATI_MODELS.has(currentModel()) && /networkerror|failed to fetch|load failed|CORS/i.test(errMsgRaw)
        ? "L'API ChatiPro semble bloquée (CORS) — vérifiez que chatipro.vercel.app a bien été redéployé avec le correctif CORS (git push + vercel --prod)."
        : "Impossible de joindre l'API. Vérifiez votre connexion puis réessayez.");
    const errMsg = {
      role: "assistant",
      text: "❌ " + errText + "\n\n`" + escapeHtml(String(err.message || err)) + "`",
      error: true,
      model: currentModel(),
      time: Date.now(),
    };
    conv.messages.push(errMsg);
    chatArea.appendChild(renderMessage(errMsg));
  } finally {
    liveStreamTarget = null;
    touchConversation(conv.id);
    saveHistory();
    renderHistory();
    store.sending = false;
    sendBtn.disabled = false;
    sendBtn.classList.remove("sending");
    scrollToBottom();
    // Ne pas rouvrir le clavier virtuel une fois la réponse du bot reçue :
    // sur mobile/tactile (hover: none), on laisse le focus où il est pour
    // lire la réponse. Le focus n'est redonné à la saisie que sur les
    // appareils à clavier physique (desktop), où c'est confortable.
    const coarse = window.matchMedia && window.matchMedia("(hover: none)").matches;
    if (!coarse) input.focus();
  }
}

function normalizeMercuryResult(data, status, fallbackModel) {
  const model = (data && data.model) || fallbackModel;
  if (status === 429) {
    return {
      success: false,
      error: "Mercury a atteint sa limite temporaire — réessayez dans quelques secondes.",
      model,
    };
  }
  if (!data || typeof data !== "object") {
    return { success: false, error: `Réponse Mercury invalide (HTTP ${status})`, model };
  }
  if (status < 200 || status >= 300 || data.ok !== true) {
    const code = data.error && data.error.code;
    const raw = data.error && (data.error.message || code || data.error);
    const unavailable = code === "inception_model_unavailable";
    return {
      success: false,
      error: unavailable
        ? `${model} est momentanément indisponible sur le service Inception. Réessayez ultérieurement.`
        : (typeof raw === "string" ? raw : `Erreur Mercury HTTP ${status}`),
      model,
    };
  }
  if (typeof data.answer !== "string" || !data.answer.trim()) {
    return { success: false, error: "Mercury a renvoyé une réponse vide.", model };
  }
  return {
    success: true,
    reply: data.answer,
    model,
    tokens: data.tokens || null,
    usage: data.usage || null,
    vision: data.image || null,
    source: "mercy-api",
  };
}

function mercuryConversationUid() {
  const raw = `${store.uid || "web"}:${store.activeId || "default"}`;
  return raw.replace(/[^A-Za-z0-9._:@-]/g, "-").slice(0, 128);
}

/* ---------- InfinityRouter — wrapper 3 routes (text/vision/auto) ---------- */
async function callInfinityApi(text, attachments, modelKey) {
  let realModel = INFINITY_MODEL_MAP[modelKey] || "deepseek-v4.1-flash-1017";
  const hasImages = !!(attachments && attachments.length);
  const img = hasImages ? attachments[0].value : null;
  let userPrompt = String(text || "").slice(0, 1200);
  const needFigure = /figure|cercle|circle|triangle|schéma|dessine|tracer|construis|géométrie/i.test(userPrompt);
  let systemPrompt = "";
  let promptForInfinity = userPrompt;
  if (looksMathy(promptForInfinity)) promptForInfinity += MATH_PROMPT_HINT;
  if (needFigure) {
    systemPrompt = "Tu es un assistant géométrie. Réponds en 2 parties: 1) explication courte (2 phrases) 2) SVG dans ```svg (viewBox 0 0 600 320, fond blanc). Sois très concis.";
  }
  const messages = [];
  if (systemPrompt) messages.push({ role: "system", content: systemPrompt });
  if (img) {
    messages.push({ role: "user", content: [
      { type: "text", text: promptForInfinity.slice(0, 2000) },
      { type: "image_url", image_url: { url: img } }
    ]});
  } else {
    messages.push({ role: "user", content: promptForInfinity.slice(0, 2000) });
  }
  const isVisionNoFigure = hasImages && !needFigure;
  // Compression spécifique InfinityRouter : image trop lourde = timeout garanti
  // On recompresse les data URLs en 512px q0.6 avant envoi (≈80Ko vs 350Ko)
  const compressForInfinity = async (dataUrl) => {
    if (!dataUrl || !dataUrl.startsWith("data:image")) return dataUrl;
    try {
      const img = await loadImageFromDataUrl(dataUrl);
      // Infinity est très lent sur grandes images : on force 512px max
      return toJpegDataUrl(img, 512, 0.6);
    } catch (e) { return dataUrl; }
  };
  // Préparer les images compressées (toutes les pièces jointes, pas seulement la 1ère)
  const prepareImages = async () => {
    const out = [];
    for (const a of (attachments || [])) {
      if (a.value) out.push(await compressForInfinity(a.value));
    }
    return out.filter(Boolean).slice(0, 4);
  };
  const attemptFetch = async (modelTry, timeoutMs) => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      // Compresser les images juste avant l'envoi
      const imgs = hasImages ? await prepareImages() : [];
      const msgContent = [];
      msgContent.push({ type: "text", text: promptForInfinity.slice(0, 2000) });
      for (const u of imgs) msgContent.push({ type: "image_url", image_url: { url: u } });
      const msgs = [];
      if (systemPrompt) msgs.push({ role: "system", content: systemPrompt });
      msgs.push({ role: "user", content: imgs.length ? msgContent : promptForInfinity.slice(0, 2000) });
      const res = await fetch(API_URL_INFINITY, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ model: modelTry, messages: msgs, max_tokens: needFigure ? 650 : 550 }),
        signal: ctl.signal,
      });
      let data = null;
      try { data = await res.json(); } catch (e) {}
      if (!res.ok || !data) {
        const msg = data && (data.error && (data.error.message || data.error) || data.error) || `HTTP ${res.status}`;
        throw new Error(msg);
      }
      let replyText = String(data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content || data.text || data.reply || "");
      const svgMatch = replyText.match(/<svg[\s\S]*?<\/svg>/i);
      const svg = svgMatch ? svgMatch[0] : (data.svg || null);
      return {
        success: true,
        reply: replyText,
        model: data.model || modelTry,
        tokens: data.usage || data.tokens || null,
        usage: data.usage || null,
        svg: svg,
        hasSvg: !!svg,
        figureDetected: !!svg || !!data.figureDetected,
        source: "infinity-router",
        raw: data,
      };
    } finally {
      clearTimeout(t);
    }
  };
  try {
    return await attemptFetch(realModel, 35000);
  } catch (err) {
    const isTimeout = err.name === "AbortError";
    const isVisionTimeout = isTimeout && isVisionNoFigure;
    if (isVisionTimeout && realModel !== "deepseek-v4.1-flash-1017") {
      try {
        const retry = await attemptFetch("deepseek-v4.1-flash-1017", 25000);
        retry.model = retry.model + " (fallback deepseek rapide)";
        return retry;
      } catch (e2) {}
    }
    // Dernier fallback : si même deepseek timeout, essayer GLM 4.6V (Zemux, gratuit + vision, très rapide sur photos)
    if (isTimeout && isVisionNoFigure && !INFINITY_MODELS.has("z-ai/glm-4.6v-flash-free") === false) {
      // On ne peut pas appeler GLM depuis ici (autre API), on laisse le message inviter à changer de modèle
    }
    if (isTimeout) {
      const hint = needFigure
        ? "Ce cercle demande beaucoup de calcul. Réessayez avec une phrase courte : 'Cercle centre O rayon 3cm' ou passez à DeepSeek (plus rapide pour les figures)."
        : "La photo est lourde et le serveur Infinity est chargé. J'ai déjà compressé l'image — réessayez, ou mieux : passez à **GLM 4.6V Flash** ou **Dots3 Note** (gratuits, vision ultra-rapide) pour les photos.";
      return { success: false, error: `⏳ InfinityRouter met trop de temps (>35s). ${hint}`, model: realModel };
    }
    return { success: false, error: err.message && err.message.includes("access_denied") ? "Modèle non autorisé pour cette clé." : err.message || "Erreur InfinityRouter", model: realModel };
  }
}

async function callMercuryApi(text, attachments, model) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120000);
  const images = (attachments || [])
    .slice(0, MAX_IMAGES_PER_REQUEST)
    .map((item) => item.value)
    .filter(Boolean);
  try {
    const response = await fetch(API_URL_MERCURY, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        message: String(text || "").trim().slice(0, 12000),
        uid: mercuryConversationUid(),
        model,
        reset: true,
        ...(images.length ? { images } : {}),
      }),
      signal: controller.signal,
    });
    let data = null;
    try { data = await response.json(); } catch (e) { /* corps non JSON */ }
    return normalizeMercuryResult(data, response.status, model);
  } catch (error) {
    if (error.name === "AbortError") {
      return { success: false, error: "Mercury a dépassé le délai de 120 secondes.", model };
    }
    return {
      success: false,
      error: `Impossible de joindre Mercy API : ${error.message || "erreur réseau"}`,
      model,
    };
  } finally {
    clearTimeout(timer);
  }
}

function normalizeZemuxResult(data, status, fallbackModel) {
  const model = (data && data.model) || fallbackModel;
  if (status === 429) {
    return {
      success: false,
      error: "Le modèle gratuit ZenMux a atteint sa limite temporaire — réessayez dans une minute.",
      model,
    };
  }
  if (!data || typeof data !== "object") {
    return { success: false, error: `Réponse Zemux API invalide (HTTP ${status})`, model };
  }
  if (status < 200 || status >= 300 || data.ok !== true) {
    const code = data.error && data.error.code;
    const raw = data.error && (data.error.message || code || data.error);
    const balance = code === "zenmux_balance_required" || status === 402;
    return {
      success: false,
      error: balance
        ? "ZenMux exige temporairement un solde positif pour son contrôle anti-abus, même avec ce modèle gratuit."
        : (typeof raw === "string" ? raw : `Erreur Zemux API HTTP ${status}`),
      model,
    };
  }
  if (typeof data.answer !== "string" || !data.answer.trim()) {
    return { success: false, error: "Le modèle ZenMux a renvoyé une réponse vide.", model };
  }
  return {
    success: true,
    reply: data.answer,
    model,
    tokens: data.tokens || null,
    usage: data.usage || null,
    billing: data.billing || null,
    vision: data.image || null,
    source: "zemux-api",
  };
}

function zemuxConversationUid() {
  const raw = `zmx:${store.uid || "web"}:${store.activeId || "default"}`;
  return raw.replace(/[^A-Za-z0-9._:@-]/g, "-").slice(0, 128);
}

async function callZemuxApi(text, attachments, model) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 65000);
  const images = (attachments || [])
    .slice(0, MAX_IMAGES_PER_REQUEST)
    .map((item) => item.value)
    .filter(Boolean);
  try {
    const response = await fetch(API_URL_ZEMUX, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        message: String(text || "").trim().slice(0, 12000),
        uid: zemuxConversationUid(),
        model,
        reset: true,
        ...(images.length ? { images } : {}),
      }),
      signal: controller.signal,
    });
    let data = null;
    try { data = await response.json(); } catch (e) { /* corps non JSON */ }
    return normalizeZemuxResult(data, response.status, model);
  } catch (error) {
    if (error.name === "AbortError") {
      return { success: false, error: "Zemux API a dépassé le délai de 65 secondes.", model };
    }
    return {
      success: false,
      error: `Impossible de joindre Zemux API : ${error.message || "erreur réseau"}`,
      model,
    };
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- AJOUT — Poe : API poe-mode2.vercel.app ----------
   POST /api/poe { chat, model, images: [data:URL | http URL] }
   Réponse : { success, response, model, medias, points } ou { success:false, error:{code,message} }
   Pas d'uid : le site joint déjà le contexte et les photos mémorisées. */
function normalizePoeResult(data, status, fallbackModel) {
  const model = (data && data.model) || fallbackModel;
  if (!data || typeof data !== "object") {
    return { success: false, error: `Réponse invalide de l'API Poe (HTTP ${status})`, model };
  }
  if (status < 200 || status >= 300 || data.success !== true) {
    const code = data.error && data.error.code;
    const messages = {
      solde_insuffisant: model === POE_VIDEO_MODEL
        ? "La vidéo coûte plus que le crédit Poe gratuit. Ajoutez des points Poe ou choisissez un autre modèle."
        : "Le crédit Poe du jour est épuisé pour ce modèle. Choisissez **Gemma 4 31B** (gratuit) ou réessayez demain.",
      cles_indisponibles: "Le crédit Poe du jour est épuisé pour ce modèle. Choisissez **Gemma 4 31B** (gratuit) ou réessayez demain.",
      reponse_vide: "Le modèle n'a rien renvoyé. Réessayez ou choisissez un autre modèle.",
      poe_injoignable: "Poe met trop de temps à répondre. Réessayez dans quelques instants.",
      abonnement_requis: "Poe réserve désormais ce modèle à ses abonnés. Choisissez un autre modèle.",
    };
    const raw = data.error && (data.error.message || data.error);
    return {
      success: false,
      error: messages[code] || (typeof raw === "string" ? raw : `Erreur de l'API Poe (HTTP ${status})`),
      model,
    };
  }
  const medias = Array.isArray(data.medias) ? data.medias : [];
  const reply = medias.length
    ? medias.map((url, i) => `[🎬 Voir la vidéo${medias.length > 1 ? " " + (i + 1) : ""}](${url})`).join("\n\n")
    : data.response;
  if (typeof reply !== "string" || !reply.trim()) {
    return { success: false, error: "L'API Poe a renvoyé une réponse vide.", model };
  }
  return { success: true, reply, model, points: data.points || null, source: "poe-api" };
}

async function callPoeApi(text, attachments, model) {
  const isVideo = model === POE_VIDEO_MODEL;
  const delay = isVideo ? 290 : 120; // secondes
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), delay * 1000);
  const images = (attachments || [])
    .slice(0, MAX_IMAGES_PER_REQUEST)
    .map((item) => item.value)
    .filter(Boolean);
  try {
    const response = await fetch(API_URL_POE, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        chat: String(text || "").trim() || "Décris cette image.",
        model,
        ...(images.length ? { images } : {}),
        ...(isVideo ? { confirm: 1, duration: 1 } : {}),
      }),
      signal: controller.signal,
    });
    let data = null;
    try { data = await response.json(); } catch (e) { /* corps non JSON */ }
    return normalizePoeResult(data, response.status, model);
  } catch (error) {
    return {
      success: false,
      error: error.name === "AbortError"
        ? `L'API Poe a dépassé le délai de ${delay} secondes.`
        : `Impossible de joindre l'API Poe : ${error.message || "erreur réseau"}`,
      model,
    };
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- AJOUT — Groq : POST JSON vers groq-api (Cloudflare Worker) ----------
   Réponse : { uid, model, response } ; erreur : { detail }. La conversation est
   identifiée par `uid` (historique non embarqué dans le prompt). */
async function callGroqApi(text, attachments, model) {
  const groqModel = GROQ_MODEL_MAP[model];
  const isVision = GROQ_VISION_MODELS.has(model);
  const images = isVision
    ? (attachments || []).slice(0, GROQ_MAX_IMAGES).map((item) => item.value).filter(Boolean)
    : [];
  const uid = `lumina-${store.activeId || "default"}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);
  try {
    const response = await fetch(API_URL_GROQ, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        prompt: String(text || "").trim() || "Décris cette image.",
        uid,
        model: groqModel,
        ...(images.length ? { images } : {}),
      }),
      signal: controller.signal,
    });
    let data = null;
    try { data = await response.json(); } catch (e) { /* corps non JSON */ }
    if (!response.ok || !data || typeof data.response !== "string" || !data.response.trim()) {
      const detail = data && (typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail));
      return {
        success: false,
        error: detail || `Erreur de l'API Groq (HTTP ${response.status})`,
        model,
      };
    }
    return { success: true, reply: data.response, model, source: "groq-api" };
  } catch (error) {
    return {
      success: false,
      error: error.name === "AbortError"
        ? "L'API Groq a dépassé le délai de 90 secondes."
        : `Impossible de joindre l'API Groq : ${error.message || "erreur réseau"}`,
      model,
    };
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- AJOUT — Bansos : API bangsos-gratis-ap.vercel.app ----------
   POST /api/bansos { chat, model, uid, image_url? }
   Réponse : { success, uid, model, reply, usage, history_turns, has_image, timestamp }
   La conversation continue est gérée par l'API (uid = conversation du site,
   historique Redis côté serveur) : l'historique n'est PAS embarqué dans le
   prompt, ce qui évite de doubler la mémoire. POST systématique : aucune
   limite de longueur d'URL (prompts longs, images data:URL acceptées).
   MULTI-IMAGES : jusqu'à 4 images par message (pages d'exercices, documents…)
   via le tableau `images` (API ≥ déc. 2026) ; `image_url` (1re image) reste
   envoyé pour compatibilité avec l'ancienne version de l'API. */
function normalizeBansosResult(data, status, fallbackModel, sourceLabel = "Bansos") {
  const model = (data && data.model) || fallbackModel;
  if (!data || typeof data !== "object") {
    return { success: false, error: `Réponse invalide de l'API ${sourceLabel} (HTTP ${status})`, model };
  }
  if (status < 200 || status >= 300 || data.success !== true) {
    let detail = data.detail !== undefined ? data.detail : data.error;
    if (detail && typeof detail === "object") detail = detail.error || detail.detail || JSON.stringify(detail);
    let msg = (typeof detail === "string" && detail.trim()) ? detail : `Erreur de l'API Bansos (HTTP ${status})`;
    if (status === 429 || /rate limit|RPM|trop de requ/i.test(msg)) {
      msg = sourceLabel === "FreeModel"
        ? "Limite FreeModel atteinte (30 requêtes/min sur le plan gratuit). Attendez quelques secondes puis réessayez."
        : "Limite Bansos atteinte (20 requêtes/min). Attendez quelques secondes puis réessayez.";
    }
    if (/queue|satur|occupé/i.test(msg)) {
      msg = `${sourceLabel} est momentanément saturé (file d'attente pleine). Réessayez dans quelques secondes.`;
    }
    return { success: false, error: msg, model };
  }
  const reply = data.reply;
  if (typeof reply !== "string" || !reply.trim()) {
    return { success: false, error: `L'API ${sourceLabel} a renvoyé une réponse vide.`, model };
  }
  const u = data.usage || {};
  const total = Number(u.total_tokens);
  const tokens = Number.isFinite(total) && total > 0 ? {
    request: {
      total,
      input: Number(u.prompt_tokens),
      output: Number(u.completion_tokens),
    },
    chat: { reasoning: Number(u.completion_tokens_details && u.completion_tokens_details.reasoning_tokens) },
  } : null;
  // AJOUT — Figure SVG servie par l'API (champ figure_svg du wrapper). Ajout PUR,
  // aucun changement à la logique existante ci-dessus.
  const res = { success: true, reply, model, tokens, source: sourceLabel === "FreeModel" ? "freemodel-api" : "bansos-api", turns: data.history_turns };
  if (data.has_svg && typeof data.figure_svg === "string" && data.figure_svg.trim()) {
    res.figure_svg = data.figure_svg;
    res.figure_requested = !!data.figure_requested;
    res.has_svg = true;
  }
  return res;
}

/* AJOUT — Bansos mode DÉCOUPE (gros contenus multi-images).
   Avec plusieurs pages d'exercices, une seule requête upstream peut dépasser
   maxDuration de Vercel → l'API découpe : une requête PAR IMAGE (en parallèle),
   puis recombine toutes les réponses partielles en une réponse finale.
   Réponse : flux NDJSON (meta → part… → merged) ; on lit les lignes et on
   récupère l'événement final "merged". Retourne null = repli sur l'appel
   simple (endpoint absent = ancien déploiement, panne réseau, fusion vide). */
async function callBansosChunked(text, images, model, uid, timeoutSec, chunkedUrl = API_URL_BANSOS_CHUNKED, sourceLabel = "Bansos") {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutSec * 1000);
  try {
    const response = await fetch(chunkedUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
      body: JSON.stringify({
        chat: String(text || "").trim() || "Bonjour",
        model,
        uid,
        image_url: images[0], // compat ancienne version de l'API
        images,
      }),
      signal: controller.signal,
    });
    // Ancien déploiement sans l'endpoint découpe → repli sur l'appel simple
    if (response.status === 404 || response.status === 405) return null;
    if (!response.ok) {
      let data = null;
      try { data = await response.json(); } catch (e) { /* corps non JSON */ }
      const detail = data && (data.detail !== undefined ? data.detail : data.error);
      const msg = (typeof detail === "string" && detail.trim())
        ? detail
        : `Erreur de l'API ${sourceLabel} (HTTP ${response.status})`;
      return { success: false, error: msg, model };
    }
    if (!response.body) return null;
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "", merged = null;
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      let idx;
      while ((idx = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, idx).trim();
        buffer = buffer.slice(idx + 1);
        if (!line) continue;
        let ev = null;
        try { ev = JSON.parse(line); } catch (e) { continue; }
        if (ev && ev.type === "merged" && ev.reply) merged = ev;
      }
    }
    if (!merged || typeof merged.reply !== "string" || !merged.reply.trim()) return null;
    const u = merged.usage || {};
    const total = Number(u.total_tokens);
    const tokens = Number.isFinite(total) && total > 0 ? {
      request: { total, input: Number(u.prompt_tokens), output: Number(u.completion_tokens) },
    } : null;
    // AJOUT — Figure SVG servie par l'API (champ figure_svg de l'événement merged).
    const res = { success: true, reply: merged.reply, model, tokens, source: sourceLabel === "FreeModel" ? "freemodel-chunked" : "bansos-chunked", turns: merged.history_turns };
    if (merged.has_svg && typeof merged.figure_svg === "string" && merged.figure_svg.trim()) {
      res.figure_svg = merged.figure_svg;
      res.figure_requested = !!merged.figure_requested;
      res.has_svg = true;
    }
    return res;
  } catch (error) {
    if (error.name === "AbortError") {
      return {
        success: false,
        error: `L'API ${sourceLabel} a dépassé le délai de ${timeoutSec} secondes (analyse multi-pages très lourde — réessayez ou réduisez le nombre de pages).`,
        model,
      };
    }
    return null; // panne réseau → repli sur l'appel simple
  } finally {
    clearTimeout(timer);
  }
}

/* AJOUT — réponse en direct (streaming) pour Bansos : le texte s'affiche au
   fil de l'eau dans la bulle « en train d'écrire » au lieu d'attendre la fin.
   liveStreamTarget = bulle de la requête en cours (posée par sendMessage). */
let liveStreamTarget = null;

function showLiveText(typingEl, text) {
  if (!typingEl) return;
  const bubble = typingEl.querySelector(".msg-bubble");
  if (!bubble) return;
  let box = bubble.querySelector(".live-text");
  if (!box) {
    bubble.querySelectorAll(".typing").forEach((n) => n.remove());
    box = el("div", "live-text", "");
    bubble.insertBefore(box, bubble.firstChild);
  }
  // Le texte arrive par paquets : on le révèle lettre par lettre (rattrapage si retard).
  if (liveReveal.box !== box) { // nouvelle bulle : on repart de zéro
    if (liveReveal.timer) clearTimeout(liveReveal.timer);
    liveReveal = { box, target: "", shown: 0, timer: null };
  }
  liveReveal.target = text;
  if (!liveReveal.timer) tickLiveReveal();
}

let liveReveal = { box: null, target: "", shown: 0, timer: null };

function tickLiveReveal() {
  const r = liveReveal;
  if (!r.box || !r.box.isConnected) { r.timer = null; return; }
  const gap = r.target.length - r.shown;
  if (gap <= 0) { r.timer = null; return; }
  const step = Math.max(1, Math.ceil(gap / 8));
  r.shown = Math.min(r.target.length, r.shown + step);
  r.box.textContent = r.target.slice(0, r.shown);
  scrollToBottom(false);
  r.timer = setTimeout(tickLiveReveal, 22);
}

/* Lit une réponse Bansos : flux SSE (stream=true) ou JSON si l'API ne sait pas streamer. */
async function bansosStreamFetch(payload, controller, onDelta, apiUrl = API_URL_BANSOS, sourceLabel = undefined) {
  const response = await fetch(apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify({ ...payload, stream: true }),
    signal: controller.signal,
  });
  const ctype = response.headers.get("content-type") || "";
  if (!ctype.includes("text/event-stream")) {
    let data = null;
    try { data = await response.json(); } catch (e) { /* corps non JSON */ }
    return normalizeBansosResult(data, response.status, payload.model, sourceLabel);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "", text = "", done = null, errMsg = null;
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    buffer += decoder.decode(chunk.value, { stream: true });
    let idx;
    while ((idx = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line.startsWith("data:")) continue;
      let ev = null;
      try { ev = JSON.parse(line.slice(5)); } catch (e) { continue; }
      if (ev && ev.type === "delta" && ev.delta) {
        text += ev.delta;
        if (onDelta) onDelta(text);
      } else if (ev && ev.type === "done") {
        done = ev;
      } else if (ev && ev.type === "error") {
        errMsg = ev.error || "Erreur de l'API Bansos.";
      }
    }
  }
  if (errMsg) return { success: false, error: errMsg, model: payload.model };
  if (!done) {
    return {
      success: false,
      error: "La connexion avec Bansos a été interrompue avant la fin de la réponse — réessayez.",
      model: payload.model,
    };
  }
  return normalizeBansosResult(done, 200, payload.model, sourceLabel);
}

/* Flux coupé en cours de route (réseau, proxy) : on refait la demande en JSON,
   sans streaming. Le modèle réfléchit parfois ~30 s sans rien envoyer, et une
   connexion inactive peut être coupée à ce moment-là. L'annulation (AbortError)
   n'est pas retentée. */
async function bansosStreamWithFallback(body, controller, onDelta, apiUrl, sourceLabel) {
  try {
    return await bansosStreamFetch(body, controller, onDelta, apiUrl, sourceLabel);
  } catch (streamError) {
    if (streamError && streamError.name === "AbortError") throw streamError;
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    let data = null;
    try { data = await response.json(); } catch (e) { /* corps non JSON */ }
    return normalizeBansosResult(data, response.status, body.model, sourceLabel);
  }
}

async function callBansosApi(text, attachments, model, convCtx, opts = {}) {
  const delay = 240; // secondes — maxDuration Vercel 300 s côté API (1 image très lourde)
  const apiUrl = opts.url || API_URL_BANSOS;
  const chunkedUrl = opts.chunkedUrl || API_URL_BANSOS_CHUNKED;
  const sourceLabel = opts.sourceLabel || "Bansos";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), delay * 1000);
  const images = (attachments || [])
    .slice(0, MAX_IMAGES_PER_REQUEST)
    .map((a) => a && a.value)
    .filter(Boolean);
  // uid par conversation du site : chaque conversation garde sa propre mémoire
  // serveur Bansos (persistante), sans mélanger les sujets entre conversations.
  const bansosUid = `lumina-${store.activeId || store.uid || "anon"}`;
  // AJOUT : nouveau sujet / nouvelles pièces jointes → efface d'abord la
  // mémoire serveur (uid) pour ne pas mélanger les sujets. Non bloquant :
  // si l'API est injoignable, la mémoire est simplement conservée.
  if (convCtx && convCtx.bansosReset) {
    try {
      await fetch(`${apiUrl}?uid=${encodeURIComponent(bansosUid)}`, { method: "DELETE" });
    } catch (e) { /* noop */ }
  }
  // AJOUT — multi-images (pages d'exercices…) : mode DÉCOUPE automatique.
  // Une requête par image côté API (parallèle), recombinaison finale → évite
  // de dépasser maxDuration Vercel. Repli automatique sur l'appel simple si
  // l'endpoint n'est pas encore déployé ou en cas de panne réseau.
  if (images.length >= 2) {
    const chunked = await callBansosChunked(text, images, model, bansosUid, 320, chunkedUrl, sourceLabel);
    if (chunked) return chunked;
  }
  try {
    // images : toutes les pièces jointes (multi-pages) ; image_url : 1re
    // image, conservée pour compatibilité avec l'ancienne version de l'API.
    const body = {
      chat: String(text || "").trim() || "Bonjour",
      model,
      uid: bansosUid,
      ...(opts.providerBody ? { provider: opts.providerBody } : {}),
      ...(images.length ? { image_url: images[0], images } : {}),
    };
    // Streaming uniquement pour Bansos ; FreeModel (opts.url) garde l'appel JSON.
    if (opts.url) {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      let data = null;
      try { data = await response.json(); } catch (e) { /* corps non JSON */ }
      return normalizeBansosResult(data, response.status, model, sourceLabel);
    }
    const waitTarget = liveStreamTarget;
    const waitStart = Date.now();
    const showWait = () => setTypingStatus(waitTarget, `Réflexion en cours… ${Math.round((Date.now() - waitStart) / 1000)} s`);
    let waitTimer = null;
    if (waitTarget) {
      showWait();
      waitTimer = setInterval(showWait, 1000);
    }
    const onDelta = waitTarget ? (t) => {
      if (waitTimer) { clearInterval(waitTimer); waitTimer = null; }
      const note = waitTarget.querySelector(".typing-note");
      if (note) note.remove();
      showLiveText(waitTarget, t);
    } : null;
    try {
      return await bansosStreamWithFallback(body, controller, onDelta, apiUrl, sourceLabel);
    } finally {
      if (waitTimer) clearInterval(waitTimer);
    }
  } catch (error) {
    return {
      success: false,
      error: error.name === "AbortError"
        ? `L'API ${sourceLabel} a dépassé le délai de ${delay} secondes (service gratuit parfois saturé — réessayez).`
        : `Impossible de joindre l'API ${sourceLabel} : ${error.message || "erreur réseau"}`,
      model,
    };
  } finally {
    clearTimeout(timer);
  }
}

/* AJOUT — FreeModel via le wrapper (alias /api/freemodel, cles FREEMODEL_*
   cote serveur) : meme contrat que Bansos (memoire uid serveur, images,
   mode decoupe multi-images). La cle de menu prefixee "fm-..." est traduite
   en id reel FreeModel avant l'appel, puis restauree dans le resultat pour
   que les continuations retombent sur FreeModel (et non Bansos/ChatiPro,
   qui partagent certains ids reels). */
async function callFreeModelApi(text, attachments, modelKey, convCtx) {
  const realModel = FREEMODEL_MODEL_MAP[modelKey] || modelKey;
  const res = await callBansosApi(text, attachments, realModel, convCtx, {
    url: API_URL_FREEMODEL,
    chunkedUrl: API_URL_FREEMODEL_CHUNKED,
    sourceLabel: "FreeModel",
    providerBody: "freemodel",
  });
  if (res && res.model === realModel) res.model = modelKey;
  return res;
}

async function callApi(text, attachments, modelOverride, convCtx) {
  const hasImages = (attachments || []).length > 0;
  // Vision (image jointe) : modèle compatible image si le modèle texte
  // choisi en fait partie ; sinon repli sur le sélecteur vision dédié.
  let model = modelOverride || currentModel();
  // AJOUT InfinityRouter : si modèle Infinity → appel direct vers wrapper (gère texte+vision+figure auto)
  if (INFINITY_MODELS.has(model)) {
    const inf = await callInfinityApi(text, attachments, model);
    // Adapter tokens pour l'affichage existant
    if (inf.success && inf.tokens) {
      // tokens déjà compatibles
    }
    return inf;
  }
  // Vision : on respecte le modèle choisi par l'utilisateur s'il est
  // compatible image ; sinon repli sur le sélecteur vision dédié.
  if (hasImages && !VISION_MODELS.has(model)) model = visionModel();
  // AJOUT : route les modèles « UnlimitedAI » vers la seconde API.
  const useUAI = UAI_MODELS.has(model);
  const useChati = CHATI_MODELS.has(model);
  const useLumo = LUMO_MODELS.has(model);
  const useMercury = MERCURY_MODELS.has(model);
  const useZemux = ZENMUX_MODELS.has(model);
  const ENDPOINT = useZemux ? API_URL_ZEMUX
    : (useMercury ? API_URL_MERCURY
      : (useLumo ? API_URL_LUMO : (useUAI ? API_URL_2 : (useChati ? API_URL_3 : API_URL))));
  const imgs = (attachments || []).slice(0, MAX_IMAGES_PER_REQUEST);

  // AJOUT — conversation continue : l'API chat-free-gpt (premier backend)
  // gère elle-même la continuité ; on lui transmet l'historique de cette
  // conversation et, au besoin, le signal « reset » (nouvelle conversation
  // ou nouvelles photos = nouveau sujet, on ne pollue pas la demande).
  const viaChatFreeGpt = !useUAI && !useChati && !useLumo && !useMercury && !useZemux;
  const historyJson =
    viaChatFreeGpt && convCtx && Array.isArray(convCtx.history) && convCtx.history.length
      ? JSON.stringify(convCtx.history)
      : null;
  const resetFlag = viaChatFreeGpt && convCtx && convCtx.reset ? 1 : 0;

  // Consigne LaTeX pour TOUS les modèles et toutes les APIs sur les questions
  // mathématiques (fraction à barre horizontale, puissances, indices, symboles)
  // — y compris le modèle gratuit historique, qui ne l'appliquait pas avant.
  let promptText = text.trim().slice(0, 4000);
  if (looksMathy(promptText)) {
    promptText += MATH_PROMPT_HINT;
  }

  // Les APIs dédiées sont adaptées au contrat interne du site.
  if (useMercury) return await callMercuryApi(promptText, imgs, model);
  if (useZemux) return await callZemuxApi(promptText, imgs, model);
  if (POE_MODELS.has(model)) return await callPoeApi(promptText, imgs, model); // AJOUT
  if (GROQ_MODELS.has(model)) return await callGroqApi(promptText, imgs, model); // AJOUT Groq
  if (BANSOS_MODELS.has(model)) return await callBansosApi(promptText, imgs, model, convCtx); // AJOUT
  if (FREEMODEL_MODELS.has(model)) return await callFreeModelApi(promptText, imgs, model, convCtx); // AJOUT FreeModel (via wrapper)

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);
  const fetchOpts = {
    signal: controller.signal,
    headers: { Accept: "application/json" },
  };

  // Analyse une réponse de l'API (JSON attendu) → objet {success, reply, …}.
  const handle = async (res) => {
    let data = null;
    try { data = await res.json(); } catch (e) { /* corps non JSON */ }
    if (!data || typeof data !== "object") {
      throw new Error(`Réponse invalide (HTTP ${res.status})`);
    }
    // AJOUT : les erreurs de l'API UnlimitedAI (FastAPI) arrivent en {detail: ...}
    if (data.detail !== undefined && data.error === undefined) {
      data.error = typeof data.detail === "string" ? data.detail
        : (data.detail.error || JSON.stringify(data.detail));
    }
    // AJOUT : l'API ChatiPro ne renvoie pas de champ success — on le déduit
    if (data.success === undefined && data.reply !== undefined) data.success = true;
    if (res.status === 402) {
      return { success: false, error: data.error || "Ce modèle est réservé aux membres PRO.", model: data.model };
    }
    if (res.status === 429) {
      return { success: false, error: useUAI
        ? "Quota journalier du site atteint (10 msg/IP/jour) — changez de modèle ou réessayez demain."
        : "Quota gratuit momentanément épuisé — réessayez dans quelques secondes.", model: data.model };
    }
    if (!res.ok || data.success === false) {
      return { success: false, error: data.error || `Erreur HTTP ${res.status}`, model: data.model };
    }
    return data;
  };

  try {
    // AJOUT : Lumo (Proton) — flux dédié (réponse {ok, reply, vision, …}).
    if (useLumo) return await callLumoApi(text, attachments, model);

    if (hasImages) {
      // --- Vision : POST JSON (v4) — aucune limite de longueur d'URL, image nette ---
      let res = null;
      try {
        res = await fetch(ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            prompt: promptText,
            model,
            uid: store.uid,
            lang: LANG,
            images: imgs.map((a) => a.value),
            ...(historyJson ? { history: historyJson } : {}),
            ...(resetFlag ? { reset: 1 } : {}),
          }),
          signal: controller.signal,
        });
      } catch (err) {
        if (err.name === "AbortError") {
          throw new Error("Délai d'attente dépassé (90 s). L'API est peut-être surchargée.");
        }
        res = null; // panne réseau : on tente le repli GET
      }
      // 404/405 = API pas encore à jour : repli GET (recompression au budget URL)
      if (res && res.status !== 404 && res.status !== 405) {
        return await handle(res);
      }
      const forGet = imgs.map((a) => ({ ...a }));
      await fitAttachmentsToBudget(
        forGet, URL_BUDGET, URL_COMBOS,
        Math.floor((URL_BUDGET * 0.95) / Math.max(1, forGet.length))
      );
      const params = new URLSearchParams();
      params.set("prompt", promptText);
      params.set("model", model);
      params.set("uid", store.uid);
      params.set("lang", LANG);
      if (historyJson) params.set("history", historyJson);
      if (resetFlag) params.set("reset", "1");
      forGet.forEach((a) => params.append("image", a.value));
      return await handle(await fetch(`${ENDPOINT}?${params.toString()}`, fetchOpts));
    }

    // --- Texte seul : GET (rapide, sans corps) ---
    const params = new URLSearchParams();
    params.set("prompt", promptText);
    params.set("model", model);
    params.set("uid", store.uid);
    params.set("lang", LANG);
    if (historyJson) params.set("history", historyJson);
    if (resetFlag) params.set("reset", "1");
    return await handle(await fetch(`${ENDPOINT}?${params.toString()}`, fetchOpts));
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error("Délai d'attente dépassé (90 s). L'API est peut-être surchargée.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- Lumo (Proton) : API l-umoprotonme.vercel.app ----------
   Texte : GET  /api/chat?prompt=&uid=&model=
   Vision : POST /api/chat  { prompt, uid, model, images: [data:URL | http URL] }
   Réponse : { ok, reply, model, limits, vision:{attempts,perceived}, warning }
   (contrairement aux autres APIs qui répondent { success, reply }). */
async function callLumoApi(text, attachments, model) {
  const hasImages = (attachments || []).length > 0;
  const uid = store.uid || "default";
  const payloadModel = model === "lumo" ? "lumo" : "lumo-max";
  let promptText = (text || "").trim().slice(0, 4000);
  // Consigne LaTeX renforcée sur question mathématique (fractions à barre
  // horizontale, puissances ^, indices _, délimiteurs systématiques).
  if (looksMathy(promptText)) promptText += LUMO_MATH_PROMPT_HINT;
  const imgs = (attachments || []).slice(0, MAX_IMAGES_PER_REQUEST).map((a) => a.value);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120000);
  const toClient = async (res) => {
    let data = null;
    try { data = await res.json(); } catch (e) { /* corps non JSON */ }
    if (!data || typeof data !== "object") {
      throw new Error(`Réponse invalide de l'API Lumo (HTTP ${res.status})`);
    }
    if (res.status === 429 || (data.error && /429/i.test(String(data.error)))) {
      return { success: false, error: "Lumo est saturé pour le moment — réessayez dans quelques secondes.", model: payloadModel };
    }
    if (data.ok === true && typeof data.reply === "string") {
      let reply = data.reply;
      if (hasImages && data.vision && data.vision.perceived === false) {
        // Le backend Lumo n'a pas reçu l'image (ou réponse NO_IMAGE) : on
        // affiche un message clair au lieu du marqueur technique.
        reply = "Je n'ai pas pu analyser l'image (le service Lumo côté vision n'était pas disponible). Réessaie dans quelques secondes !";
      }
      return { success: true, reply, model: data.model || payloadModel };
    }
    const rawErr = (data.error && (data.error.message || data.error)) || `Erreur HTTP ${res.status}`;
    return { success: false, error: `Lumo : ${rawErr}`, model: payloadModel };
  };

  try {
    if (hasImages) {
      const res = await fetch(API_URL_LUMO, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ prompt: promptText, uid, model: payloadModel, images: imgs }),
        signal: controller.signal,
      });
      return await toClient(res);
    }
    const params = new URLSearchParams();
    params.set("prompt", promptText);
    params.set("uid", uid);
    params.set("model", payloadModel);
    const res = await fetch(`${API_URL_LUMO}?${params.toString()}`, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    return await toClient(res);
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error("Délai d'attente dépassé (120 s) — l'API Lumo est peut-être lente.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- Modes image ChatiPro (génération / image-to-image) ----------
   store.mode = "gen"  → 🎨 génère une image depuis le prompt (API_IMAGE_3)
   store.mode = "edit" → 🖼️ modifie la pièce jointe (API_IMAGE_EDIT_3) */
function setComposerMode(mode) {
  store.mode = mode || "chat";
  const gen = $("#genBtn");
  const edit = $("#editImgBtn");
  if (gen) gen.classList.toggle("active", store.mode === "gen");
  if (edit) {
    edit.hidden = store.attachments.length === 0;
    edit.classList.toggle("active", store.mode === "edit");
    if (store.mode === "edit" && store.attachments.length === 0) store.mode = "chat";
  }
}

/* Après une génération/modification d'image, le sélecteur revient au
   dernier modèle de chat (le modèle « image » n'est pas mémorisé). */
function restoreModelAfterImage() {
  const sel = $("#modelSelect");
  const prev = store.lastChatModel || DEFAULT_MODEL;
  if (IMAGE_MODELS.has(sel.value) && sel.querySelector(`option[value="${CSS.escape(prev)}"]`)) {
    sel.value = prev;
    sel.dataset.prevModel = prev;
    updateModelPill();
  }
}

async function runImageRequest(prompt, imageSrc, mode) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 150000);
  try {
    const isEdit = mode === "edit" && !!imageSrc;
    const url = isEdit ? API_IMAGE_EDIT_3 : API_IMAGE_3;
    const body = { prompt: prompt.slice(0, 1000) };
    if (isEdit) body.image = imageSrc; // dataURL ou URL
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    let data = null;
    try { data = await res.json(); } catch (e) { /* corps non JSON */ }
    if (!res.ok || !data || data.error) {
      return { error: (data && data.error) || `Erreur HTTP ${res.status}` };
    }
    return { dataUrl: data.dataUrl || null, data };
  } catch (err) {
    if (err.name === "AbortError") return { error: "Délai d'attente dépassé (150 s)." };
    if (err instanceof TypeError || /networkerror|failed to fetch|load failed/i.test(String(err.message || ""))) {
      return { error: "Impossible de joindre l'API ChatiPro (CORS). Vérifiez que chatipro.vercel.app a bien été redéployé avec le correctif CORS (git push + vercel --prod)." };
    }
    return { error: err.message || "Erreur réseau." };
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- AJOUT — PicYep : requête image (génération / édition) ----------
   Appelle chatipro.vercel.app/api/picyep/image (create) ou /api/picyep/image/edit.
   Le serveur PicYep gère le flux visiteur (generate → polling → image) côté
   chatipro ; le site reçoit simplement le dataUrl de l'image générée.
   Indépendant de runImageRequest (ChatiPro) : aucune logique existante n'est
   modifiée. */
async function runPicYepRequest(prompt, imageSrc, mode) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 180000);
  try {
    const isEdit = mode === "edit" && !!imageSrc;
    const url = isEdit ? API_PICYYEP_IMAGE_EDIT : API_PICYYEP_IMAGE;
    const body = { prompt: String(prompt || "").slice(0, 1000) };
    if (isEdit) body.image = imageSrc; // dataURL ou URL http(s)
    body.aspect_ratio = "1:1";
    body.resolution = "0.5K"; // flux gratuit : preview 512 px
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    let data = null;
    try { data = await res.json(); } catch (e) { /* corps non JSON */ }
    if (!res.ok || !data || data.error) {
      return { error: (data && data.error) || `Erreur HTTP ${res.status}` };
    }
    return { dataUrl: data.dataUrl || null, data };
  } catch (err) {
    if (err.name === "AbortError") return { error: "Délai d'attente dépassé (180 s) — PicYep génère l'image puis poll le résultat." };
    if (err instanceof TypeError || /networkerror|failed to fetch|load failed/i.test(String(err.message || ""))) {
      return { error: "Impossible de joindre l'API PicYep (chatipro.vercel.app/api/picyep). Vérifiez que chatipro a bien été redéployé avec le module PicYep." };
    }
    return { error: err.message || "Erreur réseau." };
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- Pièces jointes ----------
   Depuis la v4, les images sont envoyées en POST JSON (aucune limite de
   longueur d'URL) : on peut donc monter la qualité — ≤ 1024 px, qualité 0.8
   (le backend aichatting redimensionne lui-même). Le repli GET (ancienne
   API) re-compresse au budget URL (24 Ko, sous la limite 414 de Vercel). */
const URL_BUDGET = 24000;       // repli GET : chars de base64 (toutes images)
const BODY_BUDGET = 1100000;    // POST : budget total (chars base64) — large
const PER_IMAGE_BODY = 350000;  // POST : budget par image (≈ 260 Ko binaire)
const URL_COMBOS = [
  [512, 0.62], [448, 0.55], [384, 0.5], [320, 0.48], [256, 0.45], [192, 0.4],
];
const BODY_COMBOS = [
  [1024, 0.8], [896, 0.75], [768, 0.7], [640, 0.65], [512, 0.6], [384, 0.5],
];

function loadImageFromDataUrl(dataUrl) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error("Image illisible"));
    img.src = dataUrl;
  });
}

function toJpegDataUrl(img, dim, q) {
  const scale = Math.min(1, dim / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", q);
}

async function compressImageFile(file) {
  // 1) décoder (accepte jpg/png/gif/webp mais aussi HEIC/HEIF sur Safari)
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Lecture du fichier impossible"));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });

  let img;
  try {
    img = await loadImageFromDataUrl(dataUrl);
  } catch (e) {
    throw new Error("Format d'image non supporté par le navigateur.");
  }
  if (!img.naturalWidth || !img.naturalHeight) {
    throw new Error("Image illisible.");
  }

  // 2) petites images brutes conservées (png léger, gif animé court…)
  if (file.size <= 15 * 1024 && dataUrl.length <= 20000 &&
      img.naturalWidth <= 384 && img.naturalHeight <= 384) {
    return { name: file.name, value: dataUrl };
  }

  // 3) sinon compression JPEG (HEIC inclus, car le navigateur sait le décoder)
  //    v4 : ≤ 1024 px / qualité 0.8 max — le POST accepte des images bien
  //    plus nettes qu'avant (la vision du modèle en profite).
  let best = null;
  for (const [dim, q] of BODY_COMBOS) {
    const next = toJpegDataUrl(img, dim, q);
    best = next;
    if (next.length <= PER_IMAGE_BODY) break;
  }
  return { name: file.name, value: best };
}

// Re-compresse les images jointes pour tenir dans le budget demandé.
// POST : budget large (qualité conservée) — repli GET : budget URL serré.
async function fitAttachmentsToBudget(attachments, budget = BODY_BUDGET, combos = BODY_COMBOS, perTarget = PER_IMAGE_BODY) {
  const dataItems = attachments.filter((a) => a.value.startsWith("data:"));
  if (!dataItems.length) return;
  const total = dataItems.reduce((s, a) => s + a.value.length, 0);
  if (total <= budget) return;

  const per = Math.min(perTarget, Math.floor((budget * 0.95) / dataItems.length));
  let adjusted = 0;
  for (const item of dataItems) {
    if (item.value.length <= per) continue;
    try {
      const img = await loadImageFromDataUrl(item.value);
      const lastDim = combos[combos.length - 1][0];
      for (const [dim, q] of combos) {
        const next = toJpegDataUrl(img, dim, q);
        if (next.length <= per) { item.value = next; adjusted++; break; }
        if (dim === lastDim) { item.value = next; adjusted++; }
      }
    } catch (e) { /* image illisible : la laisser telle quelle */ }
  }
  if (adjusted) toast("Images compressées automatiquement pour l'envoi.", "success");
}

async function addFiles(files) {
  const list = [...files];
  for (const f of list) {
    if (store.attachments.length >= MAX_IMAGES) {
      toast(`Maximum ${MAX_IMAGES} images par message.`, "error");
      break;
    }
    if (!/^image\//i.test(f.type) && !/\.(jpe?g|png|gif|webp|heic|heif|avif)$/i.test(f.name)) {
      toast(`« ${f.name} » ignoré — ce n'est pas une image.`, "error");
      continue;
    }
    try {
      const item = await compressImageFile(f);
      store.attachments.push(item);
    } catch (e) {
      toast(e.message, "error");
    }
  }
  renderAttachmentTray();
}

function addImageUrl(rawUrl) {
  const url = (rawUrl || "").trim();
  if (!/^https?:\/\/.+/i.test(url)) {
    toast("URL d'image invalide (http/https requis).", "error");
    return;
  }
  if (store.attachments.length >= MAX_IMAGES) {
    toast(`Maximum ${MAX_IMAGES} images par message.`, "error");
    return;
  }
  store.attachments.push({ name: url.length > 34 ? url.slice(0, 34) + "…" : url, value: url });
  renderAttachmentTray();
}

function renderAttachmentTray() {
  const tray = $("#attachmentTray");
  tray.innerHTML = "";
  store.attachments.forEach((a, i) => {
    const chip = el("div", "attach-chip");
    if (/^data:image\//.test(a.value)) {
      chip.appendChild(el("img", "", ""));
      chip.querySelector("img").src = a.value;
    } else {
      chip.appendChild(el("span", "", "🔗"));
    }
    chip.appendChild(el("span", "ac-name", escapeHtml(a.name)));
    const rm = el("button", "ac-remove", "✕");
    rm.setAttribute("aria-label", "Retirer la pièce jointe");
    rm.onclick = () => { store.attachments.splice(i, 1); renderAttachmentTray(); };
    chip.appendChild(rm);
    tray.appendChild(chip);
  });
  // AJOUT : chips des PDF joints (texte déjà extrait — ce n'est pas une image)
  (store.pdfs || []).forEach((d, i) => {
    const chip = el("div", "attach-chip");
    chip.appendChild(el("span", "", "📄"));
    chip.appendChild(el("span", "ac-name", `${escapeHtml(d.name)} · ${d.pages} p.`));
    const rm = el("button", "ac-remove", "✕");
    rm.setAttribute("aria-label", "Retirer le PDF");
    rm.onclick = () => { store.pdfs.splice(i, 1); renderAttachmentTray(); };
    chip.appendChild(rm);
    tray.appendChild(chip);
  });
  // pilule « 📷 Exercice en mémoire » (photo renvoyée automatiquement)
  renderImageMemoryPill(getConversation(store.activeId));
  setComposerMode(store.mode); // maintient l'état des boutons image (edit nécessite une image)
  if (store.attachments.length) {
    const n = el("span", "ac-count", `${store.attachments.length}/${MAX_IMAGES}`);
    n.style.cssText = "margin-left:2px; align-self:center;";
    tray.appendChild(n);
  }
  // le sélecteur de modèle VISION apparaît seulement quand une image est jointe
  $("#visionRow").hidden = store.attachments.length === 0;
}

/* ============================================================
   AJOUT — Pièces jointes PDF
   ------------------------------------------------------------
   L'API de chat n'accepte que texte + images : le PDF n'est donc PAS
   envoyé tel quel. Son texte est extrait DANS LE NAVIGATEUR (pdf.js via
   jsDelivr — le même CDN que KaTeX) puis ajouté à la demande. Aucune
   logique existante n'est modifiée, et ça marche quel que soit le
   modèle/backend choisi (chat-free-gpt, UnlimitedAI, ChatiPro, Lumo).

   ⚠️ Le prompt est plafonné à 4000 caractères côté API : le texte PDF
   injecté est donc borné (PDF_MAX_CHARS) pour que la question ne soit
   jamais coupée.
   ============================================================ */
const PDF_MAX_CHARS = 3200;   // budget du texte PDF injecté dans le prompt
const MAX_PDFS = 3;           // nombre de PDF par message
const PDFJS_SRC = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js";
const PDFJS_WORKER = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
const PDF_VISION_PAGE_MAX = 4;     // pages rendues en images par document PDF (max ~4 images/envoi)
const PDF_VISION_MAX_DIM = 768;     // largeur max des pages rendues (px)
const PDF_VISION_QUALITY = 0.65;    // qualité JPEG des pages rendues

/**
 * Rend les `maxPages` premières pages d'un PDF en images data URL JPEG.
 * Les modèles VISION lisent le PDF directement (mises en page, tableaux,
 * figures, PDF numérisés) sans nécessiter l'extraction de texte.
 * @returns {Promise<string[]>} data URLs JPEG (0 si vide / échec).
 */
async function renderPdfPagesToImages(file, maxPages) {
  const lib = await loadPdfJs();
  const buf = await file.arrayBuffer();
  const doc = await lib.getDocument({ data: new Uint8Array(buf) }).promise;
  const total = doc.numPages;
  const images = [];
  const pages = Math.min(total, maxPages);
  for (let i = 1; i <= pages; i++) {
    try {
      const page = await doc.getPage(i);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(PDF_VISION_MAX_DIM / Math.max(1, base.width), 2);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext("2d");
      await page.render({ canvasContext: ctx, viewport }).promise;
      images.push(canvas.toDataURL("image/jpeg", PDF_VISION_QUALITY));
      try { page.cleanup(); } catch (e) { /* noop */ }
    } catch (e) { /* page non rendue : on continue avec les autres */ }
  }
  try { doc.destroy(); } catch (e) { /* noop */ }
  return { images, total };
}

let pdfjsLoading = null;
/** Charge pdf.js à la demande (une seule fois). */
function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (pdfjsLoading) return pdfjsLoading;
  pdfjsLoading = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = PDFJS_SRC;
    s.onload = () => {
      if (!window.pdfjsLib) { reject(new Error("pdf.js indisponible")); return; }
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
      resolve(window.pdfjsLib);
    };
    s.onerror = () => { pdfjsLoading = null; reject(new Error("Impossible de charger pdf.js (vérifiez la connexion).")); };
    document.head.appendChild(s);
  });
  return pdfjsLoading;
}

/** Extrait le texte d'un fichier PDF (toutes les pages). */
async function extractPdfText(file) {
  const lib = await loadPdfJs();
  const buf = await file.arrayBuffer();
  const doc = await lib.getDocument({ data: new Uint8Array(buf) }).promise;
  const parts = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    const line = tc.items.map((it) => it.str).join(" ").replace(/\s+/g, " ").trim();
    if (line) parts.push(line);
  }
  const pages = doc.numPages;
  try { doc.destroy(); } catch (e) { /* noop */ }
  return { pages, text: parts.join("\n").trim() };
}

/** Ajoute des fichiers PDF à la pièce jointe (extraction immédiate du texte). */
async function addPdfFiles(files) {
  for (const f of [...files]) {
    if (!/application\/pdf/i.test(f.type) && !/\.pdf$/i.test(f.name)) {
      toast(`« ${f.name} » ignoré — ce n'est pas un PDF.`, "error");
      continue;
    }
    if (store.pdfs.length >= MAX_PDFS) {
      toast(`Maximum ${MAX_PDFS} PDF par message.`, "error");
      break;
    }
    toast(`📄 Lecture de « ${f.name} »…`, "success");
    try {
      // 1) Texte extrait (utile pour les modèles texte ET pour le synopsis)
      let text = "", pages = 0;
      try {
        const r = await extractPdfText(f);
        text = r.text; pages = r.pages;
      } catch (e) { /* PDF illisible : on repart avec l'image (rendu vision) */ }
      // 2) Pages rendues en images (pour les modèles VISION — même PDF
      //    numérisé qu'un texte, même sans texte extractible)
      let pagesImgs = [];
      let renderedTotal = 0;
      try {
        const r = await renderPdfPagesToImages(f, PDF_VISION_PAGE_MAX);
        pagesImgs = r.images; renderedTotal = r.total;
        if (!pages) pages = r.total;
      } catch (e) { /* rendu non disponible : repli sur le texte seul */ }
      if (!text && !pagesImgs.length) {
        toast(`« ${f.name} » : aucun texte extractible et rendu impossible (PDF scanné ? un OCR est nécessaire).`, "error");
        continue;
      }
      store.pdfs.push({ name: f.name, text, pages, pagesImgs });
      toast(`📄 « ${f.name} » joint (${pages || "?"} page${pages > 1 ? "s" : ""}${pagesImgs.length ? " · mode vision prêt" : ""}).`, "success");
    } catch (e) {
      toast(`Lecture de « ${f.name} » impossible : ${e.message}`, "error");
    }
  }
  renderAttachmentTray();
}

/**
 * Construit le bloc de contexte PDF ajouté au prompt.
 * @returns {{note: string, truncated: boolean}}
 */
function buildPdfNote() {
  if (!store.pdfs || !store.pdfs.length) return { note: "", truncated: false };
  let budget = PDF_MAX_CHARS;
  let truncated = false;
  const blocks = [];
  for (const d of store.pdfs) {
    if (budget <= 0) { truncated = true; break; }
    const t = d.text.slice(0, budget);
    if (t.length < d.text.length) truncated = true;
    budget -= t.length;
    blocks.push(`— Document « ${d.name} » (${d.pages} page${d.pages > 1 ? "s" : ""}) :\n${t}`);
  }
  const note =
    "\n\n(Contexte — document(s) PDF joint(s) par l'utilisateur ; réponds en te fondant " +
    "sur leur contenu" +
    (truncated ? ", le texte a été tronqué aux premiers caractères" : "") +
    ".)\n" + blocks.join("\n\n");
  return { note, truncated };
}

/** Rendu HTML des PDF dans la bulle utilisateur. */
function msgPdfsHtml(pdfs) {
  const chips = pdfs
    .map((d) => `<span class="msg-pdf-chip">📄 ${escapeHtml(d.name)}${d.pages ? ` · ${d.pages} p.` : ""}</span>`)
    .join("");
  return `<div class="msg-pdfs">${chips}</div>`;
}

/* ---------- PDF trop long : découpage puis recombinaison ----------
   Quand le document dépasse le budget d'un seul appel (PDF_MAX_CHARS), on
   le DÉCOUPE en morceaux, on interroge le modèle sur CHAQUE morceau, puis on
   RECOMBINE toutes les réponses en une seule réponse complète (une section
   par partie). Aucun appel n'est ajouté pour les PDF courts (comportement
   inchangé). */
const PDF_CHUNK_CHARS = 2800;  // taille d'un morceau (morceau + question < 4000)
const PDF_MAX_CHUNKS = 10;     // garde-fou de durée : au-delà, le document est tronqué

/** Découpe un texte long en préférant les frontières naturelles (ligne, phrase, mot). */
function splitPdfText(text, size) {
  const chunks = [];
  let rest = String(text || "").trim();
  while (rest.length > size) {
    let cut = rest.lastIndexOf("\n", size);
    if (cut < size * 0.5) cut = rest.lastIndexOf(". ", size) + 1;
    if (cut < size * 0.5) cut = rest.lastIndexOf(" ", size);
    if (cut < size * 0.5) cut = size;
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) chunks.push(rest);
  return chunks.filter(Boolean);
}

/**
 * Prépare le traitement d'un PDF long.
 * @returns {{chunks: string[], truncated: boolean, total: number, totalChunks: number}|null}
 *          null si le document tient en un seul appel (comportement court).
 */
function buildPdfChunks() {
  if (!store.pdfs || !store.pdfs.length) return null;
  const total = store.pdfs.reduce((s, d) => s + d.text.length, 0);
  if (total <= PDF_MAX_CHARS) return null; // court → appel unique (buildPdfNote)
  const full = store.pdfs.map((d) => d.text).join("\n");
  const all = splitPdfText(full, PDF_CHUNK_CHARS);
  return {
    chunks: all.slice(0, PDF_MAX_CHUNKS),
    truncated: all.length > PDF_MAX_CHUNKS,
    total,
    totalChunks: all.length,
  };
}

/** Petit statut affiché sous l'indicateur « en train d'écrire ». */
function setTypingStatus(typingEl, label) {
  if (!typingEl) return;
  const bubble = typingEl.querySelector(".msg-bubble");
  if (!bubble) return;
  let note = typingEl.querySelector(".typing-note");
  if (!note) { note = el("div", "typing-note", ""); bubble.appendChild(note); }
  note.textContent = label;
}

/**
 * PDF long : interroge le modèle sur CHAQUE morceau puis recombine les
 * réponses complètes en une seule (une section par partie).
 * @returns {Promise<{success: boolean, reply?: string, model?: string, error?: string}>}
 */
async function callPdfChunks(question, chunks, toSend, typingEl) {
  const parts = [];
  const failed = [];
  let model = null;
  for (let i = 0; i < chunks.length; i++) {
    if (typingEl) setTypingStatus(typingEl, `📄 Analyse du document — partie ${i + 1}/${chunks.length}…`);
    const prompt =
      "Voici un EXTRAIT (partie " + (i + 1) + "/" + chunks.length + ") d'un document PDF. " +
      "Réponds à la question en te fondant sur cet extrait. Si l'extrait ne contient pas " +
      "l'information demandée, dis-le simplement en une phrase.\n" +
      "--- EXTRAIT " + (i + 1) + "/" + chunks.length + " ---\n" + chunks[i] +
      "\n--- FIN EXTRAIT ---\nQuestion : " + question;
    let r = null;
    try { r = await callApi(prompt, toSend, undefined, { history: [], reset: 1 }); }
    catch (e) { r = null; }
    if (r && r.success && r.reply && r.reply.trim()) {
      parts.push({ i: i + 1, reply: r.reply.trim() });
      model = model || r.model;
    } else {
      failed.push(i + 1);
    }
  }
  if (!parts.length) {
    return { success: false, error: "Aucune partie du document n'a pu être analysée (service momentanément indisponible).", model };
  }
  if (parts.length === 1 && !failed.length) {
    return { success: true, reply: parts[0].reply, model };
  }
  // Recombinaison : toutes les réponses complètes, une section par partie.
  let reply = parts
    .map((p) => `### 📄 Partie ${p.i}/${chunks.length}\n\n${p.reply}`)
    .join("\n\n---\n\n");
  if (failed.length) {
    reply += `\n\n> ⚠️ Partie(s) non analysée(s) : ${failed.join(", ")} / ${chunks.length}.`;
  }
  return { success: true, reply, model };
}

/* ---------- Sidebar ---------- */
function openSidebar() {
  $("#sidebar").classList.add("open");
  $("#sidebarOverlay").classList.add("show");
  $("#hamburger").classList.add("open");
  $("#hamburger").setAttribute("aria-expanded", "true");
  $("#sidebar").setAttribute("aria-hidden", "false");
}
function closeSidebar() {
  $("#sidebar").classList.remove("open");
  $("#sidebarOverlay").classList.remove("show");
  $("#hamburger").classList.remove("open");
  $("#hamburger").setAttribute("aria-expanded", "false");
  $("#sidebar").setAttribute("aria-hidden", "true");
}

/* ---------- Toasts ---------- */
function toast(message, type = "") {
  const wrap = $("#toasts");
  const t = el("div", "toast " + type, message);
  wrap.appendChild(t);
  setTimeout(() => {
    t.classList.add("out");
    setTimeout(() => t.remove(), 350);
  }, 3400);
}

/* ---------- Lightbox ---------- */
function openImage(src) {
  $("#lightboxImg").src = src;
  $("#lightbox").hidden = false;
  document.body.style.overflow = "hidden";
}
function closeLightbox() {
  $("#lightbox").hidden = true;
  document.body.style.overflow = "";
}

/* ---------- Textarea auto-resize ---------- */
function autoResize(ta) {
  ta.style.height = "auto";
  // petit rectangle au repos ; grandit avec le texte (max 168 px)
  ta.style.height = Math.min(ta.scrollHeight, 168) + "px";
}

/* ---------- Particules ---------- */
function startParticles() {
  const canvas = $("#particles");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  let w, h, parts = [];
  const COUNT = 46;

  const resize = () => {
    w = canvas.width = canvas.offsetWidth;
    h = canvas.height = canvas.offsetHeight;
  };
  resize();
  window.addEventListener("resize", resize);

  for (let i = 0; i < COUNT; i++) {
    parts.push({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.6 + 0.4,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      a: Math.random() * 0.5 + 0.15,
    });
  }

  (function tick() {
    ctx.clearRect(0, 0, w, h);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(167, 139, 250, ${p.a})`;
      ctx.fill();
    }
    requestAnimationFrame(tick);
  })();
}

/* ---------- Init ---------- */
function init() {
  // uid persistant
  store.uid = localStorage.getItem(LS_UID) || uid();
  localStorage.setItem(LS_UID, store.uid);

  loadHistory();
  migrateRemovedMercurySelections();
  populateModelSelect();
  populateVisionSelect();
  updateModelPill();
  loadVisionModel();

  // si une conversation active existait, la charger
  if (store.activeId && getConversation(store.activeId)) {
    const conv = getConversation(store.activeId);
    if (conv.model && document.querySelector(`#modelSelect option[value="${CSS.escape(conv.model)}"]`)) {
      $("#modelSelect").value = conv.model;
      updateModelPill();
    }
  }

  renderConversation();
  renderHistory();
  refreshInfinityModels();

  startParticles();

  /* --- Événements --- */
  // hamburger
  $("#hamburger").onclick = () => {
    $("#sidebar").classList.contains("open") ? closeSidebar() : openSidebar();
  };
  $("#sidebarOverlay").onclick = closeSidebar;

  // nouvelle conversation
  $("#newConversation").onclick = newConversation;
  // supprimer toutes les conversations (menu hamburger)
  $("#deleteAllConversations").onclick = deleteAllConversations;

  // Boîte de confirmation personnalisée (remplace window.confirm).
  $("#confirmOk").onclick = () => {
    const cb = confirmCallback;
    closeConfirmDialog();
    if (cb) cb();
  };
  $("#confirmCancel").onclick = closeConfirmDialog;
  $("#confirmOverlay").onclick = closeConfirmDialog;
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeConfirmDialog();
  });

  // envoi
  $("#sendBtn").onclick = () => {
    const imgs = [...store.attachments];
    sendMessage($("#input").value, imgs);
  };

  const input = $("#input");
  input.addEventListener("input", () => autoResize(input));
  // Sur écran tactile (mobile/tablette) le clavier virtuel n'a PAS de touche
  // Maj : « Entrée » = saut de ligne (envoi via le bouton ➤ ou Ctrl+Entrée).
  // Sur ordinateur : Entrée = envoyer, Maj+Entrée = saut de ligne.
  const isTouch = (typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches) || "ontouchstart" in window;
  if (isTouch) {
    input.placeholder = "Écrivez votre message… (Entrée = saut de ligne · bouton ➤ pour envoyer)";
  }
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.isComposing) return;
    const sendShortcut = isTouch ? e.ctrlKey || e.metaKey : !e.shiftKey;
    if (!sendShortcut) return;
    e.preventDefault();
    const imgs = [...store.attachments];
    sendMessage(input.value, imgs);
  });

  // modèle
  $("#modelSelect").addEventListener("change", () => {
    const prev = $("#modelSelect").dataset.prevModel || DEFAULT_MODEL;
    const m = currentModel();
    $("#modelSelect").dataset.prevModel = m;
    updateModelPill();
    const conv = getConversation(store.activeId);
    if (conv) { conv.model = m; saveHistory(); renderHistory(); }
    if (PRO_MODELS.has(m)) {
      toast("Modèle réservé aux membres PRO — l'API renverra une erreur 402.", "error");
    }
    // AJOUT : mémorise le dernier modèle de CHAT (pour restaurer le sélecteur
    // après une génération/modification d'image).
    store.lastChatModel = IMAGE_MODELS.has(m) ? prev : m;
  });

  // modèle de vision
  $("#visionSelect").addEventListener("change", () => {
    saveVisionModel();
    toast(`🖼️ Vision : ${visionModel()}`, "success");
  });

  // --- Menus déroulants personnalisés (ouverts par un clic sur le bouton) ---
  const btnModel = $("#modelSelectBtn");
  const btnVision = $("#visionSelectBtn");
  if (btnModel) {
    btnModel.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleCustomMenu("modelSelectMenu", "modelSelectBtn");
    });
  }
  if (btnVision) {
    btnVision.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleCustomMenu("visionSelectMenu", "visionSelectBtn");
    });
  }
  // Clic ailleurs ou Échap → ferme les menus.
  document.addEventListener("click", () => closeCustomMenus());
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeCustomMenus();
  });
  // Ferme aussi les menus au scroll du chat (le menu est en position fixed).
  const chatAreaEl = $("#chatArea");
  if (chatAreaEl) chatAreaEl.addEventListener("scroll", () => closeCustomMenus(), { passive: true });

  // pièces jointes
  // Le trombone est un <label for="fileInput"> natif : le navigateur ouvre
  // lui-même le sélecteur de fichiers (aucun JS requis — fiable Safari/iOS).
  // Garde-fou : certains navigateurs intégrés/WebViews n'exécutent PAS
  // l'activation du <label> (le champ ne reçoit aucun clic et rien ne
  // s'ouvre). On détecte ce cas et on force alors input.click() dans le
  // geste utilisateur — sans effet dans les navigateurs conformes (le clic
  // natif arrive sur le champ avant le délai, donc aucun double dialogue).
  let labelActivated = false;
  $("#fileInput").addEventListener("click", () => { labelActivated = true; });
  $("#attachBtn").addEventListener("click", () => {
    labelActivated = false;
    setTimeout(() => {
      if (labelActivated) return; // l'activation native a fonctionné
      try {
        $("#fileInput").click();
      } catch (err) {
        // Sélecteur de fichiers bloqué (navigateur intégré, permissions…) :
        // on oriente l'utilisateur vers une alternative qui fonctionne.
        toast("📎 Sélecteur de fichiers bloqué par ce navigateur. Ouvrez le site dans Safari/Chrome, ou ajoutez l'image par URL (bouton 🔗).", "error");
      }
    }, 350);
  });
  // Support clavier (Enter/Espace) pour le label :
  $("#attachBtn").addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      $("#fileInput").click();
    }
  });
  // AJOUT — modes image ChatiPro (🎨 générer / 🖼️ modifier)
  $("#genBtn").onclick = () => setComposerMode(store.mode === "gen" ? "chat" : "gen");
  $("#editImgBtn").onclick = () => setComposerMode(store.mode === "edit" ? "chat" : "edit");
  // URL : bouton dédié qui affiche une barre inline
  $("#urlBtn").onclick = () => {
    const row = $("#urlRow");
    row.hidden = !row.hidden;
    if (!row.hidden) $("#urlInput").focus();
  };
  const addUrl = () => {
    const val = $("#urlInput").value.trim();
    if (!val) return;
    addImageUrl(val);
    $("#urlInput").value = "";
    $("#urlRow").hidden = true;
  };
  $("#urlAdd").onclick = addUrl;
  $("#urlInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); addUrl(); }
  });
  $("#fileInput").addEventListener("change", (e) => {
    addFiles(e.target.files);
    e.target.value = "";
  });

  // AJOUT — pièces jointes PDF (bouton 📄). Le PDF est accepté, son texte est
  // extrait dans le navigateur puis ajouté à la demande (voir addPdfFiles).
  $("#pdfBtn").addEventListener("click", () => {
    try { $("#pdfInput").click(); }
    catch (err) { toast("📄 Sélecteur de fichiers bloqué par ce navigateur.", "error"); }
  });
  $("#pdfInput").addEventListener("change", (e) => {
    addPdfFiles(e.target.files);
    e.target.value = "";
  });

  // lightbox
  $("#lightbox").onclick = (e) => { if (e.target === $("#lightbox") || e.target.classList.contains("lightbox-close")) closeLightbox(); };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeLightbox(); closeSidebar(); }
  });

  // copier code
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest(".code-copy");
    if (!btn) return;
    try {
      await navigator.clipboard.writeText(decodeURIComponent(btn.dataset.code));
      btn.textContent = "Copié ✓";
      btn.classList.add("copied");
      setTimeout(() => { btn.textContent = "Copier"; btn.classList.remove("copied"); }, 1600);
    } catch (err) {
      toast("Copie impossible dans ce navigateur.", "error");
    }
  });

  // chips de suggestions
  document.querySelectorAll(".chip").forEach((chip) => {
    chip.onclick = () => {
      const imgs = [...store.attachments];
      sendMessage(chip.dataset.prompt, imgs);
    };
  });
}

// expose pour le HTML inline (lightbox des images markdown)
window.Lumina = {
  openImage,
  // exposés aussi pour les tests / débogage
  detectFigureRequest, normalizeExpression, extractExpression, extractTangent,
  extractLine, hasFigureIntent, cleanSubject, figureSvgToDataUri, buildFigureBlock,
  fetchFigure, maybeBuildFigure, detectGeometryRequest, fetchGeoFigure,
  resolveSendImages, rememberedImages, clearImageMemory, clearFigureMemory,
  renderImageMemoryPill, svgToPngDataUri, rememberFigure, detectFigureRemark,
  renderMarkdown, normalizeMercuryResult, normalizeZemuxResult,
  normalizeMathContent, looksLikeInlineMath, extractInlineMath, looksMathy,
  mercuryModels: [...MERCURY_MODELS],
  zenmuxModels: [...ZENMUX_MODELS],
  normalizePoeResult, poeModels: [...POE_MODELS],
  visionModels: [...VISION_MODELS],
  freemodelModels: [...FREEMODEL_MODELS],
  freemodelModelMap: { ...FREEMODEL_MODEL_MAP },
  normalizeBansosResult, callFreeModelApi,
};

// Affichage des erreurs JS (débogage à distance)
window.addEventListener("error", (e) => {
  if (e && e.message && !e.filename) return; // erreurs de ressource : silencieuses
  try {
    toast("⚠️ Erreur technique : " + (e.message || "inconnue"), "error");
  } catch (err) { /* noop */ }
});

/* ============================================================
   AJOUT — Mode vocal : dicter 🎤 et écouter 🔊
   ------------------------------------------------------------
   Bloc entièrement ADDITIF : la logique existante n'est touchée
   que par deux appels marqués « AJOUT » (un dans sendMessage, un
   dans renderMessage). Rien n'est réécrit.

   • 🎤 Dictée  : reconnaissance vocale du navigateur (Web Speech
                  API, fr-FR). Le texte reconnu est envoyé
                  automatiquement → conversation mains libres.
   • 🔊 Réponse  : la réponse du bot est lue à voix haute par la
                  route /api/tts de l'API chat-free-gpt (synthèse
                  Edge — gratuite, sans clé).
   ============================================================ */
const VOICE_OUT_KEY = "lumina.voice.out.v1";
const VOICE_NAME_KEY = "lumina.voice.name.v1";
const VOICE_NAME = "fr-FR-DeniseNeural";  // voix par défaut (voir /api/voices)
const VOICE_MAX_CHARS = 700;              // longueur lue (coupée à la phrase)
const VOICE_ERROR_COOLDOWN = 12000;       // anti-spam des messages d'erreur

const voiceState = {
  enabled: false, listening: false, voice: VOICE_NAME,
  audio: null, url: null, unlocked: false, lastErrorAt: 0,
  // AJOUT — discussion vocale mains libres (🎧)
  // `turn` décrit le tour en cours : { at, from } — `from` = nombre de réponses
  // déjà affichées quand la question a été envoyée. Le minuteur attend qu'une
  // nouvelle réponse apparaisse (et que la lecture vocale soit finie) avant de
  // rouvrir le micro : c'est ce qui évite d'écouter le bot se répondre à lui-même.
  autoLoop: false, turn: null, since: 0, silentTurns: 0,
  // AJOUT : une réponse vocale est attendue/en cours pour le tour courant.
  // Indispensable : entre l'affichage de la réponse et le début de la lecture,
  // il y a le temps de la synthèse (quelques centaines de ms) ; sans ce
  // drapeau le minuteur pouvait rouvrir le micro pile pendant cet intervalle
  // → le bot s'entendait parler. Voir aussi awaitingSince (garde-fou).
  awaitingSpeech: false, awaitingSince: 0,
  // AJOUT : mode de capture retenu à l'initialisation — « speech » (Web Speech
  // API), « recorder » (MediaRecorder + /api/stt : WebView Android, Firefox)
  // ou « none ». Voir voiceInit().
  mode: "none", recorder: false,
};

/* Ne lit que du texte naturel : ni code, ni LaTeX, ni markdown, ni emoji. */
function voiceCleanText(raw) {
  let s = String(raw == null ? "" : raw);
  s = s.replace(/```[\s\S]*?```/g, " ");            // blocs de code
  s = s.replace(/`([^`]*)`/g, "$1");                // code en ligne
  s = s.replace(/\$\$[\s\S]*?\$\$/g, " ");          // LaTeX bloc $$…$$
  s = s.replace(/\\\[[\s\S]*?\\\]/g, " ");          // \[…\]
  s = s.replace(/\\\([\s\S]*?\\\)/g, " ");          // \(…\)
  s = s.replace(/\$[^$\n]*\$/g, " ");               // LaTeX en ligne $…$
  s = s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1"); // liens et images
  s = s.replace(/https?:\/\/\S+/g, " ");
  s = s.replace(/^\s{0,3}#{1,6}\s+/gm, "");         // titres
  s = s.replace(/^\s{0,3}>\s?/gm, "");              // citations
  s = s.replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, "");   // listes
  s = s.replace(/^\s*\|.*\|\s*$/gm, " ");           // lignes de tableau
  s = s.replace(/^\s*[-:|\s]{3,}\s*$/gm, " ");      // séparateurs de tableau
  s = s.replace(/[*_~]{1,3}/g, "");                 // emphase markdown
  s = s.replace(/&nbsp;/g, " ");
  s = s.replace(/[\p{Extended_Pictographic}\uFE0F\u{1F3FB}-\u{1F3FF}]/gu, " "); // emojis
  s = s.replace(/[{}\[\]#]+/g, " ");
  s = s.replace(/\s+/g, " ").trim();
  // Les mots répétés à la suite (« et et et ») viennent des fragments retirés
  // (formule, code, lien) : on les fusionne pour une lecture naturelle.
  s = s.replace(/\b([\p{L}]{2,})(\s+\1\b)+/giu, "$1");
  if (!s) return "";
  if (s.length > VOICE_MAX_CHARS) {
    const cut = s.slice(0, VOICE_MAX_CHARS);
    const m = cut.match(/^[\s\S]*[.!?…](?=\s|$)/);  // coupe à la dernière phrase
    s = (m ? m[0] : cut).trim() + " …";
  }
  return s;
}

function voiceRelease() {
  if (voiceState.url) { try { URL.revokeObjectURL(voiceState.url); } catch (e) { /* noop */ } }
  voiceState.audio = null;
  voiceState.url = null;
  voiceState.awaitingSpeech = false;  // AJOUT : la voix attendue est arrivée (ou a échoué)
  voiceState.since = Date.now();      // AJOUT : base du réarmement du micro
  const btn = $("#voiceOutBtn");
  if (btn) btn.classList.remove("speaking");
}

function voiceStop() {
  if (voiceState.audio) { try { voiceState.audio.pause(); } catch (e) { /* noop */ } }
  voiceRelease();
}

/* Lit un texte à voix haute via /api/tts (synthèse Edge, sans clé). */
async function voiceSpeak(text, opts) {
  const options = opts || {};
  const clean = voiceCleanText(text);
  if (!clean) { voiceState.awaitingSpeech = false; return; } // rien à lire : on libère
  voiceStop();
  const btn = $("#voiceOutBtn");
  try {
    const res = await fetch(`${API_BASE}/api/tts?format=json`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: clean, voice: voiceState.voice || VOICE_NAME }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || !data.success || !data.audio) {
      throw new Error((data && data.error) || `HTTP ${res.status}`);
    }
    const bin = atob(data.audio);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: data.mimeType || "audio/mpeg" }));
    const audio = new Audio(url);
    audio.setAttribute("playsinline", ""); // mobile : pas de lecteur plein écran
    voiceState.audio = audio;
    voiceState.url = url;
    if (btn) btn.classList.add("speaking");
    audio.onended = () => voiceRelease();
    audio.onerror = () => voiceRelease();
    await audio.play();
  } catch (err) {
    voiceRelease();
    const now = Date.now();
    if (!options.silent && now - voiceState.lastErrorAt > VOICE_ERROR_COOLDOWN) {
      voiceState.lastErrorAt = now;
      toast("🔊 Lecture vocale indisponible : " + (err && err.message ? err.message : err), "error");
    }
  }
}

/* Appelé par sendMessage : lit la réponse uniquement si 🔊 est activé. */
function maybeSpeakReply(msg) {
  if (!voiceState.enabled) return;
  if (!msg || msg.error || !msg.text) return;
  // AJOUT : on annonce la lecture AVANT de la lancer (fetch compris) pour que
  // le minuteur de la boucle 🎧 ne rouvre pas le micro pendant cet intervalle.
  voiceState.awaitingSpeech = true;
  voiceState.awaitingSince = Date.now();
  voiceSpeak(msg.text);
}

/* Débloque la lecture audio au premier geste (politique des navigateurs mobiles). */
function voiceUnlock() {
  if (voiceState.unlocked) return;
  voiceState.unlocked = true;
  try {
    const a = new Audio("data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=");
    a.volume = 0;
    a.play().catch(() => {});
  } catch (e) { /* noop */ }
}

function voiceInit() {
  const micBtn = $("#micBtn");
  const outBtn = $("#voiceOutBtn");
  const loopBtn = $("#voiceLoopBtn"); // AJOUT : discussion vocale mains libres
  if (!micBtn || !outBtn) return; // HTML non mis à jour → on ne fait rien

  // AJOUT — discussion vocale (🎧) : ces deux fonctions sont définies plus bas,
  // après la vérification du support de la reconnaissance vocale.
  let loopStart = null;
  let loopStop = null;

  /* --- 🔊 Réponse vocale (préférence mémorisée) --- */
  try {
    voiceState.enabled = localStorage.getItem(VOICE_OUT_KEY) === "1";
    voiceState.voice = localStorage.getItem(VOICE_NAME_KEY) || VOICE_NAME;
  } catch (e) { /* noop */ }

  const renderOutBtn = () => {
    outBtn.classList.toggle("active", voiceState.enabled);
    outBtn.setAttribute("aria-pressed", voiceState.enabled ? "true" : "false");
    outBtn.title = voiceState.enabled
      ? "🔊 Réponse vocale activée — cliquez pour couper"
      : "🔇 Réponse vocale désactivée — cliquez pour activer";
    if (!voiceState.enabled) voiceStop();
    updateMoreBadge(); // AJOUT : pastille du menu ＋
  };
  renderOutBtn();

  /* AJOUT — état du bouton 🎧 (discussion vocale mains libres). */
  const renderLoopBtn = () => {
    if (!loopBtn) return;
    loopBtn.classList.toggle("active", voiceState.autoLoop);
    loopBtn.setAttribute("aria-pressed", voiceState.autoLoop ? "true" : "false");
    loopBtn.title = voiceState.autoLoop
      ? "🎧 Discussion vocale en cours — cliquez pour arrêter"
      : "🎧 Discussion vocale : parlez, écoutez la réponse, et reparlez — sans toucher l'écran";
    updateMoreBadge(); // AJOUT : pastille du menu ＋
  };
  renderLoopBtn();

  outBtn.addEventListener("click", () => {
    voiceState.enabled = !voiceState.enabled;
    try { localStorage.setItem(VOICE_OUT_KEY, voiceState.enabled ? "1" : "0"); } catch (e) { /* noop */ }
    renderOutBtn();
    // AJOUT : couper le son pendant une discussion vocale revient à arrêter
    // la discussion (sinon la boucle continuerait sans réponse audible).
    if (!voiceState.enabled && voiceState.autoLoop && loopStop) {
      loopStop("🎧 Discussion vocale arrêtée (réponses muettes).", "success");
      return;
    }
    toast(voiceState.enabled ? "🔊 Réponse vocale activée." : "🔇 Réponse vocale désactivée.", "success");
  });

  /* --- 🎤 Dictée : deux modes selon ce que le navigateur sait faire --------
     1. « speech »   : Web Speech API du navigateur (Chrome). Natif et gratuit,
                       transcription mot à mot en direct.
     2. « recorder » : repli universel — on enregistre l'audio (MediaRecorder)
                       et on l'envoie à /api/stt de chat-free-gpt (Whisper).
                       INDISPENSABLE dans une WebView Android (application
                       « Bruno Chat ») : la WebView n'implémente PAS la Web
                       Speech API (cf. Chromium issue 40417848). Marche aussi
                       sur Firefox.
     ------------------------------------------------------------------------ */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const inputEl = $("#input");
  const canRecord = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia
    && typeof window.MediaRecorder === "function");
  voiceState.mode = SR ? "speech" : (canRecord ? "recorder" : "none");

  if (!inputEl || voiceState.mode === "none") {
    micBtn.hidden = true;            // ni Web Speech ni enregistreur → masqué
    if (loopBtn) loopBtn.hidden = true;
    return;
  }

  let finalText = "";
  let phBefore = "";

  const setListening = (on) => {
    voiceState.listening = on;
    micBtn.classList.toggle("recording", on);
    micBtn.setAttribute("aria-pressed", on ? "true" : "false");
    if (on) {
      phBefore = inputEl.placeholder;
      inputEl.placeholder = voiceState.mode === "recorder" ? "🔴 Enregistrement… parlez" : "🎙️ Parlez, je vous écoute…";
    } else {
      if (phBefore) inputEl.placeholder = phBefore;
      voiceState.since = Date.now(); // AJOUT : départ du délai de réarmement
    }
  };

  /* AJOUT — nombre de réponses déjà affichées : sert à savoir si le tour en
     cours est terminé. On compte les bulles avec `.msg-meta` (l'indicateur de
     frappe, qui est aussi une bulle assistant, n'en a pas). */
  const assistantDone = () =>
    document.querySelectorAll("#chatArea .msg.assistant .msg-meta").length;

  /* AJOUT — garde anti-boucle : reconnaît les faux textes.
     Whisper invente des phrases sur du silence (sous-titres, Amara.org…).
     Sans ce filtre, le site renvoyait ces inventions au bot qui répondait…
     puis recommençait : le bot discutait tout seul. */
  const VOICE_JUNK_RE = /(sous-titres? r[ée]alis[ée]s? par|amara\.org|merci d'avoir (regard[ée]|[ée]cout[ée])|abonnez-vous|sous-titrage|\[musique\]|\(musique\)|♪|sous-titreur|transcription par)/i;
  let voiceLastText = "";
  let voiceLastCount = 0;
  const voiceCheckTranscript = (raw) => {
    const t = String(raw || "").trim();
    if (!t) return "empty";
    if (VOICE_JUNK_RE.test(t)) return "junk";
    // Même phrase plusieurs fois d'affilée → le micro capte le haut-parleur.
    if (t === voiceLastText) {
      voiceLastCount += 1;
      if (voiceLastCount >= 2) return "repeat";
    } else {
      voiceLastText = t;
      voiceLastCount = 0;
    }
    return "ok";
  };

  /* AJOUT — envoi du message transcrit, partagé par les deux modes.
     C'est ici que se joue le tour de parole : si l'utilisateur n'a rien dit
     (silence, bruit, invention de Whisper), on n'envoie RIEN et on attend son
     vocal — le bot ne se répond jamais à lui-même. */
  const voiceSubmitTranscript = (text) => {
    const verdict = voiceCheckTranscript(text);
    if (verdict === "repeat") {
      if (loopStop) {
        loopStop("🎧 La même phrase revient en boucle — le micro capte la voix du bot. Utilisez un écouteur, ou parlez plus près du micro.", "error");
      }
      return false;
    }
    if (verdict !== "ok") {
      voiceState.silentTurns = (voiceState.silentTurns || 0) + 1;
      if (voiceState.autoLoop && voiceState.silentTurns >= 6 && loopStop) {
        loopStop("🎧 Aucune parole détectée — discussion vocale arrêtée.", "success");
      }
      return false;
    }
    voiceState.silentTurns = 0;
    inputEl.value = text;
    autoResize(inputEl);
    // On marque le tour AVANT d'envoyer (sendMessage pose `store.sending` un
    // peu plus loin, après un await) : le micro ne peut donc pas se rouvrir
    // pendant que la question est en cours de traitement.
    voiceState.turn = store.sending ? null : { at: Date.now(), from: assistantDone() };
    sendMessage(text, [...store.attachments]);
    return true;
  };

  // Définies par le mode retenu ci-dessous (dictée simple ET boucle 🎧).
  let listenStart = () => {};
  let stopListening = () => {};

  /* ================= Mode 1 : Web Speech API (Chrome) ================= */
  if (voiceState.mode === "speech") {
    const rec = new SR();
    rec.lang = "fr-FR";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    listenStart = () => {
      if (voiceState.listening) return;
      finalText = "";
      try { rec.start(); } catch (e) { /* déjà en cours */ }
    };
    stopListening = () => { if (voiceState.listening) { try { rec.stop(); } catch (e) { /* noop */ } } };

    rec.onstart = () => {
      voiceStop();      // ne pas retranscrire la voix du bot
      setListening(true);
    };
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const alt = e.results[i][0] ? e.results[i][0].transcript : "";
        if (e.results[i].isFinal) finalText += alt; else interim += alt;
      }
      inputEl.value = (finalText + interim).replace(/^\s+/, "");
      autoResize(inputEl);
    };
    rec.onerror = (e) => {
      const code = (e && e.error) || "inconnu";
      // En discussion vocale, un silence n'est PAS une erreur : la boucle
      // réarmera le micro toute seule (voir le minuteur plus bas).
      if (voiceState.autoLoop && code === "no-speech") return;
      const msg =
        code === "not-allowed" || code === "service-not-allowed"
          ? "🎙️ Micro refusé — autorisez le microphone dans le navigateur."
          : code === "no-speech" ? "🎙️ Aucune parole détectée."
          : code === "network" ? "🎙️ Reconnaissance vocale indisponible (réseau)."
          : "🎙️ Dictée impossible (" + code + ").";
      toast(msg, "error");
      // Erreurs bloquantes : on arrête la boucle pour ne pas tourner à vide.
      if (voiceState.autoLoop && ["not-allowed", "service-not-allowed", "network", "audio-capture"].indexOf(code) !== -1 && loopStop) {
        loopStop("🎧 Discussion vocale arrêtée (micro indisponible).");
      }
    };
    rec.onend = () => {
      setListening(false);
      const text = (finalText || inputEl.value || "").trim();
      finalText = "";
      voiceSubmitTranscript(text);
    };
    voiceState.recorder = false;
  } else {
    /* ===== Mode 2 : enregistreur + /api/stt (WebView Android, Firefox…) =====
       On enregistre jusqu'au silence (analyse RMS), puis on transcrit côté
       serveur. Le reste — envoi, historique, réponse, lecture vocale, boucle
       🎧 — passe par exactement les mêmes fonctions que la dictée Web Speech. */
    voiceState.recorder = true;
    let mediaRec = null, stream = null, chunks = [], watchTimer = null, audioCtx = null, recStartAt = 0, starting = false;
    // Durée cumulée de son au-dessus du seuil : sert à savoir si quelqu'un a
    // VRAIMENT parlé avant d'envoyer l'audio à /api/stt.
    let loudMs = 0;

    const releaseStream = () => {
      if (watchTimer) { clearInterval(watchTimer); watchTimer = null; }
      if (audioCtx) { try { audioCtx.close(); } catch (e) { /* noop */ } audioCtx = null; }
      if (stream) { try { stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* noop */ } stream = null; }
    };

    /* Envoie l'audio enregistré à /api/stt, puis passe par sendMessage(). */
    const finishRecording = async () => {
      const wasLoop = voiceState.autoLoop;
      const blob = new Blob(chunks, { type: (mediaRec && mediaRec.mimeType) || "audio/webm" });
      chunks = [];
      releaseStream();
      setListening(false);
      if (!blob.size) return;   // rien capté : le minuteur réarmera si besoin
      if (loudMs < 250) {
        // Personne n'a réellement parlé : on n'envoie RIEN. Sans ce garde-fou,
        // Whisper invente du texte sur le silence (« sous-titres réalisés par… »),
        // ce texte part comme message et le bot se répond à lui-même sans fin.
        voiceState.silentTurns = (voiceState.silentTurns || 0) + 1;
        if (wasLoop && voiceState.silentTurns >= 6 && loopStop) {
          loopStop("🎧 Aucune parole détectée — discussion vocale arrêtée.", "success");
        }
        return;
      }
      try {
        const fd = new FormData();
        fd.append("audio", blob, "voix.webm");
        fd.append("language", "fr");
        const res = await fetch(`${API_BASE}/api/stt`, { method: "POST", body: fd });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data || !data.success) {
          throw new Error((data && data.error) || `HTTP ${res.status}`);
        }
        // Le filtre anti-hallucination et le tour de parole sont dans
        // voiceSubmitTranscript, partagé avec le mode Web Speech.
        voiceSubmitTranscript(String(data.text || "").trim());
      } catch (err) {
        toast("🎙️ Transcription impossible : " + (err && err.message ? err.message : err), "error");
        if (wasLoop && loopStop) loopStop("🎧 Discussion vocale arrêtée (transcription indisponible).");
      }
    };

    /* Fin de parole détectée par le niveau sonore (RMS) → envoi automatique. */
    const watchSilence = (s) => {
      const SILENCE_RMS = 0.012, SILENCE_MS = 1200, MIN_MS = 400, MAX_MS = 15000;
      let lastLoud = Date.now();
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 1024;
        audioCtx.createMediaStreamSource(s).connect(analyser);
        const buf = new Uint8Array(analyser.fftSize);
        watchTimer = setInterval(() => {
          analyser.getByteTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
          if (Math.sqrt(sum / buf.length) > SILENCE_RMS) { lastLoud = Date.now(); loudMs += 100; }
          const elapsed = Date.now() - recStartAt;
          if (elapsed > MAX_MS || (elapsed > MIN_MS && Date.now() - lastLoud > SILENCE_MS)) stopListening();
        }, 100);
      } catch (e) {
        // Analyse indisponible : garde-fou purement temporel.
        watchTimer = setInterval(() => { if (Date.now() - recStartAt > 8000) stopListening(); }, 200);
      }
    };

    listenStart = async () => {
      if (voiceState.listening || starting) return;
      finalText = "";
      loudMs = 0;
      starting = true;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
      } catch (err) {
        starting = false;
        const n = (err && err.name) || "inconnu";
        toast(n === "NotAllowedError"
          ? "🎙️ Micro refusé — autorisez le microphone dans l'application."
          : "🎙️ Micro indisponible (" + n + ").", "error");
        if (voiceState.autoLoop && loopStop) loopStop("🎧 Discussion vocale arrêtée (micro indisponible).");
        return;
      }
      try {
        chunks = [];
        mediaRec = new MediaRecorder(stream);
        mediaRec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
        mediaRec.onstop = finishRecording;
        mediaRec.start();
      } catch (err) {
        starting = false;
        releaseStream();
        toast("🎙️ Enregistrement impossible : " + (err && err.message ? err.message : err), "error");
        if (voiceState.autoLoop && loopStop) loopStop("🎧 Discussion vocale arrêtée.");
        return;
      }
      starting = false;
      recStartAt = Date.now();
      voiceStop();          // ne pas capturer la voix du bot
      setListening(true);
      watchSilence(stream);
    };

    stopListening = () => {
      if (mediaRec && mediaRec.state === "recording") {
        try { mediaRec.stop(); } catch (e) { releaseStream(); setListening(false); }
      }
    };
  }

  /* AJOUT — 🎧 entre en discussion vocale mains libres. */
  loopStart = () => {
    voiceState.autoLoop = true;
    voiceState.silentTurns = 0;
    if (!voiceState.enabled) {
      voiceState.enabled = true; // la discussion vocale implique d'entendre la réponse
      try { localStorage.setItem(VOICE_OUT_KEY, "1"); } catch (e) { /* noop */ }
      renderOutBtn();
    }
    renderLoopBtn();
    toast("🎧 Discussion vocale activée — parlez, je vous réponds à voix haute.", "success");
    listenStart();
  };

  /* AJOUT — 🎧 sort de la discussion vocale. */
  loopStop = (message, type) => {
    voiceState.autoLoop = false;
    voiceState.silentTurns = 0;
    renderLoopBtn();
    if (voiceState.listening) stopListening();
    voiceStop();
    if (message) toast(message, type || "error");
  };

  if (loopBtn) {
    loopBtn.addEventListener("click", () => {
      voiceUnlock();
      if (voiceState.autoLoop) loopStop("🎧 Discussion vocale arrêtée.", "success");
      else loopStart();
    });
  }

  micBtn.addEventListener("click", () => {
    voiceUnlock();
    // En discussion vocale, 🎤 sert de bouton d'arrêt.
    if (voiceState.autoLoop) { if (loopStop) loopStop("🎧 Discussion vocale arrêtée.", "success"); return; }
    // Déjà en écoute → on arrête (en mode enregistreur, cela envoie l'audio).
    if (voiceState.listening) { stopListening(); return; }
    finalText = "";
    inputEl.value = "";
    autoResize(inputEl);
    listenStart();
  });

  /* AJOUT — minuteur de réarmement : c'est ce qui rend la discussion vraiment
     mains libres. Il ne rouvre le micro que lorsque TOUT est fini :
       1. une nouvelle réponse est affichée (tour terminé) ;
       2. le bot a fini de parler (aucun audio en cours) ;
       3. plus rien n'est en cours d'envoi.
     Sinon on attends — d'où l'absence d'écho. Garde-fou à 90 s pour ne jamais
     rester bloqué (réseau lent, erreur…). */
  setInterval(() => {
    if (!voiceState.autoLoop || voiceState.listening) return;
    // On attend que le bot ait FINI de parler : soit l'audio joue, soit sa
    // synthèse est encore en cours (awaitingSpeech). Passé 30 s sans voix,
    // on considère qu'elle ne viendra pas et on reprend la parole.
    if (voiceState.awaitingSpeech && Date.now() - voiceState.awaitingSince > 30000) {
      voiceState.awaitingSpeech = false;
    }
    if (voiceState.audio || voiceState.awaitingSpeech) return;
    if (voiceState.turn) {
      const replied = assistantDone() > voiceState.turn.from;
      const stalled = Date.now() - voiceState.turn.at > 90000;
      if (!replied && !stalled) return;                 // tour encore en cours
      voiceState.turn = null;
    }
    if (store.sending) return;
    if (Date.now() - (voiceState.since || 0) < 400) return;
    listenStart();
  }, 700);

  // Sécurité : on ne laisse pas le micro ouvert quand l'onglet passe en fond.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && voiceState.autoLoop && loopStop) {
      loopStop("🎧 Discussion vocale en pause (onglet en arrière-plan).", "success");
    }
  });

  document.addEventListener("click", voiceUnlock, { once: true });
  document.addEventListener("touchstart", voiceUnlock, { once: true });
}

voiceInit();

/* ============================================================
   AJOUT — menu déroulant « ＋ » du composer
   ------------------------------------------------------------
   Regroupe pièces jointes, images et voix dans un panneau, pour
   laisser TOUTE la largeur au champ de saisie (avant : 6 boutons
   entassés à côté, champ minuscule sur mobile).

   Purement additif : les boutons gardent leurs identifiants et
   leurs gestionnaires, la logique existante n'est pas touchée.
   ============================================================ */
function updateMoreBadge() {
  const btn = $("#moreBtn");
  if (!btn) return;
  const on = !!(voiceState.enabled || voiceState.autoLoop || (store && store.mode && store.mode !== "chat"));
  btn.classList.toggle("has-active", on);
  btn.title = on
    ? "Plus d'options — des options sont actives (voir la pastille)"
    : "Plus d'options — pièces jointes, images, voix";
}

function voiceMenuInit() {
  const btn = $("#moreBtn");
  const panel = $("#morePanel");
  if (!btn || !panel) return;

  const setOpen = (open) => {
    panel.hidden = !open;
    btn.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) updateMoreBadge();
  };
  setOpen(false);

  btn.addEventListener("click", (e) => {
    e.stopPropagation();          // ne pas déclencher la fermeture globale
    setOpen(panel.hidden);
  });

  panel.addEventListener("click", (e) => {
    // 🔊 et 🎧 (.more-keep) laissent le panneau ouvert pour qu'on voie
    // l'état changer ; les autres entrées le referment.
    const item = e.target && e.target.closest ? e.target.closest(".more-item") : null;
    e.stopPropagation();
    if (!item || !item.classList.contains("more-keep")) setOpen(false);
    updateMoreBadge();
  });

  // Fermeture : clic ailleurs, ou touche Échap.
  document.addEventListener("click", () => { if (!panel.hidden) setOpen(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) setOpen(false); });

  updateMoreBadge();
}

voiceMenuInit();

// L'app.js est chargé à la fin du <body> : le DOM est déjà analysé,
// on initialise immédiatement (sans attendre DOMContentLoaded ni KaTeX).
try {
  init();
} catch (err) {
  try {
    toast("⚠️ Erreur d'initialisation : " + (err && err.message ? err.message : err), "error");
  } catch (e2) { /* noop */ }
}
