import type { Business } from "./types";

export const OCCASIONS_PATH = "/collections/restaurants-by-occasion";

export type Occasion = {
  id: string;
  label: string;
  heading: string;
  text: string;
  /** Listing slugs shown as cards. Taken from our own guides or from the listing's own hours and tags. */
  picks: string[];
  links: { label: string; href: string }[];
};

export const OCCASIONS: Occasion[] = [
  {
    id: "date-night",
    label: "Date night",
    heading: "Date night",
    text: "Look for shareable plates and a room where you can hear each other. Book ahead for a Friday or Saturday. These three come from our date night guide.",
    picks: ["fattoush", "blue-marlin", "tajine-house-restaurant-moroccan-and-mediterranean-cuisine"],
    links: [
      { label: "Date night guide", href: "/blog/best-date-night-restaurants-edmonton-2026" },
      { label: "Date night collection", href: "/collections/date-night" },
    ],
  },
  {
    id: "with-kids",
    label: "With the kids",
    heading: "Dinner or a treat with the kids",
    text: "Go before 6 PM if you can, when most family spots are less crowded, and call first if you need a high chair. These picks are from our family guide.",
    picks: ["myfries-poutinerie", "moons-sweet-lil-pancakes", "d-spot-dessert-cafe-edmonton"],
    links: [
      { label: "Family restaurants", href: "/restaurants/family" },
      { label: "Family restaurant guide", href: "/blog/best-family-restaurants-edmonton-2026" },
      { label: "Family Sundays", href: "/collections/family-sundays" },
    ],
  },
  {
    id: "large-group",
    label: "Large group",
    heading: "A big group or a birthday dinner",
    text: "Platters and karahis for the middle of the table save a lot of ordering time. For 10 or more people, call the restaurant instead of booking online. These picks are from our large group guide.",
    picks: ["turquaz-kebab-house", "khan-kebabs-karahi", "taste-of-pakistan"],
    links: [
      { label: "Large group guide", href: "/blog/best-restaurants-large-groups-edmonton-2026" },
      { label: "Catering in Edmonton", href: "/catering" },
    ],
  },
  {
    id: "brunch",
    label: "Weekend brunch",
    heading: "Weekend brunch",
    text: "Weekends from 10 AM to 12:30 PM are the busy time, so go early or book. Here are two halal Lebanese kitchens tagged for weekend brunch, plus a bakery stop for croissants and coffee.",
    picks: ["paramount-fine-foods", "root-of-beirut", "duchess-bake-shop"],
    links: [
      { label: "Brunch restaurants", href: "/restaurants/brunch" },
      { label: "Brunch guide", href: "/blog/best-brunch-edmonton-2026" },
      { label: "Weekend brunch collection", href: "/collections/brunch-spots" },
    ],
  },
  {
    id: "halal",
    label: "Halal dinner",
    heading: "A halal dinner everyone can eat",
    text: "One Pakistani, one Afghan and one Yemeni kitchen, all marked halal on WhereToYEG. If certification matters to you, confirm it with the restaurant before you go.",
    picks: ["fatima-karahi-corner", "ariana-kitchen", "yemeni-palace-restaurant"],
    links: [
      { label: "All halal restaurants", href: "/halal-restaurants" },
      { label: "Halal food guide", href: "/blog/halal-food-guide-edmonton-2026" },
    ],
  },
  {
    id: "quick-lunch",
    label: "Quick lunch",
    heading: "A quick lunch",
    text: "Wraps and smash burgers are easy to take back to work. One pick downtown, one in the west end and one on the north side.",
    picks: ["jerusalem-shawarma-downtown", "captain-shawarma", "middle-child-burger"],
    links: [
      { label: "Downtown restaurants", href: "/restaurants/downtown" },
      { label: "Where to eat downtown", href: "/blog/where-to-eat-downtown-edmonton-2026" },
      { label: "Shawarma", href: "/restaurants/shawarma" },
    ],
  },
  {
    id: "late-night",
    label: "Late night",
    heading: "Late night, after a game or a show",
    text: "All three list Friday hours past midnight. Late hours change often, so check the listing or call before you head out.",
    picks: ["queen-donair-jasper-avenue", "worlds-finest-donair", "checkers-pizza-kabab"],
    links: [{ label: "Late night eats", href: "/collections/late-night-eats" }],
  },
  {
    id: "meat-free",
    label: "Meat free",
    heading: "A meat free meal",
    text: "Handy when someone in the group is vegan or vegetarian. Tell the kitchen about allergies before you order.",
    picks: ["padmanadi-vegetarian", "dosa-guru-at-calgary-trail", "veg-delight-pizza-bakery-and-restaurant-limited"],
    links: [
      { label: "Vegan restaurants", href: "/restaurants/vegan" },
      { label: "Fresh and healthy collection", href: "/collections/fresh-and-healthy" },
    ],
  },
  {
    id: "dessert",
    label: "Dessert and coffee",
    heading: "Dessert and coffee after",
    text: "Plated desserts on Whyte Ave, baklava in north Edmonton, or Yemeni coffee in the west end.",
    picks: ["heavenly-desserts-edmonton", "cedar-sweets", "mokha-coffee-house"],
    links: [
      { label: "Dessert guide", href: "/blog/best-dessert-spots-edmonton-2026" },
      { label: "Coffee shop guide", href: "/blog/best-coffee-shops-edmonton-2026" },
      { label: "Sweet tooth collection", href: "/collections/sweet-tooth" },
    ],
  },
];

/** A pick that is ever removed or renamed simply drops off the page. */
export function occasionPicks(o: Occasion, all: Business[]): Business[] {
  return o.picks.map((slug) => all.find((b) => b.slug === slug)).filter((b): b is Business => !!b);
}
