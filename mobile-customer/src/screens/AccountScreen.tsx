import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Switch, StyleSheet, Alert, Linking } from 'react-native';
import { SUPPORTED_LANGUAGES } from '@khushi/shared';
import MobileAPI from '../services/api';
import { useMobileStore } from '../context/MobileStoreContext';

export default function AccountScreen() {
  const { user, setUserSession, logout, lang, setLang, lowBandwidth, setLowBandwidth, strings, storeConfig } = useMobileStore();
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const sendOtp = async () => {
    try {
      const { data } = await MobileAPI.post('/auth/otp/request', { phone });
      setOtpSent(true);
      if (data.devOtp) Alert.alert('Dev OTP', `Code: ${data.devOtp}`);
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'Failed to send OTP');
    }
  };

  const verifyOtp = async () => {
    try {
      const { data } = await MobileAPI.post('/auth/otp/verify', { phone, otp });
      await setUserSession(data);
      setOtpSent(false);
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'Invalid OTP');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{strings.brandName}</Text>

      <View style={styles.box}>
        <Text style={styles.label}>{strings.language}</Text>
        <View style={styles.langRow}>
          {SUPPORTED_LANGUAGES.map((l) => (
            <TouchableOpacity
              key={l.code}
              onPress={() => setLang(l.code)}
              style={[styles.langBtn, lang === l.code && styles.langBtnActive]}
            >
              <Text style={[styles.langText, lang === l.code && { color: '#fff' }]}>{l.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.label}>{strings.lowBandwidth}</Text>
          <Switch value={lowBandwidth} onValueChange={setLowBandwidth} />
        </View>

        <View style={styles.langRow}>
          <TouchableOpacity
            onPress={() => Linking.openURL(`tel:${(storeConfig?.phone || '+919876543210').replace(/\s+/g, '')}`)}
            style={styles.langBtn}
          >
            <Text style={styles.langText}>Call Shopkeeper</Text>
          </TouchableOpacity>
          {storeConfig?.whatsappNumber ? (
            <TouchableOpacity
              onPress={() => Linking.openURL(`https://wa.me/${String(storeConfig.whatsappNumber).replace(/\D/g, '')}`)}
              style={styles.langBtn}
            >
              <Text style={styles.langText}>WhatsApp Help</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {user ? (
        <View style={styles.box}>
          <Text style={styles.userName}>{user.name}</Text>
          <Text style={styles.userSub}>{user.phone} • {user.customerCode}</Text>
          <TouchableOpacity onPress={logout} style={styles.logoutBtn}>
            <Text style={styles.btnText}>Log Out</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.box}>
          <Text style={styles.label}>{strings.loginWithMobile}</Text>
          <TextInput
            placeholder="10-digit Mobile"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
            style={styles.input}
          />
          {otpSent && (
            <TextInput
              placeholder="6-digit OTP"
              keyboardType="number-pad"
              value={otp}
              onChangeText={setOtp}
              style={styles.input}
            />
          )}
          <TouchableOpacity onPress={otpSent ? verifyOtp : sendOtp} style={styles.primaryBtn}>
            <Text style={styles.btnText}>{otpSent ? strings.verifyOtp : strings.sendOtp}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0fdf4', padding: 16, gap: 14 },
  title: { fontSize: 22, fontWeight: '900', color: '#15803d' },
  box: { backgroundColor: '#fff', borderRadius: 16, padding: 16, gap: 10, borderWidth: 1.5, borderColor: '#dcfce7' },
  label: { fontWeight: '800', fontSize: 15 },
  langRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  langBtn: { paddingHorizontal: 12, minHeight: 40, borderRadius: 10, borderWidth: 1.5, borderColor: '#15803d', justifyContent: 'center' },
  langBtnActive: { backgroundColor: '#15803d' },
  langText: { fontWeight: '800', color: '#15803d' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  input: { borderWidth: 1.5, borderColor: '#bbf7d0', borderRadius: 10, paddingHorizontal: 12, minHeight: 48, fontSize: 16 },
  primaryBtn: { backgroundColor: '#15803d', minHeight: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  logoutBtn: { backgroundColor: '#dc2626', minHeight: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  userName: { fontSize: 18, fontWeight: '900' },
  userSub: { fontSize: 13, color: '#475569', fontWeight: '600' }
});
