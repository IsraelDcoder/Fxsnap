import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useColors } from '@/hooks/useColors';

interface OnboardingDemoVideoProps {
  maxHeight: number;
  errorColor: string;
}

const candles = [
  { top: 57, wick: 19, body: 14, green: true },
  { top: 48, wick: 25, body: 17, green: true },
  { top: 44, wick: 19, body: 12, green: false },
  { top: 34, wick: 28, body: 18, green: true },
  { top: 29, wick: 25, body: 16, green: true },
  { top: 36, wick: 24, body: 13, green: false },
  { top: 27, wick: 28, body: 19, green: true },
  { top: 21, wick: 26, body: 16, green: true },
  { top: 26, wick: 21, body: 12, green: false },
  { top: 16, wick: 27, body: 18, green: true },
  { top: 11, wick: 25, body: 15, green: true },
  { top: 17, wick: 24, body: 14, green: false },
];

export default function OnboardingDemoVideo({ maxHeight }: OnboardingDemoVideoProps) {
  const { width: windowWidth } = useWindowDimensions();
  const colors = useColors();
  const frameHeight = Math.min(maxHeight, (windowWidth - 44) * 19 / 9);
  const frameWidth = frameHeight * 9 / 19;

  return (
    <View
      accessibilityLabel="Illustration of FXSnap chart analysis and a checked trade setup"
      style={[
        styles.canvas,
        {
          height: frameHeight,
          width: frameWidth,
          backgroundColor: colors.card,
          borderColor: colors.cardBorder,
        },
      ]}
    >
      <View style={styles.header}>
        <View>
          <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>FXSNAP ANALYSIS</Text>
          <Text style={[styles.instrument, { color: colors.text }]}>XAU/USD</Text>
        </View>
        <View style={[styles.timeframe, { backgroundColor: `${colors.buy}18` }]}>
          <Text style={[styles.timeframeText, { color: colors.buy }]}>15M</Text>
        </View>
      </View>

      <View style={[styles.chart, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
        {[0, 1, 2, 3].map((line) => (
          <View key={line} style={[styles.gridline, { top: `${20 + line * 20}%`, backgroundColor: colors.cardBorder }]} />
        ))}
        {candles.map((candle, index) => (
          <View key={index} style={[styles.candleColumn, { left: `${5 + index * 7.7}%` }]}>
            <View
              style={[
                styles.wick,
                {
                  top: `${candle.top}%`,
                  height: `${candle.wick}%`,
                  backgroundColor: candle.green ? colors.buy : colors.sell,
                },
              ]}
            />
            <View
              style={[
                styles.candleBody,
                {
                  top: `${candle.top + candle.wick / 3}%`,
                  height: `${candle.body}%`,
                  backgroundColor: candle.green ? colors.buy : colors.sell,
                },
              ]}
            />
          </View>
        ))}
        <View style={[styles.entryLine, { top: '39%', backgroundColor: colors.buy }]} />
        <Text style={[styles.chartTag, { top: '34%', backgroundColor: colors.buy, color: colors.primaryForeground }]}>ENTRY</Text>
      </View>

      <View style={[styles.setupCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
        <View style={styles.setupHeader}>
          <Text style={[styles.setupLabel, { color: colors.textSecondary }]}>CHECKED SETUP</Text>
          <Text style={[styles.direction, { color: colors.buy }]}>BUY</Text>
        </View>
        <Level label="ENTRY" value="4,150.00" color={colors.text} />
        <Level label="STOP LOSS" value="4,140.00" color={colors.sell} />
        <Level label="TAKE PROFIT" value="4,170.00" color={colors.buy} />
        <View style={[styles.verified, { borderTopColor: colors.cardBorder }]}>
          <Text style={[styles.verifiedText, { color: colors.textSecondary }]}>✓  Levels checked</Text>
          <Text style={[styles.verifiedText, { color: colors.textSecondary }]}>R:R 1:2</Text>
        </View>
      </View>
      <Text style={[styles.footer, { color: colors.textMuted }]}>Chart in. Clear plan out.</Text>
    </View>
  );
}

function Level({ label, value, color }: { label: string; value: string; color: string }) {
  const colors = useColors();
  return (
    <View style={styles.level}>
      <Text style={[styles.levelLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.levelValue, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: {
    alignSelf: 'center',
    borderWidth: 1,
    borderRadius: 22,
    paddingHorizontal: 13,
    paddingVertical: 15,
    gap: 12,
    overflow: 'hidden',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { fontSize: 8, letterSpacing: 1.1, fontFamily: 'Inter_700Bold' },
  instrument: { marginTop: 4, fontSize: 18, letterSpacing: -0.3, fontFamily: 'Inter_700Bold' },
  timeframe: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 8 },
  timeframeText: { fontSize: 9, letterSpacing: 0.5, fontFamily: 'Inter_700Bold' },
  chart: { flex: 1, minHeight: 118, borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  gridline: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth },
  candleColumn: { position: 'absolute', top: 0, bottom: 0, width: 7 },
  wick: { position: 'absolute', left: 3, width: 1 },
  candleBody: { position: 'absolute', left: 0, right: 0, minHeight: 5, borderRadius: 1 },
  entryLine: { position: 'absolute', left: 0, right: 0, height: 1, opacity: 0.7 },
  chartTag: { position: 'absolute', right: 5, paddingHorizontal: 4, paddingVertical: 2, borderRadius: 3, fontSize: 6, fontFamily: 'Inter_700Bold' },
  setupCard: { borderWidth: 1, borderRadius: 14, padding: 10, gap: 7 },
  setupHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 1 },
  setupLabel: { fontSize: 7, letterSpacing: 0.8, fontFamily: 'Inter_700Bold' },
  direction: { fontSize: 9, fontFamily: 'Inter_700Bold' },
  level: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  levelLabel: { fontSize: 7, letterSpacing: 0.5, fontFamily: 'Inter_600SemiBold' },
  levelValue: { fontSize: 10, fontFamily: 'Inter_700Bold' },
  verified: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 7, flexDirection: 'row', justifyContent: 'space-between' },
  verifiedText: { fontSize: 7, fontFamily: 'Inter_500Medium' },
  footer: { textAlign: 'center', fontSize: 8, fontFamily: 'Inter_500Medium' },
});
