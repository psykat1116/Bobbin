/**
 * @file route.ts
 * @brief /api/uploadthing: hands out upload addresses and receives
 *   UploadThing's signed callbacks.
 */

import { createRouteHandler } from "uploadthing/next";
 
import { ourFileRouter } from "./core";
 
/** @brief Handlers made by UploadThing from the routes in core.ts. */
export const { GET, POST } = createRouteHandler({
  router: ourFileRouter,
});