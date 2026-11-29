import { pushSubscriptionInputSchema } from "@repo/schemas";
import { z } from "zod";

/** The device to stop notifying, named by its endpoint. */
export const removeSubscriptionQuerySchema = z.object({
	endpoint: pushSubscriptionInputSchema.shape.endpoint,
});
