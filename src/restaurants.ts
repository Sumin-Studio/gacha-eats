// The list of places the machine can hand out.
// Placeholders for now: swap these for the real list.
export interface Restaurant {
  name: string;
  /** What kind of food it is. Shown as a tag in the list, and can be left out in the configurations. */
  cuisine: string;
  /** Short line under the name on the card: what to order, the suburb. The cuisine is used if there is none. */
  note?: string;
  // Still to come: where each place is, so the machine can pick by distance.
}

export const restaurants: Restaurant[] = [
  { name: 'That ramen place', cuisine: 'Japanese', note: 'Ramen' },
  { name: 'The sushi train', cuisine: 'Japanese', note: 'Sushi' },
  { name: 'Dumpling house', cuisine: 'Chinese', note: 'Dumplings' },
  { name: 'Korean BBQ night', cuisine: 'Korean', note: 'Korean BBQ' },
  { name: 'The good pizza', cuisine: 'Italian', note: 'Pizza' },
  { name: 'Taco truck', cuisine: 'Mexican', note: 'Tacos' },
  { name: 'Pho corner', cuisine: 'Vietnamese', note: 'Pho' },
  { name: 'Curry house', cuisine: 'Indian', note: 'Curry' },
  { name: 'Brunch café', cuisine: 'Café', note: 'Brunch' },
  { name: 'Izakaya', cuisine: 'Japanese', note: 'Small plates' },
  { name: 'Burger joint', cuisine: 'American', note: 'Burgers' },
  { name: 'Dessert bar', cuisine: 'Dessert', note: 'Something sweet' },
];
