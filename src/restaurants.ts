// The list of places the machine can hand out.
// Placeholders for now: swap these for the real list.
export interface Restaurant {
  name: string;
  /** Short line under the name: cuisine, suburb, what to order. */
  note?: string;
}

export const restaurants: Restaurant[] = [
  { name: 'That ramen place', note: 'Ramen' },
  { name: 'The sushi train', note: 'Sushi' },
  { name: 'Dumpling house', note: 'Dumplings' },
  { name: 'Korean BBQ night', note: 'Korean BBQ' },
  { name: 'The good pizza', note: 'Pizza' },
  { name: 'Taco truck', note: 'Tacos' },
  { name: 'Pho corner', note: 'Vietnamese' },
  { name: 'Curry house', note: 'Indian' },
  { name: 'Brunch café', note: 'Brunch' },
  { name: 'Izakaya', note: 'Small plates' },
  { name: 'Burger joint', note: 'Burgers' },
  { name: 'Dessert bar', note: 'Something sweet' },
];
