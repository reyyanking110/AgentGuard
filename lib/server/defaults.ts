import type { GuardRule, PrivacySettings } from "@/lib/types";

export const defaultPrivacySettings: PrivacySettings = {
  enabled: true,
  card: true,
  cnic: true,
  password: true,
  id: true,
};

export const defaultRules: Array<Omit<GuardRule, "id">> = [
  {
    title: "Per-action spending limit",
    description: "Block any AI purchase above $20.",
    type: "spend",
    enabled: true,
    value: "$20",
    icon: "wallet",
    config: { limit: 20 },
  },
  {
    title: "Approval for new recipients",
    description: "Ask before messaging a new email address.",
    type: "approval",
    enabled: true,
    value: "Every new address",
    icon: "message",
    config: {},
  },
  {
    title: "Sensitive data masking",
    description: "Mask cards, passwords and CNICs before agents see data.",
    type: "privacy",
    enabled: true,
    icon: "privacy",
    config: {},
  },
  {
    title: "Review file deletions",
    description: "Ask for approval before deleting Drive files.",
    type: "delete",
    enabled: true,
    value: "Always ask",
    icon: "trash",
    config: {},
  },
];
