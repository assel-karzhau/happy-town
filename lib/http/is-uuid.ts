import { z } from "zod";

export const isUuid = (value: string | undefined) => z.string().uuid().safeParse(value).success;
