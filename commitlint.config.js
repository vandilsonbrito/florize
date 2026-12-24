// The rules of CONTRIBUTING.md. Checked by .githooks/commit-msg on this machine and by the CI.
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [
      2,
      'always',
      ['feat', 'fix', 'docs', 'test', 'refactor', 'perf', 'build', 'ci', 'chore'],
    ],
  },
  // The default list also lets through messages like "fixup! ..." and "1.0.0", which would stay in the
  // history because the merges do not squash. Only what Git and GitHub write by themselves is accepted.
  defaultIgnores: false,
  ignores: [
    (message) =>
      /^(Merge (pull request|branch|remote-tracking branch|tag|commit)|Revert ")/.test(message),
  ],
};
