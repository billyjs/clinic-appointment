import path from "node:path";
import { createApp } from "./app.js";
import { openDatabase } from "./db/index.js";

const port = Number(process.env.PORT ?? "3000");
const dbPath = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "clinic.db");

const db = openDatabase(dbPath);
const app = createApp(db);

app.listen(port, () => {
  console.log(`Listening on http://127.0.0.1:${port}`);
});
