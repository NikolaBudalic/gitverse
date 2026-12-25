export default {
  "*.{js,ts,tsx}": ["prettier --check", "eslint --max-warnings 0"],
  "*.{css,html,json,yml}": "prettier --check",
  "pnpm-workspace.yaml": "prettier --check",
  ".github/pull_request_template.md": "prettier --check",
};
