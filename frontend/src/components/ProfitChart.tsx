import React from "react";
import Svg, { Path, Defs, LinearGradient, Stop, Line, Circle } from "react-native-svg";
import { View } from "react-native";
import { useTheme } from "@/src/theme";

export function ProfitChart({ data, height = 140 }: { data: number[]; height?: number }) {
  const theme = useTheme();
  const width = 320;
  const pad = 12;
  const max = Math.max(1, ...data);
  const min = Math.min(0, ...data);
  const range = max - min || 1;
  const stepX = (width - pad * 2) / Math.max(1, data.length - 1);
  const points = data.map((v, i) => {
    const x = pad + i * stepX;
    const y = pad + ((max - v) / range) * (height - pad * 2);
    return { x, y };
  });
  const linePath = points
    .map((p, i) => (i === 0 ? `M${p.x},${p.y}` : `L${p.x},${p.y}`))
    .join(" ");
  const areaPath = `${linePath} L${points[points.length - 1]?.x ?? pad},${height - pad} L${pad},${height - pad} Z`;

  return (
    <View>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={theme.colors.primary} stopOpacity="0.35" />
            <Stop offset="100%" stopColor={theme.colors.primary} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Line
          x1={pad}
          y1={height - pad}
          x2={width - pad}
          y2={height - pad}
          stroke={theme.colors.border}
          strokeWidth={1}
        />
        <Path d={areaPath} fill="url(#grad)" />
        <Path d={linePath} stroke={theme.colors.primary} strokeWidth={2.5} fill="none" />
        {points.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={2.5} fill={theme.colors.primary} />
        ))}
      </Svg>
    </View>
  );
}
