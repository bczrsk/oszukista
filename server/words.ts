// Baza polskich haseł: 9 kategorii × 3 poziomy trudności (~540 haseł).
import type { CategoryId, Difficulty } from '../shared/types.js';

type Level = 'easy' | 'medium' | 'hard';
type Bank = Record<Exclude<CategoryId, 'losowe'>, Record<Level, string>>;

const RAW: Bank = {
  jedzenie: {
    easy: 'Pizza,Hamburger,Lody,Banan,Jabłko,Czekolada,Spaghetti,Frytki,Kanapka,Jajecznica,Pierogi,Zupa pomidorowa,Arbuz,Popcorn,Naleśniki,Chleb,Ser,Truskawka,Hot dog,Tort',
    medium: 'Sushi,Bigos,Rosół,Kebab,Gofry,Pączek,Kotlet schabowy,Żurek,Lasagne,Rogalik,Tacos,Sernik,Gołąbki,Ananas,Awokado,Kiełbasa,Barszcz,Placki ziemniaczane,Budyń,Krewetki',
    hard: 'Tiramisu,Risotto,Hummus,Kimchi,Fondue,Tatar,Carpaccio,Oscypek,Faworki,Kutia,Ratatouille,Falafel,Kaszanka,Makowiec,Pad thai,Guacamole,Ramen,Szarlotka,Flaki,Bruschetta',
  },
  zwierzeta: {
    easy: 'Pies,Kot,Krowa,Koń,Słoń,Lew,Żyrafa,Małpa,Kura,Świnia,Ryba,Pszczoła,Królik,Tygrys,Niedźwiedź,Wąż,Żaba,Motyl,Kaczka,Owca',
    medium: 'Pingwin,Delfin,Kangur,Wiewiórka,Sowa,Jeż,Lis,Krokodyl,Zebra,Wielbłąd,Rekin,Papuga,Żółw,Bóbr,Ośmiornica,Hipopotam,Flaming,Panda,Koala,Nietoperz',
    hard: 'Kameleon,Leniwiec,Mrówkojad,Dziobak,Pancernik,Żubr,Łoś,Kret,Meduza,Konik morski,Surykatka,Lemur,Tukan,Pelikan,Skorpion,Modliszka,Ślimak,Gekon,Alpaka,Narwal',
  },
  sport: {
    easy: 'Piłka nożna,Koszykówka,Pływanie,Tenis,Bieganie,Jazda na rowerze,Siatkówka,Boks,Narciarstwo,Łyżwiarstwo,Gol,Bramkarz,Medal,Olimpiada,Skakanka,Gimnastyka,Kręgle,Ping-pong,Rolki,Deskorolka',
    medium: 'Skoki narciarskie,Hokej,Golf,Szermierka,Judo,Maraton,Surfing,Wspinaczka,Żużel,Piłka ręczna,Rzut oszczepem,Kolarstwo,Snowboard,Karate,Wioślarstwo,Badminton,Rugby,Sędzia,Rzut karny,Formuła 1',
    hard: 'Curling,Biathlon,Krykiet,Polo,Skok o tyczce,Pięciobój,Bobsleje,Kajakarstwo,Trójskok,Sumo,Parkour,Lacrosse,Saneczkarstwo,Spalony,Dogrywka,Hat-trick,Kibic,Doping,Triathlon,Łucznictwo',
  },
  filmy: {
    easy: 'Shrek,Harry Potter,Titanic,Gwiezdne Wojny,Król Lew,Kraina Lodu,Spider-Man,Batman,Toy Story,Kevin sam w domu,Piraci z Karaibów,Gdzie jest Nemo,Minionki,Avengers,Superman,Scooby-Doo,Smerfy,Auta,Simpsonowie,Kubuś Puchatek',
    medium: 'Władca Pierścieni,Matrix,Park Jurajski,Gra o tron,Przyjaciele,Stranger Things,Szczęki,Avatar,Wiedźmin,Breaking Bad,Ojciec chrzestny,Rocky,Indiana Jones,Powrót do przyszłości,Ranczo,Squid Game,Pogromcy duchów,Świat według Kiepskich,Barbie,Terminator',
    hard: 'Incepcja,Pulp Fiction,Forrest Gump,Gladiator,Interstellar,Seksmisja,Miś,Rejs,Dom z papieru,Peaky Blinders,Sherlock,Joker,Oppenheimer,Chłopi,Psy,Czterej pancerni i pies,Lśnienie,Milczenie owiec,Diuna,Truman Show',
  },
  gry: {
    easy: 'Minecraft,Mario,Tetris,Pac-Man,Fortnite,Sonic,Pokemon,Angry Birds,Roblox,The Sims,FIFA,GTA,Among Us,Snake,Candy Crush,Subway Surfers,Pasjans,Saper,Need for Speed,Call of Duty',
    medium: 'Wiedźmin 3,Cyberpunk 2077,League of Legends,Counter-Strike,Zelda,Overwatch,World of Warcraft,Rocket League,Fall Guys,Doom,Diablo,Half-Life,Portal,Skyrim,Fallout,Hearthstone,Clash Royale,Animal Crossing,Mortal Kombat,Street Fighter',
    hard: 'Dark Souls,Hollow Knight,Stardew Valley,Terraria,Elden Ring,Hitman,This War of Mine,Dying Light,Frostpunk,Heroes III,StarCraft,Age of Empires,Civilization,Factorio,Celeste,Undertale,Baldurs Gate,Dota 2,Crash Bandicoot,Tomb Raider',
  },
  przedmioty: {
    easy: 'Krzesło,Telefon,Parasol,Klucz,Lampa,Zegar,Okulary,Szczoteczka do zębów,Książka,Plecak,Łóżko,Lustro,Kubek,Telewizor,Długopis,Nożyczki,Poduszka,Balon,Świeca,Buty',
    medium: 'Mikrofalówka,Odkurzacz,Pilot,Latarka,Termometr,Kalkulator,Słuchawki,Drabina,Młotek,Wiertarka,Kompas,Budzik,Żelazko,Walizka,Hulajnoga,Lornetka,Suszarka,Ładowarka,Patelnia,Pendrive',
    hard: 'Metronom,Klepsydra,Stetoskop,Waga kuchenna,Gramofon,Akwarium,Wachlarz,Durszlak,Tarka,Sztaluga,Teleskop,Kalejdoskop,Maszyna do szycia,Cyrkiel,Abażur,Pumeks,Monokl,Hamak,Taśma klejąca,Przedłużacz',
  },
  miejsca: {
    easy: 'Szkoła,Plaża,Szpital,Kino,Zoo,Lotnisko,Kościół,Las,Basen,Sklep,Restauracja,Park,Biblioteka,Góry,Kuchnia,Łazienka,Dworzec,Plac zabaw,Cyrk,Stadion',
    medium: 'Paryż,Egipt,Muzeum,Więzienie,Siłownia,Kosmos,Pustynia,Wulkan,Zamek,Wenecja,Salon fryzjerski,Statek,Apteka,Cmentarz,Bank,Teatr,Fabryka,Wesołe miasteczko,Kraków,Nowy Jork',
    hard: 'Antarktyda,Wieliczka,Machu Picchu,Hogwart,Stacja kosmiczna,Las Vegas,Latarnia morska,Oceanarium,Opera,Laboratorium,Sauna,Ambasada,Hel,Bałtyk,Tatry,Malbork,Watykan,Sahara,Kasyno,Karczma',
  },
  osoby: {
    easy: 'Robert Lewandowski,Mikołaj Kopernik,Maria Skłodowska-Curie,Fryderyk Chopin,Święty Mikołaj,Adam Małysz,Albert Einstein,Elvis Presley,Michael Jackson,Leonardo da Vinci,Cristiano Ronaldo,Leo Messi,Kleopatra,Napoleon,Iga Świątek,Jan Paweł II,Mozart,Elon Musk,Taylor Swift,Shakira',
    medium: 'Adam Mickiewicz,Lech Wałęsa,Mieszko I,Bolesław Chrobry,Juliusz Cezar,William Szekspir,Pablo Picasso,Vincent van Gogh,Usain Bolt,Michael Jordan,Charlie Chaplin,Marilyn Monroe,Freddie Mercury,Steve Jobs,Bill Gates,Robert Kubica,Justyna Kowalczyk,Henryk Sienkiewicz,Isaac Newton,Neil Armstrong',
    hard: 'Nikola Tesla,Jan Matejko,Stanisław Lem,Wisława Szymborska,Andrzej Wajda,Tadeusz Kościuszko,Józef Piłsudski,Zbigniew Boniek,Czesław Niemen,Krzysztof Kieślowski,Salvador Dali,Frida Kahlo,Sokrates,Aleksander Wielki,Joanna d’Arc,Galileusz,Karol Darwin,Marco Polo,Krzysztof Kolumb,Harry Houdini',
  },
  zawody: {
    easy: 'Lekarz,Nauczyciel,Policjant,Strażak,Kucharz,Pilot,Fryzjer,Piekarz,Rolnik,Listonosz,Kierowca,Dentysta,Weterynarz,Sprzedawca,Piosenkarz,Aktor,Malarz,Piłkarz,Żołnierz,Pielęgniarka',
    medium: 'Astronauta,Programista,Architekt,Hydraulik,Elektryk,Mechanik,Sędzia sądowy,Prawnik,Dziennikarz,Fotograf,Kelner,Ratownik,Stolarz,Ogrodnik,Bibliotekarz,Detektyw,Pszczelarz,Krawiec,Iluzjonista,Youtuber',
    hard: 'Archeolog,Kominiarz,Sommelier,Notariusz,Kaskader,Treser,Grabarz,Ślusarz,Dietetyk,Animator,Tłumacz,Meteorolog,Kurator,Złotnik,Florysta,Księgowy,Barman,Steward,Akrobata,Rzeźbiarz',
  },
};

export interface WordEntry {
  word: string;
  category: Exclude<CategoryId, 'losowe'>;
  level: Level;
}

export const WORDS: WordEntry[] = Object.entries(RAW).flatMap(([cat, levels]) =>
  (Object.entries(levels) as [Level, string][]).flatMap(([level, list]) =>
    list.split(',').map((w) => ({ word: w.trim(), category: cat as WordEntry['category'], level })),
  ),
);

export const WORD_COUNT = WORDS.length;

/** Losuje hasło zgodne z ustawieniami, unikając już użytych w pokoju. */
export function pickWord(categories: CategoryId[], difficulty: Difficulty, used: Set<string>): WordEntry {
  const cats = categories.includes('losowe') || categories.length === 0 ? null : new Set(categories);
  let pool = WORDS.filter(
    (w) => (!cats || cats.has(w.category)) && (difficulty === 'mixed' || w.level === difficulty),
  );
  if (pool.length === 0) pool = WORDS;
  let fresh = pool.filter((w) => !used.has(w.word));
  if (fresh.length === 0) {
    // wszystkie hasła wykorzystane — zaczynamy od nowa w tej puli
    pool.forEach((w) => used.delete(w.word));
    fresh = pool;
  }
  return fresh[Math.floor(Math.random() * fresh.length)];
}

/** Normalizacja do porównań: małe litery, bez polskich znaków i interpunkcji. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** Czy zgadywanie Oszukisty jest poprawne (toleruje drobne literówki). */
export function isCorrectGuess(guess: string, word: string): boolean {
  const g = normalize(guess);
  const w = normalize(word);
  if (!g) return false;
  if (g === w) return true;
  const tolerance = w.length >= 9 ? 2 : w.length >= 5 ? 1 : 0;
  return levenshtein(g, w) <= tolerance;
}

/** Czy skojarzenie zdradza hasło wprost. */
export function revealsWord(clue: string, word: string): boolean {
  const c = normalize(clue);
  const w = normalize(word);
  if (w.length < 3) return c === w;
  if (c.includes(w)) return true;
  // hasła wielowyrazowe: żaden znaczący wyraz hasła nie może się pojawić
  return word
    .split(/[\s-]+/)
    .map(normalize)
    .filter((p) => p.length >= 4)
    .some((p) => c.includes(p));
}
