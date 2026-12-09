import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
import { datasetMetadata, programLaunchNote } from '../services/programs';

/**
 * Programs stored on the connected node, plus a form that registers a file
 * by its path on that machine. The form does not upload file bytes.
 */
export default function ProgramsScreen({ t, nodeUrl }) {
  const [programs, setPrograms] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [note, setNote] = useState(null);
  const [path, setPath] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [sensitivity, setSensitivity] = useState('local');
  const [datasetId, setDatasetId] = useState('');

  const refresh = useCallback(async () => {
    if (!nodeUrl) {
      setPrograms([]);
      setError(t('settings.programs_need_node'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${nodeUrl}/api/programs`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setPrograms(Array.isArray(data.programs) ? data.programs : []);
    } catch (err) {
      setError(err.message || String(err));
    } finally {
      setBusy(false);
    }
  }, [nodeUrl, t]);

  useEffect(() => { refresh(); }, [refresh]);

  async function launch(id) {
    if (!nodeUrl) return;
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const res = await fetch(`${nodeUrl}/api/programs/${encodeURIComponent(id)}/launch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'play' }),
      });
      const data = await res.json().catch(() => ({}));
      const unreal = programLaunchNote(data);
      if (unreal) {
        setNote(t('settings.programs_unreal', { version: unreal.version }));
        return;
      }
      if (!res.ok || data.ok === false) throw new Error(data.error || `HTTP ${res.status}`);
      setNote(data.opened ? t('settings.programs_opened') : t('settings.programs_launched'));
    } catch (err) {
      setError(err.message || String(err));
    } finally {
      setBusy(false);
    }
  }

  async function registerDataset() {
    if (!nodeUrl) {
      setError(t('settings.programs_need_node'));
      return;
    }
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const body = datasetMetadata({
        path, title, description, sensitivity, id: datasetId,
      });
      const res = await fetch(`${nodeUrl}/api/datasets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) throw new Error(data.error || `HTTP ${res.status}`);
      setNote(t('settings.datasets_saved'));
    } catch (err) {
      setError(err.message || String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View>
      <Text style={styles.lead}>{t('settings.programs_sub')}</Text>
      {busy ? <ActivityIndicator color="#22c55e" style={{ marginBottom: 12 }} /> : null}
      {programs.length === 0 && !error ? (
        <Text style={styles.note}>{t('settings.programs_empty')}</Text>
      ) : null}
      {programs.map((program) => (
        <View key={program.id} style={styles.rowCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{program.title || program.id}</Text>
            <Text style={styles.note}>
              {program.id}{program.engine?.name ? ` · ${program.engine.name} ${program.engine.version || ''}` : ''}
            </Text>
          </View>
          <TouchableOpacity onPress={() => launch(program.id)} style={styles.launch}>
            <Text style={styles.launchText}>{t('settings.programs_launch')}</Text>
          </TouchableOpacity>
        </View>
      ))}
      <TouchableOpacity onPress={refresh} style={styles.secondary}>
        <Text style={styles.secondaryText}>{t('settings.programs_refresh')}</Text>
      </TouchableOpacity>

      <Text style={[styles.lead, { marginTop: 22 }]}>{t('settings.datasets_title')}</Text>
      <Text style={styles.note}>{t('settings.datasets_desc')}</Text>
      <TextInput
        style={styles.input}
        value={path}
        onChangeText={setPath}
        placeholder={t('settings.datasets_path')}
        placeholderTextColor="#4b5563"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <TextInput
        style={styles.input}
        value={title}
        onChangeText={setTitle}
        placeholder={t('settings.datasets_title_field')}
        placeholderTextColor="#4b5563"
      />
      <TextInput
        style={styles.input}
        value={description}
        onChangeText={setDescription}
        placeholder={t('settings.datasets_description')}
        placeholderTextColor="#4b5563"
      />
      <TextInput
        style={styles.input}
        value={datasetId}
        onChangeText={setDatasetId}
        placeholder={t('settings.datasets_id')}
        placeholderTextColor="#4b5563"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <View style={styles.sensRow}>
        {['local', 'leased', 'public'].map((value) => (
          <TouchableOpacity
            key={value}
            onPress={() => setSensitivity(value)}
            style={[styles.sens, sensitivity === value && styles.sensOn]}
          >
            <Text style={sensitivity === value ? styles.launchText : styles.secondaryText}>{value}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity onPress={registerDataset} style={styles.primary}>
        <Text style={styles.launchText}>{t('settings.datasets_save')}</Text>
      </TouchableOpacity>

      {note ? <Text style={styles.ok}>{note}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  lead: { color: '#9ca3af', fontSize: 14, lineHeight: 20, fontFamily: 'Iceland_400Regular', marginBottom: 12 },
  note: { color: '#6b7280', fontSize: 13, lineHeight: 18, fontFamily: 'Iceland_400Regular', marginBottom: 8 },
  rowCard: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#222',
    borderRadius: 8, padding: 12, marginBottom: 8,
  },
  title: { color: '#e5e7eb', fontSize: 16, fontFamily: 'Iceland_400Regular' },
  launch: { backgroundColor: '#22c55e', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  launchText: { color: '#000', fontFamily: 'Iceland_400Regular', fontSize: 14 },
  secondary: { borderWidth: 1, borderColor: '#2a2a2a', borderRadius: 8, paddingVertical: 10, alignItems: 'center', marginTop: 4 },
  secondaryText: { color: '#e5e7eb', fontFamily: 'Iceland_400Regular', fontSize: 14 },
  input: {
    backgroundColor: '#0a0a0a', color: '#e5e7eb', borderWidth: 1, borderColor: '#222',
    borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14,
    fontFamily: 'Iceland_400Regular', marginBottom: 8,
  },
  sensRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  sens: { flex: 1, borderWidth: 1, borderColor: '#2a2a2a', borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  sensOn: { backgroundColor: '#22c55e', borderColor: '#22c55e' },
  primary: { backgroundColor: '#22c55e', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  ok: { color: '#22c55e', marginTop: 12, fontSize: 14, lineHeight: 20, fontFamily: 'Iceland_400Regular' },
  error: { color: '#f87171', marginTop: 12, fontSize: 13, lineHeight: 18, fontFamily: 'Iceland_400Regular' },
});
