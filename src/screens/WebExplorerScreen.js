import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

/** Public chain explorer. History opens the in-app explorer instead. */
export const EXPLORER_WEB = 'https://iamai.kg/explorer/';

export default function WebExplorerScreen() {
  return (
    <View style={styles.fill}>
      <WebView
        source={{ uri: EXPLORER_WEB }}
        style={styles.fill}
        originWhitelist={['https://*']}
        startInLoadingState
        renderLoading={() => (
          <ActivityIndicator color="#22c55e" style={styles.spinner} />
        )}
        setSupportMultipleWindows={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000' },
  spinner: { marginTop: 24 },
});
