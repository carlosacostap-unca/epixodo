"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import ui from "../../components/workspace-screen.module.css";
import type { TaskWorkspace } from "../../hooks/use-task-workspace";
import { createId, isValidDateOnly } from "../../lib/tasks";
import {
  getFoodReferences,
  getRecipeNutrients,
  getRecipeNutrientsPerServing,
  getRecipeReferences,
  mealTypes,
  milliValueToInput,
  nutritionUnits,
  parseMilliValue,
  scaleNutrients,
  type MealType,
  type NutritionFood,
  type NutritionFoodDraft,
  type NutritionIntakeDraft,
  type NutritionIntakeEntry,
  type NutritionPlanItem,
  type NutritionProfileDraft,
  type NutritionRecipe,
  type NutritionRecipeIngredient,
  type NutritionSourceType,
  type NutritionUnit,
} from "../../lib/nutrition";
import { dangerClass, inputClass, NutrientLine, primaryClass } from "./ui";

type FormProps = { workspace: TaskWorkspace; onClose: () => void };

function FormActions({ onClose, onDelete, disabled, children }: {
  onClose: () => void;
  onDelete?: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2 border-t border-(--workspace-border) pt-4">
      {onDelete ? <button type="button" onClick={onDelete} className={`${dangerClass} mr-auto`}>Eliminar</button> : null}
      <button type="button" onClick={onClose} className={ui.button}>Cancelar</button>
      <button type="submit" disabled={disabled} className={primaryClass}>{children}</button>
    </div>
  );
}

function ErrorMessage({ error }: { error: string }) {
  return error ? <p role="alert" className="text-sm text-[#ffb5a9]">{error}</p> : null;
}

function splitList(value: string) {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

const goalFields = [
  ["energy", "Energía (kcal)"], ["protein", "Proteínas (g)"], ["carbs", "Carbohidratos (g)"],
  ["fat", "Grasas (g)"], ["fiber", "Fibra (g)"], ["water", "Agua (ml)"],
] as const;

export function ProfileForm({ workspace, onClose }: FormProps) {
  const profile = workspace.nutritionProfile;
  const [values, setValues] = useState({
    energy: milliValueToInput(profile?.energyGoalKcalMilli ?? null),
    protein: milliValueToInput(profile?.proteinGoalGramsMilli ?? null),
    carbs: milliValueToInput(profile?.carbsGoalGramsMilli ?? null),
    fat: milliValueToInput(profile?.fatGoalGramsMilli ?? null),
    fiber: milliValueToInput(profile?.fiberGoalGramsMilli ?? null),
    water: profile?.waterGoalMl ? String(profile.waterGoalMl) : "",
    preferences: profile?.preferences.join(", ") ?? "",
    allergies: profile?.allergies.join(", ") ?? "",
    intolerances: profile?.intolerances.join(", ") ?? "",
  });
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parseOptional = (value: string) => value.trim() ? parseMilliValue(value) : null;
    const water = values.water.trim() ? Number(values.water) : null;
    const draft: NutritionProfileDraft = {
      energyGoalKcalMilli: parseOptional(values.energy),
      proteinGoalGramsMilli: parseOptional(values.protein),
      carbsGoalGramsMilli: parseOptional(values.carbs),
      fatGoalGramsMilli: parseOptional(values.fat),
      fiberGoalGramsMilli: parseOptional(values.fiber),
      waterGoalMl: water,
      preferences: splitList(values.preferences),
      allergies: splitList(values.allergies),
      intolerances: splitList(values.intolerances),
    };
    const invalidGoal = [values.energy, values.protein, values.carbs, values.fat, values.fiber]
      .some((value) => value.trim() !== "" && parseMilliValue(value) === null);
    if (invalidGoal || (water !== null && (!Number.isSafeInteger(water) || water <= 0))) {
      setError("Usá valores positivos con hasta tres decimales. El agua debe ser un número entero de mililitros.");
      return;
    }
    workspace.updateNutritionProfile(draft);
    onClose();
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <p className={`${ui.inset} border px-4 py-3 text-sm text-(--workspace-muted)`}>
        Estos objetivos los definís vos. Epixodo registra y compara tus datos. No diagnostica ni prescribe una dieta.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {goalFields.map(([key, label]) => (
          <label key={key} className={ui.label}>{label}
            <input inputMode={key === "water" ? "numeric" : "decimal"} value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} className={inputClass} placeholder="Opcional" />
          </label>
        ))}
      </div>
      {([["preferences", "Preferencias"], ["allergies", "Alergias"], ["intolerances", "Intolerancias"]] as const).map(([key, label]) => (
        <label key={key} className={ui.label}>{label}
          <input value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} className={inputClass} placeholder="Separadas por comas" />
        </label>
      ))}
      <ErrorMessage error={error} />
      <FormActions onClose={onClose}>Guardar objetivos</FormActions>
    </form>
  );
}

const foodFields = [
  ["reference", "Cantidad de referencia"], ["energy", "Energía (kcal)"], ["protein", "Proteínas (g)"],
  ["carbs", "Carbohidratos (g)"], ["fat", "Grasas (g)"], ["fiber", "Fibra (g)"],
] as const;

export function FoodForm({ food, workspace, onClose }: FormProps & { food: NutritionFood | null }) {
  const [name, setName] = useState(food?.name ?? "");
  const [unit, setUnit] = useState<NutritionUnit>(food?.unit ?? "g");
  const [values, setValues] = useState({
    reference: milliValueToInput(food?.referenceQuantityMilli ?? 100000),
    energy: milliValueToInput(food?.energyKcalMilli ?? 0),
    protein: milliValueToInput(food?.proteinGramsMilli ?? 0),
    carbs: milliValueToInput(food?.carbsGramsMilli ?? 0),
    fat: milliValueToInput(food?.fatGramsMilli ?? 0),
    fiber: milliValueToInput(food?.fiberGramsMilli ?? 0),
  });
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const referenceQuantityMilli = parseMilliValue(values.reference);
    const energyKcalMilli = parseMilliValue(values.energy, { allowZero: true });
    const proteinGramsMilli = parseMilliValue(values.protein, { allowZero: true });
    const carbsGramsMilli = parseMilliValue(values.carbs, { allowZero: true });
    const fatGramsMilli = parseMilliValue(values.fat, { allowZero: true });
    const fiberGramsMilli = parseMilliValue(values.fiber, { allowZero: true });
    if (!name.trim() || referenceQuantityMilli === null || energyKcalMilli === null || proteinGramsMilli === null ||
      carbsGramsMilli === null || fatGramsMilli === null || fiberGramsMilli === null) {
      setError("Completá el nombre, una cantidad de referencia positiva y valores nutricionales no negativos.");
      return;
    }
    const draft: NutritionFoodDraft = { name, unit, referenceQuantityMilli, energyKcalMilli, proteinGramsMilli, carbsGramsMilli, fatGramsMilli, fiberGramsMilli };
    if (food) workspace.updateNutritionFood(food.id, draft);
    else workspace.addNutritionFood(draft);
    onClose();
  }

  function remove() {
    if (!food) return;
    const refs = getFoodReferences(food.id, workspace.nutritionRecipes, workspace.nutritionPlanItems);
    if (refs.recipes.length || refs.planItems.length) {
      setError(`Este alimento todavía se usa en ${refs.recipes.length} preparaciones y ${refs.planItems.length} comidas planificadas.`);
    } else if (window.confirm(`¿Eliminar «${food.name}»? El historial se conserva.`)) {
      workspace.deleteNutritionFood(food.id);
      onClose();
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={`${ui.label} sm:col-span-2`}>Nombre
          <input value={name} onChange={(event) => setName(event.target.value)} className={inputClass} required />
        </label>
        <label className={ui.label}>Unidad
          <select value={unit} onChange={(event) => setUnit(event.target.value as NutritionUnit)} className={inputClass}>
            {nutritionUnits.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {foodFields.map(([key, label]) => (
          <label key={key} className={ui.label}>{label}
            <input inputMode="decimal" value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} className={inputClass} />
          </label>
        ))}
      </div>
      <ErrorMessage error={error} />
      <FormActions onClose={onClose} onDelete={food ? remove : undefined}>Guardar alimento</FormActions>
    </form>
  );
}

const ingredientDraft = (food: NutritionFood): NutritionRecipeIngredient => ({
  id: createId("ingredient"), foodId: food.id, quantityMilli: food.referenceQuantityMilli,
});

export function RecipeForm({ recipe, workspace, onClose }: FormProps & { recipe: NutritionRecipe | null }) {
  const foods = workspace.nutritionFoods;
  const [name, setName] = useState(recipe?.name ?? "");
  const [servings, setServings] = useState(milliValueToInput(recipe?.servingsMilli ?? 1000));
  const [ingredients, setIngredients] = useState(() => (recipe?.ingredients ?? (foods[0] ? [ingredientDraft(foods[0])] : []))
    .map((ingredient) => ({ ...ingredient, amount: milliValueToInput(ingredient.quantityMilli) })));
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const servingsMilli = parseMilliValue(servings);
    const items = ingredients.map(({ id, foodId, amount }) => ({ id, foodId, quantityMilli: parseMilliValue(amount) ?? 0 }));
    if (!name.trim() || !servingsMilli || !items.length || items.some((item) => !item.quantityMilli)) {
      setError("Indicá el nombre, las porciones y una cantidad positiva para cada ingrediente.");
      return;
    }
    const draft = { name, servingsMilli, ingredients: items };
    if (recipe) workspace.updateNutritionRecipe(recipe.id, draft);
    else workspace.addNutritionRecipe(draft);
    onClose();
  }

  function remove() {
    if (!recipe) return;
    const refs = getRecipeReferences(recipe.id, workspace.nutritionPlanItems);
    if (refs.length) setError(`Esta preparación todavía aparece en ${refs.length} comidas planificadas.`);
    else if (window.confirm(`¿Eliminar «${recipe.name}»?`)) {
      workspace.deleteNutritionRecipe(recipe.id);
      onClose();
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
        <label className={ui.label}>Nombre
          <input value={name} onChange={(event) => setName(event.target.value)} className={inputClass} required />
        </label>
        <label className={ui.label}>Porciones totales
          <input inputMode="decimal" value={servings} onChange={(event) => setServings(event.target.value)} className={inputClass} />
        </label>
      </div>
      <fieldset className="grid min-w-0 gap-3">
        <legend className={ui.panelTitle}>Ingredientes</legend>
        {ingredients.map((ingredient, index) => {
          const food = foods.find((candidate) => candidate.id === ingredient.foodId);
          return (
            <div key={ingredient.id} className={`${ui.inset} grid gap-2 border p-3 sm:grid-cols-[minmax(0,1fr)_8rem_auto] sm:items-end`}>
              <label className={ui.label}>Alimento
                <select value={ingredient.foodId} onChange={(event) => setIngredients((current) => current.map((item) => item.id === ingredient.id ? { ...item, foodId: event.target.value } : item))} className={inputClass}>
                  {foods.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <label className={ui.label}>Cantidad{food ? ` (${food.unit})` : ""}
                <input inputMode="decimal" value={ingredient.amount} onChange={(event) => setIngredients((current) => current.map((item) => item.id === ingredient.id ? { ...item, amount: event.target.value } : item))} className={inputClass} />
              </label>
              <button type="button" aria-label={`Quitar ingrediente ${index + 1}`} onClick={() => setIngredients((current) => current.filter((item) => item.id !== ingredient.id))} className={`${dangerClass} justify-self-start`}>Quitar</button>
            </div>
          );
        })}
        <button type="button" disabled={!foods.length} onClick={() => {
          const food = foods[0];
          if (food) setIngredients((current) => [...current, { ...ingredientDraft(food), amount: milliValueToInput(food.referenceQuantityMilli) }]);
        }} className={`${ui.button} justify-self-start`}>+ Ingrediente</button>
      </fieldset>
      {recipe ? <NutrientLine nutrients={getRecipeNutrients(recipe, foods)} /> : null}
      <ErrorMessage error={error} />
      <FormActions onClose={onClose} onDelete={recipe ? remove : undefined}>Guardar preparación</FormActions>
    </form>
  );
}

type MealFormProps = FormProps & { date: string } & (
  { mode: "plan"; item: NutritionPlanItem | null } |
  { mode: "intake"; item: NutritionIntakeEntry | null }
);

export function MealForm(props: MealFormProps) {
  const { workspace, date, item, mode, onClose } = props;
  const isPlan = mode === "plan";
  const options = [
    ...workspace.nutritionFoods.map((food) => ({ type: "food" as const, value: `food:${food.id}`, item: food })),
    ...workspace.nutritionRecipes.map((recipe) => ({ type: "recipe" as const, value: `recipe:${recipe.id}`, item: recipe })),
  ];
  const recorded = props.mode === "intake" ? props.item : null;
  const [day, setDay] = useState(item?.date ?? date);
  const [mealType, setMealType] = useState<MealType>(item?.mealType ?? "lunch");
  const [source, setSource] = useState(recorded ? "original" : item?.sourceType && item.sourceId ? `${item.sourceType}:${item.sourceId}` : options[0]?.value ?? "");
  const [quantity, setQuantity] = useState(milliValueToInput(
    (isPlan ? props.item?.servingsMilli : props.item?.quantityMilli) ?? 1000,
  ));
  const [error, setError] = useState("");
  const original = source === "original" ? recorded : null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const quantityMilli = parseMilliValue(quantity);
    const option = options.find(({ value }) => value === source);
    if (!isValidDateOnly(day) || (!option && !original) || !quantityMilli) {
      setError("Elegí una fecha, un alimento o preparación y una cantidad positiva.");
      return;
    }
    if (original) {
      const nutrients = quantityMilli === original.quantityMilli ? {} : scaleNutrients(original, quantityMilli, original.quantityMilli);
      workspace.updateNutritionIntake(original.id, { ...nutrients, date: day, mealType, quantityMilli });
      onClose();
      return;
    }
    if (!option) return;
    const common = { date: day, mealType, sourceType: option.type, sourceId: option.item.id };
    if (props.mode === "plan") {
      const draft = { ...common, servingsMilli: quantityMilli };
      if (props.item) workspace.updateNutritionPlanItem(props.item.id, draft);
      else workspace.addNutritionPlanItem(draft);
    } else {
      const nutrients = scaleNutrients(
        option.type === "food" ? option.item : getRecipeNutrientsPerServing(option.item, workspace.nutritionFoods),
        quantityMilli,
      );
      const draft: NutritionIntakeDraft = {
        ...common, ...nutrients, quantityMilli, unitLabel: "porciones", description: option.item.name,
        planItemId: props.item?.planItemId ?? null,
      };
      if (props.item) workspace.updateNutritionIntake(props.item.id, draft);
      else workspace.addNutritionIntake(draft);
    }
    onClose();
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={ui.label}>Fecha
          <input type="date" value={day} onChange={(event) => setDay(event.target.value)} className={inputClass} />
        </label>
        <label className={ui.label}>Momento
          <select value={mealType} onChange={(event) => setMealType(event.target.value as MealType)} className={inputClass}>
            {mealTypes.map((meal) => <option key={meal.value} value={meal.value}>{meal.label}</option>)}
          </select>
        </label>
      </div>
      <label className={ui.label}>{isPlan ? "Alimento o preparación" : "Consumido"}
        <select value={source} onChange={(event) => setSource(event.target.value)} className={inputClass}>
          {recorded ? <option value="original">{recorded.description} · Registro original</option> : null}
          {!original && !options.some(({ value }) => value === source) ? <option value={source} disabled>Elegí un alimento o preparación</option> : null}
          {options.map((option) => (
            <option key={option.value} value={option.value}>{sourceLabel(option.type)} · {option.item.name}</option>
          ))}
        </select>
      </label>
      <label className={ui.label}>{original && original.unitLabel !== "porciones" ? `Cantidad (${original.unitLabel})` : "Porciones"}
        <input inputMode="decimal" value={quantity} onChange={(event) => setQuantity(event.target.value)} className={inputClass} />
      </label>
      {!options.length && !recorded ? <p className="text-sm text-(--workspace-muted)">Agregá un alimento en Biblioteca para empezar.</p> : null}
      <ErrorMessage error={error} />
      <FormActions onClose={onClose} disabled={!options.length && !recorded}>
        {isPlan ? "Guardar en el plan" : item ? "Guardar cambios" : "Registrar consumo"}
      </FormActions>
    </form>
  );
}

function sourceLabel(type: NutritionSourceType) {
  return type === "food" ? "Alimento" : "Preparación";
}
