// Lebensmittel-Wörterbuch für die Erkennung ohne KI.
// Format je Zeile:  Anzeigename | Kategorie | Lagerort | Ernährung | Varianten (Komma-getrennt)
//   Kategorie: obst, brot, milch, fleisch, tk, trocken, konserven, gewuerze, getraenke, drogerie, sonst
//   Lagerort:  k = Kühlschrank, g = Gefrierschrank, v = Vorratsschrank
//   Ernährung: leer = vegan, F = Fleisch, S = Fisch, T = tierisch (vegetarisch, aber nicht vegan)

export const KATEGORIEN = {
  obst: { name: 'Obst & Gemüse', icon: '🥬', order: 1 },
  brot: { name: 'Brot & Gebäck', icon: '🥖', order: 2 },
  milch: { name: 'Milchprodukte & Eier', icon: '🧀', order: 3 },
  fleisch: { name: 'Fleisch & Fisch', icon: '🥩', order: 4 },
  tk: { name: 'Tiefkühl', icon: '❄️', order: 5 },
  trocken: { name: 'Nudeln, Reis & Backen', icon: '🌾', order: 6 },
  konserven: { name: 'Konserven & Gläser', icon: '🥫', order: 7 },
  gewuerze: { name: 'Gewürze, Öl & Saucen', icon: '🧂', order: 8 },
  getraenke: { name: 'Getränke', icon: '🧃', order: 9 },
  drogerie: { name: 'Drogerie & Haushalt', icon: '🧴', order: 10 },
  sonst: { name: 'Sonstiges', icon: '🛒', order: 11 },
};

/** Bereiche in der Reihenfolge, in der ihr durch den Supermarkt geht (eigene Reihenfolge zuerst). */
export function bereichFolge(eigene = []) {
  const standard = Object.keys(KATEGORIEN).sort((a, b) => KATEGORIEN[a].order - KATEGORIEN[b].order);
  const gewaehlt = (eigene || []).filter((k) => KATEGORIEN[k]);
  return [...gewaehlt, ...standard.filter((k) => !gewaehlt.includes(k))];
}

export const LAGERORTE = {
  k: { name: 'Kühlschrank', icon: '🧊' },
  g: { name: 'Gefrierschrank', icon: '❄️' },
  v: { name: 'Vorratsschrank', icon: '🫙' },
};

const ROH = `
Paprika|obst|k||paprikas,paprikaschote,paprikaschoten,paprikaschote rot
Zucchini|obst|k||zucchino,zucchinis,zucchine
Tomaten|obst|k||tomate,paradeiser,paradeis,paradeisern,cocktailtomaten,cherrytomaten,kirschtomaten,rispentomaten
Gurke|obst|k||gurken,salatgurke,salatgurken
Karotten|obst|k||karotte,möhre,möhren,mohrrüben,gelbe rüben
Kartoffeln|obst|v||kartoffel,erdäpfel,erdapfel,erdäpfeln,erdäpfl,heurige
Süßkartoffel|obst|v||süßkartoffeln,suesskartoffel
Zwiebel|obst|v||zwiebeln,zwiebl,rote zwiebel,rote zwiebeln
Frühlingszwiebel|obst|k||frühlingszwiebeln,jungzwiebel,jungzwiebeln,lauchzwiebeln
Knoblauch|obst|v||knoblauchzehe,knoblauchzehen,knofl
Lauch|obst|k||porree,lauchstange,lauchstangen
Brokkoli|obst|k||broccoli,brokoli
Karfiol|obst|k||blumenkohl,karfiolröschen
Kohlrabi|obst|k||kohlrabis
Weißkraut|obst|k||kraut,weißkohl,krautkopf
Rotkraut|obst|k||rotkohl,blaukraut
Chinakohl|obst|k||
Kohl|obst|k||wirsing,kohlsprossen,rosenkohl
Spinat|obst|k||blattspinat,babyspinat,jungspinat
Salat|obst|k||blattsalat,häuptelsalat,häuptel,kopfsalat,eisbergsalat,eissalat,rucola,vogerlsalat,feldsalat,romanasalat,salatkopf
Champignons|obst|k||champignon,pilze,pilz,schwammerl,schwammerln,egerlinge,braune champignons
Melanzani|obst|k||aubergine,auberginen,melanzane
Kürbis|obst|v||hokkaido,butternuss,kürbisse
Sellerie|obst|k||knollensellerie,stangensellerie,staudensellerie,zeller
Rote Rüben|obst|k||rote rübe,rote bete,randig
Radieschen|obst|k||radieschen,radies
Fenchel|obst|k||fenchelknolle
Spargel|obst|k||spargeln,grüner spargel,weißer spargel
Mais|konserven|v||maiskolben,dosenmais
Avocado|obst|v||avocados
Ingwer|obst|k||ingwerknolle
Chili|obst|k||chilischote,chilischoten,pfefferoni,peperoni
Petersilie|obst|k||petersil,petersilie glatt
Schnittlauch|obst|k||
Basilikum|obst|k||basilikumblätter
Dill|obst|k||
Koriander|obst|k||frischer koriander
Minze|obst|k||pfefferminze
Kräuter|obst|k||frische kräuter
Äpfel|obst|v||apfel,äpfel,äpfeln
Birnen|obst|v||birne
Bananen|obst|v||banane
Orangen|obst|v||orange,orangen,apfelsine
Mandarinen|obst|v||mandarine,clementine,clementinen
Zitronen|obst|v||zitrone,zitronensaft
Limetten|obst|v||limette
Trauben|obst|k||weintrauben,weintraube,traube
Erdbeeren|obst|k||erdbeere,erdbeer
Himbeeren|obst|k||himbeere
Heidelbeeren|obst|k||heidelbeere,blaubeeren,blaubeere
Beeren|obst|k||beerenmix
Kiwi|obst|v||kiwis
Ananas|obst|v||
Mango|obst|v||mangos
Marillen|obst|v||marille,aprikose,aprikosen
Zwetschken|obst|v||zwetschke,zwetschgen,pflaumen,pflaume
Pfirsiche|obst|v||pfirsich,nektarine,nektarinen
Kirschen|obst|k||kirsche,weichseln
Melone|obst|v||wassermelone,honigmelone
Obst|obst|v||früchte
Gemüse|obst|k||suppengemüse,wurzelgemüse
Brot|brot|v||schwarzbrot,mischbrot,vollkornbrot,bauernbrot,brotlaib,roggenbrot,dinkelbrot
Gebäck|brot|v||semmel,semmeln,weckerl,weckerln,brötchen,kornspitz,kaisersemmel,salzstangerl
Toastbrot|brot|v||toast,toastscheiben
Baguette|brot|v||baguettes,stangenbrot
Croissants|brot|v||croissant,kipferl
Wraps|brot|v||tortillas,tortilla,wrap
Knäckebrot|brot|v||
Semmelbrösel|trocken|v||brösel,paniermehl,semmelbrösl
Knödelbrot|brot|v||semmelwürfel
Milch|milch|k|T|vollmilch,frischmilch,haltbarmilch,haltbare milch
Hafermilch|milch|k||haferdrink,sojamilch,mandelmilch,pflanzenmilch
Butter|milch|k|T|teebutter,süßrahmbutter
Margarine|milch|k||
Joghurt|milch|k|T|naturjoghurt,jogurt,griechisches joghurt,griechischer joghurt,joghurts
Topfen|milch|k|T|quark,magertopfen,speisetopfen
Sauerrahm|milch|k|T|saurer rahm,sauerrahm becher,schmand
Schlagobers|milch|k|T|obers,sahne,schlagsahne,rahm,kochobers
Crème fraîche|milch|k|T|creme fraiche,crème fraiche,creme fraîche
Frischkäse|milch|k|T|philadelphia,streichkäse
Mascarpone|milch|k|T|
Ricotta|milch|k|T|
Mozzarella|milch|k|T|mozarella,büffelmozzarella
Feta|milch|k|T|schafskäse,fetakäse,hirtenkäse
Parmesan|milch|k|T|parmigiano,grana padano,grana
Käse|milch|k|T|gouda,emmentaler,bergkäse,edamer,tilsiter,käsescheiben,reibkäse,geriebener käse,cheddar,gauda,pizzakäse
Halloumi|milch|k|T|grillkäse
Eier|milch|k|T|ei,eiern,freilandeier,bioeier
Buttermilch|milch|k|T|
Kefir|milch|k|T|
Hühnerbrust|fleisch|k|F|hühnerbrüste,hühnerfilet,hühnchen,hähnchen,hähnchenbrust,hühnerbrustfilet,huhn,hendl,hendlbrust,putenbrust,pute,putenfleisch,truthahn,hühnerkeulen,hühnerkeule,hendlhaxerl
Faschiertes|fleisch|k|F|hackfleisch,faschiertes fleisch,rinderfaschiertes,gemischtes faschiertes,hack
Rindfleisch|fleisch|k|F|rind,rindersteak,steak,steaks,gulaschfleisch,tafelspitz,beinscheibe,rindsgulasch
Schweinefleisch|fleisch|k|F|schwein,schweinsschnitzel,schnitzel,schnitzelfleisch,schweinskotelett,kotelett,karree,schopf,schweinebauch,bauchfleisch,schweinsbraten
Kalbfleisch|fleisch|k|F|kalb,kalbsschnitzel
Lammfleisch|fleisch|k|F|lamm,lammkoteletts
Speck|fleisch|k|F|frühstücksspeck,bacon,speckwürfel,bauchspeck,selchfleisch
Schinken|fleisch|k|F|kochschinken,schinkenscheiben,beinschinken,rohschinken,prosciutto
Wurst|fleisch|k|F|aufschnitt,extrawurst,salami,leberkäse,wurstscheiben,putenaufschnitt,mortadella
Würstel|fleisch|k|F|würstchen,frankfurter,wiener,käsekrainer,bratwurst,bratwürstel,debreziner,cabanossi
Lachs|fleisch|k|S|lachsfilet,räucherlachs,graved lachs
Forelle|fleisch|k|S|forellen,saibling,forellenfilet
Fisch|fleisch|k|S|fischfilet,kabeljau,dorsch,seelachs,pangasius,zander,hering,makrele,scholle
Garnelen|fleisch|k|S|shrimps,crevetten,scampi,garnele
Thunfisch|konserven|v|S|thunfischdose,thunfisch in dose
Sardinen|konserven|v|S|sardellen
Tofu|milch|k||räuchertofu,seidentofu
Tempeh|milch|k||
Fischstäbchen|tk|g|S|fischstäbchen
Tiefkühlerbsen|tk|g||erbsen,tk-erbsen,tk erbsen,grüne erbsen
Tiefkühlgemüse|tk|g||tk-gemüse,tk gemüse,gemüsemischung,rahmspinat
Tiefkühlbeeren|tk|g||tk-beeren,tk beeren,beerenmischung
Pommes|tk|g||pommes frites,kroketten,wedges
Pizza|tk|g|T|tiefkühlpizza,tk-pizza
Eis|tk|g|T|eiscreme,speiseeis
Blätterteig|tk|k|T|blätterteige
Pizzateig|tk|k||
Strudelteig|tk|k||
Nudeln|trocken|v||pasta,spaghetti,penne,fusilli,farfalle,tagliatelle,makkaroni,maccaroni,hörnchen,spirelli,rigatoni,linguine,bandnudeln,vollkornnudeln,suppennudeln,nockerl,spätzle,lasagneblätter,lasagneplatten,lasagne platten
Reis|trocken|v||basmatireis,basmati,jasminreis,risottoreis,langkornreis,vollkornreis,milchreis,naturreis
Couscous|trocken|v||bulgur,quinoa,hirse
Linsen|trocken|v||rote linsen,berglinsen,tellerlinsen
Kichererbsen|konserven|v||kichererbse
Bohnen|konserven|v||kidneybohnen,weiße bohnen,schwarze bohnen,bohnen dose,käferbohnen,fisolen,grüne bohnen
Haferflocken|trocken|v||haferflocke,porridge,flocken
Müsli|trocken|v||muesli,granola,cornflakes
Mehl|trocken|v||weizenmehl,glattes mehl,griffiges mehl,universalmehl,dinkelmehl,vollkornmehl
Zucker|trocken|v||kristallzucker,staubzucker,puderzucker,rohrzucker,brauner zucker,vanillezucker,gelierzucker
Backpulver|trocken|v||natron
Germ|milch|k||hefe,trockengerm,trockenhefe
Stärke|trocken|v||maizena,speisestärke,maisstärke
Grieß|trocken|v||weizengrieß
Polenta|trocken|v||maisgrieß
Nüsse|trocken|v||walnüsse,haselnüsse,mandeln,cashews,cashewkerne,erdnüsse,pinienkerne,nüsse gemischt,sonnenblumenkerne,kürbiskerne
Rosinen|trocken|v||trockenfrüchte,datteln,cranberries
Schokolade|trocken|v|T|schoko,kochschokolade,kuvertüre,zartbitterschokolade,schokotropfen
Kakao|trocken|v||kakaopulver
Honig|trocken|v|T|
Marmelade|konserven|v||konfitüre,konfiture,marillenmarmelade,erdbeermarmelade
Nutella|konserven|v|T|nougatcreme,schokocreme
Erdnussbutter|konserven|v||erdnussmus
Passierte Tomaten|konserven|v||passata,tomaten passiert,passierte paradeiser,stückige tomaten,tomatenstücke,dosentomaten,geschälte tomaten,tomaten aus der dose,pelati
Tomatenmark|konserven|v||paradeismark,tomatenmark tube
Kokosmilch|konserven|v||kokosnussmilch
Gurkerl|konserven|k||essiggurken,essiggurkerl,cornichons,gewürzgurken
Oliven|konserven|k||
Kapern|konserven|k||
Getrocknete Tomaten|konserven|v||
Sauerkraut|konserven|k||
Rote-Rüben-Salat|konserven|k||
Suppe|konserven|v||suppenwürfel,brühe,gemüsebrühe,rindsuppe,hühnersuppe,suppenpulver,bouillon,gemüsebouillon,fond
Salz|gewuerze|v||meersalz,jodsalz,kräutersalz
Pfeffer|gewuerze|v||schwarzer pfeffer,pfefferkörner
Paprikapulver|gewuerze|v||edelsüß,rosenpaprika,geräuchertes paprikapulver
Curry|gewuerze|v||currypulver,currypaste
Kümmel|gewuerze|v||kreuzkümmel,kumin
Oregano|gewuerze|v||
Thymian|gewuerze|v||
Rosmarin|gewuerze|v||
Majoran|gewuerze|v||
Zimt|gewuerze|v||zimtstange
Muskat|gewuerze|v||muskatnuss
Lorbeer|gewuerze|v||lorbeerblatt,lorbeerblätter
Gewürze|gewuerze|v||gewürz,gewürzmischung,italienische kräuter,kräuter der provence,pizzagewürz
Olivenöl|gewuerze|v||olivenoel,olivenöl extra vergine
Öl|gewuerze|v||sonnenblumenöl,rapsöl,pflanzenöl,speiseöl,kernöl,kürbiskernöl,sesamöl
Essig|gewuerze|v||balsamico,balsamicoessig,weinessig,apfelessig,apfelessig,aceto
Senf|gewuerze|k||estragonsenf,dijonsenf,kremser senf
Ketchup|gewuerze|k||tomatenketchup
Mayonnaise|gewuerze|k|T|mayo,mayonaise
Sojasauce|gewuerze|v||sojasoße,sojasoße,soja sauce,teriyaki
Pesto|gewuerze|k|T|basilikumpesto,pesto genovese
Sauce|gewuerze|v||soße,salatdressing,dressing,bbq sauce,grillsauce
Wasser|getraenke|v||mineralwasser,mineral,sprudel,stilles wasser
Saft|getraenke|v||apfelsaft,orangensaft,multivitaminsaft,fruchtsaft,traubensaft
Sirup|getraenke|v||holundersirup,himbeersirup
Limonade|getraenke|v||cola,almdudler,eistee,limo,spezi
Bier|getraenke|v||
Wein|getraenke|v||rotwein,weißwein,prosecco,sekt
Kaffee|getraenke|v||kaffeebohnen,kaffeepulver,kaffeekapseln,espresso
Tee|getraenke|v||teebeutel,früchtetee,kräutertee,schwarztee,grüner tee
Klopapier|drogerie|v||toilettenpapier,wc-papier,klopapier
Küchenrolle|drogerie|v||küchenpapier,haushaltsrolle
Taschentücher|drogerie|v||taschentuch,tempos,tempo
Spülmittel|drogerie|v||geschirrspülmittel,spüli,abwaschmittel
Geschirrspültabs|drogerie|v||spülmaschinentabs,tabs,geschirrspülertabs
Waschmittel|drogerie|v||weichspüler,waschpulver
Müllsäcke|drogerie|v||mistsackerl,müllbeutel,müllsackerl
Alufolie|drogerie|v||frischhaltefolie,backpapier,gefrierbeutel
Zahnpasta|drogerie|v||zahncreme,zahnbürste
Duschgel|drogerie|v||shampoo,seife,flüssigseife,duschbad
Windeln|drogerie|v||feuchttücher
Schwämme|drogerie|v||schwamm,putzschwamm,putzmittel,reiniger
`;

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFC').replace(/[„“"'.!?]/g, '').replace(/\s+/g, ' ').trim();
}

// Lookup-Tabelle aufbauen
export const LEBENSMITTEL = [];
export const INDEX = new Map();

for (const line of ROH.split('\n')) {
  const t = line.trim();
  if (!t) continue;
  const [name, cat, storage, diet, aliases] = t.split('|');
  const entry = { name, key: norm(name), cat, storage, diet: diet || '' };
  LEBENSMITTEL.push(entry);
  INDEX.set(entry.key, entry);
  for (const a of (aliases || '').split(',')) {
    const k = norm(a);
    if (k && !INDEX.has(k)) INDEX.set(k, entry);
  }
}

export { norm };
