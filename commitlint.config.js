// Agent commits start with a ticket prefix such as "GH-7: ", followed by a
// conventional header. The pattern accepts that optional prefix.
export default {
  extends: ["@commitlint/config-conventional"],
  parserPreset: {
    parserOpts: {
      headerPattern: /^(?:[A-Z]+-\d+: )?(\w*)(?:\((.*)\))?!?: (.*)$/,
      breakingHeaderPattern: /^(?:[A-Z]+-\d+: )?(\w*)(?:\((.*)\))?!: (.*)$/,
    },
  },
};
