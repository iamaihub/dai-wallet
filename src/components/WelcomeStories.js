import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createTranslator } from '../i18n';

const SEEN_KEY = 'dai_welcome_stories_seen';
const STORY_MS = 6000;

const STORY_IDS = ['lend', 'balance', 'chat', 'send', 'node'];

const WelcomeContext = createContext(null);

export function useWelcome() {
  const ctx = useContext(WelcomeContext);
  if (!ctx) throw new Error('WelcomeProvider is missing');
  return ctx;
}

export function WelcomeProvider({ children }) {
  const [address, setAddress] = useState(null);
  const [lang, setLang] = useState('en');
  const [seen, setSeen] = useState(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    let cancel = false;
    AsyncStorage.getItem(SEEN_KEY).then((value) => {
      if (!cancel) setSeen(value === '1');
    }).catch(() => {
      if (!cancel) setSeen(false);
    });
    return () => { cancel = true; };
  }, []);

  const sync = useCallback((next) => {
    const addr = next?.address || null;
    const code = next?.lang || 'en';
    setAddress((prev) => (prev === addr ? prev : addr));
    setLang((prev) => (prev === code ? prev : code));
  }, []);

  const dismiss = useCallback(() => {
    setSeen(true);
    AsyncStorage.setItem(SEEN_KEY, '1').catch(() => {});
  }, []);

  const value = useMemo(
    () => ({ address, lang, seen, index, setIndex, sync, dismiss }),
    [address, lang, seen, index, sync, dismiss],
  );

  return (
    <WelcomeContext.Provider value={value}>
      {children}
    </WelcomeContext.Provider>
  );
}

export function WelcomeOverlay() {
  const { address, lang, seen, index, setIndex, dismiss } = useWelcome();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const visible = !!address && seen === false;
  const wasVisible = useRef(false);
  const t = createTranslator(lang);
  const story = STORY_IDS[index] || STORY_IDS[0];
  const last = index >= STORY_IDS.length - 1;

  useEffect(() => {
    if (visible && !wasVisible.current) setIndex(0);
    wasVisible.current = visible;
  }, [visible, setIndex]);

  useEffect(() => {
    if (!visible) return undefined;
    const timer = setTimeout(() => {
      if (last) dismiss();
      else setIndex(index + 1);
    }, STORY_MS);
    return () => clearTimeout(timer);
  }, [visible, index, last, dismiss, setIndex]);

  const onTap = (event) => {
    const x = event.nativeEvent.locationX;
    const back = width > 0 && x < width * 0.3;
    if (back) {
      setIndex((i) => (i > 0 ? i - 1 : 0));
      return;
    }
    if (last) dismiss();
    else setIndex((i) => Math.min(STORY_IDS.length - 1, i + 1));
  };

  return (
    <Modal visible={visible} animationType="fade" presentationStyle="fullScreen" onRequestClose={dismiss}>
      <View
        style={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onTap} />
        <View pointerEvents="box-none" style={styles.front}>
          <View pointerEvents="none" style={styles.bars}>
            {STORY_IDS.map((id, i) => (
              <View key={id} style={styles.barTrack}>
                <View style={[styles.barFill, { width: i <= index ? '100%' : '0%' }]} />
              </View>
            ))}
          </View>
          <View pointerEvents="none" style={styles.copy}>
            <Text style={styles.eyebrow}>{t(`story.${story}.eyebrow`)}</Text>
            <Text style={styles.title}>{t(`story.${story}.title`)}</Text>
            <Text style={styles.body}>{t(`story.${story}.body`)}</Text>
          </View>
          <TouchableOpacity onPress={dismiss} style={styles.skip} accessibilityRole="button">
            <Text style={styles.skipText}>{last ? t('story.done') : t('story.skip')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  front: { flex: 1, paddingHorizontal: 24 },
  bars: { flexDirection: 'row', gap: 6 },
  barTrack: { flex: 1, height: 3, borderRadius: 2, backgroundColor: '#1f1f1f', overflow: 'hidden' },
  barFill: { height: 3, backgroundColor: '#16a34a' },
  copy: { flex: 1, justifyContent: 'flex-end', paddingBottom: 28 },
  eyebrow: {
    color: '#16a34a',
    fontSize: 12,
    letterSpacing: 3,
    fontFamily: 'Iceland_400Regular',
    marginBottom: 14,
  },
  title: {
    color: '#fff',
    fontSize: 40,
    lineHeight: 46,
    fontFamily: 'Iceland_400Regular',
    marginBottom: 16,
  },
  body: { color: '#a1a1aa', fontSize: 18, lineHeight: 26 },
  skip: { alignSelf: 'flex-end', paddingVertical: 12, paddingHorizontal: 8 },
  skipText: { color: '#86efac', fontSize: 16, fontFamily: 'Iceland_400Regular', letterSpacing: 1 },
});
