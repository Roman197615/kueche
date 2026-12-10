// Ein paar österreichische Alltagsrezepte zum Ausprobieren (in der App löschbar).
const z = (qty, unit, name) => ({ qty, unit, name });

export const BEISPIELREZEPTE = [
  {
    title: 'Spaghetti Bolognese', servings: 4, tags: ['fleisch', 'warm', 'kinder'], meals: ['mittag', 'abend'],
    ingredients: [z(500, 'g', 'Spaghetti'), z(500, 'g', 'Faschiertes'), z(1, '', 'Zwiebel'), z(2, 'Zehe', 'Knoblauch'), z(2, '', 'Karotten'),
      z(500, 'ml', 'Passierte Tomaten'), z(2, 'EL', 'Tomatenmark'), z(2, 'EL', 'Olivenöl'), z(null, '', 'Salz'), z(null, '', 'Pfeffer'), z(50, 'g', 'Parmesan')],
    steps: ['Zwiebel, Knoblauch und Karotten fein würfeln.', 'Im Olivenöl anschwitzen, Faschiertes dazugeben und krümelig braten.',
      'Tomatenmark kurz mitrösten, passierte Tomaten dazu und 20 Minuten leise köcheln lassen.', 'Spaghetti bissfest kochen.', 'Mit Salz und Pfeffer abschmecken, mit Parmesan servieren.'],
    notes: '',
  },
  {
    title: 'Gemüsecurry mit Reis', servings: 4, tags: ['vegetarisch', 'vegan', 'warm', 'gesund'], meals: ['mittag', 'abend'],
    ingredients: [z(250, 'g', 'Reis'), z(2, '', 'Paprika'), z(1, '', 'Zucchini'), z(1, '', 'Zwiebel'), z(400, 'ml', 'Kokosmilch'),
      z(2, 'EL', 'Curry'), z(1, 'Dose', 'Kichererbsen'), z(1, 'Stk', 'Ingwer'), z(2, 'EL', 'Öl'), z(null, '', 'Salz')],
    steps: ['Reis nach Packungsangabe kochen.', 'Zwiebel und Ingwer fein hacken, Paprika und Zucchini würfeln.', 'Zwiebel und Ingwer in Öl anbraten, Currypulver kurz mitrösten.',
      'Gemüse und abgetropfte Kichererbsen dazugeben, mit Kokosmilch aufgießen und 15 Minuten köcheln.', 'Salzen und mit dem Reis servieren.'],
    notes: '',
  },
  {
    title: 'Erdäpfelgulasch', servings: 4, tags: ['fleisch', 'warm', 'kinder'], meals: ['mittag'],
    ingredients: [z(1, 'kg', 'Erdäpfel'), z(2, '', 'Zwiebeln'), z(4, 'Stk', 'Würstel'), z(2, 'EL', 'Paprikapulver'), z(1, 'EL', 'Tomatenmark'),
      z(750, 'ml', 'Suppe'), z(1, 'TL', 'Majoran'), z(1, 'TL', 'Kümmel'), z(2, 'EL', 'Öl'), z(null, '', 'Salz')],
    steps: ['Zwiebeln fein schneiden und in Öl goldbraun rösten.', 'Paprikapulver und Tomatenmark kurz mitrösten, mit Suppe aufgießen.',
      'Erdäpfel schälen, würfeln und dazugeben. Mit Majoran, Kümmel und Salz würzen.', 'Etwa 25 Minuten köcheln, bis die Erdäpfel weich sind.', 'Würstel in Scheiben schneiden und die letzten 5 Minuten mitziehen lassen.'],
    notes: 'Schmeckt am nächsten Tag noch besser.',
  },
  {
    title: 'Ofengemüse mit Feta', servings: 4, tags: ['vegetarisch', 'warm', 'gesund', 'schnell'], meals: ['mittag', 'abend'],
    ingredients: [z(2, '', 'Paprika'), z(2, '', 'Zucchini'), z(500, 'g', 'Erdäpfel'), z(1, '', 'Rote Zwiebel'), z(200, 'g', 'Feta'),
      z(3, 'EL', 'Olivenöl'), z(1, 'TL', 'Oregano'), z(null, '', 'Salz'), z(null, '', 'Pfeffer')],
    steps: ['Backrohr auf 200 °C Umluft vorheizen.', 'Erdäpfel in Spalten, Gemüse in grobe Stücke schneiden.', 'Mit Olivenöl, Oregano, Salz und Pfeffer mischen und auf ein Blech geben.',
      '25 Minuten backen, dann den Feta darüberbröseln und weitere 5 Minuten backen.'],
    notes: '',
  },
  {
    title: 'Kaiserschmarrn', servings: 4, tags: ['vegetarisch', 'warm', 'kinder', 'schnell'], meals: ['mittag', 'jause'],
    ingredients: [z(250, 'g', 'Mehl'), z(4, '', 'Eier'), z(375, 'ml', 'Milch'), z(2, 'EL', 'Zucker'), z(1, 'Prise', 'Salz'),
      z(40, 'g', 'Butter'), z(2, 'EL', 'Staubzucker'), z(1, 'Glas', 'Apfelmus')],
    steps: ['Eier trennen. Mehl, Milch, Dotter und Salz glatt rühren.', 'Eiklar mit Zucker steif schlagen und unterheben.', 'Butter in einer großen Pfanne schmelzen, Teig eingießen und bei mittlerer Hitze stocken lassen.',
      'Wenden, mit zwei Gabeln in Stücke reißen und fertig backen.', 'Mit Staubzucker bestreuen und mit Apfelmus servieren.'],
    notes: '',
  },
  {
    title: 'Overnight Oats mit Beeren', servings: 4, tags: ['vegetarisch', 'kalt', 'gesund', 'schnell', 'kinder'], meals: ['fruehstueck'],
    ingredients: [z(200, 'g', 'Haferflocken'), z(400, 'ml', 'Milch'), z(250, 'g', 'Joghurt'), z(2, 'EL', 'Honig'), z(200, 'g', 'Beeren')],
    steps: ['Haferflocken, Milch, Joghurt und Honig verrühren.', 'In Gläser füllen und über Nacht in den Kühlschrank stellen.', 'Morgens mit Beeren servieren.'],
    notes: '',
  },
  {
    title: 'Liptauer-Brot', servings: 4, tags: ['vegetarisch', 'kalt', 'schnell'], meals: ['jause', 'abend'],
    ingredients: [z(250, 'g', 'Topfen'), z(50, 'g', 'Butter'), z(1, 'TL', 'Paprikapulver'), z(1, 'TL', 'Kümmel'), z(1, 'TL', 'Senf'),
      z(1, '', 'Zwiebel'), z(1, 'Bund', 'Schnittlauch'), z(1, '', 'Brot'), z(null, '', 'Salz')],
    steps: ['Weiche Butter mit Topfen cremig rühren.', 'Zwiebel sehr fein hacken und mit Paprikapulver, Kümmel und Senf untermischen.', 'Mit Salz abschmecken, auf Brot streichen und mit Schnittlauch bestreuen.'],
    notes: '',
  },
  {
    title: 'Lachs mit Spinat und Erdäpfeln', servings: 4, tags: ['fisch', 'warm', 'gesund'], meals: ['mittag', 'abend'],
    ingredients: [z(4, '', 'Lachsfilet'), z(800, 'g', 'Erdäpfel'), z(500, 'g', 'Blattspinat'), z(2, 'Zehe', 'Knoblauch'), z(125, 'ml', 'Schlagobers'),
      z(1, '', 'Zitrone'), z(2, 'EL', 'Butter'), z(null, '', 'Salz'), z(null, '', 'Pfeffer')],
    steps: ['Erdäpfel in Salzwasser weich kochen.', 'Lachs salzen, pfeffern und in Butter je Seite 3–4 Minuten braten. Mit Zitrone beträufeln.',
      'Knoblauch anschwitzen, Spinat zusammenfallen lassen, Obers dazu und kurz einkochen.', 'Alles zusammen anrichten.'],
    notes: '',
  },
];
