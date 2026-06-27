import "dotenv/config";
import { runMigration } from "./migrate";

runMigration()
  .then(() => {
    console.log("Migration finished successfully.");
    process.exit(0);
  })
  .catch((err) => {
    console.error("Migration failed:", err);
    process.exit(1);
  });
