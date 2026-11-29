import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import { categories, type NewPantryItem } from "./types.js";
import { pantryRepository } from "./repository.js";

const app = express();
const port = Number(process.env.PORT ?? 4000);

app.use(cors({ origin: process.env.WEB_ORIGIN ?? "http://localhost:3000" }));
app.use(express.json({ limit: "32kb" }));

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok", service: "pantry-day-api" });
});

app.get("/api/items", async (_request, response, next) => {
  try {
    response.json(await pantryRepository.list());
  } catch (error) {
    next(error);
  }
});

app.post("/api/items", async (request, response, next) => {
  try {
    const body = request.body as Record<string, unknown>;
    const errors: string[] = [];
    if (typeof body.name !== "string" || !body.name.trim()) errors.push("Name is required.");
    if (typeof body.category !== "string" || !categories.includes(body.category as (typeof categories)[number])) errors.push("Choose a valid category.");
    if (typeof body.quantity !== "number" || !Number.isInteger(body.quantity) || body.quantity < 1) errors.push("Quantity must be a whole number above zero.");
    if (typeof body.unit !== "string" || !body.unit.trim()) errors.push("Unit is required.");
    if (typeof body.expiresOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(body.expiresOn) || Number.isNaN(Date.parse(body.expiresOn))) errors.push("Enter a valid expiry date.");
    if (typeof body.location !== "string" || !body.location.trim()) errors.push("Location is required.");

    if (errors.length) {
      response.status(400).json({ error: "Please check the item details.", details: errors });
      return;
    }

    const input: NewPantryItem = {
      name: (body.name as string).trim(),
      category: body.category as NewPantryItem["category"],
      quantity: body.quantity as number,
      unit: (body.unit as string).trim(),
      expiresOn: body.expiresOn as string,
      location: (body.location as string).trim(),
    };
    response.status(201).json(await pantryRepository.create(input));
  } catch (error) {
    next(error);
  }
});

app.patch("/api/items/:id", async (request, response, next) => {
  try {
    const quantity = (request.body as { quantity?: unknown }).quantity;
    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 0) {
      response.status(400).json({ error: "Quantity must be a whole number of zero or more." });
      return;
    }
    const item = await pantryRepository.update(request.params.id, quantity);
    if (!item) {
      response.status(404).json({ error: "Pantry item not found." });
      return;
    }
    response.json(item);
  } catch (error) {
    next(error);
  }
});

app.delete("/api/items/:id", async (request, response, next) => {
  try {
    const removed = await pantryRepository.remove(request.params.id);
    if (!removed) {
      response.status(404).json({ error: "Pantry item not found." });
      return;
    }
    response.status(204).end();
  } catch (error) {
    next(error);
  }
});

const handleError: ErrorRequestHandler = (error, _request, response, _next) => {
  console.error(error);
  response.status(500).json({ error: "Something went wrong. Please try again." });
};
app.use(handleError);

app.listen(port, () => console.log(`Pantry Day API listening on http://localhost:${port}`));