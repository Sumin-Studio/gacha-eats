// The list of places the machine can hand out.
// Placeholders for now: swap these for the real list. The names are made up,
// and so are the scores and review counts beside them.
export interface Restaurant {
  name: string;
  /**
   * What kind of food it is. Shown as a tag in the list, can be left out in
   * the configurations, and picks the card's word and mascot (gacha/themes.ts).
   */
  cuisine: string;
  /** What the place is known for, shown after the cuisine on the card: what to order, the suburb. */
  note?: string;
  /** Its review score out of 5, and how many reviews that is from. Left out, the card has no reviews line. */
  rating?: number;
  reviews?: number;
  /** Its street address, shown on the map. */
  address?: string;
  /**
   * Photos of the place: where each picture is, either a file in `public/`
   * (`/photos/ramen-1.jpg`) or a web address that lets other sites use it.
   * The card shows the first two beside the map. Left out, the card shows
   * empty boxes where they will go. An empty list means there are none, and
   * the map takes the whole row.
   */
  photos?: string[];
  // Still to come: where each place is on a real map, so the card can show it and the machine can pick by distance.
}

export const restaurants: Restaurant[] = [
  { name: 'That ramen place', cuisine: 'Japanese', note: 'Ramen', rating: 4.6, reviews: 1284 },
  { name: 'The sushi train', cuisine: 'Japanese', note: 'Sushi', rating: 4.3, reviews: 862 },
  { name: 'Dumpling house', cuisine: 'Chinese', note: 'Dumplings', rating: 4.7, reviews: 2031 },
  { name: 'Korean BBQ night', cuisine: 'Korean', note: 'Korean BBQ', rating: 4.5, reviews: 947 },
  { name: 'The good pizza', cuisine: 'Italian', note: 'Pizza', rating: 4.4, reviews: 1516 },
  { name: 'Taco truck', cuisine: 'Mexican', note: 'Tacos', rating: 4.8, reviews: 412 },
  { name: 'Pho corner', cuisine: 'Vietnamese', note: 'Pho', rating: 4.5, reviews: 688 },
  { name: 'Curry house', cuisine: 'Indian', note: 'Curry', rating: 4.2, reviews: 1103 },
  { name: 'Brunch café', cuisine: 'Café', note: 'Brunch', rating: 4.1, reviews: 539 },
  { name: 'Izakaya', cuisine: 'Japanese', note: 'Small plates', rating: 4.6, reviews: 774 },
  { name: 'Burger joint', cuisine: 'American', note: 'Burgers', rating: 4.0, reviews: 1892 },
  { name: 'Dessert bar', cuisine: 'Dessert', note: 'Something sweet', rating: 4.9, reviews: 326 },
];
