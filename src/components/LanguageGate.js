import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { SUPPORTED_LANGUAGES } from '../constants';
import { normalizeLanguageCode } from '../i18n';
import * as Storage from '../services/storage';

/**
 * First screen on a phone that has not chosen a language yet.
 * A stored choice skips this and opens the wallet.
 */
export default function LanguageGate({ children }) {
  const [ready, setReady] = useState(false);
  const [chosen, setChosen] = useState(false);

  useEffect(() => {
    let live = true;
    Storage.loadLanguage().then((stored) => {
      if (!live) return;
      const code = stored ? normalizeLanguageCode(stored) : '';
      const known = !!code && SUPPORTED_LANGUAGES.some((lang) => lang.code === code);
      setChosen(known);
      setReady(true);
    }).catch(() => {
      if (!live) return;
      setChosen(false);
      setReady(true);
    });
    return () => { live = false; };
  }, []);

  async function choose(code) {
    if (!SUPPORTED_LANGUAGES.some((lang) => lang.code === code)) return;
    try { await Storage.saveLanguage(code); } catch { /* the choice still opens the wallet */ }
    setChosen(true);
  }

  if (!ready) {
    return (
      <View style={styles.fill}>
        <ActivityIndicator color="#86efac" />
      </View>
    );
  }

  if (!chosen) {
    return (
      <View style={styles.fill}>
        <Text style={styles.title}>Language</Text>
        <Text style={styles.sub}>Язык · 语言 · Тил</Text>
        <ScrollView contentContainerStyle={styles.list}>
          {SUPPORTED_LANGUAGES.map((lang) => (
            <TouchableOpacity key={lang.code} style={styles.row} onPress={() => choose(lang.code)}>
              <Text style={styles.native}>{lang.nativeName}</Text>
              <Text style={styles.name}>{lang.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    );
  }

  return children;
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#050805' },
  title: {
    color: '#f4f1e8',
    fontSize: 36,
    marginTop: 64,
    marginHorizontal: 22,
  },
  sub: { color: '#86efac', fontSize: 16, marginHorizontal: 22, marginBottom: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 32 },
  row: {
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1c2a1f',
  },
  native: { color: '#f4f1e8', fontSize: 22 },
  name: { color: '#6b7280', fontSize: 14, marginTop: 2 },
});
