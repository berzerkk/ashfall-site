// Ashfall — version mixte : bandeau, navigation et pied de la version 2 ; tout le reste (vidéo d'accueil, classes…) de la version 1.
(function () {
  "use strict";

  // Les cuts du montage d'en-tête (media/montage.mp4, 4 s chacun, dans cet ordre : voir couper-videos.sh)
  var CUT = 4;
  var CUTS = [
    "Trône du Volcan — horde de feu", "La Lisière", "Glacier des Chaînes — trou noir", "Marais de Brumevase — l'orage",
    "Faille glitchée — le Galion", "Marais de Brumevase — Tourbillon", "Le Castel — la Comtesse", "Expédition spatiale",
    "Trône du Volcan", "Le Castel — la salle du trône", "Classifié — Celui qui compte", "Le Castel — la salle du banquet",
    "Classifié — la brèche du Témoin", "Classifié — le Témoin"
  ];

  // Classes : nom, rôle, description, passif et icône repris du jeu par outils/wiki/preparer.mjs (ne pas modifier ici) ;
  // chaque classe a son extrait de gameplay (clip) et son lieu (where), écrits à la main
  var CLASSES = [
    {
      "id": "warrior",
      "name": "Gardien de Braise",
      "role": "Mêlée · Robuste",
      "desc": "Frappez, encaissez, enragez. Chaque attaque nourrit votre Rage : au corps à corps, plus rien ne vous arrête.",
      "passive": [
        "Rage",
        "Chaque coup porté génère 4 points de Rage (max 100). Chaque point de Rage donne +0,3 % de dégâts. La Rage diminue hors combat."
      ],
      "clip": "lisiere_travelling",
      "where": "La Lisière",
      "icon": "media/wiki/gen/class/warrior-f196feb537/warrior-f196feb537_128.png"
    },
    {
      "id": "mage",
      "name": "Arcaniste",
      "role": "Sorts · Élémentaire",
      "desc": "Chaque sort charge le suivant. Accumulez les charges arcaniques et rayez le champ de bataille sans jamais vous approcher.",
      "passive": [
        "Charges arcaniques",
        "Lancer un sort donne une charge arcanique (max 5) : +5 % de dégâts des sorts et +3 % de vitesse d'incantation par charge. Perdues après 4 s sans lancer de sort."
      ],
      "clip": "castel_face",
      "where": "Le Castel",
      "icon": "media/wiki/gen/class/mage-d6c42bd20e/mage-d6c42bd20e_128.png"
    },
    {
      "id": "ranger",
      "name": "Rôdeur",
      "role": "Projectiles · Mobilité",
      "desc": "Marquez votre proie, criblez-la de flèches critiques et soyez déjà loin quand elle tombe.",
      "passive": [
        "Marque du chasseur",
        "Toucher un ennemi rare ou un boss le marque. Les ennemis marqués subissent +15 % de dégâts."
      ],
      "clip": "duel_comtesse",
      "where": "Le Castel — la Comtesse",
      "icon": "media/wiki/gen/class/ranger-548865546d/ranger-548865546d_128.png"
    },
    {
      "id": "summoner",
      "name": "Invocateur",
      "role": "Serviteurs · Invocation",
      "desc": "Pourquoi se battre seul ? Levez une armée de serviteurs et regardez-la submerger l'ennemi.",
      "passive": [
        "Phylactère",
        "Vos serviteurs gagnent +15 % de vie. 20 % des dégâts que vous subissez sont transférés au serviteur le plus proche (10 m)."
      ],
      "clip": "classifie_anomalie",
      "where": "Classifié — Celui qui compte",
      "icon": "media/wiki/gen/class/summoner-1d50e69ee8/summoner-1d50e69ee8_128.png"
    },
    {
      "id": "pyromancer",
      "name": "Pyromancien",
      "role": "Sorts · Feu",
      "desc": "Chaque sort de feu attise la Fournaise. Poussez-la jusqu'à la Surchauffe et regardez tout brûler.",
      "passive": [
        "Fournaise",
        "Chaque sort de feu attise la Fournaise : +10 de Chaleur (100 au plus). À 100 : Surchauffe, +30 % de dégâts de feu pendant 5 s ; la Chaleur se vide pendant la Surchauffe puis repart de 0."
      ],
      "clip": "horde_meteore",
      "where": "Trône du Volcan",
      "icon": "media/wiki/gen/class/pyromancer-f31ef8ae66/pyromancer-f31ef8ae66_128.png"
    },
    {
      "id": "frostweaver",
      "name": "Tisse-Givre",
      "role": "Sorts · Froid",
      "desc": "Tissez des cristaux avec vos dégâts de froid. Changez de cible pour les faire exploser ou concentrez vos coups sur un ennemi pour le geler et lui infliger plus de dégâts.",
      "passive": [
        "Tissage de glace",
        "Tout coup infligeant du froid, même ajouté ou converti, tisse un cristal (3 max). Il stocke 35 % des dégâts de froid du coup avant les défenses de la cible. Les dégâts de froid périodiques des compétences comptent aussi.\nSi vous touchez une autre cible avec du froid, vos cristaux explosent sur elle (rayon de 3 m) sans en créer de nouveau.\nÀ 3 cristaux, le prochain coup de froid déclenche Glaciation. Même cible : elle seule subit les dégâts stockés ×1,5 et gèle. Autre cible : l’explosion inflige les dégâts stockés et gèle toute la zone. Gel : 1,5 s, moins sur les élites et les boss.\nUn seul gain ou une seule libération toutes les 0,3 s, toutes cibles confondues. Les cristaux et les dégâts stockés se conservent hors combat."
      ],
      "clip": "glitch_galion",
      "where": "Faille glitchée — le Galion",
      "icon": "media/wiki/gen/class/frostweaver-febd51f2e1/frostweaver-febd51f2e1_128.png"
    },
    {
      "id": "stormcaller",
      "name": "Mande-Tempête",
      "role": "Sorts · Foudre",
      "desc": "La foudre ne frappe jamais une seule fois. Chargez-vous d'électricité et faites bondir l'éclair d'ennemi en ennemi.",
      "passive": [
        "Charges statiques",
        "Sorts de foudre : +1 Charge statique (max 5). Chaque Charge : +8 % crit et +5 % foudre. Critique = consomme 1 Charge (explosion foudre). Expirent après 8 s."
      ],
      "clip": "orage_orbite",
      "where": "Marais de Brumevase",
      "icon": "media/wiki/gen/class/stormcaller-e92bd875a7/stormcaller-e92bd875a7_128.png"
    },
    {
      "id": "plaguebearer",
      "name": "Porte-Peste",
      "role": "Érosion · Contagion · Moisson",
      "desc": "Infectez un ennemi, la Contagion fait le reste. Laissez la peste gagner toute la horde, puis récoltez tout d'un coup.",
      "passive": [
        "Virulence",
        "Chaque seconde, +1 Virulence par ennemi affligé d'érosion à moins de 16 m (100 au plus). Chaque point : +0,4 % de dégâts. À 100 : Épidémie — Moisson de 1 s sur tous les ennemis affligés à moins de 8 m, puis la Virulence retombe à 0."
      ],
      "clip": "espace_asteroide",
      "where": "Expédition spatiale",
      "icon": "media/wiki/gen/class/plaguebearer-3128076e56/plaguebearer-3128076e56_128.png"
    },
    {
      "id": "runemancer",
      "name": "Graveur de Runes",
      "role": "Runes · Résonance · Rupture",
      "desc": "Gravez le feu, le froid, la foudre et l'érosion au sol. Superposez vos runes, laissez les éléments réagir, puis faites tout détoner d'un mot.",
      "passive": [
        "Résonance",
        "Débloque la Gravure Runique : elle grave tour à tour les runes de vos emplacements de runes (onglet Classe). Vos réactions runiques infligent 40 % de dégâts en plus. Les pierres gravées qui tournent autour de vous sont vos runes équipées ; la plus grosse est la prochaine que gravera la Gravure."
      ],
      "clip": "event_breche",
      "where": "Classifié — la brèche",
      "icon": "media/wiki/gen/class/runemancer-860db514ec/runemancer-860db514ec_128.png"
    },
    {
      "id": "breaker",
      "name": "Briseur",
      "role": "Attaques · Fracas · Zone",
      "desc": "Chaque coup qui porte déclenche Fracas, une onde de choc autour de la cible. Brisez les armures, puis tout ce qui se tient derrière.",
      "passive": [
        "Fracas",
        "Vos attaques qui touchent déclenchent Fracas."
      ],
      "clip": "event_trou_noir",
      "where": "Glacier des Chaînes",
      "icon": "media/wiki/gen/class/breaker-1860b53cc0/breaker-1860b53cc0_128.png"
    }
  ];

  // Traductions (pages /<langue>/ générées par outils/i18n/generer.mjs) : la langue vient de <html lang>, le français reste tel quel.
  // Classes : textes du jeu dans chaque langue [nom, rôle, description, passif, effet du passif] (outils/wiki/preparer.mjs) ; lieux : étiquettes des extraits vidéo.
  var LANGUE = document.documentElement.lang || "fr";
  var RACINE = document.documentElement.dataset.root || "";
  var TRADUCTIONS = {"en":{"classes":{"warrior":["Ember Guardian","Melee · Sturdy","Rage built by attacking. Damage, melee, toughness.","Rage","Every hit you land generates 4 Rage (max 100). Each point of Rage grants +0.3% damage. Rage decays out of combat."],"mage":["Arcanist","Spells · Elemental","Arcane charges on every spell. Spells, mana, shield.","Arcane Charges","Casting a spell grants an arcane charge (max 5): +5% spell damage and +3% cast speed per charge. Lost after 4 s without casting."],"ranger":["Ranger","Projectiles · Mobility","Marks on enemies. Projectiles, criticals, mobility.","Hunter's Mark","Hitting a rare enemy or a boss marks it. Marked enemies take +15% damage."],"summoner":["Summoner","Minions · Summoning","Summoned minions. Summons, toughness, support.","Phylactery","Your minions gain +15% life. 20% of the damage you take is transferred to the nearest minion (10 m)."],"pyromancer":["Pyromancer","Spells · Fire","The Furnace stokes up with every fire spell until Overheat. Explosions, braziers, fire curse.","Furnace","Every fire spell stokes the Furnace: +10 Heat (100 at most). At 100: Overheat, +30% fire damage for 5 s; Heat drains during Overheat, then starts again from 0."],"frostweaver":["Frostweaver","Spells · Cold","Weave crystals with cold damage. Switch targets to detonate them or keep hitting one enemy to freeze it and deal more damage.","Ice Weaving","Any hit that deals cold damage, even from added damage or conversion, weaves a crystal (max 3). It stores 35% of the hit’s cold damage before defenses. Cold damage over time from skills also counts.\nHit a different target with cold damage to detonate your crystals on it (3 m radius) instead of weaving a new one.\nAt 3 crystals, the next cold hit triggers Glaciation. Same target: freeze it and deal 1.5× the stored damage to it alone. New target: the explosion deals the stored damage and freezes the whole area. Freeze lasts 1.5 s, less against elites and bosses.\nGain a crystal or release your crystals at most once every 0.3 s across all targets. Crystals and stored damage persist out of combat."],"stormcaller":["Stormcaller","Spells · Lightning","Static charges on every spell. Chains, speed, lightning criticals.","Static Charges","Lightning spells: +1 Static Charge (max 5). Each Charge: +8% crit chance and +5% lightning damage. A critical hit consumes 1 Charge (lightning burst). They expire after 8 s."],"plaguebearer":["Plaguebearer","Erosion · Contagion · Reap","Master of erosion ailments: Contagion leaps from corpse to corpse, the Rune of Withering makes them last, and Reap makes them pay all at once. Virulence rises with afflicted enemies and triggers the Epidemic.","Virulence","Every second, +1 Virulence per enemy afflicted with erosion within 16 m (100 at most). Each point: +0.4% damage. At 100: Epidemic — a 1 s Reap on every afflicted enemy within 8 m, then Virulence drops back to 0."],"runemancer":["Runecarver","Runes · Resonance · Rupture","He carves runes of fire, cold, lightning and erosion into the ground. At level 5, his Runic Engraving carves the runes he has equipped in turn. Where his glyphs overlap, the elements react with each other (Class tab), then he detonates everything with a single word.","Resonance","Unlocks Runic Engraving: it carves the runes of your rune slots in turn (Class tab). Your runic reactions deal 40% more damage. The engraved stones circling you are your equipped runes; the largest is the next one Engraving will carve."],"breaker":["Breaker","Attacks · Burst · Area","Every attack that hits triggers Burst, a physical area shockwave on the target. Plays around its cooldown, its area and Armour Break.","Burst","Your attacks that hit trigger Burst."]},"lieux":{"La Lisière":"The Forest Edge","Le Castel":"The Castle","Le Castel — la Comtesse":"The Castle — the Countess","Classifié — Celui qui compte":"Classified — the One Who Counts","Trône du Volcan":"Volcano Throne","Faille glitchée — le Galion":"Glitched rift — the Galleon","Marais de Brumevase":"Mistmire Marsh","Expédition spatiale":"Space expedition","Classifié — la brèche":"Classified — the breach","Glacier des Chaînes":"Glacier of Chains","Trône du Volcan — horde de feu":"Volcano Throne — fire horde","Glacier des Chaînes — trou noir":"Glacier of Chains — black hole","Marais de Brumevase — l'orage":"Mistmire Marsh — the storm","Marais de Brumevase — Tourbillon":"Mistmire Marsh — Whirlwind","Le Castel — la salle du trône":"The Castle — the throne room","Le Castel — la salle du banquet":"The Castle — the banquet hall","Classifié — la brèche du Témoin":"Classified — the Witness's breach","Classifié — le Témoin":"Classified — the Witness"}},"es":{"classes":{"warrior":["Guardián de Brasas","Cuerpo a cuerpo · Resistente","Furia acumulada al atacar. Daño, cuerpo a cuerpo, resistencia.","Furia","Cada golpe que asestaas genera 4 de Furia (máx. 100). Cada punto de Furia otorga +0,3% de daño. La Furia decae fuera del combate."],"mage":["Arcanista","Hechizos · Elemental","Cargas arcanas en cada hechizo. Hechizos, maná, escudo.","Cargas Arcanas","Lanzar un hechizo otorga una carga arcana (máx. 5): +5% de daño de hechizo y +3% de velocidad de lanzamiento por carga. Perdidas tras 4 s sin lanzar hechizos."],"ranger":["Explorador","Proyectiles · Movilidad","Marcas en los enemigos. Proyectiles, críticos, movilidad.","Marca del Cazador","Golpear a un enemigo raro o a un jefe lo marca. Los enemigos marcados reciben un +15% de daño."],"summoner":["Invocador","Esbirros · Invocación","Esbirros invocados. Invocaciones, resistencia, apoyo.","Filacteria","Tus esbirros ganan +15% de vida. El 20% del daño que recibes se transfiere al esbirro más cercano (10 m)."],"pyromancer":["Piromante","Hechizos · Fuego","El Horno se aviva con cada hechizo de fuego hasta el Sobrecalentamiento. Explosiones, braseros, maldición de fuego.","Horno","Cada hechizo de fuego aviva el Horno: +10 de Calor (100 como máximo). A 100: Sobrecalentamiento, +30% de daño de fuego durante 5 s; el Calor drena durante el Sobrecalentamiento y luego vuelve a empezar desde 0."],"frostweaver":["Tejehielo","Hechizos · Frío","Teje cristales con el daño de frío. Cambia de objetivo para hacerlos estallar o sigue golpeando al mismo enemigo para congelarlo e infligirle más daño.","Tejido de hielo","Todo golpe que inflija daño de frío, incluso añadido o convertido, teje un cristal (máx. 3). Almacena el 35% del daño de frío del golpe antes de aplicar las defensas. También cuenta el daño de frío periódico de las habilidades.\nSi golpeas a otro objetivo con frío, los cristales estallan sobre él (radio de 3 m) en vez de crear uno nuevo.\nCon 3 cristales, el siguiente golpe de frío activa Glaciación. Mismo objetivo: solo él se congela y recibe 1,5 veces el daño almacenado. Otro objetivo: la explosión inflige el daño almacenado y congela toda la zona. Congelación: 1,5 s, menos contra élites y jefes.\nSolo puedes crear un cristal o liberarlos una vez cada 0,3 s entre todos los objetivos. Los cristales y el daño almacenado se conservan fuera de combate."],"stormcaller":["Convocatormentas","Hechizos · Rayo","Cargas estáticas en cada hechizo. Cadenas, velocidad, críticos de rayo.","Cargas Estáticas","Hechizos de rayo: +1 Carga Estática (máx. 5). Cada carga: +8% de probabilidad de golpe crítico y +5% de daño de rayo. Un golpe crítico consume 1 carga (explosión de rayo). Expiran tras 8 s."],"plaguebearer":["Portapeste","Erosión · Contagio · Siega","Maestro de las alteraciones de erosión: el Contagio salta de cadáver en cadáver, la Runa de Marchitamiento las prolonga y la Siega las cobra todas a la vez. La Virulencia crece con los enemigos afectados y desencadena la Epidemia.","Virulencia","Cada segundo, +1 de Virulencia por enemigo afectado por erosión dentro de 16 m (100 como máximo). Cada punto: +0,4% de daño. A 100: Epidemia — 1 s de Siega en cada enemigo afectado dentro de 8 m; luego la Virulencia vuelve a 0."],"runemancer":["Grabador de Runas","Runas · Resonancia · Ruptura","Graba runas de fuego, frío, rayo y erosión en el suelo. A nivel 5, su Grabado Rúnico graba las runas equipadas en turnos. Donde sus glifos se superponen, los elementos reaccionan entre sí (pestaña de Clase); luego lo detona todo con una sola palabra.","Resonancia","Desbloquea el Grabado Rúnico: graba las runas de tus ranuras de runa en turnos (pestaña de Clase). Tus reacciones rúnicas infligen un 40% más de daño. Las piedras grabadas que orbitan a tu alrededor son tus runas equipadas; la más grande es la próxima que el Grabado grabará."],"breaker":["Quebrantador","Ataques · Explosión · Área","Cada ataque que conecta activa el Estallido, una onda expansiva física de área en el objetivo. Juega alrededor de su recarga, su área y la Ruptura de Armadura.","Estallido","Tus ataques que conectan activan el Estallido."]},"lieux":{"La Lisière":"El Borde del Bosque","Le Castel":"El Castel","Le Castel — la Comtesse":"El Castel — la Condesa","Classifié — Celui qui compte":"Clasificado — el Que Cuenta","Trône du Volcan":"Trono del Volcán","Faille glitchée — le Galion":"Fisura glitcheada — el Galeón","Marais de Brumevase":"Pantano de Niebla","Expédition spatiale":"Expedición espacial","Classifié — la brèche":"Clasificado — la brecha","Glacier des Chaînes":"Glaciar de las Cadenas","Trône du Volcan — horde de feu":"Trono del Volcán — horda de fuego","Glacier des Chaînes — trou noir":"Glaciar de las Cadenas — agujero negro","Marais de Brumevase — l'orage":"Pantano de Niebla — la tormenta","Marais de Brumevase — Tourbillon":"Pantano de Niebla — Torbellino","Le Castel — la salle du trône":"El Castel — la sala del trono","Le Castel — la salle du banquet":"El Castel — el salón de banquetes","Classifié — la brèche du Témoin":"Clasificado — la brecha del Testigo","Classifié — le Témoin":"Clasificado — el Testigo"}},"de":{"classes":{"warrior":["Glutwächter","Nahkampf · Robust","Wut, aufgebaut durch Angriffe. Schaden, Nahkampf, Zähigkeit.","Wut","Jeder Treffer, den du landest, erzeugt 4 Wut (max. 100). Jeder Punkt Wut gewährt +0,3% Schaden. Wut verfällt außerhalb des Kampfes."],"mage":["Arkanist","Zauber · Elementar","Arkane Ladungen bei jedem Zauber. Zauber, Mana, Schild.","Arkane Ladungen","Das Wirken eines Zaubers gewährt eine arkane Ladung (max. 5): +5% Zauberschaden und +3% Zaubergeschwindigkeit pro Ladung. Verloren nach 4 s ohne Zauber."],"ranger":["Waldläufer","Projektile · Mobilität","Markierungen auf Gegnern. Projektile, kritische Treffer, Mobilität.","Jägermal","Das Treffen eines seltenen Gegners oder eines Bosses markiert ihn. Markierte Gegner erleiden +15% Schaden."],"summoner":["Beschwörer","Diener · Beschwörung","Beschworene Diener. Beschwörungen, Zähigkeit, Unterstützung.","Phylakterium","Deine Diener erhalten +15% Leben. 20% des Schadens, den du erleidest, werden auf den nächsten Diener übertragen (10 m)."],"pyromancer":["Pyromant","Zauber · Feuer","Der Hochofen heizt sich mit jedem Feuerzauber auf, bis zur Überhitzung. Explosionen, Kohlenbecken, Feuerfluch.","Hochofen","Jeder Feuerzauber heizt den Hochofen an: +10 Hitze (höchstens 100). Bei 100: Überhitzung, +30% Feuerschaden für 5 s; die Hitze sinkt während der Überhitzung und beginnt danach wieder bei 0."],"frostweaver":["Frostweber","Zauber · Kälte","Webe Kristalle aus Kälteschaden. Wechsle das Ziel, um sie zur Explosion zu bringen, oder triff denselben Gegner weiter, um ihn einzufrieren und mehr Schaden zu verursachen.","Eisweberei","Jeder Treffer mit Kälteschaden webt einen Kristall (max. 3), auch bei zusätzlichem oder umgewandeltem Kälteschaden. Er speichert 35% des Kälteschadens vor Abzug der gegnerischen Abwehr. Auch regelmäßiger Kälteschaden durch Fertigkeiten zählt.\nTriffst du ein anderes Ziel mit Kälteschaden, explodieren die Kristalle dort (3 m Radius). Es entsteht kein neuer Kristall.\nBei 3 Kristallen löst der nächste Kältetreffer Vergletscherung aus. Gleiches Ziel: Nur dieses Ziel friert ein und erleidet das 1,5-Fache des gespeicherten Schadens. Anderes Ziel: Die Explosion verursacht den gespeicherten Schaden und friert alle Gegner im Bereich ein. Dauer: 1,5 s, kürzer bei Elitegegnern und Bossen.\nAlle 0,3 s kannst du insgesamt nur einen Kristall weben oder deine Kristalle freisetzen, unabhängig von der Anzahl der Ziele. Kristalle und gespeicherter Schaden bleiben außerhalb des Kampfes erhalten."],"stormcaller":["Sturmrufer","Zauber · Blitz","Statische Ladungen bei jedem Zauber. Ketten, Tempo, kritische Blitztreffer.","Statische Ladungen","Blitzzauber: +1 statische Ladung (max. 5). Jede Ladung: +8% kritische Trefferchance und +5% Blitzschaden. Ein kritischer Treffer verbraucht 1 Ladung (Blitzentladung). Sie verfallen nach 8 s."],"plaguebearer":["Seuchenträger","Erosion · Ansteckung · Ernte","Meister der Erosionsleiden: Ansteckung springt von Leiche zu Leiche, die Rune des Verdorrens lässt sie andauern, und die Ernte lässt sie alles auf einmal bezahlen. Die Virulenz steigt mit befallenen Gegnern und löst die Epidemie aus.","Virulenz","Jede Sekunde +1 Virulenz pro Gegner mit Erosion im Umkreis von 16 m (höchstens 100). Jeder Punkt: +0,4% Schaden. Bei 100: Epidemie — eine Ernte von 1 s an jedem befallenen Gegner im Umkreis von 8 m, dann fällt die Virulenz auf 0 zurück."],"runemancer":["Runenritzer","Runen · Resonanz · Bruch","Ritzt Runen aus Feuer, Kälte, Blitz und Erosion in den Boden. Ab Stufe 5 ritzt seine Runengravur nacheinander die ausgerüsteten Runen. Wo sich seine Glyphen überlagern, reagieren die Elemente miteinander (Tab Klasse); dann bringt er alles mit einem einzigen Wort zur Detonation.","Resonanz","Schaltet die Runengravur frei: Sie ritzt nacheinander die Runen deiner Runenplätze (Tab Klasse). Deine Runenreaktionen verursachen 40% mehr Schaden. Die gravierten Steine, die um dich kreisen, sind deine ausgerüsteten Runen; der größte ist der nächste, den die Gravur ritzt."],"breaker":["Brecher","Angriffe · Wucht · Fläche","Jeder treffende Angriff löst Wucht aus, eine physische Flächen-Schockwelle am Ziel. Spielt mit ihrer Abklingzeit, ihrer Fläche und Rüstungsbruch.","Wucht","Deine treffenden Angriffe lösen Wucht aus."]},"lieux":{"La Lisière":"Der Waldrand","Le Castel":"Die Burg","Le Castel — la Comtesse":"Die Burg — die Gräfin","Classifié — Celui qui compte":"Geheimsache — der, der zählt","Trône du Volcan":"Vulkanthron","Faille glitchée — le Galion":"Geglitchter Riss — die Galeone","Marais de Brumevase":"Nebelmoor","Expédition spatiale":"Weltraumexpedition","Classifié — la brèche":"Geheimsache — der Ausbruch","Glacier des Chaînes":"Gletscher der Ketten","Trône du Volcan — horde de feu":"Vulkanthron — Feuerhorde","Glacier des Chaînes — trou noir":"Gletscher der Ketten — schwarzes Loch","Marais de Brumevase — l'orage":"Nebelmoor — das Gewitter","Marais de Brumevase — Tourbillon":"Nebelmoor — Wirbelwind","Le Castel — la salle du trône":"Die Burg — der Thronsaal","Le Castel — la salle du banquet":"Die Burg — der Bankettsaal","Classifié — la brèche du Témoin":"Geheimsache — der Ausbruch des Zeugen","Classifié — le Témoin":"Geheimsache — der Zeuge"}},"it":{"classes":{"warrior":["Guardiano delle Braci","Mischia · Robusto","Furia accumulata attaccando. Danni, mischia, resistenza.","Furia","Ogni colpo che metti a segno genera 4 di Furia (max 100). Ogni punto di Furia conferisce +0,3% danni. La Furia cala fuori dal combattimento."],"mage":["Arcanista","Incantesimi · Elementale","Cariche arcane a ogni incantesimo. Incantesimi, mana, scudo.","Cariche Arcane","Lanciare un incantesimo conferisce una carica arcana (max 5): +5% danni degli incantesimi e +3% velocità di lancio per carica. Perse dopo 4 s senza lanciare."],"ranger":["Ramingo","Proiettili · Mobilità","Marchi sui nemici. Proiettili, critici, mobilità.","Marchio del Cacciatore","Colpire un nemico raro o un boss lo marchia. I nemici marchiati subiscono +15% danni."],"summoner":["Evocatore","Servitori · Evocazione","Servitori evocati. Evocazioni, resistenza, supporto.","Filatterio","I tuoi servitori ottengono +15% vita. Il 20% dei danni che subisci viene trasferito al servitore più vicino (10 m)."],"pyromancer":["Piromante","Incantesimi · Fuoco","La Fornace si alimenta a ogni incantesimo di fuoco fino al Surriscaldamento. Esplosioni, bracieri, maledizione del fuoco.","Fornace","Ogni incantesimo di fuoco alimenta la Fornace: +10 Calore (100 al massimo). A 100: Surriscaldamento, +30% danni da fuoco per 5 s; il Calore si esaurisce durante il Surriscaldamento, poi riparte da 0."],"frostweaver":["Tessigelo","Incantesimi · Freddo","Intessi cristalli con i danni da freddo. Cambia bersaglio per farli esplodere o continua a colpire lo stesso nemico per congelarlo e infliggergli più danni.","Tessitura di ghiaccio","Ogni colpo che infligge danni da freddo, anche aggiunti o convertiti, intesse un cristallo (max 3). Il cristallo conserva il 35% dei danni da freddo del colpo prima delle difese. Contano anche i danni da freddo periodici delle abilità.\nSe colpisci un altro bersaglio con il freddo, i cristalli esplodono su di esso (raggio di 3 m) e non ne crei uno nuovo.\nCon 3 cristalli, il prossimo colpo di freddo attiva Glaciazione. Stesso bersaglio: solo lui viene congelato e subisce 1,5 volte i danni accumulati. Altro bersaglio: l’esplosione infligge i danni accumulati e congela tutta l’area. Congelamento: 1,5 s, meno contro élite e boss.\nPuoi creare un cristallo o liberarli tutti al massimo una volta ogni 0,3 s, contando tutti i bersagli. Cristalli e danni accumulati si conservano fuori dal combattimento."],"stormcaller":["Chiamatempeste","Incantesimi · Fulmine","Cariche statiche a ogni incantesimo. Catene, velocità, critici di fulmine.","Cariche Statiche","Incantesimi di fulmine: +1 Carica Statica (max 5). Ogni Carica: +8% probabilità di critico e +5% danni da fulmine. Un colpo critico consuma 1 Carica (scarica di fulmini). Scadono dopo 8 s."],"plaguebearer":["Portapeste","Erosione · Contagio · Mietitura","Maestro delle alterazioni da erosione: il Contagio salta da un cadavere all'altro, la Runa dell'Avvizzimento le fa durare e la Mietitura le fa pagare tutte in una volta. La Virulenza cresce con i nemici afflitti e innesca l'Epidemia.","Virulenza","Ogni secondo, +1 Virulenza per ogni nemico afflitto da erosione entro 16 m (100 al massimo). Ogni punto: +0,4% danni. A 100: Epidemia — una Mietitura di 1 s su ogni nemico afflitto entro 8 m, poi la Virulenza torna a 0."],"runemancer":["Incisore di Rune","Rune · Risonanza · Rottura","Incide nel terreno rune di fuoco, freddo, fulmine ed erosione. Al livello 5, la sua Incisione Runica incide a turno le rune equipaggiate. Dove i suoi glifi si sovrappongono, gli elementi reagiscono tra loro (scheda Classe), poi fa detonare tutto con una sola parola.","Risonanza","Sblocca l'Incisione Runica: incide a turno le rune dei tuoi slot runa (scheda Classe). Le tue reazioni runiche infliggono il 40% di danni in più. Le pietre incise che ti girano intorno sono le tue rune equipaggiate; la più grande è la prossima che l'Incisione inciderà."],"breaker":["Frantumatore","Attacchi · Scoppio · Area","Ogni attacco che va a segno innesca lo Scoppio, un'onda d'urto fisica ad area sul bersaglio. Gioca sul suo tempo di ricarica, sulla sua area e sulla Rottura Armatura.","Scoppio","I tuoi attacchi che vanno a segno innescano lo Scoppio."]},"lieux":{"La Lisière":"Il Limitare della Foresta","Le Castel":"Il Castello","Le Castel — la Comtesse":"Il Castello — la Contessa","Classifié — Celui qui compte":"Classificato — Colui che Conta","Trône du Volcan":"Trono del Vulcano","Faille glitchée — le Galion":"Squarcio glitchato — il Galeone","Marais de Brumevase":"Palude delle Nebbie","Expédition spatiale":"Spedizione spaziale","Classifié — la brèche":"Classificato — la breccia","Glacier des Chaînes":"Ghiacciaio delle Catene","Trône du Volcan — horde de feu":"Trono del Vulcano — orda di fuoco","Glacier des Chaînes — trou noir":"Ghiacciaio delle Catene — buco nero","Marais de Brumevase — l'orage":"Palude delle Nebbie — la tempesta","Marais de Brumevase — Tourbillon":"Palude delle Nebbie — Turbine","Le Castel — la salle du trône":"Il Castello — la sala del trono","Le Castel — la salle du banquet":"Il Castello — la sala dei banchetti","Classifié — la brèche du Témoin":"Classificato — la breccia del Testimone","Classifié — le Témoin":"Classificato — il Testimone"}},"pt-BR":{"classes":{"warrior":["Guardião da Brasa","Corpo a corpo · Resistente","Fúria acumulada ao atacar. Dano, corpo a corpo, resistência.","Fúria","Cada acerto que você causa gera 4 de Fúria (máx. 100). Cada ponto de Fúria concede +0,3% de dano. A Fúria diminui fora de combate."],"mage":["Arcanista","Feitiços · Elemental","Cargas arcanas a cada feitiço. Feitiços, mana, escudo.","Cargas Arcanas","Conjurar um feitiço concede uma carga arcana (máx. 5): +5% de dano de feitiço e +3% de velocidade de conjuração por carga. Perdidas após 4 s sem conjurar."],"ranger":["Patrulheiro","Projéteis · Mobilidade","Marcas nos inimigos. Projéteis, críticos, mobilidade.","Marca do Caçador","Atingir um inimigo raro ou um chefe o marca. Inimigos marcados recebem +15% de dano."],"summoner":["Invocador","Lacaios · Invocação","Lacaios invocados. Invocações, resistência, suporte.","Filactério","Seus lacaios ganham +15% de vida. 20% do dano que você recebe é transferido para o lacaio mais próximo (10 m)."],"pyromancer":["Piromante","Feitiços · Fogo","A Fornalha se aviva a cada feitiço de fogo até o Superaquecimento. Explosões, braseiros, maldição de fogo.","Fornalha","Cada feitiço de fogo aviva a Fornalha: +10 de Calor (100 no máximo). Com 100: Superaquecimento, +30% de dano de fogo por 5 s; o Calor se esvai durante o Superaquecimento e depois recomeça do 0."],"frostweaver":["Tece-Geada","Feitiços · Frio","Teça cristais com dano de frio. Troque de alvo para fazê-los explodir ou continue atingindo o mesmo inimigo para congelá-lo e causar mais dano.","Tecelagem de gelo","Todo golpe que causa dano de frio, mesmo adicionado ou convertido, tece um cristal (máx. 3). Ele armazena 35% do dano de frio do golpe antes de aplicar as defesas do alvo. O dano de frio periódico das habilidades também conta.\nAo atingir outro alvo com frio, seus cristais explodem nele (raio de 3 m) e você não cria outro cristal.\nCom 3 cristais, o próximo golpe de frio ativa Glaciação. Mesmo alvo: só ele congela e sofre 1,5 vez o dano armazenado. Outro alvo: a explosão causa o dano armazenado e congela toda a área. Congelamento: 1,5 s, menos contra elites e chefes.\nVocê só pode criar um cristal ou liberar os cristais uma vez a cada 0,3 s, contando todos os alvos. Os cristais e o dano armazenado se mantêm fora de combate."],"stormcaller":["Chama-Tempestades","Feitiços · Raio","Cargas estáticas a cada feitiço. Cadeias, velocidade, críticos de raio.","Cargas Estáticas","Feitiços de raio: +1 Carga Estática (máx. 5). Cada Carga: +8% de chance de crítico e +5% de dano de raio. Um acerto crítico consome 1 Carga (descarga elétrica). Elas expiram após 8 s."],"plaguebearer":["Porta-Peste","Erosão · Contágio · Ceifa","Mestre das aflições de erosão: o Contágio salta de cadáver em cadáver, a Runa do Definhamento as faz durar, e a Ceifa as cobra todas de uma vez. A Virulência sobe com os inimigos afligidos e desencadeia a Epidemia.","Virulência","A cada segundo, +1 de Virulência por inimigo afligido por erosão a até 16 m (100 no máximo). Cada ponto: +0,4% de dano. Com 100: Epidemia — uma Ceifa de 1 s em todos os inimigos afligidos a até 8 m, e então a Virulência volta a 0."],"runemancer":["Entalhador de Runas","Runas · Ressonância · Ruptura","Entalha no chão runas de fogo, frio, raio e erosão. No nível 5, seu Entalhe Rúnico entalha, uma de cada vez, as runas que ele equipou. Onde seus glifos se sobrepõem, os elementos reagem entre si (aba Classe), e então ele detona tudo com uma única palavra.","Ressonância","Desbloqueia o Entalhe Rúnico: ele entalha, uma de cada vez, as runas dos seus espaços de runa (aba Classe). Suas reações rúnicas causam 40% mais dano. As pedras gravadas que giram ao seu redor são suas runas equipadas; a maior é a próxima que o Entalhe vai entalhar."],"breaker":["Rompedor","Ataques · Estouro · Área","Cada ataque que acerta ativa o Estouro, uma onda de choque física em área sobre o alvo. Gira em torno do tempo de recarga, da área e da Quebra-Armadura.","Estouro","Seus ataques que acertam ativam o Estouro."]},"lieux":{"La Lisière":"A Orla da Floresta","Le Castel":"O Castelo de Sangue","Le Castel — la Comtesse":"O Castelo de Sangue — a Condessa","Classifié — Celui qui compte":"Confidencial — Aquele que Conta","Trône du Volcan":"Trono do Vulcão","Faille glitchée — le Galion":"Fenda glitchada — o Galeão","Marais de Brumevase":"Pântano das Brumas","Expédition spatiale":"Expedição espacial","Classifié — la brèche":"Confidencial — a brecha","Glacier des Chaînes":"Geleira das Correntes","Trône du Volcan — horde de feu":"Trono do Vulcão — horda de fogo","Glacier des Chaînes — trou noir":"Geleira das Correntes — buraco negro","Marais de Brumevase — l'orage":"Pântano das Brumas — a tempestade","Marais de Brumevase — Tourbillon":"Pântano das Brumas — Redemoinho","Le Castel — la salle du trône":"O Castelo de Sangue — a sala do trono","Le Castel — la salle du banquet":"O Castelo de Sangue — o salão de banquetes","Classifié — la brèche du Témoin":"Confidencial — a brecha da Testemunha","Classifié — le Témoin":"Confidencial — a Testemunha"}},"ru":{"classes":{"warrior":["Страж Углей","Ближний бой · Стойкость","Ярость копится от атак. Урон, ближний бой, живучесть.","Ярость","Каждый нанесённый удар даёт 4 Ярости (максимум 100). Каждое очко Ярости даёт +0,3% к урону. Вне боя Ярость убывает."],"mage":["Арканист","Заклинания · Стихии","Арканные заряды за каждое заклинание. Заклинания, мана, щит.","Арканные заряды","Сотворение заклинания даёт арканный заряд (максимум 5): +5% к урону от заклинаний и +3% к скорости сотворения чар за заряд. Пропадают через 4 с без заклинаний."],"ranger":["Следопыт","Снаряды · Мобильность","Метки на врагах. Снаряды, криты, мобильность.","Метка охотника","Удар по редкому врагу или боссу помечает его. Помеченные враги получают +15% урона."],"summoner":["Призыватель","Приспешники · Призыв","Призванные приспешники. Призыв, живучесть, поддержка.","Филактерия","Твои приспешники получают +15% к здоровью. 20% получаемого тобой урона переходит на ближайшего приспешника (10 м)."],"pyromancer":["Пиромант","Заклинания · Огонь","Горнило раскаляется от каждого огненного заклинания вплоть до Перегрева. Взрывы, жаровни, огненное проклятие.","Горнило","Каждое огненное заклинание раздувает Горнило: +10 Жара (максимум 100). При 100: Перегрев, +30% к урону от огня на 5 с; во время Перегрева Жар убывает, затем снова копится с 0."],"frostweaver":["Ткач Инея","Заклинания · Холод","Сплетай кристаллы, нанося урон холодом. Смени цель, чтобы взорвать их, или продолжай бить одного врага, чтобы заморозить его и нанести больше урона.","Плетение льда","Любой удар с уроном холодом, даже добавленным или полученным при преобразовании, создаёт кристалл (макс. 3). Он хранит 35% урона холодом от удара до учёта защиты цели. Периодический урон холодом от умений тоже учитывается.\nПри ударе холодом по другой цели кристаллы взрываются на ней (радиус 3 м). Новый кристалл не создаётся.\nПри 3 кристаллах следующий удар холодом вызывает Оледенение. Та же цель: только она замерзает и получает накопленный урон ×1,5. Другая цель: взрыв наносит накопленный урон и замораживает всех врагов в области. Заморозка длится 1,5 с, меньше для элитных врагов и боссов.\nРаз в 0,3 с можно либо создать кристалл, либо высвободить их все, независимо от числа целей. Кристаллы и накопленный урон сохраняются вне боя."],"stormcaller":["Повелитель Бурь","Заклинания · Молния","Статические заряды за каждое заклинание. Цепи, скорость, критические молнии.","Статические заряды","Заклинания молнии: +1 статический заряд (максимум 5). Каждый заряд: +8% к шансу крита и +5% к урону от молнии. Критический удар расходует 1 заряд (разряд молнии). Заряды истекают через 8 с."],"plaguebearer":["Чумоносец","Эрозия · Заражение · Жатва","Мастер недугов эрозии: Заражение перескакивает с трупа на труп, Руна увядания продлевает недуги, а Жатва взыскивает всё разом. Вирулентность растёт вместе с числом поражённых врагов и запускает Эпидемию.","Вирулентность","Каждую секунду +1 Вирулентность за каждого врага под эрозией в радиусе 16 м (максимум 100). Каждое очко: +0,4% к урону. При 100: Эпидемия — Жатва на 1 с по каждому поражённому врагу в радиусе 8 м, после чего Вирулентность падает до 0."],"runemancer":["Резчик Рун","Руны · Резонанс · Разрыв","Вырезает на земле руны огня, холода, молнии и эрозии. На 5-м уровне его Руническая гравировка по очереди вырезает экипированные руны. Там, где глифы перекрываются, стихии вступают в реакции (вкладка «Класс»), а затем он подрывает всё одним словом.","Резонанс","Открывает Руническую гравировку: она по очереди вырезает руны из твоих рунных ячеек (вкладка «Класс»). Твои рунические реакции наносят на 40% больше урона. Кружащие вокруг тебя гравированные камни — твои экипированные руны; самый крупный — та, что гравировка вырежет следующей."],"breaker":["Сокрушитель","Атаки · Разрыв · Область","Каждая попавшая атака вызывает Разрыв — физическую ударную волну по области вокруг цели. Игра строится на его перезарядке, области и Расколе брони.","Разрыв","Твои попавшие атаки вызывают Разрыв."]},"lieux":{"La Lisière":"Опушка","Le Castel":"Замок","Le Castel — la Comtesse":"Замок — графиня","Classifié — Celui qui compte":"Засекречено — Тот, кто считает","Trône du Volcan":"Трон вулкана","Faille glitchée — le Galion":"Глитч-разлом — галеон","Marais de Brumevase":"Туманная топь","Expédition spatiale":"Космическая экспедиция","Classifié — la brèche":"Засекречено — прорыв","Glacier des Chaînes":"Ледник цепей","Trône du Volcan — horde de feu":"Трон вулкана — огненная орда","Glacier des Chaînes — trou noir":"Ледник цепей — чёрная дыра","Marais de Brumevase — l'orage":"Туманная топь — гроза","Marais de Brumevase — Tourbillon":"Туманная топь — Вихрь","Le Castel — la salle du trône":"Замок — тронный зал","Le Castel — la salle du banquet":"Замок — пиршественный зал","Classifié — la brèche du Témoin":"Засекречено — прорыв Свидетеля","Classifié — le Témoin":"Засекречено — Свидетель"}},"ko":{"classes":{"warrior":["잉걸불 수호자","근접 · 견고함","공격으로 분노를 쌓습니다. 피해, 근접, 강인함.","분노","적중할 때마다 분노가 4 생성됩니다(최대 100). 분노 1포인트당 피해 +0.3%. 전투 중이 아니면 분노가 감소합니다."],"mage":["비전술사","주문 · 원소","주문마다 비전 충전을 얻습니다. 주문, 마나, 보호막.","비전 충전","주문을 시전하면 비전 충전을 1 얻습니다(최대 5): 충전당 주문 피해 +5%, 시전 속도 +3%. 4초 동안 시전하지 않으면 사라집니다."],"ranger":["레인저","투사체 · 기동성","적에게 표식을 남깁니다. 투사체, 치명타, 기동성.","사냥꾼의 표식","희귀 적이나 보스를 타격하면 표식을 남깁니다. 표식이 있는 적이 받는 피해 +15%."],"summoner":["소환사","소환수 · 소환","소환수를 부립니다. 소환, 강인함, 지원.","성물함","소환수의 생명력 +15%. 받는 피해의 20%가 가장 가까운 소환수(10m)에게 전가됩니다."],"pyromancer":["화염술사","주문 · 화염","화염 주문마다 용광로가 달아올라 과열에 이릅니다. 폭발, 화로, 화염 저주.","용광로","화염 주문마다 용광로가 달아오릅니다: 열기 +10(최대 100). 100일 때: 과열, 5초 동안 화염 피해 +30%. 과열 중에는 열기가 빠지며, 이후 0부터 다시 시작합니다."],"frostweaver":["서리술사","주문 · 냉기","냉기 피해로 결정을 엮으세요. 대상을 바꾸면 결정이 폭발하고, 같은 적을 계속 공격하면 적을 얼리고 더 큰 피해를 줍니다.","얼음 엮기","냉기 피해를 주는 공격이 적중하면 결정을 1개 엮습니다(최대 3개). 각 결정은 대상의 방어가 적용되기 전 냉기 피해의 35%를 저장합니다. 추가되거나 전환된 냉기 피해와 스킬의 지속 냉기 피해도 포함됩니다.\n다른 대상에게 냉기 피해를 주면 새 결정을 엮는 대신 그 대상 주위에서 결정이 폭발합니다(반경 3m).\n결정이 3개일 때 다음 냉기 공격이 적중하면 빙하화가 발동합니다. 같은 대상이면 그 대상만 얼리고 저장한 피해의 1.5배를 줍니다. 다른 대상이면 폭발로 저장한 피해를 주고 범위 내 모든 적을 얼립니다. 빙결은 1.5초간 지속되며 정예와 보스에게는 더 짧습니다.\n대상 수와 관계없이 0.3초마다 결정 생성과 방출 중 하나만 1회 가능합니다. 전투가 끝나도 결정과 저장한 피해는 유지됩니다."],"stormcaller":["폭풍술사","주문 · 번개","주문마다 정전기 충전을 얻습니다. 연쇄, 속도, 번개 치명타.","정전기 충전","번개 주문: 정전기 충전 +1(최대 5). 충전당: 치명타 확률 +8%, 번개 피해 +5%. 치명타는 충전 1을 소모합니다(번개 폭발). 8초 후 만료됩니다."],"plaguebearer":["역병술사","침식 · 전염 · 수확","침식 상태 이상의 달인: 전염은 시체에서 시체로 옮겨가고, 쇠약의 룬은 이를 오래 지속시키며, 수확은 한 번에 대가를 치르게 합니다. 상태 이상에 걸린 적이 많을수록 독성이 오르고 대유행을 일으킵니다.","독성","매초 16m 내 침식에 걸린 적 하나당 독성 +1(최대 100). 포인트당: 피해 +0.4%. 100일 때: 대유행 — 8m 내 상태 이상에 걸린 모든 적에게 1초 수확을 가한 뒤 독성이 0으로 돌아갑니다."],"runemancer":["룬 각인사","룬 · 공명 · 파열","화염, 냉기, 번개, 침식의 룬을 땅에 새깁니다. 레벨 5부터 룬 각인이 장착한 룬을 차례로 새깁니다. 문양이 겹치는 곳에서 원소가 서로 반응하고(클래스 탭), 단 한마디로 모든 것을 폭발시킵니다.","공명","룬 각인을 해금합니다: 룬 슬롯의 룬을 차례로 새깁니다(클래스 탭). 룬 반응의 피해가 40% 증가합니다. 주위를 도는 각인석은 장착한 룬이며, 가장 큰 돌이 다음에 새길 룬입니다."],"breaker":["파쇄자","공격 · 폭쇄 · 범위","적중한 모든 공격이 대상에게 물리 범위 충격파인 폭쇄를 일으킵니다. 폭쇄의 재사용 대기시간, 범위, 방어구 파괴를 중심으로 플레이합니다.","폭쇄","적중한 공격이 폭쇄를 일으킵니다."]},"lieux":{"La Lisière":"숲 가장자리","Le Castel":"성","Le Castel — la Comtesse":"성 — 백작부인","Classifié — Celui qui compte":"기밀 — 숫자를 세는 아이","Trône du Volcan":"화산의 옥좌","Faille glitchée — le Galion":"글리치 균열 — 갤리언","Marais de Brumevase":"안개수렁 습지","Expédition spatiale":"우주 원정","Classifié — la brèche":"기밀 — 격리 위반","Glacier des Chaînes":"사슬의 빙하","Trône du Volcan — horde de feu":"화산의 옥좌 — 화염의 무리","Glacier des Chaînes — trou noir":"사슬의 빙하 — 블랙홀","Marais de Brumevase — l'orage":"안개수렁 습지 — 폭풍","Marais de Brumevase — Tourbillon":"안개수렁 습지 — 소용돌이","Le Castel — la salle du trône":"성 — 옥좌의 방","Le Castel — la salle du banquet":"성 — 연회장","Classifié — la brèche du Témoin":"기밀 — 목격자의 격리 위반","Classifié — le Témoin":"기밀 — 목격자"}}};
  var TR = TRADUCTIONS[LANGUE];
  if (TR) {
    CLASSES.forEach(function (c) {
      var t = TR.classes[c.id];
      if (t) { c.name = t[0]; c.role = t[1]; c.desc = t[2]; c.passive = [t[3], t[4]]; }
      c.where = TR.lieux[c.where] || c.where;
    });
    CUTS = CUTS.map(function (x) { return TR.lieux[x] || x; });
  }

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ── navigation (version 2) : se colle en haut au défilement, menu burger sur petit écran
  var nav = document.getElementById("nav");
  function colle() { nav.classList.toggle("colle", window.scrollY > 40); }
  window.addEventListener("scroll", colle, { passive: true }); colle();
  document.getElementById("burger").addEventListener("click", function () { nav.classList.toggle("ouvert"); });
  nav.querySelectorAll("nav a").forEach(function (a) { a.addEventListener("click", function () { nav.classList.remove("ouvert"); }); });

  // ── montage d'en-tête : nom du lieu et barre de progression du cut en cours
  var hv = document.getElementById("heroVideo");
  var label = document.getElementById("cutLabel");
  var prog = document.getElementById("cutProgress");
  var shown = -1;
  if (reduce) { hv.removeAttribute("autoplay"); hv.pause(); }
  function tick() {
    if (!hv.paused && !isNaN(hv.currentTime)) {
      var i = Math.min(CUTS.length - 1, Math.floor(hv.currentTime / CUT));
      if (i !== shown) {
        shown = i; label.style.opacity = 0;
        setTimeout(function () { label.textContent = CUTS[shown]; label.style.opacity = 1; }, 180);
      }
      prog.style.width = ((hv.currentTime % CUT) / CUT * 100).toFixed(1) + "%";
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // ── vidéos des sections : chargées et lues seulement quand elles sont à l'écran
  var vids = Array.prototype.slice.call(document.querySelectorAll("video.lazy-video"));
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting) {
        if (!v.src && v.dataset.src) v.src = v.dataset.src;
        if (!reduce) v.play().catch(function () {});
      } else if (!v.paused) v.pause();
    });
  }, { threshold: 0.25 }) : null;
  vids.forEach(function (v) { if (io) io.observe(v); else { v.src = v.dataset.src; } });
  // ── mécaniques : onglets (clavier : flèches gauche/droite) et agrandissement des captures
  (function () {
    var tabs = Array.prototype.slice.call(document.querySelectorAll(".meca-tab"));
    if (!tabs.length) return;
    function choisir(t) {
      tabs.forEach(function (x) { var on = x === t; x.classList.toggle("on", on); x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; });
      document.querySelectorAll(".meca-panel").forEach(function (p) {
        var on = p.dataset.panel === t.dataset.tab;
        p.classList.toggle("on", on); p.hidden = !on;
        p.querySelectorAll("video.lazy-video").forEach(function (v) { if (!on && !v.paused) v.pause(); });
      });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { choisir(t); });
      t.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (d) { var n = tabs[(i + d + tabs.length) % tabs.length]; choisir(n); n.focus(); e.preventDefault(); }
      });
    });
    var loupe = document.getElementById("mecaLoupe");
    if (!loupe) return;
    document.querySelectorAll(".meca-shot").forEach(function (b) {
      b.addEventListener("click", function () { var im = loupe.querySelector("img"); im.src = b.dataset.full; im.alt = b.querySelector("img").alt; loupe.hidden = false; });
    });
    loupe.addEventListener("click", function () { loupe.hidden = true; });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") loupe.hidden = true; });
  })();
  // ── logo animé de l'accueil : l'épée tombe et se plante (animation vectorielle), le feu de l'intro jaillit,
  //    puis la boucle de lave. Si la vidéo ne démarre pas, l'épée reste simplement à sa place.
  (function () {
    var bloc = document.querySelector(".hero .a-anime");
    if (!bloc) return;
    if (reduce) { bloc.classList.remove("attente"); return; } // animations réduites : logo complet, sans chute
    var intro = bloc.querySelector(".a-intro"), boucle = bloc.querySelector(".a-boucle"), parti = false, enBoucle = false;
    function abandon() { if (!parti) bloc.classList.remove("attente"); }
    intro.addEventListener("playing", function () {
      if (parti) return; parti = true;
      // l'animation de l'épée suit la vidéo : si la lecture a démarré en retard, on rattrape l'écart
      bloc.querySelector(".a-epee").style.animationDelay = (-intro.currentTime) + "s";
      bloc.querySelector(".a-svg").style.animationDelay = (1.3 - intro.currentTime) + "s";
      bloc.classList.add("intro-on"); bloc.classList.remove("attente");
    });
    intro.addEventListener("ended", function () {
      enBoucle = true; boucle.currentTime = 0;
      boucle.play().then(function () { bloc.classList.add("boucle-on"); }).catch(function () {});
    });
    intro.play().catch(abandon);
    setTimeout(abandon, 4000);
    if ("IntersectionObserver" in window) new IntersectionObserver(function (en) {
      if (!enBoucle) return;
      if (en[0].isIntersecting) boucle.play().catch(function () {}); else boucle.pause();
    }, { threshold: 0.05 }).observe(bloc);
  })();

  // l'en-tête aussi s'arrête hors écran (économie de batterie)
  if (io) new IntersectionObserver(function (en) { if (reduce) return; en[0].isIntersecting ? hv.play().catch(function () {}) : hv.pause(); }, { threshold: 0.05 }).observe(hv);

  // ── classes : onglets à médaillons
  var tabs = document.getElementById("classTabs");
  var info = document.getElementById("classInfo");
  var cv = document.getElementById("classVideo");
  var tag = document.getElementById("classStageTag");
  var stageOn = false;
  function pick(i, user) {
    var c = CLASSES[i];
    Array.prototype.forEach.call(tabs.children, function (b, k) { b.classList.toggle("on", k === i); b.setAttribute("aria-selected", k === i); });
    info.style.opacity = 0;
    setTimeout(function () {
      document.getElementById("className").textContent = c.name;
      document.getElementById("classRole").textContent = c.role;
      document.getElementById("classDesc").textContent = c.desc;
      document.getElementById("classPassiveName").textContent = c.passive[0] + " —";
      document.getElementById("classPassiveDesc").textContent = c.passive[1];
      info.style.opacity = 1;
    }, user ? 160 : 0);
    cv.poster = RACINE + "media/clips/" + c.clip + ".jpg";
    cv.src = RACINE + "media/clips/" + c.clip + ".mp4";
    tag.textContent = c.where;
    if (stageOn && !reduce) cv.play().catch(function () {});
  }
  CLASSES.forEach(function (c, i) {
    var b = document.createElement("button");
    b.className = "ctab"; b.type = "button"; b.setAttribute("role", "tab");
    b.innerHTML = '<span class="ring"><img src="' + RACINE + (c.icon || 'media/icons/' + c.id + '.png') + '" alt=""></span>' + c.name;
    b.addEventListener("click", function () { pick(i, true); });
    tabs.appendChild(b);
  });
  pick(0, false);
  if (io) new IntersectionObserver(function (en) { stageOn = en[0].isIntersecting; if (stageOn && !reduce) cv.play().catch(function () {}); else cv.pause(); }, { threshold: 0.25 }).observe(cv);

  // ── apparition au défilement
  var rv = document.querySelectorAll(".reveal");
  if (io) {
    var ro = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); ro.unobserve(e.target); } }); }, { threshold: 0.15 });
    Array.prototype.forEach.call(rv, function (el) { ro.observe(el); });
  } else Array.prototype.forEach.call(rv, function (el) { el.classList.add("in"); });

  // ── téléchargement : lien lu dans le manifeste de mise à jour du jeu (latest.json, publié à chaque version),
  // le lien écrit dans la page reste en repli
  if (window.fetch && location.protocol !== "file:") {
    fetch(RACINE + "latest.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
      var exe = m && m.files && m.files["Ashfall.exe"];
      if (!exe || !exe.url) return;
      Array.prototype.forEach.call(document.querySelectorAll('[data-dl="exe"]'), function (a) { a.href = exe.url; });
    }).catch(function () {});
  }
})();
