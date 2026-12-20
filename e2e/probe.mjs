const result = await fetch(
  "http://ops-ui:8090/suyori.ops.v1.OpsService/GetSystemOverview",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Connect-Protocol-Version": "1",
    },
    body: "{}",
    signal: AbortSignal.timeout(2000),
  },
);
if (!result.ok || !(await result.json()).serverVersion) process.exit(1);
