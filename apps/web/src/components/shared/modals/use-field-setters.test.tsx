import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vite-plus/test";
import { useFieldSetters } from "./use-field-setters";

const FIELDS = ["title", "tags"] as const;

describe("useFieldSetters", () => {
  it("updates one field by value or from its previous value", () => {
    const { result } = renderHook(() => {
      const [values, setValues] = useState({ title: "", tags: ["a"] });
      return { values, ...useFieldSetters(FIELDS, setValues) };
    });

    act(() => result.current.setTitle("Hello"));
    act(() => result.current.setTags((tags) => [...tags, "b"]));

    expect(result.current.values).toEqual({ title: "Hello", tags: ["a", "b"] });
  });
});
