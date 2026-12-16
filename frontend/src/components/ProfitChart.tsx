import React from "react";
import Svg, { Path, Defs, LinearGradient, Stop, Line, Circle } from "react-native-svg";
import { View, Text } from "react-native";
import { useTheme } from "@/src/theme";

export function ProfitChart({ data, labels, height = 110 }: { data: number[]; labels?: string[]; height?: number }) {
  const theme = useTheme();
  const width = 320;
  const pad = 12;

  const isAllZero = data.length === 0 || data.every((v) => v === 0);

  const monthLabels = React.useMemo(() => {
    if (labels && labels.length === data.length) return labels;
    const out: string[] = [];
    const now = new Date();
    for (let i = Math.max(0, data.length - 1); i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      out.push(d.toLocaleDateString(undefined, { month: "short" }));
    }
    return out;
  }, [data.length, labels]);

  if (isAllZero) {
    return (
      <View
        style={{
          height,
          alignItems: "center",
          justifyContent: "center",
          borderColor: theme.colors.border,
          borderWidth: 1,
          borderStyle: "dashed",
          borderRadius: 16,
          padding: 16,
        }}
      >
        <Text style={{ color: theme.colors.textMuted, fontSize: 11, fontFamily: theme.fonts.body, textAlign: "center" }}>
          No transaction history available to plot trend
        </Text>
      </View>
    );
  }

  const max = Math.max(1, ...data);
  const min = Math.min(0, ...data);
  const range = max - min || 1;
  const stepX = (width - pad * 2) / Math.max(1, data.length - 1);
  const points = data.map((v, i) => {
    const x = pad + i * stepX;
    const y = pad + ((max - v) / range) * (height - pad * 2 - 8); // leave some space at the bottom for labels
    return { x, y };
  });
  
  const linePath = points
    .map((p, i) => (i === 0 ? `M${p.x},${p.y}` : `L${p.x},${p.y}`))
    .join(" ");
  const areaPath = `${linePath} L${points[points.length - 1]?.x ?? pad},${height - pad - 12} L${pad},${height - pad - 12} Z`;

  return (
    <View style={{ marginVertical: 8 }}>
      <Svg width="100%" height={height - 12} viewBox={`0 0 ${width} ${(height - 12)}`} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={theme.colors.primary} stopOpacity="0.25" />
            <Stop offset="100%" stopColor={theme.colors.primary} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Line
          x1={pad}
          y1={height - pad - 12}
          x2={width - pad}
          y2={height - pad - 12}
          stroke={theme.colors.border}
          strokeWidth={1}
        />
        <Path d={areaPath} fill="url(#grad)" />
        <Path d={linePath} stroke={theme.colors.primary} strokeWidth={2} fill="none" />
        {points.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={3} fill={theme.colors.primary} />
        ))}
      </Svg>
      <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: pad, marginTop: 4 }}>
        {monthLabels.map((lbl, i) => (
          <Text key={i} style={{ color: theme.colors.textMuted, fontSize: 9, fontFamily: theme.fonts.medium }}>
            {lbl}
          </Text>
        ))}
      </View>
    </View>
  );
}
