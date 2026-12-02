import { defineRailway, github, project, service } from "railway/iac";

export default defineRailway(() => {
  const web = service("asa-club", {
    source: github("fAtl3S5/ASAClub", { branch: "main" }),
    build: { builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    start: "node server.cjs",
    healthcheck: "/health",
    healthcheckTimeout: 60,
    deploy: { restartPolicyType: "ON_FAILURE", restartPolicyMaxRetries: 3 },
  });

  return project("ASAClub", {
    resources: [web],
  });
});
