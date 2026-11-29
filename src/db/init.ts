import fs from "fs";
import path from "path";
import { pool } from "../config/db";

async function init(): Promise<void> {
  const sql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  await pool.query(sql);
  console.log("Database schema is ready.");
}

init()
  .catch((err: unknown) => {
    console.error("Failed to initialize database:", err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
