/**
 * What each cuisine's card wears: a big word in the cuisine's own writing,
 * the two colours behind that word, and the mascot that peeks over the card
 * holding something to eat.
 *
 * To add a cuisine, add a line here. A cuisine with no line gets its own
 * name as the word and the chick with a bowl of rice.
 */

export type Mascot =
  | 'panda'
  | 'cat'
  | 'tiger'
  | 'elephant'
  | 'axolotl'
  | 'wolf'
  | 'buffalo'
  | 'bear'
  | 'eagle'
  | 'bunny'
  | 'owl'
  | 'mouse'
  | 'dog'
  | 'chick';

export interface Theme {
  /** The big word. A space breaks it into two rows. */
  word: string;
  /** The colours behind the word: the one next to the letters, then the one further out. Muted, not neon. */
  colors: [string, string];
  /** Who holds the food up. Each mascot brings its own dish (see mascots.ts). */
  mascot: Mascot;
}

const THEMES: Record<string, Theme> = {
  Chinese: { word: '中国', colors: ['#cf5a48', '#e8c26a'], mascot: 'panda' },
  Japanese: { word: '日本', colors: ['#d4637f', '#8fb4e0'], mascot: 'cat' },
  Korean: { word: '한국', colors: ['#5577b8', '#e08a8a'], mascot: 'tiger' },
  Indian: { word: 'भारत', colors: ['#dd8a35', '#6aa97d'], mascot: 'elephant' },
  Mexican: { word: 'México', colors: ['#4a9a6e', '#de6a55'], mascot: 'axolotl' },
  Italian: { word: 'Italia', colors: ['#56a06a', '#d6604f'], mascot: 'wolf' },
  Vietnamese: { word: 'Việt Nam', colors: ['#d15a48', '#e9c659'], mascot: 'buffalo' },
  Café: { word: 'Café', colors: ['#8f6a52', '#e2c79d'], mascot: 'bear' },
  American: { word: 'USA', colors: ['#4f71b3', '#d66464'], mascot: 'eagle' },
  Dessert: { word: 'Sweets', colors: ['#d480a6', '#9ccfe4'], mascot: 'bunny' },
  Bar: { word: 'Bar', colors: ['#7d66a3', '#e3a65e'], mascot: 'owl' },
  European: { word: 'Europa', colors: ['#4f6fb3', '#e3c05a'], mascot: 'mouse' },
  Sando: { word: 'Sando', colors: ['#d79a40', '#7fb06c'], mascot: 'dog' },
};

export function themeFor(cuisine: string): Theme {
  return THEMES[cuisine] ?? { word: cuisine, colors: ['#6f7fa8', '#a9c4e6'], mascot: 'chick' };
}
