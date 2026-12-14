const path = "/api/collections/finance_accounts";

function openingBalance(collection) {
  const field = collection.fields.find(({ name }) => name === "opening_balance_minor");
  if (field?.type !== "number" || !field.onlyInt || field.min != null || field.max != null) {
    throw new Error("Se esperaba finance_accounts.opening_balance_minor entero sin límites.");
  }
  return field;
}

export async function ensureOpeningBalance(request, apply = false) {
  const collection = await request(path);
  const balance = openingBalance(collection);
  if (!balance.required) return;
  if (!apply) {
    throw new Error("finance_accounts.opening_balance_minor rechaza cero. Se requiere la migración con --apply.");
  }
  await request(path, {
    method: "PATCH",
    body: { fields: collection.fields.map(field => field === balance ? { ...field, required: false } : field) },
  });
  if (openingBalance(await request(path)).required) {
    throw new Error("No se pudo habilitar el saldo inicial cero.");
  }
}
