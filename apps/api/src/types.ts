export const categories = [
  "Produce",
  "Dairy & eggs",
  "Pantry",
  "Meat & seafood",
  "Bakery",
  "Other",
] as const;

export type Category = (typeof categories)[number];

export interface PantryItem {
  id: string;
  name: string;
  category: Category;
  quantity: number;
  unit: string;
  expiresOn: string;
  location: string;
  updatedAt: string;
}

export type NewPantryItem = Omit<PantryItem, "id" | "updatedAt">;