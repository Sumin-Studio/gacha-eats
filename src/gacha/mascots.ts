import type { Mascot } from './themes';

/**
 * The mascots that pop up over a card, each holding a dish above its head.
 * They are drawn here from simple shapes in flat colours with one dark line
 * round them, so they read at the picture's pixel size. Only the head and
 * arms are drawn: the card hides the rest.
 */

type G = CanvasRenderingContext2D;

/** The picture's size, and where things sit in it. */
export const MASCOT_W = 520;
export const MASCOT_H = 500;
/** Everything below this line is behind the card. */
export const MASCOT_EDGE = 470;
const HEAD = { x: 260, y: 372 };
const DISH = { x: 260, y: 130 };

const LINE = '#474d66';
const LINE_W = 9;
const DARK = '#2c2e3a';

/** Add an oval to the path being built. */
function oval(g: G, x: number, y: number, rx: number, ry: number, turn = 0) {
  g.moveTo(x + rx * Math.cos(turn), y + rx * Math.sin(turn));
  g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
}

/** Add a closed shape through these points to the path being built. */
function poly(g: G, ...points: number[]) {
  g.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.closePath();
}

/** Fill a shape, and draw the dark line round it unless told not to. */
function part(g: G, fill: string, path: () => void, line = true) {
  g.beginPath();
  path();
  g.fillStyle = fill;
  g.fill();
  if (line) {
    g.lineWidth = LINE_W;
    g.strokeStyle = LINE;
    g.stroke();
  }
}

/** A fat line with the dark line round it: arms, trunks, horns, gills. */
function limb(g: G, fill: string, width: number, path: () => void) {
  g.beginPath();
  path();
  g.lineWidth = width + LINE_W * 2;
  g.strokeStyle = LINE;
  g.stroke();
  g.lineWidth = width;
  g.strokeStyle = fill;
  g.stroke();
}

/** A thin dark line: mouths, whiskers, brows. */
function ink(g: G, width: number, path: () => void, color = LINE) {
  g.beginPath();
  path();
  g.lineWidth = width;
  g.strokeStyle = color;
  g.stroke();
}

/** Draw only inside the head's outline, then put the outline back on top. */
function onHead(g: G, rx: number, ry: number, draw: () => void) {
  g.save();
  g.beginPath();
  oval(g, 0, 0, rx, ry);
  g.clip();
  draw();
  g.restore();
  ink(g, LINE_W, () => oval(g, 0, 0, rx, ry));
}

function eyes(g: G, apart = 46, y = -6, r = 11) {
  for (const side of [-1, 1]) {
    part(g, DARK, () => oval(g, side * apart, y, r, r * 1.2), false);
    part(g, '#ffffff', () => oval(g, side * apart - 3, y - 5, r * 0.34, r * 0.34), false);
  }
}

function blush(g: G, apart = 80, y = 30, color = '#f29aa8') {
  g.globalAlpha = 0.55;
  for (const side of [-1, 1]) part(g, color, () => oval(g, side * apart, y, 21, 12), false);
  g.globalAlpha = 1;
}

/** A little "w" of a mouth. */
function mouth(g: G, y = 36, w = 13) {
  ink(g, 5, () => {
    g.moveTo(-w, y);
    g.quadraticCurveTo(-w / 2, y + 11, 0, y);
    g.quadraticCurveTo(w / 2, y + 11, w, y);
  });
}

/** Both arms, up round the head to hold the dish. Drawn before the head, so it hides where they join. */
function arms(g: G, fill: string) {
  for (const side of [-1, 1]) {
    limb(g, fill, 44, () => {
      g.moveTo(HEAD.x + side * 112, HEAD.y + 76);
      g.quadraticCurveTo(HEAD.x + side * 158, HEAD.y - 64, HEAD.x + side * 88, DISH.y + 86);
    });
  }
}

// ---------- the dishes, drawn round (0, 0) ----------

/** The lower half of a bowl, with what is in it showing as an oval on top. */
function bowl(g: G, fill: string, inside: string, w = 100, deep = 66, y = 4) {
  part(g, fill, () => {
    g.moveTo(-w, y);
    g.bezierCurveTo(-w, y + deep * 1.25, w, y + deep * 1.25, w, y);
    g.closePath();
  });
  part(g, inside, () => oval(g, 0, y, w, 24));
}

const DISHES: Record<Mascot, (g: G) => void> = {
  // A bamboo steamer of dumplings.
  panda(g) {
    for (const x of [-56, 0, 56]) {
      part(g, '#fbf3e2', () => {
        g.moveTo(x - 34, 6);
        g.bezierCurveTo(x - 34, -44, x + 34, -44, x + 34, 6);
        g.closePath();
      });
      ink(g, 4, () => {
        g.moveTo(x - 10, -26);
        g.lineTo(x - 6, -12);
        g.moveTo(x + 2, -30);
        g.lineTo(x + 2, -14);
        g.moveTo(x + 14, -26);
        g.lineTo(x + 10, -12);
      });
    }
    part(g, '#e3be85', () => g.roundRect(-104, 0, 208, 66, 12));
    ink(g, 5, () => {
      g.moveTo(-104, 22);
      g.lineTo(104, 22);
      g.moveTo(-104, 44);
      g.lineTo(104, 44);
    }, '#c2975c');
  },

  // Two pieces of sushi on a board.
  cat(g) {
    part(g, '#c99a6b', () => g.roundRect(-108, 44, 216, 22, 6));
    part(g, '#fdfbf4', () => g.roundRect(-96, 4, 84, 42, 16));
    part(g, '#f29a6c', () => g.roundRect(-102, -20, 96, 34, 16));
    ink(g, 5, () => {
      for (const x of [-78, -54, -30]) {
        g.moveTo(x, -14);
        g.lineTo(x + 10, 8);
      }
    }, '#fbd3bd');
    part(g, '#fdfbf4', () => g.roundRect(14, 4, 84, 42, 16));
    part(g, '#f3d36c', () => g.roundRect(8, -20, 96, 34, 12));
    part(g, '#3f4d49', () => g.rect(44, -24, 24, 72));
  },

  // A stone bowl of rice with toppings and an egg.
  tiger(g) {
    bowl(g, '#4b4752', '#fbf5e6');
    const toppings: [number, number, string][] = [
      [-62, 2, '#7fae6a'],
      [-30, -10, '#e89a4e'],
      [30, -10, '#9a7358'],
      [62, 2, '#ecd27a'],
      [-34, 14, '#d9605a'],
      [36, 14, '#7fae6a'],
    ];
    for (const [x, y, color] of toppings) part(g, color, () => oval(g, x, y, 24, 10), false);
    part(g, '#ffffff', () => oval(g, 0, 2, 30, 14), false);
    part(g, '#f2b63c', () => oval(g, 0, 1, 11, 8), false);
    ink(g, LINE_W, () => oval(g, 0, 4, 100, 24));
  },

  // A bowl of curry, with flatbread.
  elephant(g) {
    part(g, '#eed5a3', () => {
      g.moveTo(-128, 30);
      g.bezierCurveTo(-150, -30, -92, -74, -60, -30);
      g.bezierCurveTo(-46, -8, -60, 34, -128, 30);
    });
    for (const [x, y] of [[-104, -4], [-84, -32], [-78, 4]]) part(g, '#c9a468', () => oval(g, x, y, 7, 5), false);
    bowl(g, '#d59a5c', '#d9792f', 96);
    ink(g, 6, () => {
      g.moveTo(-34, 6);
      g.bezierCurveTo(-10, -8, 14, 16, 40, 2);
    }, '#f6dcae');
    for (const [x, y] of [[-50, 0], [10, -6], [56, 8]]) part(g, '#7fae6a', () => oval(g, x, y, 8, 5), false);
  },

  // A taco.
  axolotl(g) {
    for (const x of [-64, -22, 22, 64]) part(g, '#8cc27a', () => oval(g, x, -22, 28, 24));
    for (const x of [-44, 2, 46]) part(g, '#d9605a', () => oval(g, x, -18, 13, 13), false);
    for (const x of [-20, 26]) part(g, '#f4cf59', () => g.rect(x - 14, -24, 28, 12), false);
    part(g, '#ecc56b', () => {
      g.moveTo(-104, -16);
      g.bezierCurveTo(-104, 96, 104, 96, 104, -16);
      g.closePath();
    });
    for (const [x, y] of [[-50, 18], [0, 40], [44, 14], [-14, 6]]) part(g, '#d6a94e', () => oval(g, x, y, 6, 6), false);
  },

  // A pizza.
  wolf(g) {
    part(g, '#e3b673', () => oval(g, 0, 0, 96, 74));
    part(g, '#d9584a', () => oval(g, 0, 0, 80, 60), false);
    part(g, '#f6da8a', () => oval(g, 0, 0, 72, 53), false);
    for (const [x, y] of [[-40, -16], [6, -30], [44, -6], [-14, 16], [28, 26]])
      part(g, '#cf5548', () => oval(g, x, y, 14, 11), false);
    for (const [x, y, turn] of [[-46, 18, 0.5], [18, 0, -0.4], [-8, -8, 1.1]])
      part(g, '#6fae6a', () => oval(g, x, y, 12, 6, turn), false);
  },

  // A bowl of noodle soup, with chopsticks.
  buffalo(g) {
    for (const lean of [0, 16]) {
      limb(g, '#b98a5e', 7, () => {
        g.moveTo(26 + lean, 6);
        g.lineTo(96 + lean, -84);
      });
    }
    bowl(g, '#fdfdf9', '#e0b06a');
    ink(g, 9, () => {
      g.moveTo(-88, 28);
      g.bezierCurveTo(-60, 62, 60, 62, 88, 28);
    }, '#6f93c9');
    ink(g, 6, () => {
      for (const y of [-2, 8]) {
        g.moveTo(-62, y);
        g.bezierCurveTo(-30, y - 12, -6, y + 12, 26, y);
      }
    }, '#fff4d6');
    part(g, '#b9806e', () => oval(g, 44, 4, 24, 9, -0.2), false);
    for (const [x, y] of [[-64, -8], [-14, -12], [66, 12]]) part(g, '#7fae6a', () => oval(g, x, y, 11, 6), false);
    part(g, '#d9534f', () => oval(g, 6, 12, 7, 5), false);
  },

  // A cup of coffee on a saucer.
  bear(g) {
    ink(g, 6, () => {
      for (const x of [-22, 22]) {
        g.moveTo(x, -50);
        g.bezierCurveTo(x - 16, -66, x + 16, -76, x, -94);
      }
    }, '#a9aec0');
    part(g, '#fdfcf8', () => oval(g, 0, 62, 112, 16));
    limb(g, '#fdfcf8', 13, () => g.arc(74, 12, 24, -1.2, 1.5));
    part(g, '#fdfcf8', () => {
      g.moveTo(-74, -30);
      g.lineTo(74, -30);
      g.bezierCurveTo(74, 40, 52, 60, 30, 60);
      g.lineTo(-30, 60);
      g.bezierCurveTo(-52, 60, -74, 40, -74, -30);
    });
    part(g, '#9a6b4c', () => oval(g, 0, -30, 74, 17));
    part(g, '#f3e2c8', () => {
      g.moveTo(0, -22);
      g.bezierCurveTo(-30, -36, -14, -46, 0, -34);
      g.bezierCurveTo(14, -46, 30, -36, 0, -22);
    }, false);
  },

  // A burger.
  eagle(g) {
    part(g, '#e2a45a', () => g.roundRect(-92, 38, 184, 32, [6, 6, 18, 18]));
    part(g, '#7a4e3c', () => g.roundRect(-98, 14, 196, 28, 12));
    part(g, '#f4cf59', () => poly(g, -98, 6, 98, 6, 98, 16, 66, 16, 50, 34, 34, 16, -98, 16));
    part(g, '#d9605a', () => g.roundRect(-90, -8, 180, 16, 8));
    part(g, '#8cc27a', () => {
      g.moveTo(-102, -8);
      for (let x = -102; x < 102; x += 34) g.quadraticCurveTo(x + 17, 10, x + 34, -8);
      g.lineTo(102, -18);
      g.lineTo(-102, -18);
      g.closePath();
    });
    part(g, '#e9ae62', () => {
      g.moveTo(-94, -16);
      g.bezierCurveTo(-94, -100, 94, -100, 94, -16);
      g.closePath();
    });
    for (const [x, y, turn] of [[-46, -50, 0.5], [-8, -66, -0.2], [34, -54, 0.3], [4, -36, 0.9], [56, -32, -0.5]])
      part(g, '#fbeed0', () => oval(g, x, y, 8, 4, turn), false);
  },

  // A cupcake with a cherry on top.
  bunny(g) {
    part(g, '#9ccfe4', () => poly(g, -64, 4, 64, 4, 48, 70, -48, 70));
    ink(g, 5, () => {
      for (const x of [-34, -11, 12, 35]) {
        g.moveTo(x * 1.2, 10);
        g.lineTo(x, 64);
      }
    }, '#ffffff');
    part(g, '#f6b3c8', () => oval(g, 0, -4, 80, 30));
    part(g, '#f6b3c8', () => oval(g, 0, -36, 58, 26));
    part(g, '#f6b3c8', () => oval(g, 0, -62, 36, 20));
    for (const [x, y, color] of [[-44, -2, '#8fb4e0'], [-10, -30, '#ecd27a'], [32, -8, '#8cc27a'], [18, -42, '#ffffff'], [-30, -36, '#ffffff']] as [number, number, string][])
      part(g, color, () => oval(g, x, y, 8, 4, x), false);
    ink(g, 5, () => {
      g.moveTo(0, -88);
      g.quadraticCurveTo(6, -106, 20, -110);
    });
    part(g, '#d9534f', () => oval(g, 0, -84, 15, 15));
  },

  // A bowl of rice with a pickled plum.
  chick(g) {
    part(g, '#fdfdf9', () => {
      g.moveTo(-92, 4);
      g.bezierCurveTo(-96, -40, -52, -70, -22, -62);
      g.bezierCurveTo(-8, -84, 36, -80, 44, -58);
      g.bezierCurveTo(84, -56, 100, -24, 92, 4);
      g.closePath();
    });
    part(g, '#d9534f', () => oval(g, 4, -40, 13, 12));
    part(g, '#6f93c9', () => {
      g.moveTo(-100, 2);
      g.bezierCurveTo(-100, 84, 100, 84, 100, 2);
      g.closePath();
    });
    ink(g, 7, () => {
      g.moveTo(-88, 24);
      for (let x = -88; x < 88; x += 44) g.bezierCurveTo(x + 11, 12, x + 33, 36, x + 44, 24);
    }, '#ffffff');
  },
};

// ---------- the heads, drawn round (0, 0) ----------

interface Look {
  /** The colour of the arms. */
  arm: string;
  /** What is behind the head: ears, horns, gills. */
  back?: (g: G) => void;
  /** The head and face. */
  head: (g: G) => void;
}

const BLACK = '#3d3f4c';

const LOOKS: Record<Mascot, Look> = {
  panda: {
    arm: BLACK,
    back(g) {
      for (const side of [-1, 1]) part(g, BLACK, () => oval(g, side * 92, -82, 38, 38));
    },
    head(g) {
      part(g, '#fbfaf5', () => oval(g, 0, 0, 122, 108));
      for (const side of [-1, 1]) {
        part(g, BLACK, () => oval(g, side * 48, -2, 27, 35, side * 0.42), false);
        part(g, '#ffffff', () => oval(g, side * 46, -6, 10, 10), false);
        part(g, DARK, () => oval(g, side * 45, -5, 5, 5), false);
      }
      part(g, BLACK, () => oval(g, 0, 28, 11, 8), false);
      mouth(g, 38);
      blush(g, 88, 38);
    },
  },

  cat: {
    arm: '#fffdf7',
    back(g) {
      g.lineJoin = 'round';
      for (const side of [-1, 1]) {
        part(g, '#fffdf7', () => poly(g, side * 108, -36, side * 94, -132, side * 30, -94));
        part(g, '#e98b8b', () => poly(g, side * 92, -62, side * 86, -108, side * 54, -88), false);
      }
    },
    head(g) {
      part(g, '#fffdf7', () => oval(g, 0, 0, 122, 108));
      onHead(g, 122, 108, () => {
        part(g, '#f0a868', () => oval(g, -74, -82, 62, 50), false);
        part(g, '#8a6a5a', () => oval(g, 80, -90, 44, 38), false);
      });
      // Eyes shut in a smile.
      ink(g, 6, () => {
        for (const side of [-1, 1]) {
          g.moveTo(side * 46 - 15, 0);
          g.quadraticCurveTo(side * 46, -20, side * 46 + 15, 0);
        }
      }, DARK);
      part(g, '#e98b8b', () => poly(g, -8, 20, 8, 20, 0, 30), false);
      mouth(g, 32);
      ink(g, 4, () => {
        for (const side of [-1, 1]) {
          g.moveTo(side * 70, 24);
          g.lineTo(side * 114, 14);
          g.moveTo(side * 70, 36);
          g.lineTo(side * 114, 42);
        }
      });
      blush(g, 82, 26);
    },
  },

  tiger: {
    arm: '#f0a24a',
    back(g) {
      for (const side of [-1, 1]) {
        part(g, '#f0a24a', () => oval(g, side * 90, -80, 36, 36));
        part(g, '#fff3df', () => oval(g, side * 90, -78, 17, 17), false);
      }
    },
    head(g) {
      part(g, '#f0a24a', () => oval(g, 0, 0, 122, 108));
      onHead(g, 122, 108, () => {
        part(g, '#fff3df', () => oval(g, 0, 46, 58, 42), false);
        const stripe = '#6b4636';
        part(g, stripe, () => poly(g, -10, -112, 10, -112, 0, -60), false);
        for (const side of [-1, 1]) {
          part(g, stripe, () => poly(g, side * 48, -104, side * 30, -108, side * 30, -66), false);
          part(g, stripe, () => poly(g, side * 126, -14, side * 126, 10, side * 84, 0), false);
          part(g, stripe, () => poly(g, side * 122, 30, side * 114, 52, side * 82, 36), false);
        }
      });
      eyes(g);
      part(g, '#b5564e', () => oval(g, 0, 26, 12, 8), false);
      mouth(g, 36);
      blush(g, 84, 30, '#f27d7d');
    },
  },

  elephant: {
    arm: '#b2c0d6',
    back(g) {
      for (const side of [-1, 1]) {
        part(g, '#b2c0d6', () => oval(g, side * 130, -6, 60, 80));
        part(g, '#e8b9c4', () => oval(g, side * 136, -4, 34, 54), false);
      }
    },
    head(g) {
      part(g, '#b2c0d6', () => oval(g, 0, 0, 112, 106));
      eyes(g, 52, -18);
      blush(g, 78, 14);
      limb(g, '#b2c0d6', 38, () => {
        g.moveTo(0, 12);
        g.bezierCurveTo(0, 62, 8, 82, 44, 72);
      });
      ink(g, 4, () => {
        g.moveTo(-14, 34);
        g.lineTo(14, 34);
        g.moveTo(-13, 52);
        g.lineTo(15, 54);
      });
    },
  },

  axolotl: {
    arm: '#f7bccb',
    back(g) {
      for (const side of [-1, 1]) {
        for (const tilt of [-0.7, 0, 0.7]) {
          limb(g, '#e77f9a', 24, () => {
            g.moveTo(side * 104, -10 + tilt * 30);
            g.lineTo(side * (104 + Math.cos(tilt) * 82), -10 + tilt * 30 + Math.sin(tilt) * 82);
          });
        }
      }
    },
    head(g) {
      part(g, '#f7bccb', () => oval(g, 0, 0, 128, 100));
      eyes(g, 66, -8, 9);
      ink(g, 5, () => {
        g.moveTo(-40, 22);
        g.quadraticCurveTo(0, 50, 40, 22);
      });
      blush(g, 92, 24, '#ee7f9c');
    },
  },

  wolf: {
    arm: '#a7b0be',
    back(g) {
      g.lineJoin = 'round';
      for (const side of [-1, 1]) {
        part(g, '#a7b0be', () => poly(g, side * 106, -44, side * 88, -150, side * 28, -96));
        part(g, '#e9b5bf', () => poly(g, side * 90, -70, side * 82, -122, side * 52, -92), false);
      }
    },
    head(g) {
      part(g, '#a7b0be', () => oval(g, 0, 0, 120, 106));
      onHead(g, 120, 106, () => {
        part(g, '#f6f1e7', () => {
          oval(g, 0, 70, 92, 66);
          oval(g, -56, 38, 46, 42);
          oval(g, 56, 38, 46, 42);
        }, false);
      });
      eyes(g, 46, -10);
      part(g, DARK, () => oval(g, 0, 24, 13, 9), false);
      mouth(g, 34);
      blush(g, 84, 34);
    },
  },

  buffalo: {
    arm: '#8f8996',
    back(g) {
      for (const side of [-1, 1]) {
        limb(g, '#efe6d2', 28, () => {
          g.moveTo(side * 66, -84);
          g.quadraticCurveTo(side * 156, -84, side * 150, -150);
        });
        part(g, '#8f8996', () => oval(g, side * 124, -36, 34, 19, side * 0.5));
      }
    },
    head(g) {
      part(g, '#8f8996', () => oval(g, 0, 0, 116, 106));
      onHead(g, 116, 106, () => part(g, '#c9c0c6', () => oval(g, 0, 56, 72, 46), false));
      eyes(g, 52, -16);
      for (const side of [-1, 1]) part(g, DARK, () => oval(g, side * 22, 44, 7, 10), false);
      ink(g, 7, () => {
        for (const x of [-16, 0, 16]) {
          g.moveTo(x, -104);
          g.lineTo(x * 1.6, -124);
        }
      });
      blush(g, 86, 20);
    },
  },

  bear: {
    arm: '#bd8d66',
    back(g) {
      for (const side of [-1, 1]) {
        part(g, '#bd8d66', () => oval(g, side * 92, -78, 37, 37));
        part(g, '#e6c7a6', () => oval(g, side * 92, -76, 18, 18), false);
      }
    },
    head(g) {
      part(g, '#bd8d66', () => oval(g, 0, 0, 122, 108));
      part(g, '#f1dfc6', () => oval(g, 0, 40, 50, 36), false);
      eyes(g);
      part(g, '#4a3a36', () => oval(g, 0, 24, 13, 9), false);
      mouth(g, 34);
      blush(g, 86, 30);
    },
  },

  eagle: {
    arm: '#7c5d49',
    back(g) {
      g.lineJoin = 'round';
      part(g, '#fdfcf6', () => poly(g, -44, -84, -28, -134, -8, -100, 4, -144, 18, -100, 38, -130, 46, -84));
    },
    head(g) {
      part(g, '#fdfcf6', () => oval(g, 0, 0, 118, 106));
      onHead(g, 118, 106, () => {
        for (const x of [-76, 0, 76]) part(g, '#7c5d49', () => oval(g, x, 112, 50, 42), false);
      });
      eyes(g, 48, -4);
      ink(g, 9, () => {
        for (const side of [-1, 1]) {
          g.moveTo(side * 74, -36);
          g.lineTo(side * 26, -22);
        }
      });
      g.lineJoin = 'round';
      part(g, '#f0bf4d', () => {
        g.moveTo(-26, 12);
        g.lineTo(26, 12);
        g.bezierCurveTo(26, 40, 12, 60, -2, 64);
        g.bezierCurveTo(-8, 44, -26, 40, -26, 12);
      });
      blush(g, 84, 28);
    },
  },

  bunny: {
    arm: '#fffaf5',
    back(g) {
      for (const side of [-1, 1]) {
        part(g, '#fffaf5', () => oval(g, side * 122, -8, 31, 76, side * -0.2));
        part(g, '#f5b8c6', () => oval(g, side * 124, -4, 15, 52, side * -0.2), false);
      }
    },
    head(g) {
      part(g, '#fffaf5', () => oval(g, 0, 0, 114, 106));
      eyes(g, 44, -6);
      part(g, '#e98b8b', () => oval(g, 0, 22, 9, 6), false);
      mouth(g, 30);
      blush(g, 78, 30);
    },
  },

  chick: {
    arm: '#f8d976',
    back(g) {
      ink(g, 9, () => {
        for (const x of [-14, 0, 14]) {
          g.moveTo(x, -100);
          g.lineTo(x * 1.8, -126);
        }
      });
    },
    head(g) {
      part(g, '#f8d976', () => oval(g, 0, 0, 118, 106));
      eyes(g, 50, -8);
      g.lineJoin = 'round';
      part(g, '#ee9a3f', () => poly(g, -17, 14, 17, 14, 0, 38));
      blush(g, 84, 26);
    },
  },
};

/** Paint a mascot holding up its dish. The canvas is MASCOT_W by MASCOT_H, clear where nothing is drawn. */
export function paintMascot(kind: Mascot): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = MASCOT_W;
  c.height = MASCOT_H;
  const g = c.getContext('2d');
  if (!g) return c;
  const look = LOOKS[kind];
  g.lineCap = 'round';
  g.lineJoin = 'round';

  arms(g, look.arm);

  g.save();
  g.translate(HEAD.x, HEAD.y);
  look.back?.(g);
  look.head(g);
  g.restore();

  g.save();
  g.translate(DISH.x, DISH.y);
  DISHES[kind](g);
  g.restore();

  // Paws, over the bottom of the dish, so it looks held.
  for (const side of [-1, 1]) part(g, look.arm, () => oval(g, HEAD.x + side * 88, DISH.y + 80, 25, 23));
  return c;
}
