export interface HelpText {
  title: string;
  why: string;
  how: string[];
  settings?: [name: string, what: string][];
  watch: string[];
}

export const HELP = {
  table: {
    title: "Comment marche la table",
    why: "Une console additionne plusieurs sources en un seul son. Chaque voie prépare sa source, puis l'envoie vers le Main LR (ce que le public entend).",
    how: [
      "Le signal traverse la voie dans cet ordre : Trim → Délai → HPF → LPF → Gate → Transients → EQ → EQ dynamique → Compresseur → Multibande → Saturation → Trémolo → Ducker → GEQ → Limiteur → fader → pan → groupe ou Main LR.",
      "Règle d'abord le Trim, puis nettoie (HPF, gate), corrige (EQ), contrôle la dynamique (compresseur), et équilibre enfin avec les faders.",
      "Sel ouvre le traitement d'une voie, d'un groupe, du Main ou d'un effet sous la table. Un onglet marqué d'un point est allumé (IN).",
      "Double-clic sur un bouton ou un fader pour le remettre à sa valeur de départ.",
    ],
    settings: [
      ["Mes pistes (WAV)", "64 au plus, gardées dans ce navigateur avec leurs réglages jusqu'à ce que tu les supprimes. Cambridge-MT : versions « Edited Excerpt », pour l'entraînement, pas d'usage commercial."],
      ["Barre de lecture", "clique ou glisse pour aller à un instant précis, ou tape une durée (1:12) puis Entrée. Toutes les pistes y vont ensemble."],
      ["Lecture piste par piste", "en bas de page, chaque piste a son onde et sa durée. Une piste déplacée seule est « décalée » ; Recaler la remet avec les autres."],
      ["Courbe d'EQ", "fréquences en bas, dB à gauche, son de la piste en gris pendant la lecture, pointillés pour la courbe avant ton dernier geste."],
      ["Mute", "coupe la voie dans le mix."],
      ["Solo", "coupe toutes les autres voies dans le Main : le public l'entend aussi."],
      ["PAFL", "te fait écouter une voie sans rien changer au Main. PFL : avant le fader. AFL : après le fader et le pan."],
      ["Pan", "place la voie entre la gauche et la droite."],
    ],
    watch: [
      "L'ordre compte : le gate et le compresseur réagissent à ce que les modules avant eux leur donnent. Booster le grave à l'EQ fait travailler davantage le compresseur.",
      "Juge un réglage à volume égal (bouton IN) : ce qui est plus fort paraît toujours meilleur.",
      "Vider les données du navigateur efface aussi tes pistes. Garde toujours tes fichiers d'origine.",
    ],
  },
  gain: {
    title: "Gain (Trim) et polarité",
    why: "Le Trim fixe le niveau qui entre dans la voie. Tous les traitements suivants partent de ce niveau : s'il est faux, les seuils du gate et du compresseur le sont aussi.",
    how: [
      "Lance la lecture et regarde le meter In.",
      "Tourne le Trim jusqu'à ce que les crêtes tombent entre −18 et −6 dBFS.",
      "Ajuste ensuite le volume dans le mix avec le fader, pas avec le Trim.",
    ],
    settings: [
      ["Trim", "de −24 à +24 dB, avant tout traitement."],
      ["Ø (polarité)", "retourne le signal. Utile quand deux micros sur la même source (dessus et dessous de caisse claire) s'annulent : garde la position qui donne le plus de grave."],
    ],
    watch: [
      "Trop fort : la saturation est immédiate et ne se rattrape pas plus loin.",
      "Trop faible : tu remontes ensuite le souffle avec le signal.",
      "La polarité ne s'entend que quand les deux micros jouent ensemble : écouter une voie seule ne montre rien.",
    ],
  },
  hpf: {
    title: "HPF (coupe-bas)",
    why: "Il retire le grave inutile : bruits de scène, plosives, repisse du kick. Ce grave ne s'entend pas comme une note mais il brouille le mix et fait travailler le compresseur pour rien.",
    how: [
      "Allume IN, puis monte la fréquence jusqu'à ce que la source commence à maigrir.",
      "Redescends un peu.",
      "Repères : voix 80–120 Hz, guitare 80–150 Hz, overheads 200–400 Hz. Kick et basse : souvent pas de HPF, ou 30–40 Hz.",
    ],
    settings: [["Freq", "tout ce qui est en dessous baisse, à raison de 12 dB par octave."]],
    watch: [
      "Trop haut : la voix perd son corps, le son devient fin.",
      "La coupure est progressive : un HPF à 100 Hz baisse déjà un peu à 120 Hz.",
    ],
  },
  gate: {
    title: "Gate (porte de bruit)",
    why: "Il ferme la voie quand la source ne joue pas, pour couper la repisse et le bruit entre deux coups. Surtout sur la batterie.",
    how: [
      "Mets le seuil juste sous le niveau des coups que tu veux garder, au-dessus de la repisse.",
      "Attaque courte pour ne pas manger le début du coup.",
      "Règle Hold et Release pour laisser sonner la queue sans qu'elle soit coupée net.",
    ],
    settings: [
      ["Thresh", "le niveau qui ouvre la porte."],
      ["Range", "de combien le son baisse une fois fermé. 80 dB : silence. 10–20 dB : plus naturel."],
      ["Attack", "temps d'ouverture."],
      ["Hold", "temps pendant lequel la porte reste ouverte après le dernier dépassement."],
      ["Release", "temps de fermeture."],
      ["Key HPF / LPF", "filtrent ce que le gate écoute (sidechain), pas le son. Sur un tom, coupe le grave de l'écoute pour que le kick ne l'ouvre plus."],
    ],
    watch: [
      "Seuil trop haut : les coups faibles (ghost notes) disparaissent.",
      "Release trop court : le gate claque et la queue est tronquée.",
      "Sur une voix ou un instrument doux, un gate coupe souvent des débuts de phrase : préfère ne pas en mettre.",
    ],
  },
  eq: {
    title: "EQ paramétrique",
    why: "Il dose les zones de fréquences : retirer ce qui gêne (boue, résonance, agressivité) et faire ressortir ce qui caractérise la source.",
    how: [
      "Pour trouver un problème : monte fort une bande étroite, promène la fréquence jusqu'à ce que le défaut saute aux oreilles, puis creuse à cet endroit.",
      "Creuse avant de booster.",
      "Repères : 40–100 Hz poids, 200–500 Hz boue et carton, 1–4 kHz présence et dureté, 6–10 kHz brillance et sifflantes.",
    ],
    settings: [
      ["Courbe", "glisse un point (gauche/droite : fréquence, haut/bas : gain). Le spectre en fond est celui après l'EQ."],
      ["LF / HF", "en plateau (shelf) : tout le grave ou tout l'aigu à partir de la fréquence."],
      ["LM / HM", "en cloche, autour de la fréquence."],
      ["Gain", "monte ou baisse la zone, jusqu'à 18 dB."],
      ["Q", "largeur de la cloche : élevé = étroit (chirurgical), bas = large (musical)."],
    ],
    watch: [
      "Un boost ajoute du niveau : surveille la saturation et compense au fader.",
      "Une voie belle toute seule peut masquer les autres : décide dans le mix complet.",
      "Deux sources qui occupent la même zone se masquent : creuse l'une pour laisser passer l'autre.",
    ],
  },
  deq: {
    title: "EQ dynamique",
    why: "Un EQ qui ne coupe que quand sa zone devient trop forte : une voix qui devient cartonnée quand elle pousse, des sifflantes de temps en temps. Le reste du temps, le son n'est pas touché.",
    how: [
      "Choisis la fréquence du défaut et une largeur (Q).",
      "Baisse le seuil jusqu'à ce que la réduction (GR) bouge seulement quand le défaut apparaît.",
      "Limite la coupe avec Range.",
    ],
    settings: [
      ["Freq / Q", "la zone surveillée et coupée."],
      ["Thresh", "le niveau de cette zone à partir duquel la coupe commence."],
      ["Range", "la coupe maximale."],
      ["On", "active ou coupe chaque bande."],
    ],
    watch: [
      "Si la GR ne revient jamais à 0, c'est un EQ fixe déguisé : remonte le seuil.",
      "Sur des sifflantes, trop de coupe donne un zézaiement.",
    ],
  },
  comp: {
    title: "Compresseur",
    why: "Il réduit l'écart entre les passages forts et faibles : au-dessus du seuil, le niveau monte moins vite. La source reste en place dans le mix et peut gagner en densité ou en punch.",
    how: [
      "Choisis d'abord le ratio (2:1 à 4:1 pour commencer).",
      "Baisse le seuil jusqu'à voir 3 à 6 dB de réduction (GR) sur les passages forts.",
      "Règle l'attaque et le relâchement à l'oreille.",
      "Remonte avec Gain pour retrouver le volume d'avant, puis compare avec IN.",
    ],
    settings: [
      ["Piloté par", "le compresseur écoute une autre voie : la basse baisse à chaque coup de kick."],
      ["Thresh", "niveau à partir duquel il agit."],
      ["Ratio", "4:1 : quand l'entrée dépasse le seuil de 4 dB, la sortie ne le dépasse que de 1 dB."],
      ["Attack", "rapide : attrape le transitoire (son plus doux). Lente : le laisse passer (plus de punch)."],
      ["Release", "temps pour relâcher la réduction. Trop court : distorsion et pompage. Trop long : le son reste écrasé."],
      ["Knee", "0 : bascule nette au seuil. Plus haut : entrée progressive."],
      ["Peak / RMS", "réagit aux crêtes, ou au niveau moyen (plus proche de l'oreille)."],
      ["Gain", "rattrape le niveau perdu."],
      ["Mix", "sous 100 %, mélange le son compressé au son d'origine (compression parallèle) : on garde les attaques et on remonte les détails."],
      ["Modèles", "16T : simple et punchy. OptTronik : doux, pour voix et basse (Peak red. et Compress / Limit). Bus : par crans, pour souder un groupe ou le Main."],
    ],
    watch: [
      "Il remonte aussi la repisse et le souffle quand tu compenses avec Gain.",
      "En façade, beaucoup de compression sur les voix rapproche du larsen.",
      "Si tu entends le compresseur sans l'avoir voulu, réduis le ratio ou la GR.",
    ],
  },
  geq: {
    title: "GEQ 31 bandes",
    why: "31 bandes fixes, tous les tiers d'octave. En sonorisation il sert surtout à accorder les enceintes à la salle et à calmer les fréquences qui partent en larsen, sur le Main ou les retours.",
    how: [
      "Baisse uniquement la bande qui pose problème, de 3 à 6 dB.",
      "Pour un larsen, coupe la bande de la fréquence qui siffle, puis arrête-toi.",
    ],
    settings: [
      ["Faders", "±12 dB par fréquence."],
      ["Flat", "remet tout à 0."],
    ],
    watch: [
      "Beaucoup de bandes coupées : le son se vide. Vérifie plutôt le placement des micros et des enceintes.",
      "Pour corriger le timbre d'un instrument, utilise l'EQ paramétrique de sa voie.",
    ],
  },
  limiter: {
    title: "Limiteur",
    why: "Un garde-fou : le signal ne dépasse pas le plafond. Il protège les enceintes, les oreilles et évite la saturation, surtout sur le Main.",
    how: [
      "Mets le plafond vers −3 à −1 dBFS.",
      "Il ne devrait agir que sur les pics : si la GR bouge tout le temps, baisse le niveau avant lui.",
    ],
    settings: [
      ["Plafond", "niveau maximal en sortie de ce module."],
      ["Release", "temps pour relâcher après un pic. Trop court, le grave distord."],
    ],
    watch: [
      "Il ne sert pas à rendre plus fort : poussé, il écrase les attaques.",
      "Le fader vient après : le remonter au-dessus de 0 dB peut saturer malgré le limiteur.",
    ],
  },
  sends: {
    title: "Envois vers les effets (FX)",
    why: "Chaque voie envoie une copie vers un effet partagé. Toutes les voies peuvent ainsi vivre dans la même reverb, avec des dosages différents, pendant que le son direct reste sur la voie.",
    how: [
      "Monte l'envoi de la voie vers l'effet voulu.",
      "Règle l'effet lui-même avec Sel sur son retour, et son volume avec le fader du retour.",
    ],
    settings: [["FX 1 à 4", "quantité envoyée à chaque effet. −∞ : rien."]],
    watch: [
      "Envoi après fader : si tu baisses la voie, sa reverb baisse aussi. Un DCA agit donc aussi sur elle.",
      "Baisser le fader d'un groupe ne baisse pas la reverb de ses voies, qui part de chaque voie.",
      "Trop d'effet éloigne la source et brouille le texte.",
    ],
  },
  reverb: {
    title: "Reverb",
    why: "Elle imite les réflexions d'une pièce : elle donne de la profondeur et lie des sources enregistrées séparément.",
    how: [
      "Choisis le type, puis une durée qui laisse respirer le tempo : courte si le morceau est rapide ou dense.",
      "Monte le retour jusqu'à l'entendre, puis baisse un peu.",
    ],
    settings: [
      ["Hall", "grande salle, queue longue : profondeur pour les voix et les nappes."],
      ["Plate", "dense et brillante : caisse claire et voix."],
      ["Room", "petite pièce : rapproche sans noyer."],
      ["Gated", "coupée net : la caisse claire des années 80."],
      ["Decay", "durée de la queue. En Gated, le bouton Gate donne le moment de la coupure nette."],
      ["Pre-delay", "silence avant la reverb : la voix reste devant et intelligible."],
      ["Coupe-haut", "assombrit la queue, comme une salle meublée."],
    ],
    watch: [
      "La reverb sur le grave (kick, basse) brouille tout : n'en envoie pas, ou très peu.",
      "Une grande salle par-dessus la salle réelle du concert rend le son confus.",
    ],
  },
  delay: {
    title: "Delay (écho)",
    why: "Il répète le son après un temps réglable : il élargit une voix ou un solo en laissant plus de place qu'une reverb.",
    how: [
      "Cale le temps sur le tempo (boutons de note sur les pistes de démo) : 60 000 ÷ BPM donne la durée d'une noire en ms.",
      "Choisis le nombre de répétitions avec Feedback.",
    ],
    settings: [
      ["Tap tempo", "tape au moins deux fois au rythme du morceau."],
      ["Delay", "écho au centre, chaque répétition plus sombre."],
      ["Ping-pong", "écho qui rebondit de gauche à droite."],
      ["Temps", "écart entre deux répétitions."],
      ["Feedback", "part renvoyée dans le delay : plus haut, plus de répétitions."],
      ["Coupe-haut", "chaque répétition devient plus sombre et gêne moins."],
    ],
    watch: [
      "Feedback près de 95 % : les répétitions s'accumulent et envahissent le mix.",
      "Un temps hors tempo donne une impression de retard brouillon.",
    ],
  },
  mod: {
    title: "Chorus et flanger",
    why: "Une copie très courte dont le retard varie en permanence. Le chorus épaissit et élargit ; le flanger crée un balayage marqué.",
    how: ["Commence avec une vitesse lente et une profondeur moyenne.", "Dose avec l'envoi et le fader du retour."],
    settings: [
      ["Phaser", "quatre filtres balayés : un tourbillon plus doux que le flanger."],
      ["Chorus", "deux copies légèrement désaccordées, une par côté."],
      ["Flanger", "copie très courte avec réinjection : effet de « réacteur »."],
      ["Vitesse", "rythme du balayage."],
      ["Depth", "ampleur de la variation."],
      ["Feedback (flanger)", "accentue l'effet « réacteur »."],
    ],
    watch: [
      "Trop de profondeur : la justesse paraît fausse.",
      "En mono, l'effet perd de sa largeur et peut creuser le son.",
    ],
  },
  sub: {
    title: "Sub Harmonics",
    why: "Il fabrique une note une octave plus bas que le grave qu'on lui envoie. Une grosse caisse ou une basse maigre gagne du poids sans toucher à la voie.",
    how: ["Envoie seulement le kick ou la basse vers cet effet.", "Monte le retour doucement, en écoutant sur une enceinte qui descend bas."],
    settings: [["Niveau", "quantité de grave ajoutée."]],
    watch: [
      "Sur des petites enceintes ou un téléphone, tu ne l'entendras presque pas, mais il consomme quand même de la marge.",
      "Sur une voix ou un instrument à accords, la note fabriquée devient fausse.",
    ],
  },
  group: {
    title: "Groupe",
    why: "Un vrai bus audio : les voies qu'on y route sont additionnées, puis passent ensemble par son traitement et son fader avant le Main. Exemple : toute la batterie.",
    how: [
      "Dans la liste de routage d'une voie, choisis Grp 1 ou Grp 2.",
      "Sel sur le groupe pour le traiter (compresseur de bus, EQ), puis règle son fader.",
    ],
    watch: [
      "Un compresseur de groupe réagit à la somme : un kick fort fait baisser aussi la caisse claire.",
      "Les envois FX partent de chaque voie : baisser le groupe ne baisse pas leur reverb.",
    ],
  },
  dca: {
    title: "DCA",
    why: "Une télécommande de faders : aucun son ne le traverse. Il monte ou baisse ensemble les voies qui lui sont assignées, sans changer leur équilibre.",
    how: ["Assigne une voie avec ses boutons 1 à 4.", "Bouge le fader du DCA, ou coupe tout avec son Mute."],
    watch: [
      "Pas de traitement possible sur un DCA : pour compresser ensemble, il faut un groupe.",
      "Le fader d'une voie ne bouge pas quand le DCA agit : pense à regarder le DCA quand une voie semble faible.",
    ],
  },
  lpf: {
    title: "LPF (coupe-haut)",
    why: "Il retire l'aigu inutile : repisse de cymbales, souffle, bruit d'ampli. La source se place plus loin dans le mix.",
    how: ["Allume IN, puis descends la fréquence jusqu'à entendre la source s'assombrir.", "Remonte un peu."],
    settings: [["Freq", "tout ce qui est au-dessus baisse, à raison de 12 dB par octave."]],
    watch: ["Trop bas : le son devient sourd et les consonnes disparaissent."],
  },
  delayLine: {
    title: "Délai de voie",
    why: "Il retarde une voie pour aligner deux micros qui captent la même source à des distances différentes.",
    how: [
      "Mesure la distance entre les deux micros.",
      "Retarde le micro le plus proche de la source : environ 2,9 ms par mètre.",
      "Ajuste à l'oreille : le bon réglage donne le plus de grave et d'attaque.",
    ],
    settings: [["Délai", "de 0 à 100 ms."]],
    watch: ["Quelques millisecondes changent le timbre quand les deux micros jouent ensemble.", "Au-delà de 30 ms, on entend un écho."],
  },
  trans: {
    title: "Transient shaper",
    why: "Il agit sur l'attaque et sur la queue d'un son sans régler de seuil : plus de claque sur un kick, moins de résonance sur une caisse claire.",
    how: ["Monte Attaque pour plus d'impact, baisse-la pour adoucir.", "Baisse Sustain pour assécher, monte-le pour allonger."],
    settings: [
      ["Attaque", "renforce ou atténue le début du coup."],
      ["Sustain", "renforce ou atténue ce qui suit."],
    ],
    watch: ["Une attaque très poussée crée des pics qui peuvent saturer.", "Monter le sustain remonte aussi la repisse et le bruit de salle."],
  },
  multi: {
    title: "Compresseur multibande",
    why: "Trois compresseurs, un pour le grave, un pour le médium, un pour l'aigu (quatre avec un réglage Multi Band Comp 4). Un grave qui déborde est contenu sans écraser le reste.",
    how: ["Place les deux coupures.", "Baisse le seuil de la seule bande qui pose problème, jusqu'à 3 à 4 dB de réduction.", "Compense avec le gain de cette bande."],
    settings: [
      ["Coupure 1 / 2", "frontières grave-médium et médium-aigu."],
      ["Seuil", "niveau à partir duquel la bande est comprimée."],
      ["Ratio", "commun aux trois bandes."],
      ["Gain", "rattrape le niveau de chaque bande."],
    ],
    watch: ["Trois bandes très comprimées : le son devient plat.", "Les gains par bande changent le timbre comme un EQ."],
  },
  sat: {
    title: "Saturation",
    why: "Elle ajoute des harmoniques comme un préampli ou une bande poussés : plus de présence et de densité, une basse audible sur de petites enceintes.",
    how: ["Monte Drive jusqu'à entendre le grain, puis redescends.", "Règle Sortie pour comparer à volume égal avec IN."],
    settings: [
      ["Drive", "quantité de distorsion."],
      ["Sortie", "niveau après saturation."],
    ],
    watch: ["Sur un mix complet, elle brouille vite.", "Les harmoniques ajoutées remplissent l'aigu : attention à la dureté."],
  },
  trem: {
    title: "Trémolo",
    why: "Le volume monte et descend à vitesse régulière : mouvement sur une guitare ou un clavier.",
    how: ["Cale la vitesse sur le morceau.", "Dose la profondeur."],
    settings: [
      ["Vitesse", "nombre de battements par seconde."],
      ["Depth", "de combien le volume descend."],
    ],
    watch: ["Une profondeur forte sur la voix principale fait perdre le texte."],
  },
  duck: {
    title: "Ducker",
    why: "Il baisse cette voie quand une autre parle : la musique s'efface sous une annonce, puis revient.",
    how: ["Choisis la voie qui commande (Piloté par).", "Baisse le seuil jusqu'à ce qu'elle déclenche.", "Règle la baisse, puis le temps de retour."],
    settings: [
      ["Seuil", "niveau de l'autre voie qui déclenche."],
      ["Baisse", "de combien cette voie descend."],
      ["Attack / Release", "vitesse de la descente et du retour."],
    ],
    watch: ["Release trop court : le son pompe entre les mots."],
  },
  aux: {
    title: "Mixes de retours (Aux)",
    why: "Chaque musicien veut entendre autre chose que le public. Un retour est un mix séparé, envoyé à ses enceintes de scène ou à son casque.",
    how: [
      "Sur une voie, onglet Envois, monte le niveau vers le retour voulu.",
      "Écoute le retour avec PAFL sur sa tranche.",
      "Traite le retour avec Sel : EQ et GEQ contre le larsen, limiteur pour protéger les oreilles.",
    ],
    settings: [
      ["Pre", "l'envoi ignore le fader de façade : le musicien ne subit pas tes mouvements. C'est le réglage normal."],
      ["Post", "l'envoi suit le fader."],
    ],
    watch: ["Mute coupe la voie dans tous les retours.", "Trop de niveau sur scène provoque le larsen et brouille la façade."],
  },
  muteGroups: {
    title: "Groupes de mute",
    why: "Couper d'un geste plusieurs voies : toute la batterie, les micros entre deux morceaux, les chœurs d'un coup.",
    how: ["Sur chaque voie, onglet Groupes de mute, choisis M1 à M4.", "Appuie sur le bouton M en haut de la table."],
    watch: ["Une voie peut appartenir à plusieurs groupes : elle reste coupée tant que l'un d'eux est actif."],
  },
  loudness: {
    title: "Niveau final (LUFS)",
    why: "Les plateformes et les diffuseurs mesurent le volume perçu en LUFS, pas la crête. Un morceau trop fort y est baissé, un morceau trop faible paraît mou à côté des autres.",
    how: [
      "Choisis la cible : −14 LUFS pour le streaming, −23 LUFS pour la radio et la télé (norme EBU R128).",
      "Compare avant et après au même endroit : seul le volume doit changer.",
      "Le gain s'arrête quand la crête atteint −1 dB, pour ne pas saturer.",
    ],
    watch: [
      "Un mix compressé atteint la cible avec moins de gain ; un mix très dynamique bute sur le plafond de −1 dB.",
      "Ce gain ne limite rien : pour gagner du volume sans saturer, utilise le limiteur du Main dans la table.",
      "La mesure suit la norme ITU-R BS.1770. Sur un extrait court, elle varie un peu selon l'endroit coupé.",
    ],
  },
  scenes: {
    title: "Scènes",
    why: "Une photo de tous les réglages, à rappeler d'un geste : une par morceau ou par groupe.",
    how: ["Appuie sur Enregistrer, puis sur un numéro.", "Appuie sur ce numéro pour rappeler la scène."],
    watch: [
      "Un rappel remplace tous les réglages en cours.",
      "Une scène ne se rappelle qu'avec les mêmes pistes. Elle reste dans ce navigateur, sans le son.",
    ],
  },
} satisfies Record<string, HelpText>;

export type HelpTopic = keyof typeof HELP;
