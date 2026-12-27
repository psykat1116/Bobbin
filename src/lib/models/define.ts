/**
 * @file define.ts
 * @brief Creates Mongoose models that survive hot reloads.
 */

import { isDeepStrictEqual } from "node:util";
import mongoose from "mongoose";

/** @brief Compares the fields and indexes of two schemas. */
function sameDefinition(a: mongoose.Schema, b: mongoose.Schema) {
  return (
    isDeepStrictEqual((a as any).obj, (b as any).obj) &&
    isDeepStrictEqual(a.indexes(), b.indexes())
  );
}

/**
 * @brief Returns the model for a schema, creating it when needed.
 *
 * Mongoose keeps compiled models across hot reloads and silently drops fields
 * they don't know. In development, a changed schema replaces the old model.
 *
 * @param name Name of the model, as used in `ref`.
 * @param schema The current schema.
 * @returns The model. It is untyped, so its documents are `any`.
 */
export function defineModel(
  name: string,
  schema: mongoose.Schema<any>
): mongoose.Model<any> {
  const existing = mongoose.models[name];
  if (
    existing &&
    process.env.NODE_ENV !== "production" &&
    !sameDefinition(existing.schema, schema)
  ) {
    mongoose.deleteModel(name);
  }
  return mongoose.models[name] || mongoose.model(name, schema);
}
