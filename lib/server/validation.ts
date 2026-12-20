import { z } from "zod";

export const gatewayInputSchema = z.object({
  agentId: z.string().uuid().optional(),
  action: z.enum(["read", "send", "delete", "purchase", "access"]),
  amount: z.number().finite().nonnegative().max(1_000_000).optional(),
  recipient: z.string().trim().email().max(320).optional(),
  data: z.string().max(100_000).optional(),
  approvalId: z.string().uuid().optional(),
}).superRefine((input, context) => {
  if (input.action === "send" && !input.recipient) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["recipient"], message: "A recipient is required for send actions." });
  }
  if (input.action === "purchase" && input.amount === undefined) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["amount"], message: "An amount is required for purchase actions." });
  }
});

export const agentRegistrationSchema = z.object({
  name: z.string().trim().min(1).max(80),
  provider: z.enum(["mcp", "custom", "google"]).default("mcp"),
  category: z.string().trim().max(100).optional(),
  description: z.string().trim().max(300).optional(),
  permissions: z.array(z.enum(["read", "send", "delete", "purchase", "access", "*"])).max(5).optional(),
});

export const ruleInputSchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).optional(),
  type: z.enum(["spend", "approval", "privacy", "delete"]),
  value: z.string().trim().max(100).optional(),
  config: z.record(z.string(), z.unknown()).optional(),
});

export const privacySchema = z.object({
  enabled: z.boolean(),
  card: z.boolean(),
  cnic: z.boolean(),
  password: z.boolean(),
  id: z.boolean(),
});
