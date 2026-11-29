import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { NewPantryItem, PantryItem } from "./types.js";

const dataDirectory = path.join(process.cwd(), "data");
const dataFile = path.join(dataDirectory, "pantry.json");

function dateOffset(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

const starterItems: PantryItem[] = [
  { id: randomUUID(), name: "Avocados", category: "Produce", quantity: 3, unit: "pcs", expiresOn: dateOffset(1), location: "Fruit bowl", updatedAt: new Date().toISOString() },
  { id: randomUUID(), name: "Oat milk", category: "Dairy & eggs", quantity: 2, unit: "cartons", expiresOn: dateOffset(4), location: "Fridge", updatedAt: new Date().toISOString() },
  { id: randomUUID(), name: "Sourdough loaf", category: "Bakery", quantity: 1, unit: "loaf", expiresOn: dateOffset(2), location: "Bread box", updatedAt: new Date().toISOString() },
  { id: randomUUID(), name: "Cherry tomatoes", category: "Produce", quantity: 1, unit: "punnet", expiresOn: dateOffset(6), location: "Fridge", updatedAt: new Date().toISOString() },
  { id: randomUUID(), name: "Free-range eggs", category: "Dairy & eggs", quantity: 6, unit: "pcs", expiresOn: dateOffset(12), location: "Fridge", updatedAt: new Date().toISOString() },
  { id: randomUUID(), name: "Chickpeas", category: "Pantry", quantity: 4, unit: "cans", expiresOn: dateOffset(180), location: "Cupboard", updatedAt: new Date().toISOString() },
];

class PantryRepository {
  private items: PantryItem[] | null = null;
  private pendingWrite: Promise<void> = Promise.resolve();

  private async load(): Promise<PantryItem[]> {
    if (this.items) return this.items;

    try {
      this.items = JSON.parse(await readFile(dataFile, "utf8")) as PantryItem[];
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      this.items = starterItems;
      await this.persist();
    }
    return this.items;
  }

  private async persist(): Promise<void> {
    await mkdir(dataDirectory, { recursive: true });
    const temporaryFile = `${dataFile}.tmp`;
    await writeFile(temporaryFile, JSON.stringify(this.items, null, 2), "utf8");
    await rename(temporaryFile, dataFile);
  }

  private async save(): Promise<void> {
    this.pendingWrite = this.pendingWrite.then(() => this.persist());
    await this.pendingWrite;
  }

  async list(): Promise<PantryItem[]> {
    return [...(await this.load())].sort((a, b) => a.expiresOn.localeCompare(b.expiresOn));
  }

  async create(input: NewPantryItem): Promise<PantryItem> {
    const item: PantryItem = { ...input, id: randomUUID(), updatedAt: new Date().toISOString() };
    (await this.load()).push(item);
    await this.save();
    return item;
  }

  async update(id: string, quantity: number): Promise<PantryItem | undefined> {
    const item = (await this.load()).find((entry) => entry.id === id);
    if (!item) return undefined;
    item.quantity = quantity;
    item.updatedAt = new Date().toISOString();
    await this.save();
    return item;
  }

  async remove(id: string): Promise<boolean> {
    const items = await this.load();
    const index = items.findIndex((entry) => entry.id === id);
    if (index === -1) return false;
    items.splice(index, 1);
    await this.save();
    return true;
  }
}

export const pantryRepository = new PantryRepository();