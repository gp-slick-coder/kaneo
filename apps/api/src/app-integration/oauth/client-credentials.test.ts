import { describe, expect, it } from "vite-plus/test";
import { readClientCredentials } from "./client-credentials";

const basic = (id: string, secret: string) =>
  `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`;

describe("readClientCredentials", () => {
  it("reads HTTP Basic with form-encoded parts", () => {
    expect(readClientCredentials(basic("app%201", "s%3Acret"), {})).toEqual({
      clientId: "app 1",
      clientSecret: "s:cret",
      basic: true,
    });
  });

  it("reads body credentials and public clients", () => {
    expect(
      readClientCredentials(undefined, { client_id: "a", client_secret: "b" }),
    ).toEqual({ clientId: "a", clientSecret: "b", basic: false });
    expect(readClientCredentials(undefined, { client_id: "a" })).toEqual({
      clientId: "a",
      clientSecret: undefined,
      basic: false,
    });
  });

  it("rejects mixed or missing credentials", () => {
    expect(
      readClientCredentials(basic("a", "b"), { client_secret: "c" }),
    ).toBeNull();
    expect(
      readClientCredentials(basic("a", "b"), { client_id: "x" }),
    ).toBeNull();
    expect(readClientCredentials(undefined, {})).toBeNull();
  });
});
