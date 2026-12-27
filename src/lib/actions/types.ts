/**
 * @file types.ts
 * @brief Types shared by the server actions and the forms that call them.
 */

/**
 * @brief What a server action tells the form.
 *
 * Production builds hide the message of a thrown error, so problems the person
 * can act on are returned instead.
 * `error` is a sentence to show. It is missing when the action succeeded.
 */
export type ActionResult = { error?: string };
