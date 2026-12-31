export const COPY = {
  connectGithub: "Connect GitHub",
  disconnectGithub: "Disconnect",
  homeTitle: "Know what will break before you merge.",
  homeSubtitle: "Paste a GitHub Pull Request link to detect breaking changes, dependency impact, and merge risk.",
  homePlaceholder: "https://github.com/org/repo/pull/418",
  analyzeCta: "Analyze Risk",
  tryExample: "Try an example:",
  scanSteps: [
    "Fetching PR metadata and diff",
    "Parsing changed code & contracts",
    "Tracing downstream impact graph",
    "Calculating deterministic risk score",
  ],
  backHome: "New PR",
  navReport: "Report",
  navProof: "Validation",
  navHistory: "History",
  prComment: "PR comment",
  shareLink: "Share",
  reanalyze: "Re-analyze",
  reasonHeading: "Summary",
  safePathHeading: "Recommended rollout path",
  mapHeading: "Impact map",
  mapHint: "Click any node for details · Drag to pan · Zoom +/-",
  tableHeading: "What could break",
  colName: "Service",
  colWhy: "Impact reason",
  colSeverity: "Severity",
  sevHigh: "High",
  sevMedium: "Medium",
  sevLow: "Low",
  changedFilesHeading: "Changed files",
  highestRiskBadge: "Highest risk",
  riskScoreLabel: "Risk Score",
  scoreWhyHeading: "Score breakdown",
  testsHeading: "Run these tests first",
  missingTestBadge: "Test coverage missing",
  allTestsDone: "All checks completed — ready to merge",
  copyCmd: "Copy command",
  reviewerHeading: "Suggested reviewers",
  backupLabel: "backup",
  requestBtn: "Request review",
  requestedBtn: "Requested",
  closeLabel: "Close",
  proofTitle: "100-PR Validation",
  proofSub: "100 closed JS/Python PRs — tuned on 70, evaluated on 30 unseen holdout PRs.",
  thresholdLabel: "High-risk threshold:",
  historyTitle: "Report History",
  historySub: "Previously analyzed Pull Requests cached by PR URL and commit SHA.",
  dialogTitle: "GitHub PR Comment",
  dialogSub: "Ready-to-paste Markdown summary for your Pull Request",
  copyMd: "Copy Markdown",
  safeLegend: "Safe",
  warnLegend: "Caution",
  highLegend: "High risk",
  changedLegend: "Changed file",
  inspectorFile: "File / Path",
  inspectorTeam: "Owner",
  inspectorLoad: "Traffic",
  inspectorImpact: "Impact",
  inspectorCode: "Reference",
  verdictPrefix: {
    high: "High Risk — Do not merge, run tests first",
    medium: "Medium Risk — Review carefully before merging",
    low: "Low Risk — Safe to merge",
  },
};

export function pick(val) {
  if (val && typeof val === "object" && ("en" in val || "hi" in val)) {
    return val.en ?? val.hi ?? "";
  }
  return val ?? "";
}

export function renderBackticks(text) {
  if (typeof text !== "string") return text;
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) =>
    part.startsWith("`") && part.endsWith("`")
      ? { code: true, text: part.slice(1, -1), key: idx }
      : { code: false, text: part, key: idx }
  );
}
