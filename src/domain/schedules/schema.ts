import { z } from "zod";
const optionalText = z.string().trim().max(200).optional().default("");
export const scheduleSchema = z.object({
  departmentId: z.uuid(), customerId: z.union([z.uuid(), z.literal("")]),
  date: z.iso.date(), startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.union([z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), z.literal("")]).optional().default(""),
  category: z.enum(["new", "gup", "other_product", "processing", "response", "attendance", "new_user", "other_stock", "axcel"], { error: "カテゴリを選び直してください。" }),
  activityType: z.enum(["first", "revisit"], { error: "活動種別は初訪または再訪を選んでください。" }),
  product: optionalText, area: optionalText, customerContact: optionalText,
  fieldOwner: optionalText, companionOwner: optionalText, appointmentOwner: optionalText,
  splitOwner: optionalText, informationOwner: optionalText, vehicle: optionalText,
  opportunityId: z.union([z.uuid(), z.literal("")]).default(""), pickupId: z.union([z.uuid(), z.literal("")]).default(""),
}).superRefine((input, ctx) => {
  if (input.endTime && input.endTime <= input.startTime) ctx.addIssue({ code: "custom", path: ["endTime"], message: "終了時刻は開始時刻より後にしてください。" });
});
