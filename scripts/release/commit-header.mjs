// The one definition of a commit header. Agent commits start with a ticket
// prefix such as "GH-7: ", followed by a conventional header. commitlint,
// the commit analyzer and the release notes all build on these patterns.
export const TICKET_PREFIX = String.raw`(?:[A-Z]+-\d+: )?`;

export const headerPattern = new RegExp(
  String.raw`^${TICKET_PREFIX}(\w*)(?:\((.*)\))?!?: (.*)$`,
);

export const breakingHeaderPattern = new RegExp(
  String.raw`^${TICKET_PREFIX}(\w*)(?:\((.*)\))?!: (.*)$`,
);
