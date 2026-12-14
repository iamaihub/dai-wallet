import React from 'react';
import { Text, StyleSheet } from 'react-native';

/**
 * Stablecoin display names are the mark "αι" plus an ISO code (αιUSD).
 * The mark is a prefix, so it renders much smaller than the code, and the
 * code is bold. DAI and KGST have no prefix and render as one bold token.
 *
 * `style` supplies the code's size, color, and family. The prefix keeps that
 * color and family and uses about three fifths of the font size.
 */
export default function TickerText({ name, style, numberOfLines }) {
  const text = name == null ? '' : String(name);
  const flat = StyleSheet.flatten(style) || {};
  const size = flat.fontSize || 14;
  const prefixSize = Math.max(8, Math.round(size * 0.58));
  const marked = text.startsWith('αι') && text.length > 2;

  if (!marked) {
    return (
      <Text style={[style, styles.code]} numberOfLines={numberOfLines}>
        {text}
      </Text>
    );
  }

  return (
    <Text style={style} numberOfLines={numberOfLines}>
      <Text style={{ fontSize: prefixSize, fontWeight: '500' }}>αι</Text>
      <Text style={styles.code}>{text.slice(2)}</Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  code: { fontWeight: '700' },
});
