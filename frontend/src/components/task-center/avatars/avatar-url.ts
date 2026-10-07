import roles from "./roles.json";

export function avatarUrl(agent: string) {
  const name = Object.hasOwn(roles, agent) ? roles[agent as keyof typeof roles] : "research-assistant";
  return `/avatars/${name}.svg`;
}
