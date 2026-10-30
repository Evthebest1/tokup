// Copy for the public /docs getting-started guide.
// Inline syntax in strings: `code` renders mono, **bold** renders strong, [label](href) renders a link.

// Mirrors snippet() in app/(app)/app/settings/connect-claude-code.tsx — keep in sync.
export const SETUP_SNIPPET = JSON.stringify(
  {
    env: {
      CLAUDE_CODE_ENABLE_TELEMETRY: "1",
      OTEL_LOGS_EXPORTER: "otlp",
      OTEL_METRICS_EXPORTER: "none",
      OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
      OTEL_EXPORTER_OTLP_ENDPOINT: "https://tokup.dev/api/ingest/otlp",
      OTEL_EXPORTER_OTLP_HEADERS: "Authorization=Bearer <your-ingestion-token>",
      OTEL_RESOURCE_ATTRIBUTES: "tokup.project=my-project",
    },
  },
  null,
  2,
);

// Mirrors codexSnippet() in the same settings component — keep in sync.
export const CODEX_SNIPPET = `[otel]
tool_result = { max_bytes = 0 }

[otel.exporter.otlp-http]
endpoint = "https://tokup.dev/api/ingest/otlp/v1/logs"
protocol = "json"
headers = { Authorization = "Bearer <your-ingestion-token>" }`;

export type DocBlock = { p: string } | { ul: string[] } | { code: string } | { h3: string } | { note: { lead: string; body: string } };
export type DocSection = { id: string; title: string; blocks: DocBlock[] };

const en = {
  title: "Getting started with Tokup",
  intro: "Everything you need to connect Claude Code, read your diagnostics and keep spend under budget.",
  tocLabel: "On this page",
  homeLabel: "Tokup home",
  copy: "Copy",
  copied: "Copied",
  sections: [
    {
      id: "what",
      title: "What Tokup does",
      blocks: [
        { p: "Tokup shows where your Claude Code tokens and dollars go (or your team's) — by developer, project, session and model. It diagnoses wasteful patterns, estimates what fixing them saves, and forecasts month-end spend against your budgets." },
        { p: "It reads the OpenTelemetry export built into Claude Code and Codex CLI: token counts and costs per request. Never your prompts or code." },
      ],
    },
    {
      id: "account",
      title: "Create an account",
      blocks: [
        { p: "Go to [Create your account](/sign-up) and enter your email: we send a sign-in link, so there's no password. You can also continue with Google. Each account gets its own workspace." },
      ],
    },
    {
      id: "connect",
      title: "Connect Claude Code",
      blocks: [
        { h3: "1. Create an ingestion token" },
        { p: "In the app, open Settings and create an ingestion token, named after the machine or tool it's for (for example “MacBook – Claude Code”). Treat it like a password: it's shown only once, so copy it right away. Use one token per machine or tool. Creating a token never disconnects the others, and revoking one only stops what uses it. If you lose a token, create a new one and revoke the old one." },
        { h3: "2. Add the env block" },
        { p: "Add this to each developer's `~/.claude/settings.json` (merge it into an existing `\"env\"` block if there is one), replacing the placeholder with your token. Settings shows the same block with your token already filled in." },
        { code: SETUP_SNIPPET },
        { p: "Rolling out to a whole team? Put the same `\"env\"` block in your Claude Code managed settings instead, so every machine gets it automatically." },
        { h3: "3. Tag projects (optional)" },
        { p: "Change `tokup.project=my-project` in `OTEL_RESOURCE_ATTRIBUTES` to your project's name so spend splits by project. Usage without it shows as untagged." },
        { h3: "4. Start a new session" },
        { p: "Start a new Claude Code session. Usage shows up on the Overview within seconds of the next request." },
        { note: { lead: "Was Claude Code already open when you changed this?", body: "Sessions that were open keep the old settings, so start a new one. In a terminal, type `/exit`, then run `claude --continue` to carry on the same conversation." } },
      ],
    },
    {
      id: "codex",
      title: "Connect Codex CLI",
      blocks: [
        { p: "Use the token you created for this machine, or create a separate one for Codex in Settings. Add this to `~/.codex/config.toml`, replacing any existing `[otel]` section:" },
        { code: CODEX_SNIPPET },
        { note: { lead: "Was Codex already open when you changed this config?", body: "Restart it first. In a terminal, run `codex app-server daemon restart` (this ends any Codex session in progress). If you use the Codex app, quit it completely and reopen it. Codex keeps a background process that reads `config.toml` only when it starts." } },
        { p: "Start a new Codex session; usage shows up within seconds. This covers interactive sessions, `codex exec` and the Codex app. Sessions show as untagged, since Codex can't tag projects yet." },
        { p: "Codex always includes the commands it runs (and, for its JavaScript tool, the code) in its export, and offers no setting to turn that off. Tokup drops those fields the moment a request arrives, while parsing it: they are never stored, logged or forwarded. `max_bytes = 0` stops Codex sending command output at all." },
        { p: "Codex reports no cost, so Tokup prices its usage from OpenAI's published API prices. On a ChatGPT plan, that's an API-equivalent figure, not what you're billed." },
      ],
    },
    {
      id: "data",
      title: "What data is sent and stored",
      blocks: [
        { p: "Tokup reads only per-request log events (Claude Code's metrics export stays off). For each request it stores:" },
        {
          ul: [
            "The developer's email address, or an anonymous user ID if no email is sent",
            "Session ID, tool (Claude Code or Codex), project name and terminal type",
            "Model, token counts (input, output, cache reads and writes), cost and duration",
            "Tool names, with success or failure",
          ],
        },
        { p: "Tokup does not store prompts, code, commands, file contents or model responses. Every other field is discarded on receipt, before anything is stored or logged, including the commands Codex always sends. Ingestion tokens are stored only as hashes. Details in the [Privacy Policy](/privacy)." },
        { p: "Tokup may also combine usage metadata from many accounts, with every workspace, developer, project and session identifier removed, to improve its rules and models and publish aggregate benchmarks. To leave your workspace out, tick “Exclude this workspace's usage” in Settings." },
      ],
    },
    {
      id: "diagnostics",
      title: "Diagnostics",
      blocks: [
        { p: "Tokup runs five rules over your recent usage, separately for Claude Code and Codex, when you open the dashboard (if the last run is over an hour old) and once a day:" },
        {
          ul: [
            "Session left open — a long session left idle, then resumed, that makes up a large share of its developer's weekly spend. A resumed session re-sends its whole context.",
            "Large context re-sent without caching — a session that repeatedly sends a large prompt that isn't served from cache.",
            "Cache-cost spike — a day whose cost jumped to several times the typical day, driven mostly by cache reads and writes.",
            "Model routing — top-tier sessions a cheaper model of the same tool could handle. It has two states, always labeled. **General guidance**: short, low-output top-tier sessions that recur in a project, priced at a cheaper model from published prices; not yet proven on your data. **Proven**: your own last 28 days show you already run sessions of the same size on a cheaper model, with a similar tool success rate, and top-tier ones in the last 14 days. A finding moves from general to proven on its own as your usage builds up; if you dismissed it as general guidance, it comes back once when proven. Claude Code and Codex are never compared with each other.",
            "Unusually expensive session — the week's most expensive session that no other rule explains, far above the typical one. No savings estimate, since there's no known cause.",
          ],
        },
        { p: "The thresholds behind these rules are provisional starting points. Tokup also adapts them to you: a rule whose findings you keep dismissing (and never apply) waits for bigger savings before it speaks up again." },
        { h3: "Apply vs. Recommend" },
        { p: "Most findings are recommendations: Tokup explains the fix and you follow it, or dismiss the finding. Model routing can also be applied, in either state: Tokup shows the exact settings change. For Claude Code, a `\"model\"` line in the project's `.claude/settings.json`, or in `~/.claude/settings.json` for untagged usage. For Codex, a `model = \"…\"` line at the top of `~/.codex/config.toml`, which sets your default for all Codex sessions. Check the label first: general guidance isn't proven on your own usage yet." },
        { p: "Make the change, then click “I've made this change”. Tokup watches incoming usage and marks the fix verified once it sees the suggested model in use. Savings from verified fixes are shown as estimates. Revert marks a fix as reverted — remember to remove the line from your settings too." },
      ],
    },
    {
      id: "budgets",
      title: "Budgets & forecasts",
      blocks: [
        { p: "A budget is a monthly cap in dollars or tokens that applies to the whole workspace, one project or one developer. You can also set an optional per-session ceiling (USD) that flags any single Claude Code session costing more." },
        { p: "Each budget gets a month-end forecast with two lines:" },
        {
          ul: [
            "As-is: spend so far this month, plus the daily rate over the trailing 7 days times the days left.",
            "If fixed: the as-is forecast minus the estimated weekly savings of open findings in the budget's scope (dollar budgets only).",
          ],
        },
        { p: "A budget is on track, at risk (the forecast exceeds the cap) or over. Tokup emails workspace admins when spend crosses a budget's alert threshold or the forecast exceeds the budget." },
      ],
    },
    {
      id: "billing",
      title: "Plans and billing",
      blocks: [
        { p: "The free plan includes the dashboard, usage, budgets, forecasts and the general diagnostic rules. **Individual** ($15/month, or $144/year) adds model routing: findings that move work to a cheaper model, learned from your own usage, with one-click Apply." },
        { p: "Subscribe from Settings → Plan & billing. Payment happens on Stripe's secure checkout; Tokup never sees your card. Manage billing opens Stripe's portal, where you can update your card, see invoices, switch between monthly and yearly, or cancel. Cancelling keeps your plan until the end of the period you've paid for." },
        { p: "If a renewal payment fails, Stripe retries it over the following days and your plan stays active, with a banner in Tokup. If it still fails, the workspace returns to the free plan; your data is kept." },
      ],
    },
    {
      id: "account-data",
      title: "Account & data",
      blocks: [
        { p: "In Settings you can download your data as JSON, or delete your account. Deleting is permanent: it removes your account, your workspace, all usage data, diagnostics, budgets and applied fixes, and your ingestion token — Claude Code stops sending usage to Tokup." },
        { p: "See the [Privacy Policy](/privacy), [Terms](/terms) and [Data Processing Agreement](/dpa)." },
      ],
    },
    {
      id: "contact",
      title: "Contact",
      blocks: [{ p: "Questions or feedback: [hello@tokup.dev](mailto:hello@tokup.dev)." }],
    },
  ] as DocSection[],
};

const fr: typeof en = {
  title: "Bien démarrer avec Tokup",
  intro: "Tout ce qu'il faut pour connecter Claude Code, lire vos diagnostics et garder la dépense dans le budget.",
  tocLabel: "Sur cette page",
  homeLabel: "Accueil Tokup",
  copy: "Copier",
  copied: "Copié",
  sections: [
    {
      id: "what",
      title: "Ce que fait Tokup",
      blocks: [
        { p: "Tokup montre où partent vos tokens et dollars Claude Code (ou ceux de votre équipe) — par développeur, projet, session et modèle. Il détecte les usages coûteux, estime ce que leur correction fait économiser et prévoit la dépense de fin de mois face à vos budgets." },
        { p: "Il lit l'export OpenTelemetry intégré à Claude Code et Codex CLI : nombre de tokens et coût par requête. Jamais vos prompts ni votre code." },
      ],
    },
    {
      id: "account",
      title: "Créer un compte",
      blocks: [
        { p: "Allez sur [Créer un compte](/sign-up) et saisissez votre e-mail : nous envoyons un lien de connexion, sans mot de passe. Vous pouvez aussi continuer avec Google. Chaque compte a son propre espace de travail." },
      ],
    },
    {
      id: "connect",
      title: "Connecter Claude Code",
      blocks: [
        { h3: "1. Créer un token d'ingestion" },
        { p: "Dans l'application, ouvrez Paramètres et créez un token d'ingestion, nommé d'après la machine ou l'outil concerné (par exemple « MacBook – Claude Code »). Traitez-le comme un mot de passe : il n'est affiché qu'une fois, copiez-le tout de suite. Utilisez un token par machine ou par outil. Créer un token ne déconnecte jamais les autres, et en révoquer un n'arrête que ce qui l'utilise. Si vous perdez un token, créez-en un nouveau et révoquez l'ancien." },
        { h3: "2. Ajouter le bloc env" },
        { p: "Ajoutez ceci au fichier `~/.claude/settings.json` de chaque développeur (à fusionner dans un bloc `\"env\"` existant le cas échéant), en remplaçant le texte provisoire par votre token. Paramètres affiche le même bloc avec votre token déjà rempli." },
        { code: SETUP_SNIPPET },
        { p: "Déploiement pour toute l'équipe ? Placez le même bloc `\"env\"` dans les paramètres gérés (managed settings) de Claude Code pour que chaque machine le reçoive automatiquement." },
        { h3: "3. Identifier les projets (facultatif)" },
        { p: "Remplacez `tokup.project=my-project` dans `OTEL_RESOURCE_ATTRIBUTES` par le nom de votre projet pour répartir la dépense par projet. Sans cela, l'usage apparaît comme non identifié." },
        { h3: "4. Lancer une nouvelle session" },
        { p: "Lancez une nouvelle session Claude Code. L'usage apparaît dans la vue d'ensemble quelques secondes après la requête suivante." },
        { note: { lead: "Claude Code était-il déjà ouvert quand vous avez fait ce changement ?", body: "Les sessions ouvertes gardent les anciens paramètres : lancez-en une nouvelle. Dans un terminal, tapez `/exit` puis lancez `claude --continue` pour reprendre la même conversation." } },
      ],
    },
    {
      id: "codex",
      title: "Connecter Codex CLI",
      blocks: [
        { p: "Utilisez le token créé pour cette machine, ou créez-en un séparé pour Codex dans Paramètres. Ajoutez ceci à `~/.codex/config.toml`, en remplaçant toute section `[otel]` existante :" },
        { code: CODEX_SNIPPET },
        { note: { lead: "Codex était-il déjà ouvert quand vous avez modifié cette configuration ?", body: "Redémarrez-le d'abord. Dans un terminal, lancez `codex app-server daemon restart` (cela met fin à toute session Codex en cours). Si vous utilisez l'application Codex, quittez-la complètement puis rouvrez-la. Codex garde un processus en arrière-plan qui ne lit `config.toml` qu'à son démarrage." } },
        { p: "Lancez une nouvelle session Codex ; l'usage apparaît en quelques secondes. Cela couvre les sessions interactives, `codex exec` et l'application Codex. Les sessions apparaissent sans projet, car Codex ne permet pas encore d'en identifier." },
        { p: "Codex inclut toujours dans son export les commandes qu'il exécute (et, pour son outil JavaScript, le code), sans réglage pour le désactiver. Tokup supprime ces champs dès qu'une requête arrive, pendant sa lecture : ils ne sont jamais stockés, journalisés ni transmis. `max_bytes = 0` empêche Codex d'envoyer la sortie des commandes." },
        { p: "Codex ne fournit pas de coût : Tokup chiffre son usage à partir des prix API publiés par OpenAI. Avec un forfait ChatGPT, c'est un équivalent API, pas ce qui vous est facturé." },
      ],
    },
    {
      id: "data",
      title: "Données envoyées et conservées",
      blocks: [
        { p: "Tokup ne lit que les événements de log par requête (l'export des métriques de Claude Code reste désactivé). Pour chaque requête, il conserve :" },
        {
          ul: [
            "L'adresse e-mail du développeur, ou un identifiant anonyme si aucun e-mail n'est envoyé",
            "L'identifiant de session, l'outil (Claude Code ou Codex), le nom du projet et le type de terminal",
            "Le modèle, le nombre de tokens (entrée, sortie, lectures et écritures de cache), le coût et la durée",
            "Le nom des outils utilisés, avec succès ou échec",
          ],
        },
        { p: "Tokup ne conserve ni prompts, ni code, ni commandes, ni contenu de fichiers, ni réponses du modèle. Tout autre champ est supprimé à la réception, avant tout stockage ou journalisation, y compris les commandes que Codex envoie toujours. Les tokens d'ingestion ne sont conservés que sous forme de hachage. Détails dans la [Politique de confidentialité](/privacy)." },
        { p: "Tokup peut aussi combiner les métadonnées d'usage de nombreux comptes, après suppression de tout identifiant d'espace de travail, de développeur, de projet et de session, pour améliorer ses règles et ses modèles et publier des benchmarks agrégés. Pour en exclure votre espace de travail, cochez « Exclure l'usage de cet espace de travail » dans Paramètres." },
      ],
    },
    {
      id: "diagnostics",
      title: "Diagnostics",
      blocks: [
        { p: "Tokup applique cinq règles à votre usage récent, séparément pour Claude Code et Codex, à l'ouverture du tableau de bord (si la dernière analyse date de plus d'une heure) et une fois par jour :" },
        {
          ul: [
            "Session restée ouverte — une longue session laissée inactive puis reprise, qui pèse lourd dans la dépense hebdomadaire de son développeur. Une session reprise renvoie tout son contexte.",
            "Gros contexte renvoyé sans mise en cache — une session qui envoie à répétition un long prompt non servi par le cache.",
            "Pic de coût du cache — un jour dont le coût atteint plusieurs fois celui d'un jour normal, surtout à cause des lectures et écritures de cache.",
            "Routage de modèle — des sessions haut de gamme qu'un modèle moins cher du même outil pourrait traiter. Deux états, toujours indiqués. **Recommandation générale** : des sessions haut de gamme courtes, avec peu de sortie, qui se répètent dans un projet, chiffrées sur un modèle moins cher à partir des prix publiés ; pas encore prouvée sur vos données. **Prouvé** : vos 28 derniers jours montrent que vous faites déjà des sessions de même taille sur un modèle moins cher, avec un taux de réussite des outils comparable, et des sessions haut de gamme dans les 14 derniers jours. Un constat passe de lui-même de général à prouvé à mesure que votre usage s'accumule ; si vous l'aviez ignoré comme recommandation générale, il revient une fois quand il est prouvé. Claude Code et Codex ne sont jamais comparés entre eux.",
            "Session anormalement coûteuse — la session la plus chère de la semaine qu'aucune autre règle n'explique, très au-dessus d'une session typique. Pas d'estimation d'économies, faute de cause identifiée.",
          ],
        },
        { p: "Les seuils de ces règles sont provisoires. Tokup les adapte aussi à vous : une règle dont vous ignorez sans cesse les constats (sans jamais en appliquer) attend des économies plus importantes avant de se manifester à nouveau." },
        { h3: "Appliquer ou recommander" },
        { p: "La plupart des constats sont des recommandations : Tokup explique le correctif et vous l'appliquez, ou vous ignorez le constat. Le routage de modèle peut aussi être appliqué, dans les deux états : Tokup montre le changement exact. Pour Claude Code, une ligne `\"model\"` dans le `.claude/settings.json` du projet, ou dans `~/.claude/settings.json` pour l'usage non identifié. Pour Codex, une ligne `model = \"…\"` en haut de `~/.codex/config.toml`, qui définit votre modèle par défaut pour toutes les sessions Codex. Vérifiez d'abord l'indication : une recommandation générale n'est pas encore prouvée sur votre usage." },
        { p: "Faites le changement, puis cliquez sur « J'ai fait ce changement ». Tokup surveille l'usage entrant et marque le correctif comme vérifié dès qu'il voit le modèle suggéré utilisé. Les économies des correctifs vérifiés sont affichées comme des estimations. Annuler marque un correctif comme annulé — pensez aussi à retirer la ligne de vos paramètres." },
      ],
    },
    {
      id: "budgets",
      title: "Budgets et prévisions",
      blocks: [
        { p: "Un budget est un plafond mensuel en dollars ou en tokens, appliqué à tout l'espace de travail, à un projet ou à un développeur. Vous pouvez aussi fixer un plafond par session (facultatif, en USD) qui signale toute session Claude Code qui coûte plus." },
        { p: "Chaque budget a une prévision de fin de mois sur deux lignes :" },
        {
          ul: [
            "En l'état : la dépense du mois à ce jour, plus le rythme quotidien des 7 derniers jours multiplié par les jours restants.",
            "Si corrigé : la prévision en l'état moins les économies hebdomadaires estimées des constats ouverts dans le périmètre du budget (budgets en dollars uniquement).",
          ],
        },
        { p: "Un budget est dans les clous, à risque (la prévision dépasse le plafond) ou dépassé. Tokup envoie un e-mail aux administrateurs de l'espace de travail quand la dépense franchit le seuil d'alerte d'un budget ou que la prévision dépasse le budget." },
      ],
    },
    {
      id: "billing",
      title: "Offres et facturation",
      blocks: [
        { p: "L'offre gratuite comprend le tableau de bord, l'usage, les budgets, les prévisions et les règles de diagnostic générales. **Individuel** (15 $/mois, ou 144 $/an) ajoute le routage de modèle : des constats qui déplacent le travail vers un modèle moins cher, appris de votre propre usage, avec application en un clic." },
        { p: "Abonnez-vous depuis Paramètres → Offre et facturation. Le paiement se fait sur la page sécurisée de Stripe ; Tokup ne voit jamais votre carte. Gérer la facturation ouvre le portail Stripe, où vous pouvez mettre à jour votre carte, voir vos factures, passer du mensuel à l'annuel ou résilier. Une résiliation conserve votre offre jusqu'à la fin de la période payée." },
        { p: "Si un paiement de renouvellement échoue, Stripe réessaie dans les jours suivants et votre offre reste active, avec une bannière dans Tokup. S'il échoue encore, l'espace de travail repasse à l'offre gratuite ; vos données sont conservées." },
      ],
    },
    {
      id: "account-data",
      title: "Compte et données",
      blocks: [
        { p: "Dans Paramètres, vous pouvez télécharger vos données au format JSON ou supprimer votre compte. La suppression est définitive : elle efface votre compte, votre espace de travail, toutes les données d'usage, diagnostics, budgets et correctifs appliqués, ainsi que votre token d'ingestion — Claude Code n'envoie plus d'usage à Tokup." },
        { p: "Voir la [Politique de confidentialité](/privacy), les [Conditions d'utilisation](/terms) et l'[Accord de traitement des données](/dpa)." },
      ],
    },
    {
      id: "contact",
      title: "Contact",
      blocks: [{ p: "Questions ou retours : [hello@tokup.dev](mailto:hello@tokup.dev)." }],
    },
  ],
};

export const docs = { en, fr };
export type DocsCopy = typeof en;
