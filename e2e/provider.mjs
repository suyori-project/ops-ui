// Only the upstream GraphQL health probes are simulated. The published
// plugins parse these responses and report their own health and quotas.
import { createServer } from "node:http";

createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  if (req.method !== "POST" || !body.includes("__typename")) {
    res.writeHead(404).end();
    return;
  }
  const limited = req.url === "/metadata";
  res.writeHead(limited ? 429 : 200, {
    "Content-Type": "application/json",
    "X-RateLimit-Limit": "90",
    "X-RateLimit-Remaining": limited ? "0" : "27",
    "X-RateLimit-Reset": String(Math.floor(Date.now() / 1000) + 900),
    ...(limited && { "Retry-After": "900" }),
  });
  res.end(
    JSON.stringify(
      limited
        ? { errors: [{ message: "Too many requests" }] }
        : { data: { __typename: "Query" } },
    ),
  );
}).listen(4000, "0.0.0.0");
