import Svg, { Circle, Path } from "react-native-svg";

export function GitGlyph({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24">
      <Circle
        cx={18}
        cy={18}
        r={3}
        fill="none"
        stroke={color}
        strokeWidth={2}
      />
      <Circle cx={6} cy={6} r={3} fill="none" stroke={color} strokeWidth={2} />
      <Path
        d="M13 6h3a2 2 0 0 1 2 2v7M6 9v12"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}
