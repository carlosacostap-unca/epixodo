import { pocketBaseRequest } from "../app/lib/pocketbase-server.ts";

const path = "/api/collections/finance_entries";
const collection = await pocketBaseRequest(path);
const field = { name: "expense_details", type: "json", required: false, maxSize: 8192 };
if (!collection.fields.some(({ name }) => name === field.name)) {
  await pocketBaseRequest(path, {
    method: "PATCH", body: { fields: [...collection.fields, field] },
  });
}
const saved = await pocketBaseRequest(path);
const details = saved.fields.find(({ name }) => name === field.name);
if (details?.type !== "json" || details.required || (details.maxSize && details.maxSize < field.maxSize)) {
  throw new Error("Campo incompatible en finance_entries.expense_details");
}
console.log("finance_entries.expense_details disponible.");
