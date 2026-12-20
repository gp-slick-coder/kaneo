import { TextInput } from "react-native";
import { font, useColors } from "@/theme";

export function TextFieldBare({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const c = useColors();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      keyboardType="number-pad"
      selectTextOnFocus
      selectionColor={c.ink}
      style={{
        fontFamily: font.monoMedium,
        fontSize: 40,
        lineHeight: 46,
        color: c.ink,
        minWidth: 28,
        textAlign: "right",
        padding: 0,
      }}
    />
  );
}
