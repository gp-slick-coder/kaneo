// RELEASE_TYPE forces the bump instead of deriving it from the commits.
const forced = process.env.RELEASE_TYPE;
const forcedBump = forced && forced !== "auto" ? forced : null;

export default {
  branches: ["main"],
  plugins: [
    forcedBump
      ? { analyzeCommits: () => forcedBump }
      : [
          "@semantic-release/commit-analyzer",
          {
            preset: "conventionalcommits",
            // Accept the optional ticket prefix ("GH-7: feat: ...") that
            // commitlint.config.js allows, so those commits still bump the version.
            parserOpts: {
              headerPattern: /^(?:[A-Z]+-\d+: )?(\w*)(?:\((.*)\))?!?: (.*)$/,
              breakingHeaderPattern:
                /^(?:[A-Z]+-\d+: )?(\w*)(?:\((.*)\))?!: (.*)$/,
            },
          },
        ],

    "./scripts/release/notes.mjs",

    [
      "@semantic-release/exec",
      {
        verifyReleaseCmd:
          "node scripts/release/emit-version.mjs ${nextRelease.version}",
        prepareCmd:
          "node scripts/release/apply-version.mjs ${nextRelease.version}",
      },
    ],

    ["@semantic-release/changelog", { changelogFile: "CHANGELOG.md" }],

    [
      "@semantic-release/git",
      {
        assets: [
          "CHANGELOG.md",
          "package.json",
          "packages/config/package.json",
          "packages/plugin-sdk/package.json",
          "charts/kaneo/Chart.yaml",
        ],
        message:
          "chore(release): v${nextRelease.version} [skip ci]\n\n${nextRelease.notes}",
      },
    ],

    "@semantic-release/github",
  ],
};
