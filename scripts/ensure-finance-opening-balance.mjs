import { pocketBaseRequest } from "../app/lib/pocketbase-server.ts";
import { ensureOpeningBalance } from "./finance-opening-balance.mjs";

await ensureOpeningBalance(pocketBaseRequest, process.argv.includes("--apply"));
console.log("finance_accounts.opening_balance_minor admite cero.");
