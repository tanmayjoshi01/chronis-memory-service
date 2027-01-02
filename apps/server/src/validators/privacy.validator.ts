import { z } from "zod";
import { ERASE_CONFIRMATION } from "../services/privacy.service.js";

export const eraseSchema = z.object({ confirmation: z.literal(ERASE_CONFIRMATION) });
