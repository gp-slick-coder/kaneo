import {
  breakingHeaderPattern,
  headerPattern,
} from "./scripts/release/commit-header.mjs";

// Agent commits may start with a ticket prefix such as "GH-7: ".
export default {
  extends: ["@commitlint/config-conventional"],
  parserPreset: {
    parserOpts: { headerPattern, breakingHeaderPattern },
  },
};
