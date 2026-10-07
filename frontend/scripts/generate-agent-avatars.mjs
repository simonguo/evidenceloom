import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { URL } from "node:url";
import { createAvatar } from "@dicebear/core";
import { avataaars } from "@dicebear/collection";

// Keep the existing role designs, but generate them once rather than in the UI.
const roles = JSON.parse(readFileSync(new URL("../src/components/task-center/avatars/roles.json", import.meta.url), "utf8"));
const output = new URL("../public/avatars/", import.meta.url);
mkdirSync(output, { recursive: true });
for (const [seed, name] of Object.entries({ ...roles, "Research Assistant": "research-assistant" })) {
  const avatar = createAvatar(avataaars, {
    seed,
    backgroundColor: ["18181b", "27272a", "0f172a", "1f2937"],
    radius: 50,
    size: 96,
  }).toString();
  writeFileSync(new URL(`${name}.svg`, output), avatar);
}
