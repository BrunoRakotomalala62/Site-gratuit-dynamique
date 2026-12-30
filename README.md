# Site-gratuit-dynamique — Lumina Chat ✨

Interface de **chat IA premium, gratuite et dynamique** — site statique déployable
sur Vercel, branché sur l'API gratuite
[`chat-free-gpt`](https://github.com/BrunoRakotomalala62/chat-free-gpt)
(`https://chat-free-gpt.vercel.app/api/chat`).

**COURS Maths / Physique-Chimie intégrés** : Bruno consulte en direct les
catalogues du site éducatif
[`maths-pc-college-lycee`](https://github.com/BrunoRakotomalala62/maths-pc-college-lycee)
(`data-math.js` / `data-pc.js`, servis sur
https://maths-pc-college-lycee.vercel.app). Quand un élève demande par
exemple « Explique-moi le cours de probabilités en maths 3e » ou « Crée des
exercices de mathématiques de 3e à partir des PDF du site », la leçon
correspondante est retrouvée (matière + classe + titre), son contenu
(points clés) est injecté dans la demande et, pour les cours Mathématiques
3e scannés (Nombres & Opérations, Algèbre, Géométrie & Mesure,
Statistiques, Probabilités), les premières pages JPG du site sont jointes
comme images afin que le modèle vision lise le vrai cours. Une demande
large (« cours de maths 3e ») donne une vue d'ensemble des leçons du niveau.
Le snapshot `cours-data.js` ne sert que de repli si le site éducatif est
injoignable ; aucune modification n'est requise quand le catalogue du site
évolue (chargement direct, cache mémoire de 5 minutes). Les pages jointes
sont affichées dans le chat avec leur légende (« titre — page N ») et mises
en mémoire dans la conversation (pilule « 📚 … en mémoire ») : l'élève peut
ensuite demander une page précise — « explique la page 5 », « pages 3 et
4 », « page suivante » — Bruno joint alors cette page du cours mémorisé.

**AJOUT (Mercury / Inception)** : le groupe *« Mercury · Inception »* propose
uniquement `mercury-3`, routé vers
[`mercy_api`](https://github.com/BrunoRakotomalala62/mercy_api)
(`https://mercyapi.vercel.app/api`). Les réponses affichent leur consommation
réelle (`input`, `output`, `reasoning`, total) dans une pastille sous le message.
Mercury 3 accepte le texte, les images par URL et les images locales converties
en data URLs ; jusqu'à quatre images sont transmises en POST. La continuité est
conservée côté site, et chaque appel Mercy utilise `reset=true` afin d'éviter de
doubler l'historique côté API.

**AJOUT (ZenMux gratuit)** : le groupe *« ZenMux · Gratuit »* propose
`z-ai/glm-4.6v-flash-free` et `dots-studio/dots3-note-prev`, deux modèles
texte + vision routés vers
[`Zemux_api`](https://github.com/BrunoRakotomalala62/Zemux_api)
(`https://zemuxapi.vercel.app/api`). La clé ZenMux reste uniquement dans les
variables Vercel de cette API. Une liste blanche verrouillée côté serveur
empêche tout visiteur de sélectionner un modèle ZenMux payant. Les images
locales et distantes, l'historique client, le rendu KaTeX et le rapport de
tokens sont pris en charge.

**AJOUT (Poe gratuit)** : le groupe *« Poe · Gratuit »* propose `gemma-4-31b`,
`gemma-4-26b-a4b-el`, `nova-lite-1.0`, `nova-lite-2`, `nova-micro-1.0` et
`grok-imagine-video`, routés vers
[`poe_mode2`](https://github.com/BrunoRakotomalala62/poe_mode2)
(`POST https://poe-mode2.vercel.app/api/poe`). Texte et photos (4 maximum, URL ou
data URL) passent par la même route. Le site joint lui-même le contexte récent et
les photos mémorisées : aucun `uid` n'est envoyé, pour ne pas doubler l'historique.
`nova-micro-1.0` ne lit pas les images : le modèle « Vision » prend alors le relais.
`grok-imagine-video` demande plus de points que le crédit Poe gratuit ; le site
affiche un message clair tant qu'aucun point n'a été acheté.

**AJOUT (Bansos · 12 modèles gratuits)** : le groupe *« Bansos · Gratuit ♾️
(12 modèles) »* propose `claude-fable-5.2`, `claude-opus-5.5`, `gpt-6.3-astra`,
`gpt-6.2-sol`, `gemini-4-carbon`, `gemini-4-neon`, `qwen4-max`, `kimi-k3.1-pro`,
`glm-5.4`, `minimax-m4`, `deepseek-v4.1-flash-1017` et
`deepseek-v4.1-flash-1214`, routés vers
[`bangsos_gratis_ap`](https://github.com/BrunoRakotomalala62/bangsos_gratis_ap)
(`POST https://bangsos-gratis-ap.vercel.app/api/bansos`). La clé Bansos reste
uniquement dans les variables Vercel de cette API. La conversation continue est
gérée par l'API elle-même : le site transmet un `uid` dérivé de l'identifiant de
la conversation (mémoire serveur persistante Redis, jamais doublée côté prompt).
Les images (URL ou data URL, **jusqu'à 4 par message** — idéal pour les
exercices multi-pages) passent par le tableau `images`, avec `image_url` en
compatibilité. **Anti-timeout** : dès que ≥ 2 images sont jointes, le site
utilise automatiquement le mode DÉCOUPE de l'API (`POST /api/bansos/chunked`) —
une requête par image en parallèle puis recombinaison finale en flux NDJSON —
et repli transparent sur l'appel simple sinon.
Supprimer une conversation libère la mémoire Bansos correspondante (DELETE),
ainsi que « Supprimer toutes les conversations ». La mémoire serveur est aussi
effacée automatiquement quand le sujet change (détection « 💬 nouveau sujet »,
nouvelles photos ou PDF joints — même règle que le reset de chat-free-gpt) :
l'ancien sujet ne pollue jamais les réponses, sans action de l'utilisateur.
En enchaînement normal (« 🔁 suite »), le prompt n'embarque pas l'historique :
c'est la mémoire serveur `uid` qui répond, sans double contexte.
Les 12 modèles apparaissent aussi dans le sélecteur Vision. Limite Bansos :
20 requêtes/minute ; réponses en 8 à 60 s (service gratuit). Par sécurité,
une mémoire Bansos sans activité s'efface d'elle-même après 7 jours (TTL
serveur).

**AJOUT (FreeModel · 6 modèles gratuits via le même wrapper)** : le groupe
*« FreeModel · Gratuit ♾️ (6 modèles) »* propose `claude-haiku-5.5`,
`gpt-6.2-astra`, `gpt-6-luna`, `grok-4.7`, `glm-5.3-flash` et
`deepseek-v4.1-flash-1017`, routés vers le **même wrapper**
[`bangsos_gratis_ap`](https://github.com/BrunoRakotomalala62/bangsos_gratis_ap)
via son alias `POST https://bangsos-gratis-ap.vercel.app/api/freemodel` (le
fournisseur FreeModel ; corps avec `provider: "freemodel"`). La clé FreeModel
reste uniquement dans les variables Vercel de l'API wrapper
(`FREEMODEL_API_KEYS`, en parallèle de `BANSOS_API_KEYS` qui est conservée
intacte) : le navigateur n'envoie **aucune clé**. Les clés de menu sont
préfixées `fm-` pour éviter les collisions d'identifiants avec Bansos et
ChatiPro (ex. `deepseek-v4.1-flash-1017`, `gpt-6-luna`) ; le site traduit vers
l'identifiant réel FreeModel avant l'appel. Même contrat que Bansos :
mémoire de conversation côté serveur par `uid`, images URL ou data URL,
**mode découpé automatique** dès 2 images (`POST /api/freemodel/chunked`),
reset à l'effacement de conversation ou sur « 💬 nouveau sujet ». 5 des 6
modèles lisent les images (tous sauf `glm-5.3-flash`) et apparaissent dans le
sélecteur Vision. Limite FreeModel : 30 requêtes/minute, quota gratuit
1 000 000 tokens/mois ; réponses en 3 à 20 s. Les modèles payants FreeModel
(Claude Opus/Sonnet, GPT-6.2 Sol, etc.) répondent côté API par un 403
« upgrade_required » et ne sont volontairement pas proposés dans le menu. Test
unitaire : `node test-freemodel.js` (18 contrôles, fetch simulé).

**État des modèles (vérifié le 2026-12-23)** : chaque modèle du menu a été interrogé
en production.
- *UnlimitedAI* (8 modèles) : retiré du menu, unlimitedai.org exige maintenant une
  vérification humaine.
- *InfinityRouter* : masqué tant que `INFINITYROUTER_KEY` est refusée. Le site lit
  `https://infinity-router.vercel.app/api/status` au chargement et affiche seul les
  modèles utilisables. Pour les réactiver : mettre une clé valide dans les variables
  Vercel du projet `infinity-router`, puis redéployer ce projet.
- *GLM 4.6V Flash* : si ZenMux est saturé, Dots3-Note répond à sa place ; l'étiquette
  sous la réponse indique le modèle qui a réellement répondu.

**(Retiré du menu, voir ci-dessus) API secondaire** : le groupe de modèles *« UnlimitedAI (sans
inscription) »* (claude, chatgpt, gemini, deepseek, grok, perplexity, meta,
qwen) est routé vers une seconde API
[`bon-api-fiable`](https://github.com/BrunoRakotomalala62/bon-api-fiable)
(`https://bon-api-fiable.vercel.app/api/chat`). L'API historique
`chat-free-gpt` et toute la logique existante restent inchangées — le choix
de l'API se fait automatiquement selon le modèle sélectionné.

**Vision** : quand une image est jointe, le site utilise le modèle choisi
dans le menu si celui-ci est compatible image (gpt-5.6-luna, Mercury 3 via
`mercury-decide`, GLM 4.6V Flash et Dots3-Note via ZenMux, Lumo
et les modèles vision de Poe) ; sinon il
se replie sur le sélecteur « 🖼️ Vision » (lui aussi rempli avec tous les
modèles vision). Les images sont envoyées en base64 ou par URL à l'API
correspondante.

**AJOUT (API ChatiPro)** : le groupe *« ChatiPro (chati.pro) »* ajoute
7 modèles vérifiés sur `https://chati.pro/v1/models` (2026-12-26 : GPT-6 Luna,
Gemini 3.1 Flash-Lite, Claude Haiku 5.5, DeepSeek V4.1 Flash, Qwen 3.7 Flash,
Llama 4 Scout, Mistral Small) routés vers `https://chatipro.vercel.app/api/chat`, plus
deux nouvelles fonctionnalités dans le composer :
- 🎨 **Génération d'image** (bouton 🎨) : le prompt est envoyé à
  `https://chatipro.vercel.app/api/image`, l'image générée s'affiche dans le chat ;
- 🖌️ **Image-to-image** (bouton 🖌️, visible quand une image est jointe) :
  l'image + le prompt vont à `https://chatipro.vercel.app/api/image/edit`,
  l'image modifiée s'affiche dans le chat.
La logique existante (chat, vision, figures, maths, PRO) n'est pas modifiée.

## ✨ Fonctionnalités

- 🧩 **Barre de saisie épurée** : le champ de message occupe **toute la largeur**
  (~87 % de la barre). Toutes les actions sont regroupées dans un **menu
  déroulant « ＋ »** qui s'ouvre au-dessus (il ne pousse pas la mise en page),
  avec des sections claires : **Joindre** (images, image par URL, PDF),
  **Images** (générer, modifier) et **Voix** (dicter, réponse vocale, discussion
  mains libres). Une **pastille verte** sur le ＋ signale qu'une option est
  active. Fermeture par clic extérieur ou Échap. Le champ s'agrandit avec le
  texte (jusqu'à 168 px).
- 🎙️ **Mode vocal — discussion « voix à voix »** : un seul bouton, **🎧** (menu ＋),
  et on ne touche plus à rien :
  **on parle → le message part tout seul → le bot répond à voix haute → le micro
  se rouvre tout seul → on reparle…** C'est une vraie conversation mains libres.
  Le micro **ne se rouvre jamais pendant que le bot parle** — ni pendant la
  synthèse de sa voix (aucun écho). Il faut juste le micro du navigateur :
  aucune saisie de texte, aucun clavier.
  **Deux modes de dictée, choisis automatiquement :**
  1. **Web Speech API** (Chrome) — transcription native du navigateur, mot à mot.
  2. **Enregistreur** (si la Web Speech API est absente) — le site enregistre
     l'audio avec `MediaRecorder`, détecte la fin de la parole (seuil sonore) et
     le fait transcrire par **`/api/stt`** de `chat-free-gpt` (Whisper).
     **Indispensable dans l'application Android** : une WebView Android
     n'implémente pas la Web Speech API (Chromium issue 40417848). Fait aussi
     marcher la voix sur **Firefox**.
  Les deux réglages séparés restent disponibles : **🎤** dicter un seul message,
  **🔊** lire les réponses à voix haute. Un petit **🔊** sur chaque réponse du bot
  permet de la réécouter.
  La voix de sortie est la synthèse Microsoft Edge via `/api/tts` de
  `chat-free-gpt` (**gratuite, sans clé**). Le texte lu est nettoyé (code, LaTeX,
  markdown, emojis, URL retirés) et coupé proprement à la dernière phrase
  (700 caractères).
  Le mode vocal s'arrête en recliquant **🎧** (ou **🎤**), en coupant **🔊**, ou
  automatiquement si l'onglet passe en arrière-plan ou après 6 silences.
- 🔁 **Tour de parole strict (le bot ne se répond jamais tout seul)**. Le bot
  attend que **vous** parliez, répond, puis attend de nouveau. Trois garde-fous :
  1. **Aucun envoi si personne n'a parlé** — l'enregistrement n'est transmis que
     si du son a réellement dépassé le seuil (≥ 250 ms). Sans ça, Whisper
     *invente* du texte sur le silence (« sous-titres réalisés par… »), ce texte
     partait comme message et le bot discutait tout seul, indéfiniment.
  2. **Filtre anti-hallucination** — les phrases typiques inventées par Whisper
     sur du silence sont rejetées, dans les deux modes de dictée.
  3. **Détection d'écho** — si la même phrase revient plusieurs fois d'affilée,
     le micro capte la voix du bot : la discussion s'arrête avec un message
     conseillant un écouteur, au lieu de boucler.
  Vérifié : micro **totalement silencieux** → **0 réponse** du bot en 70 s
  (avant correction : **10 réponses**), et **0 appel inutile** à `/api/stt`.
  Tous ces ajouts sont **additifs** : le chat, les figures et les pièces jointes
  ne sont pas modifiés.
- 🎨 **UI premium & dynamique** : thème sombre, glassmorphism, fond animé
  (orbs aurora + particules), animations fluides, responsive mobile.
- 🤖 **Menu déroulant multi-modèles** placé **sous la zone de saisie** :
  `ChatGPT` → gpt-5.6-luna (seul modèle gratuit authentique
  de l'API historique, vérifié le 2026-09-05), plus les groupes
  **Mercury · Inception**, **ZenMux · Gratuit**, **Poe · Gratuit**, **ChatiPro**,
  **Lumo (Proton)** et **🖼️ Images** servis par leurs propres APIs. Les anciens noms d'emprunt (gpt-5.x, gpt-4.x,
  o1/o3, claude-*, gemini-*, deepseek-*, llama, grok, qwen, mixtral) ont été
  **retirés** : ils ne faisaient pas tourner le modèle annoncé. Les modèles
  **PRO** (`gpt-5.6-terra`, `gpt-4o`) sont signalés 🔒.
- 📐 **Notation mathématique (KaTeX) — rendu garanti dans les réponses** :
  indices, puissances, fractions à **barre horizontale**, racines, intégrales,
  matrices, symboles (≤ ≥ ≠ ± × ÷ √ π ∫)… rendus dans les réponses
  (inline `$…$`, `\(…\)` et display `$$…$$`, `\[…\]`). Le site
  ** automatise les délimiteurs** quand le modèle oublie de les écrire :
  `\frac{1}{2}` nu → fraction à barre horizontale, `x^2` / `x_1` en clair →
  puissance / indice, `√9` → radical avec barre, `17/20` → `\frac{17}{20}`,
  `\left( … \right)` appariés — sans toucher aux prix (`$10`), aux dates
  (`12/05/2026`), aux années (`2025/2026`), aux identifiants (`file_name`)
  ni au code entre backticks ` `. Les exposants/indices Unicode (`km²`, `n₀`, `x⁻¹`)
  deviennent de vrais `<sup>/<sub>`, les formules sont échappées en HTML
  (`x<10` ne casse pas l'affichage) et **tous les modèles** reçoivent la
  consigne LaTeX (délimiteurs, `\frac`, `^{2}`, `_{1}`) sur toute question
  mathématique — y compris le modèle gratuit historique, qui ne l'appliquait
  pas avant. Le site normalise aussi les backslashes doublés que Mercury 3
  renvoie parfois. Tests : `node test-figures.js` et `node test-math.js`.
- 📎 **Pièces jointes** : jusqu'à **4 images** par message — le bouton
  trombone est un `<label>` natif (le navigateur ouvre directement le
  sélecteur de fichiers, zéro JS : fiable sur tous les navigateurs, Safari/iOS
  inclus), formats HEIC/HEIF acceptés, compression automatique ≤ 1024 px,
  qualité 0.8 max (vision nette).
  Un bouton lien 🔗 dédié ajoute une image **par URL** (barre inline).
  Envoi en **POST JSON** (tableau `images`) — repli GET automatique si l'API
  n'est pas encore à jour.
- 📄 **Pièces jointes PDF** : jusqu'à **3 PDF** par message (bouton 📄). Le
  texte du PDF est extrait **dans le navigateur** (pdf.js via jsDelivr, le
  même CDN que KaTeX) puis **ajouté à la demande** envoyée à l'API : le chat
  répond donc au sujet du document, **quel que soit le modèle** choisi. Le
  PDF n'est jamais transmis tel quel (l'API n'accepte que texte + images), et
  la logique existante (images/vision, figures, suites de conversation) reste
  inchangée. Les PDF scannés (images) nécessitent un OCR et sont refusés avec
  un message clair.
- 🧩 **PDF longs — découpage puis recombinaison** : si le document dépasse le
  budget d'un seul appel (~3 200 car.), il est **découpé** en morceaux (aux
  frontières de lignes/phrases/mots), le modèle est interrogé **sur chaque
  morceau** (progression « 📄 Analyse du document — partie i/n… »), puis
  **toutes les réponses sont recombinées** en une seule réponse complète (une
  section « 📄 Partie i/n » par morceau). Garde-fou : les **10 premiers
  morceaux** sont analysés (au-delà, le document est signalé comme tronqué).
  Un PDF court garde le chemin en **un seul appel** (comportement inchangé).
- 🖼️ **Réponses multi-images** : l'API renvoie un tableau `images[]` — toutes
  les images sont affichées en grille cliquable (lightbox).
- 📜 **Menu hamburger** (en haut à gauche) : bouton **Nouvelle conversation** +
  **historique complet** des conversations (localStorage), avec chargement,
  suppression, titre auto, date et modèle.
- 🧾 **Rendu Markdown** dans les réponses : gras, listes, liens, citations,
  blocs de code avec bouton « Copier ».
- 📈 **Figures construites (courbes & schémas)** : quand la demande contient
  une consigne de dessin (« trace la courbe de f(x)=… », « fais le schéma d'un
  circuit électrique », ou une **photo d'exercice** avec ce type de question),
  Lumina appelle `/api/plot` de l'API et affiche **l'image de la figure
  construite à la fin de la réponse du bot**, avec une petite légende
  « 📐 Figure construite ». Deux modes :
  - **courbe mathématique** (déterministe, instantané) : détection de
    l'expression `f(x)=…`/`y=…` (gère `x²`, `x³`, `√x`, `π`, `−`, virgule
    décimale…), ex. « Trace la courbe de f(x)=x²-2x+1 » ;
  - **figure par IA** (n'importe quel sujet : physique, chimie, circuits…),
    ex. « Fais le schéma d'un circuit électrique avec pile et ampoule » ;
  - **photo d'exercice** : si une image est jointe, la consigne de dessin est
    repérée dans la réponse du bot (qui reformule l'exercice) et la figure est
    construite automatiquement.
  La figure est affichée en image (SVG), avec un bouton **« ⬇️ Télécharger en
  PNG »**, et elle est conservée dans l'historique (localStorage).
- 🧭 **Branches infinies, asymptotes, tangente & droite** (mode courbe) : le
  moteur détecte automatiquement les **asymptotes verticales, horizontales,
  obliques** et les **branches paraboliques** de la fonction, les **trace en
  pointillés** avec une légende. S'il n'y en a pas, seule la courbe est
  tracée. La **tangente** n'est dessinée que si un point est donné
  (« … et la tangente au point d'abscisse 2 », « tangente en x = -1 »,
  « tangente au point A(2 ; 4) », « en x = π/2 ») — équation calculée avec
  **`(T) : y = f'(x₀)(x − x₀) + f(x₀)`** affichée dans la légende. Si
  l'exercice **donne directement la droite** (« la droite d'équation
  y = 2x-3 », « (d) : y = -x + 1 »), elle est **tracée en vert** avec sa
  légende, en plus de la courbe ou seule.
- 📊 **Toutes les fonctions usuelles** tracées dynamiquement : `exp`/`e^x`,
  `ln`, `log`, `sqrt`, `sin`, `cos`, `tan`, `sinh`, `cosh`… avec asymptotes
  et tangentes (chips de démonstration : `e^(-x)`, `sin(x)` + tangente en
  `π/2`).
- 📐 **Constructions géométriques exactes** (questions successives en une
  figure) : quand l'énoncé contient des constructions (« Tracer la droite
  (AB) », « Placer un point P sur (AB) », « la droite passant par P
  perpendiculaire à (AB) », « cercle de centre O de rayon 3 cm »…) — tapées
  ou **repérées dans la réponse du bot** (photo d'exercice) — Lumina appelle
  `/api/geo` : un **moteur déterministe** (coordonnées calculées, zéro
  hallucination) construit **une seule figure cumulative** avec toutes les
  questions, chaque étape dans une couleur + légende des étapes
  (« 1) droite (AB) 2) point P sur (AB) 3) (d) ⊥ (AB) en P »). Gère droites,
  segments, demi-droites, points sur droite/segment/cercle, perpendiculaires
  (marque ∟), parallèles, cercles (dont de diamètre, circonscrit, inscrit),
  tangente au cercle, milieux, médiatrices, médianes, hauteurs, bissectrices,
  intersections, concurrence (G, H, O, I), triangles (équilatéral, isocèle,
  rectangle en A ∟), carrés, rectangles, losanges, parallélogrammes,
  trapèzes, pentagones, hexagones, symétries centrale/axiale, translation,
  rotation, homothétie, longueurs (« AB = 5 cm »), angles mesurés
  (« ABC = 45° »).
- 🧠 **Vérification IA + complétion** : après le tracé exact, l'IA contrôle
  que la figure couvre tout l'énoncé (dimensions données, points, angles,
  transformations…). Si des éléments manquent, l'IA **refait la figure
  complète** et les ajoute (légende « Figure générée par IA » + titre
  « complétée par l'IA ») ; sinon la figure exacte est affichée.
- 🧠 **Repli IA pour toutes les constructions** : si le moteur exact ne
  reconnaît pas la construction (« Construis un angle de 30° »…), l'IA
  dessine quand même un SVG (légende honnête « Figure générée par IA
  (approximative) ») — toute demande de figure géométrique aboutit à une
  image.
- 📐 **Le bot connaît la figure qu'il construit** : la figure (courbe,
  géométrie, schéma IA) est mémorisée — image PNG + description (étapes,
  expression, tangente, droite…). Les questions suivantes (« explique-moi
  cette figure », « pourquoi cette asymptote ? »…) partent AVEC l'image de
  la figure + une note de contexte → le bot voit la figure et répond
  précisément. Pilule « 📐 Figure en mémoire ✕ ». Une question sur la
  figure existante ne reconstruit pas de nouvelle figure.
- 🔁 **Remarques sur la figure → l'IA refait la construction** : l'utilisateur
  peut demander de retoucher la figure (« ajoute la zone de solution pour
  l'inéquation », « colorie le triangle ABC », « trace aussi la droite
  y=x », « change la couleur »…) → l'IA redessine la figure en tenant
  compte de la remarque et la figure est **remplacée en place** (mémoire et
  historique mis à jour, label « figure modifiée par l'IA »).
- 📷 **Mémoire des photos d'exercice** : la photo jointe est conservée dans
  la conversation et renvoyée automatiquement avec les questions suivantes
  (« dans cette photo, où est la solution ? »…) — le bot ne répond plus
  « je ne vois pas de photo jointe ». Une pilule « 📷 Exercice en mémoire »
  l'affiche ; une nouvelle photo la remplace, le bouton ✕ l'oublie.
- 🌍 100 % côté client, zéro build, pas de clé API.

**AJOUT (Groq · Gratuit)** : le groupe *« Groq · Gratuit (chat + vision) »* propose
`qwen/qwen3.8-27b` (texte + images, 3 maximum), `openai/gpt-oss-120b`,
`openai/gpt-oss-20b` et `openai/gpt-oss-safeguard-20b`, routés vers le Worker
[`groq-api`](https://github.com/BrunoRakotomalala62/groq_api)
(`POST https://groq-api.brunorakotomalala859.workers.dev/prompt`). La clé Groq reste
uniquement dans les Secrets Cloudflare du Worker.

## 🚀 Déploiement

```bash
# 1. Pousser ce dépôt sur GitHub
# 2. Sur vercel.com : importer le repo (framework : Other) → déployer
# ou en CLI :
npx vercel --prod
```

`vercel.json` configure les headers de sécurité et les URL propres.

### Fly.io (conteneur Nginx)

```bash
# Depuis la racine du dépôt (flyctl installé et compte Fly.io connecté)
fly launch --no-deploy --copy-config --ha=false   # garde fly.toml, choisit un nom unique
fly deploy --ha=false
```

Le `Dockerfile` copie `index.html`, `app.js` et `styles.css` dans une image Nginx
(`nginx.conf` reprend les en-têtes de sécurité de `vercel.json`). `--ha=false`
évite de créer deux machines par défaut. Le site ne contient aucune clé d'API :
les clés restent dans les variables des API externes.

## 🔌 API utilisée

```
GET  https://chat-free-gpt.vercel.app/api/chat?prompt=bonjour&model=gpt-5.6-luna&uid=123&lang=fr
POST https://chat-free-gpt.vercel.app/api/chat   (JSON { prompt, model, images })

POST https://mercyapi.vercel.app/api
     { "message": "bonjour", "model": "mercury-3", "uid": "...", "reset": true,
       "images": ["data:image/jpeg;base64,..."] }

POST https://zemuxapi.vercel.app/api
     { "message": "bonjour", "model": "z-ai/glm-4.6v-flash-free", "uid": "...",
       "reset": true, "images": ["data:image/jpeg;base64,..."] }
```

Pour ZenMux, `model` accepte aussi `dots-studio/dots3-note-prev`. Pour Mercury
et ZenMux, la réponse `{ ok, answer, model, tokens, image? }` est adaptée côté
navigateur en `{ success, reply, model, tokens }`. Aucun secret fournisseur
n'est placé dans ce dépôt : les clés restent uniquement dans les variables
Vercel de `mercyapi` et `zemuxapi`.

| Paramètre | Description |
|---|---|
| `prompt` | Texte à envoyer (obligatoire, sauf si image) |
| `model` | Modèle (défaut : `gpt-5.6-luna`) |
| `image` / `images` | Image(s) (vision) — GET : `image=` répété ; POST : tableau `images`, max 4 |
| `uid` | Identifiant client (renvoyé tel quel) |
| `lang` | Langue du backend (défaut : `fr`) |

Réponse : `{ success, reply, model, uid, images?, conversationId, source }`.

> ⚠️ **Vision (v4)** : les images locales sont envoyées en **POST JSON** — plus de
> limite de longueur d'URL (Vercel renvoyait HTTP 414 avec les data-URI en GET).
> La compression est donc bien moins agressive : **≤ 1024 px, qualité 0.8 max**
> (le backend redimensionne lui-même) → la vision est nettement plus précise.
> En cas d'API pas encore à jour (404/405), le site retombe automatiquement sur
> le GET avec re-compression au budget URL.

## 📁 Structure

```
index.html      → interface (hamburger, composer, lightbox…, chip « Trace une courbe »)
styles.css      → thème premium (glassmorphism, animations, responsive, bloc figure)
app.js          → logique (API, modèles, historique, pièces jointes, markdown, figures, mode vocal)
test-figures.js → tests unitaires de la détection des figures (node test-figures.js)
vercel.json     → configuration Vercel (headers + cleanUrls)
```

## 🧪 Tests API effectués

- ✅ Chat texte : `GET /api/chat?prompt=…&model=…&uid=…` → 200 JSON
- ✅ Vision 1 image (URL & data-URI) → réponse + `images[]`
- ✅ Vision multi-images (2 data-URI) → comparaison + 2 entrées dans `images[]`
- ✅ ZenMux gratuit : GLM 4.6V Flash et Dots3-Note Preview testés en production en texte et avec image
- ✅ Modèles gratuits : gpt-5.6-luna (seul modèle authentique de l'API
  historique — les 37 autres noms testés répondaient tous « ChatGPT » et ont
  été retirés) ; PRO (`gpt-4o`, `gpt-5.6-terra` → 402)
- ✅ Figures : `GET /api/plot?expression=x-2ln(x)` (courbe) et
  `GET /api/plot?subject=circuit+électrique…` (schéma IA) → `{ svg }`
- ✅ Détection figures : `node test-figures.js` (31 tests)
- ✅ **Barre de saisie + menu ＋** (2026-09-28, Chrome headless) : le champ
  occupe **87 %** de la barre (702/806 px) et ne reste que **2 boutons** dans la
  barre (＋ et ➤) ; menu fermé au départ puis ouvert/positionné **au-dessus** ;
  les **8 actions** sont regroupées et étiquetées ; un interrupteur (🔊/🎧) garde
  le panneau ouvert, allume la pastille du ＋, et les deux états sont visuellement
  distincts (violet / vert) ; fermeture par clic extérieur **et** Échap ; le champ
  passe de 44 → 85 px avec le texte ; composer existant intact. **13/13**.
- ✅ **Tour de parole / anti-boucle** (2026-09-28) : boucle 🎧 lancée avec un
  micro **totalement silencieux** pendant 70 s → **0 réponse** du bot et **0 appel
  à `/api/stt`** (avant correction : **10 réponses**, le bot se parlait à lui-même
  parce que Whisper inventait du texte sur le silence). La même vérification avec
  une vraie phrase donne toujours la transcription exacte.
- ✅ **Mode « enregistreur »** (dictée sans Web Speech API — cas de l'APK Android
  et de Firefox), testé avec **`SpeechRecognition` supprimé** et un **faux micro**
  (fichier WAV français + silence, Chrome) : mode choisi automatiquement ;
  boutons 🎤/🎧 **visibles** (avant, ils étaient masqués — c'était le bug de
  l'APK) ; enregistrement → silence détecté → **`/api/stt` HTTP 200** →
  transcription exacte (« …pourquoi le ciel est bleu ? ») → envoi → réponse ;
  puis **boucle 🎧** : réponse obtenue **et micro réarmé tout seul**, réponse lue
  à voix haute, arrêt par 🎤. **10/10**.
- ✅ **Mode vocal** (2026-09-28, Chrome headless) : boutons 🎤/🔊/🎧 présents ;
  bascule 🔊 mémorisée dans `localStorage` ; **appel réel** à
  `https://chat-free-gpt.vercel.app/api/tts` → 200, ~31 Ko de MP3 en ~2 s ;
  bouton « réécouter » rendu sur les réponses ; nettoyage du texte vérifié ;
  **aucune erreur JS**. Le composer existant (📎 🔗 📄 🎨 ➤) est intact.
- ✅ **Discussion vocale mains libres 🎧** (reconnaissance vocale simulée pour
  rendre le tour déterministe) : activation → micro ouvert ; parole → envoi
  automatique à la vraie API ; réponse affichée ; voix générée puis jouée ;
  **micro rouvert seulement après la fin de la lecture**. Cette vérification
  « aucune réouverture du micro avant la fin de la voix » a d'ailleurs révélé
  une **course intermittente** (entre l'affichage de la réponse et le début de
  la lecture, la synthèse prenait ~0,5 s pendant lesquelles le micro pouvait
  se rouvrir) : corrigée par un drapeau `awaitingSpeech` posé dès l'annonce de
  la lecture. Test relancé **3 fois de suite** → 9/9 à chaque fois.
  Arrêt par 🎤 et par coupure du 🔊 ; plus aucune réouverture après l'arrêt. **9/9**.
