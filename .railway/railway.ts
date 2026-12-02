import { defineRailway, github, project, service } from "railway/iac";

export default defineRailway(() => {
  const web = service("asa-club", {
    source: github("fAtl3S5/ASAClub", { branch: "main" }),
    build: { builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    start: "node server.cjs",
    env: { PORT: "3000" },
    healthcheck: "/health",
    healthcheckTimeout: 60,
    deploy: { restartPolicyType: "ON_FAILURE", restartPolicyMaxRetries: 3 },
  });

  return project("asa_club", {
    resources: [web],
  });
});
