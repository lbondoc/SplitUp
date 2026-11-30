export const CATEGORIES = ["food", "lodging", "transport", "activities", "groceries", "other"] as const;
export const SETTLEMENT = "settlement";

// shortcut: 2-decimal currencies only, since amounts are stored as cents. Add JPY/KRW etc. by storing minor units per currency.
export const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "NZD", "CHF", "MXN", "PHP", "SGD", "HKD", "INR", "THB", "BRL"];
