import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { detectDefaultLanguage } from '../i18n';

const KEY = 'dai_local_llm';
const MODEL = 'qwen3-0.6b';

const COPY = {
  en: {
    title: 'A private chat on this phone',
    body: 'This phone can keep one small model, Qwen3 0.6B. With that model here, chat stays on the phone. That chat is private. You can skip this.',
    install: 'Keep the model',
    skip: 'Skip',
    working: 'Bringing the model onto this phone…',
  },
  ru: {
    title: 'Личный чат на этом телефоне',
    body: 'Телефон может хранить одну небольшую модель, Qwen3 0.6B. Когда она здесь, переписка остаётся на телефоне. Этот чат личный. Установку можно пропустить.',
    install: 'Оставить модель',
    skip: 'Пропустить',
    working: 'Модель загружается на телефон…',
  },
  zh: {
    title: '这部手机上的私人聊天',
    body: '这部手机可以只放一个小模型：Qwen3 0.6B。模型在手机上时，聊天就留在手机上。那样的聊天是私人的。你可以跳过安装。',
    install: '留下这个模型',
    skip: '跳过',
    working: '正在把模型放到这部手机上…',
  },
};

function copyFor(lang) {
  const code = String(lang || '');
  if (code === 'ru' || code.startsWith('ru')) return COPY.ru;
  if (code === 'zh' || code === 'cn' || code.startsWith('zh')) return COPY.zh;
  return COPY.en;
}

export default function LocalModelOffer({ language }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const text = copyFor(language || detectDefaultLanguage());

  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(KEY).then((value) => {
      if (live && !value) setOpen(true);
    }).catch(() => {});
    return () => { live = false; };
  }, []);

  async function skip() {
    try { await AsyncStorage.setItem(KEY, 'skip'); } catch { /* the offer can close anyway */ }
    setOpen(false);
  }

  async function install() {
    setBusy(true);
    setError('');
    try {
      const sdk = await import('@qvac/sdk');
      await sdk.loadModel({
        modelSrc: 'QWEN3_600M_INST_Q4',
        modelType: 'llm',
        modelConfig: { verbosity: 0, ctx_size: 2048 },
      });
      await AsyncStorage.setItem(KEY, MODEL);
      setOpen(false);
    } catch (err) {
      setError(err?.message || String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={skip}>
      <View style={styles.back}>
        <View style={styles.card}>
          <Text style={styles.title}>{text.title}</Text>
          <Text style={styles.body}>{text.body}</Text>
          {busy ? <ActivityIndicator color="#22c55e" /> : null}
          {busy ? <Text style={styles.note}>{text.working}</Text> : null}
          {error ? <Text style={styles.err}>{error}</Text> : null}
          <TouchableOpacity style={styles.primary} onPress={install} disabled={busy}>
            <Text style={styles.primaryText}>{text.install}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.skip} onPress={skip} disabled={busy}>
            <Text style={styles.skipText}>{text.skip}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  back: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'center', padding: 22 },
  card: { backgroundColor: '#101410', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#245c34' },
  title: { color: '#f4f1e8', fontSize: 28, fontFamily: 'Iceland_400Regular', marginBottom: 10 },
  body: { color: '#d5ddd6', fontSize: 16, lineHeight: 22, marginBottom: 16 },
  note: { color: '#86efac', marginBottom: 10 },
  err: { color: '#fca5a5', marginBottom: 10 },
  primary: { backgroundColor: '#16a34a', borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginBottom: 8 },
  primaryText: { color: '#fff', fontSize: 18, fontFamily: 'Iceland_400Regular' },
  skip: { paddingVertical: 10, alignItems: 'center' },
  skipText: { color: '#86efac', fontSize: 16 },
});
