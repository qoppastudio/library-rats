export function pageMeta(title: string, description: string, options?: { private?: boolean }) {
  return [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    ...(options?.private ? [{ name: "robots", content: "noindex" }] : []),
  ];
}
