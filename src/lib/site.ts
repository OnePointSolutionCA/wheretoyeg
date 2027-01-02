export const SITE = {
  name: "WhereToYEG",
  domain: "wheretoyeg.ca",
  url: "https://wheretoyeg.ca",
  tagline: "Find the good stuff.",
  description:
    "Edmonton's local business directory. Discover the best restaurants, barbers, cafes, and hidden gems across YEG.",
  /** Shown to visitors as our contact address (WhereToYEG is run by OnePoint Solutions). */
  email: "info@onepointsolution.ca",
  /** Where mail actually delivers, form submissions + mailto links land here. */
  deliveryEmail: "info@onepointsolutionsca.com",
  /**
   * Microsoft Clarity project id (clarity.microsoft.com, in the project's address). Empty = Clarity is off and the
   * privacy page does not mention it. When filling it in, set clarityDate to that day: it becomes the policy's date.
   */
  clarityId: "102lp6al9rh" as string,
  clarityDate: "January 2, 2027",
  neighborhoods: [
    "Downtown",
    "Whyte Ave",
    "Jasper Ave",
    "124 Street",
    "West Edmonton",
    "South Edmonton",
    "Mill Woods",
    "Windermere",
    "Sherwood Park",
    "St. Albert",
    "Spruce Grove",
    "North Edmonton",
    "Beverly",
    "Castle Downs",
    "Beaumont",
    "Leduc",
    "Fort Saskatchewan",
    "Stony Plain",
  ],
  popularSearches: [
    { label: "Halal", href: "/halal-restaurants" },
    { label: "Shawarma", href: "/restaurants/shawarma" },
    { label: "Barbers", href: "/barbers" },
    { label: "Coffee", href: "/cafes-coffee-shops" },
    { label: "Dentists", href: "/medical/dentists" },
    { label: "Auto repair", href: "/auto-repair" },
    { label: "Gyms", href: "/gyms-fitness" },
    { label: "Things to do", href: "/activities-fun" },
  ],
};
