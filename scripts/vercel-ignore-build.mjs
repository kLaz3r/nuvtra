// Vercel Ignored Build Step: exit 0 ignores the build; exit != 0 proceeds.
// Production deployments only proceed once the required CI checks pass for
// the commit being deployed. Manual/CLI deploys without git metadata proceed.
import https from "node:https";

const sha = process.env.VERCEL_GIT_COMMIT_SHA;
if (!sha) {
  process.exit(1);
}

const requiredJobs = ["unit", "integration", "e2e", "build"];
const repo = process.env.GITHUB_REPOSITORY ?? "kLaz3r/nuvtra";

function getJson(url, headers) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { headers, timeout: 8000, family: 4 },
      (res) => {
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          body += chunk;
        });
        res.on("end", () => {
          resolve({ statusCode: res.statusCode, body });
        });
      },
    );
    req.on("timeout", () => req.destroy(new Error("request timeout")));
    req.on("error", reject);
  });
}

try {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "nuvtra-vercel-gate",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const response = await getJson(
    `https://api.github.com/repos/${repo}/commits/${sha}/check-runs?per_page=100`,
    headers,
  );
  if (response.statusCode !== 200) {
    console.log("CI gate: unable to read check runs, skipping build");
    process.exit(0);
  }
  const data = JSON.parse(response.body);
  const checkRuns = Array.isArray(data.check_runs) ? data.check_runs : [];
  const passed = requiredJobs.every((name) =>
    checkRuns.some(
      (run) =>
        run.name === name &&
        run.status === "completed" &&
        run.conclusion === "success",
    ),
  );
  if (passed) {
    console.log("CI gate: all required checks passed, proceeding with build");
    process.exit(1);
  }
  console.log("CI gate: required checks not yet passed, ignoring build");
  process.exit(0);
} catch (error) {
  console.log(
    "CI gate error:",
    error instanceof Error ? error.message : "unknown error",
  );
  process.exit(0);
}
