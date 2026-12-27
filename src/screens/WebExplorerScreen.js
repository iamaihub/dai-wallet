import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

/** Public chain explorer. History opens the in-app explorer instead. */
export const EXPLORER_WEB = 'https://iamai.kg/explorer/';

const LOAD_MS = 20000;

export default function WebExplorerScreen() {
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState('loading');
  const failed = useRef(false);

  useEffect(() => {
    if (phase !== 'loading') return undefined;
    const timer = setTimeout(() => setPhase('error'), LOAD_MS);
    return () => clearTimeout(timer);
  }, [phase, attempt]);

  function retry() {
    failed.current = false;
    setPhase('loading');
    setAttempt((n) => n + 1);
  }

  return (
    <View style={styles.fill}>
      <WebView
        key={String(attempt)}
        source={{ uri: EXPLORER_WEB }}
        style={styles.web}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        thirdPartyCookiesEnabled
        mixedContentMode="compatibility"
        androidLayerType="hardware"
        setSupportMultipleWindows={false}
        onLoadEnd={() => { if (!failed.current) setPhase('ready'); }}
        onError={() => { failed.current = true; setPhase('error'); }}
        onHttpError={(event) => {
          const code = event?.nativeEvent?.statusCode || 0;
          if (code >= 400) setPhase('error');
        }}
      />
      {phase === 'loading' ? (
        <View style={styles.cover} pointerEvents="none">
          <ActivityIndicator color="#22c55e" />
        </View>
      ) : null}
      {phase === 'error' ? (
        <View style={styles.cover}>
          <Text style={styles.msg}>The explorer did not open.</Text>
          <TouchableOpacity style={styles.retry} onPress={retry}>
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000' },
  web: { flex: 1, backgroundColor: '#000' },
  cover: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  msg: { color: '#d5ddd6', fontSize: 16, textAlign: 'center', marginBottom: 16 },
  retry: { backgroundColor: '#16a34a', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 22 },
  retryText: { color: '#fff', fontSize: 18 },
});
