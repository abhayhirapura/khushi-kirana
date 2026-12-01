import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Switch, StyleSheet, Alert, Linking, ScrollView } from 'react-native';
import {
  SUPPORTED_LANGUAGES,
  BUSINESS_CONTACT,
  buildTelUrl,
  buildWhatsAppUrl,
  buildStoreMapsUrl,
  formatStoreAddress,
  isStoreAddressConfigured,
  isValidIndianPhone
} from '@khushi/shared';
import MobileAPI, { formatApiError } from '../services/api';
import { useMobileStore } from '../context/MobileStoreContext';
import MobileAddressForm, { AddressDraft, EMPTY_MOBILE_ADDRESS } from '../components/MobileAddressForm';

export default function AccountScreen({ navigation }: any) {
  const {
    user,
    setUserSession,
    refreshProfile,
    logout,
    lang,
    setLang,
    lowBandwidth,
    setLowBandwidth,
    strings,
    storeConfig,
    refreshStoreConfig,
    wishlist,
    toggleWishlist,
    addToCart
  } = useMobileStore();
  const [authMode, setAuthMode] = useState<'password' | 'register' | 'otp'>('password');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [khataSummary, setKhataSummary] = useState<any>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrDraft, setAddrDraft] = useState<AddressDraft>({ ...EMPTY_MOBILE_ADDRESS });

  useEffect(() => {
    refreshStoreConfig();
    if (user) {
      setAddrDraft((prev) => ({
        ...prev,
        recipientName: prev.recipientName || user.name || '',
        phone: prev.phone || user.phone || ''
      }));
      MobileAPI.get('/products/khata/me').then(({ data }) => setKhataSummary(data)).catch(() => {});
    } else {
      setKhataSummary(null);
    }
  }, [user?.phone]);

  const sendOtp = async () => {
    try {
      const { data } = await MobileAPI.post('/auth/otp/request', { phone });
      setOtpSent(true);
      const otpHint = data.testOtp || data.devOtp;
      if (otpHint) Alert.alert('OTP', `Code: ${otpHint}`);
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Failed to send OTP'));
    }
  };

  const verifyOtp = async () => {
    try {
      const { data } = await MobileAPI.post('/auth/otp/verify', { phone, otp });
      await setUserSession(data);
      setOtpSent(false);
      setOtp('');
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Invalid OTP'));
    }
  };

  const loginWithPassword = async () => {
    if (!phone.trim() || !password) {
      Alert.alert('Required', 'Enter 10-digit mobile number/email and password.');
      return;
    }
    try {
      const payload = phone.includes('@') ? { email: phone.trim(), password } : { phone: phone.replace(/\D/g, '').slice(-10), password };
      const { data } = await MobileAPI.post('/auth/login', payload);
      await setUserSession(data);
      setPassword('');
    } catch (err: any) {
      Alert.alert('Login Failed', formatApiError(err, 'Invalid phone/email or password'));
    }
  };

  const registerAccount = async () => {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (!name.trim() || cleanPhone.length !== 10 || password.length < 6) {
      Alert.alert('Check Details', 'Enter full name, valid 10-digit mobile number, and 6+ char password.');
      return;
    }
    try {
      const { data } = await MobileAPI.post('/auth/register', {
        name: name.trim(),
        phone: cleanPhone,
        password
      });
      await setUserSession(data);
      setPassword('');
    } catch (err: any) {
      Alert.alert('Registration Failed', formatApiError(err, 'Unable to create account'));
    }
  };

  const saveAddress = async () => {
    if (!addrDraft.recipientName.trim() || !isValidIndianPhone(addrDraft.phone)) {
      Alert.alert('Invalid Details', 'Enter recipient name and valid 10-digit mobile number.');
      return;
    }
    if (!addrDraft.village.trim() && !addrDraft.mohalla.trim() && !addrDraft.street.trim()) {
      Alert.alert('Missing Location', 'Enter Village/Town, Mohalla, or Street.');
      return;
    }
    if (!addrDraft.district.trim() || !addrDraft.state.trim() || !/^\d{6}$/.test(addrDraft.zipCode.trim())) {
      Alert.alert('Invalid Address', 'Enter District, State, and 6-digit PIN code.');
      return;
    }
    try {
      const payload = {
        ...addrDraft,
        city: addrDraft.village || addrDraft.district,
        latitude: addrDraft.latitude ? Number(addrDraft.latitude) : null,
        longitude: addrDraft.longitude ? Number(addrDraft.longitude) : null
      };
      if (editingId) {
        await MobileAPI.put(`/auth/addresses/${editingId}`, payload);
      } else {
        await MobileAPI.post('/auth/addresses', payload);
      }
      await refreshProfile();
      setEditingId(null);
      setShowAddrForm(false);
      setAddrDraft({ ...EMPTY_MOBILE_ADDRESS, recipientName: user?.name || '', phone: user?.phone || '' });
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Unable to save address'));
    }
  };

  const editAddress = (a: any) => {
    setEditingId(a._id);
    setAddrDraft({
      ...EMPTY_MOBILE_ADDRESS,
      ...a,
      latitude: a.latitude != null ? String(a.latitude) : '',
      longitude: a.longitude != null ? String(a.longitude) : ''
    });
    setShowAddrForm(true);
  };

  const deleteAddress = async (addrId: string) => {
    try {
      await MobileAPI.delete(`/auth/addresses/${addrId}`);
      await refreshProfile();
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Unable to delete address'));
    }
  };

  const setDefaultAddress = async (addrId: string) => {
    try {
      await MobileAPI.patch(`/auth/addresses/${addrId}/default`);
      await refreshProfile();
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Unable to update default address'));
    }
  };

  const displayPhone = storeConfig?.phone || BUSINESS_CONTACT.phone;
  const whatsappUrl = buildWhatsAppUrl(
    storeConfig?.whatsappNumber || BUSINESS_CONTACT.whatsappNumber,
    `Namaste ${storeConfig?.storeName || 'Khushi Kirana'}, mujhe store support chahiye.`
  );
  const mapsUrl = storeConfig?.mapsUrl || buildStoreMapsUrl(storeConfig?.address);
  const addressConfigured = Boolean(storeConfig?.addressConfigured ?? isStoreAddressConfigured(storeConfig?.address));
  const storeHeading = lang === 'hi' ? (storeConfig?.storeNameHi || strings.brandName) : (storeConfig?.storeName || strings.brandName);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ gap: 14, paddingBottom: 30 }}>
      <Text style={styles.title}>{storeHeading}</Text>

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
      </View>

      {/* Store Contact & Shop Address Card (synced live from DB) */}
      <View style={styles.box}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={styles.label}>{strings.shopAddress}</Text>
          <TouchableOpacity onPress={refreshStoreConfig}>
            <Text style={{ color: '#15803d', fontWeight: '800', fontSize: 12 }}>{strings.refresh}</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.userSub}>
          {addressConfigured
            ? (lang === 'hi' && storeConfig?.address?.addressHi ? storeConfig.address.addressHi : formatStoreAddress(storeConfig?.address))
            : strings.addressNotConfiguredNotice}
        </Text>
        {storeConfig?.ownerName ? (
          <Text style={styles.userSub}>
            {strings.ownerLabel}: {lang === 'hi' && storeConfig?.ownerNameHi ? storeConfig.ownerNameHi : storeConfig.ownerName}
          </Text>
        ) : null}
        <Text style={styles.userSub}>
          {strings.timingsLabel}: {storeConfig?.openingHours?.openTime || '07:00'} - {storeConfig?.openingHours?.closeTime || '21:30'}
          {storeConfig?.openingHours?.weeklyHoliday ? ` • ${storeConfig.openingHours.weeklyHoliday}` : ''}
        </Text>
        <Text style={styles.userSub}>
          {strings.contactLabel}: {displayPhone}
        </Text>
        <View style={styles.langRow}>
          <TouchableOpacity onPress={() => Linking.openURL(buildTelUrl(displayPhone))} style={styles.langBtn}>
            <Text style={styles.langText}>{strings.callShopkeeper}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => Linking.openURL(whatsappUrl)} style={[styles.langBtn, { backgroundColor: '#16a34a', borderColor: '#16a34a' }]}>
            <Text style={[styles.langText, { color: '#fff' }]}>{strings.chatOnWhatsapp}</Text>
          </TouchableOpacity>
          {mapsUrl ? (
            <TouchableOpacity onPress={() => Linking.openURL(mapsUrl)} style={styles.langBtn}>
              <Text style={styles.langText}>{strings.getDirections}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Saved Wishlist Section */}
      <View style={styles.box}>
        <Text style={styles.label}>
          {strings.wishlistLink} ({wishlist.length})
        </Text>
        {wishlist.length === 0 ? (
          <Text style={styles.userSub}>{strings.noItemsFound}</Text>
        ) : (
          wishlist.map((item: any) => (
            <View key={item._id} style={styles.addrCard}>
              <Text style={{ fontWeight: '800', fontSize: 13 }}>{item.name}</Text>
              <Text style={styles.userSub}>₹{item.variants?.[0]?.price || item.price}</Text>
              <View style={styles.langRow}>
                <TouchableOpacity
                  onPress={() => {
                    addToCart(item, item.variants?.[0]);
                    navigation?.navigate('Basket');
                  }}
                  style={styles.langBtn}
                >
                  <Text style={styles.langText}>+ {strings.addToCart}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => toggleWishlist(item)} style={[styles.langBtn, { borderColor: '#dc2626' }]}>
                  <Text style={[styles.langText, { color: '#dc2626' }]}>{strings.removeFromWishlist}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </View>

      {user ? (
        <>
          <View style={styles.box}>
            <Text style={styles.userName}>{user.name}</Text>
            <Text style={styles.userSub}>
              {user.phone} • {user.customerCode}
            </Text>
            {khataSummary ? (
              <Text style={{ fontWeight: '800', color: '#15803d', fontSize: 13 }}>
                Khata Balance: ₹{(((khataSummary.account?.khataBalancePaise ?? khataSummary.balancePaise) || 0) / 100).toFixed(2)}
              </Text>
            ) : null}
            <TouchableOpacity onPress={logout} style={styles.logoutBtn}>
              <Text style={styles.btnText}>{strings.logoutBtn}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.box}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.label}>
                {strings.myAddress} ({user.addresses?.length || 0})
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setEditingId(null);
                  setAddrDraft({ ...EMPTY_MOBILE_ADDRESS, recipientName: user.name || '', phone: user.phone || '' });
                  setShowAddrForm(!showAddrForm);
                }}
              >
                <Text style={{ color: '#15803d', fontWeight: '900', fontSize: 13 }}>
                  {showAddrForm ? 'Close' : `+ ${strings.addNewAddress}`}
                </Text>
              </TouchableOpacity>
            </View>

            {showAddrForm && (
              <View style={{ gap: 10 }}>
                <MobileAddressForm value={addrDraft} onChange={setAddrDraft} />
                <TouchableOpacity onPress={saveAddress} style={styles.primaryBtn}>
                  <Text style={styles.btnText}>{editingId ? 'Update Address' : 'Save Address'}</Text>
                </TouchableOpacity>
              </View>
            )}

            {(user.addresses || []).map((a: any) => (
              <View key={a._id} style={[styles.addrCard, a.isDefault && { borderColor: '#15803d' }]}>
                <Text style={{ fontWeight: '900', color: '#15803d' }}>
                  {a.label} {a.isDefault ? '• DEFAULT' : ''}
                </Text>
                <Text style={{ fontWeight: '800' }}>
                  {a.recipientName || user.name} ({a.phone || user.phone})
                </Text>
                <Text style={styles.userSub}>
                  {[a.houseNumber, a.village, a.mohalla, a.street, a.landmark].filter(Boolean).join(', ')}
                </Text>
                <Text style={styles.userSub}>
                  {[a.postOffice && `PO: ${a.postOffice}`, a.tehsil && `Tehsil: ${a.tehsil}`, a.district, a.state]
                    .filter(Boolean)
                    .join(', ')}{' '}
                  - {a.zipCode}
                </Text>
                <View style={styles.langRow}>
                  <TouchableOpacity onPress={() => editAddress(a)} style={styles.langBtn}>
                    <Text style={styles.langText}>Edit</Text>
                  </TouchableOpacity>
                  {!a.isDefault && (
                    <TouchableOpacity onPress={() => setDefaultAddress(a._id)} style={styles.langBtn}>
                      <Text style={styles.langText}>Set Default</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={() => deleteAddress(a._id)} style={[styles.langBtn, { borderColor: '#dc2626' }]}>
                    <Text style={[styles.langText, { color: '#dc2626' }]}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        </>
      ) : (
        <View style={styles.box}>
          <Text style={styles.label}>
            {storeConfig?.authCapabilities?.otpSmsEnabled !== false
              ? strings.loginWithMobile
              : (lang === 'hi' ? 'मोबाइल और पासवर्ड से लॉगिन करें' : 'Login with Mobile & Password')}
          </Text>
          <View style={styles.langRow}>
            {[
              { id: 'password', label: 'Password Login' },
              { id: 'register', label: 'New Account' },
              ...(storeConfig?.authCapabilities?.otpSmsEnabled !== false ? [{ id: 'otp', label: 'Mobile OTP' }] : [])
            ].map((m: any) => (
              <TouchableOpacity
                key={m.id}
                onPress={() => setAuthMode(m.id)}
                style={[styles.langBtn, authMode === m.id && styles.langBtnActive]}
              >
                <Text style={[styles.langText, authMode === m.id && { color: '#fff' }]}>{m.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {authMode === 'register' && (
            <TextInput
              placeholder="Full Name"
              value={name}
              onChangeText={setName}
              style={styles.input}
            />
          )}
          <TextInput
            placeholder={authMode === 'password' ? '10-digit Mobile or Email' : '10-digit Mobile'}
            keyboardType={authMode === 'password' ? 'default' : 'phone-pad'}
            value={phone}
            onChangeText={setPhone}
            style={styles.input}
          />
          {authMode !== 'otp' ? (
            <>
              <TextInput
                placeholder="Password (min 6 chars)"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                style={styles.input}
              />
              <TouchableOpacity
                onPress={authMode === 'register' ? registerAccount : loginWithPassword}
                style={styles.primaryBtn}
              >
                <Text style={styles.btnText}>
                  {authMode === 'register' ? 'Create Account' : strings.loginBtn}
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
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
            </>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0fdf4', padding: 16 },
  title: { fontSize: 22, fontWeight: '900', color: '#15803d' },
  box: { backgroundColor: '#fff', borderRadius: 16, padding: 16, gap: 10, borderWidth: 1.5, borderColor: '#dcfce7' },
  addrCard: { borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 12, padding: 10, gap: 4, backgroundColor: '#f8fafc' },
  label: { fontWeight: '800', fontSize: 15 },
  langRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  langBtn: { paddingHorizontal: 12, minHeight: 38, borderRadius: 10, borderWidth: 1.5, borderColor: '#15803d', justifyContent: 'center' },
  langBtnActive: { backgroundColor: '#15803d' },
  langText: { fontWeight: '800', color: '#15803d', fontSize: 12 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  input: { borderWidth: 1.5, borderColor: '#bbf7d0', borderRadius: 10, paddingHorizontal: 12, minHeight: 48, fontSize: 16 },
  primaryBtn: { backgroundColor: '#15803d', minHeight: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  logoutBtn: { backgroundColor: '#dc2626', minHeight: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  userName: { fontSize: 18, fontWeight: '900' },
  userSub: { fontSize: 13, color: '#475569', fontWeight: '600' }
});
