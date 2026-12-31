// Działy w kolejności chodzenia po sklepie (kolejność zmienisz w Ustawieniach).
const DZIALY = [
  ['ow', 'Owoce i warzywa', '🥕'],
  ['pi', 'Pieczywo', '🥖'],
  ['lo', 'Lodówka', '🧀'],
  ['mi', 'Mięso i ryby', '🥩'],
  ['mr', 'Mrożonki', '🧊'],
  ['sp', 'Spiżarnia', '🥫'],
  ['na', 'Napoje', '🧃'],
  ['sl', 'Słodycze i przekąski', '🍫'],
  ['ch', 'Chemia', '🧴'],
  ['hi', 'Higiena', '🧻'],
  ['in', 'Inne', '🛍️'],
];

// Produkty startowe: "ikona nazwa|kod:numer zdjęcia" (zdjęcie z Open Food Facts, jeśli jest).
const START = {
  ow: `🍌 Banany;🍎 Jabłka;🍐 Gruszki;🍋 Cytryny;🍊 Pomarańcze;🍊 Mandarynki;🍇 Winogrona;🍓 Truskawki;🫐 Borówki;🥝 Kiwi;🥑 Awokado;🍅 Pomidory;🍅 Pomidorki koktajlowe;🥒 Ogórki;🥒 Ogórki kiszone;🫑 Papryka;🥕 Marchew;🥔 Ziemniaki;🧅 Cebula;🧄 Czosnek;🥬 Sałata;🥗 Mix sałat z rukolą|4056489281801:1;🥦 Brokuł;🥬 Kapusta;🍄 Pieczarki;🥬 Szczypiorek;🌿 Natka pietruszki;🥕 Włoszczyzna;🌽 Kukurydza w kolbach;🎃 Cukinia`,
  pi: `🍞 Chleb;🍞 Chleb pełnoziarnisty|14251837:1;🥖 Bagietka;🥐 Bułki;🍞 Chleb tostowy;🌯 Tortilla|20501396:17;🍞 Bułka tarta`,
  lo: `🥛 Mleko 2%|5900512988009:1;🥛 Mleko bez laktozy;🧈 Masło|0944511987903:1;🥚 Jajka|4056489119760:1;🧀 Ser Gouda|20207786:1;🧀 Ser Edam|5900120064935:1;🧀 Ser tylżycki|20933487:1;🧀 Mozzarella;🧀 Ser sałatkowy (feta)|4056489196921:2;🧀 Brie|20980382:1;🧀 Parmezan;🥣 Twaróg|20382421:1;🥣 Serek wiejski|5900512987569:1;🥣 Serek homogenizowany|5900531011054:1;🥣 Jogurt naturalny;🥣 Jogurt owocowy;🥣 Skyr|20692230:52;🥛 Kefir|2472188001748:1;🥛 Śmietana 18%|5900512988337:1;🥛 Śmietanka 12%|5900120023246:1;🥛 Śmietana 30%;🫘 Hummus|4056489339052:1;🧊 Tofu|4056489068204:11;🌿 Pesto|4056489468622:1;🥟 Pierogi ze szpinakiem|4056489180838:1`,
  mi: `🍗 Filet z kurczaka|2837410005077:1;🍗 Udka z kurczaka;🥩 Mięso mielone;🥩 Schab;🥩 Wołowina;🥓 Boczek;🍖 Szynka|5901204016970:1;🌭 Parówki;🌭 Kiełbasa żywiecka|20341497:1;🌭 Kiełbasa krakowska|4056489059974:1;🐟 Łosoś|2824454003046:1;🐟 Śledzie;🐟 Makrela wędzona`,
  mr: `🥦 Warzywa na patelnię|20859992:1;🍕 Pizza mrożona|4056489119081:1;🍟 Frytki|3560070686148:2;🍓 Owoce mrożone;🥬 Szpinak mrożony;🐟 Paluszki rybne;🍨 Lody`,
  sp: `🍝 Makaron spaghetti|4088600117638:1;🍝 Makaron świderki;🍚 Ryż|20053963:1;🌾 Kasza gryczana|5900977011489:2;🌾 Kasza jęczmienna;🌾 Mąka pszenna|20052652:1;🥣 Płatki owsiane|5900977012066:1;🥣 Płatki śniadaniowe;🍬 Cukier|5906340630011:1;🍬 Cukier wanilinowy|20270797:1;🧂 Sól;🌶️ Pieprz;🌶️ Papryka słodka mielona|20131074:1;🫗 Olej rzepakowy|20753504:1;🫒 Oliwa z oliwek;🥫 Passata pomidorowa|5901844101685:1;🥫 Koncentrat pomidorowy|28019527:1;🥫 Pomidory krojone;🥫 Ketchup;🥫 Majonez|0944762212540:1;🥫 Musztarda|4056489358923:1;🐟 Tuńczyk w puszce;🥫 Fasola czerwona|3083680077699:1;🌽 Kukurydza w puszce|3083680086936:7;🫘 Ciecierzyca;🍯 Miód|5901749009406:1;🍓 Dżem|4056489717898:1;🥜 Masło orzechowe;🍲 Kostki rosołowe;🍞 Drożdże`,
  na: `💧 Woda niegazowana|20055998:2;💧 Woda gazowana;🧃 Sok pomarańczowy|4056489248989:1;🧃 Sok jabłkowy;🥤 Cola;🥤 Napój gazowany|20046125:5;☕ Kawa mielona|3560070755370:1;☕ Kawa ziarnista;🍵 Herbata czarna|5014328011001:1;🍵 Herbata owocowa;🍺 Piwo;🍷 Wino;☕ Kakao`,
  sl: `🍫 Czekolada mleczna;🍫 Czekolada gorzka;🍪 Ciastka;🍬 Żelki|4056489302513:2;🍿 Popcorn;🥔 Chipsy|4056489486428:4;🥨 Paluszki;🥜 Orzeszki ziemne|20984205:5;🥜 Mieszanka orzechów|20047238:68;🍫 Batony;🍘 Wafle ryżowe|4056489060949:1;🍮 Kisiel|20497477:1;🍮 Budyń`,
  ch: `🧴 Płyn do naczyń;🧼 Kapsułki do zmywarki;🧂 Sól do zmywarki;🧴 Nabłyszczacz do zmywarki;🧺 Proszek do prania;🧺 Kapsułki do prania;🧺 Płyn do płukania;🧴 Płyn do podłóg;🧴 Płyn do szyb;🚽 Płyn do WC;🚽 Kostka do WC;🧴 Odkamieniacz;🧽 Gąbki do naczyń;🧻 Ścierki;🗑️ Worki na śmieci 35 l;🗑️ Worki na śmieci 60 l`,
  hi: `🧻 Papier toaletowy;🧻 Ręcznik papierowy;🤧 Chusteczki higieniczne;🧼 Mydło w płynie;🧴 Żel pod prysznic;🧴 Szampon;🦷 Pasta do zębów;🪥 Szczoteczki do zębów;🧴 Dezodorant;🧴 Krem do rąk;🪒 Maszynki do golenia;🧻 Waciki;🩹 Plastry`,
  in: `🔋 Baterie AA;🔋 Baterie AAA;💡 Żarówka;📦 Folia aluminiowa;📄 Papier do pieczenia;📦 Folia spożywcza;🛍️ Woreczki śniadaniowe;🕯️ Świeczki;🐱 Karma dla kota;🐶 Karma dla psa;🌸 Kwiaty`,
};

// Rozpoznawanie działu po słowach z nazwy i kategorii z bazy. Pierwsze trafienie wygrywa.
const REGULY = [
  ['mr', /mrozon|frozen|\blody\b|ice-cream|frytki|sorbet/],
  ['ch', /do naczyn|zmywar|prania|pluka|podlog|do szyb|\bwc\b|odkamien|wybiel|household|detergent|cleaning|gabk|scierk|worki na/],
  ['hi', /szampon|mydl|\bzel\b pod|pasta do zeb|toalet|recznik pap|chusteczk|dezodor|krem do|do twarzy|do ciala|toothpaste|shampoo|soap|lotion|deodorant|podpask|pielusz|hygiene|body/],
  ['mi', /meats|hams|sausages|poultry|chicken|fishes|seafood|salmon|kurcza|indyk|wieprz|wolow|kielbas|szynk|boczek|parowk|kabanos|losos|sledz|makrel|poledw|mielone|dorsz|krewet/],
  ['sl', /chocolate|candies|biscuits|cookies|confection|crisps|chips|snacks|czekolad|ciast|cukierk|zelki|baton|wafel|wafle|chrupki|paluszki|praliny|mleczko|orzesz|nuts/],
  ['na', /beverages|drinks|juices|waters|sodas|beers|wines|teas|coffees|\bsok\b|\bwod[ay]\b|napoj|piwo|wino|herbat|kawa|cola|lemoniad/],
  ['pi', /breads|chleb|bulk[ai]|bagiet|tortill|rogal|\btost|bakery/],
  ['lo', /dairies|cheeses|yogurts|milks|butters|eggs|creams|\bser\b|serek|jogurt|mleko|maslo|smietan|twarog|kefir|maslank|skyr|jajk|jaja|hummus|tofu|quarks|refrigerated/],
  ['ow', /fresh-fruits|fresh-vegetables|salads|salat|pomidory|ogork|jabl|banan|ziemniak|cebul|marchew/],
  ['sp', /pastas|rices|flours|sauces|canned|spices|oils|cereals|spreads|makaron|\bryz\b|kasza|maka|cukier|\bsol\b|\bolej\b|oliw|sos\b|ketchup|majonez|platki|konserw|dzem|miod|zupa|przypraw/],
];
