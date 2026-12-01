import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Switch, StyleSheet, Alert, Linking, ScrollView } from 'react-native';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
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
import MobileAPI, { formatApiError, solveMobileChallenge } from '../services/api';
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
  const [authMode, setAuthMode] = useState<'password' | 'register' | 'verify_email' | 'reset' | 'otp'>('password');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [khataSummary, setKhataSummary] = useState<any>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrDraft, setAddrDraft] = useState<AddressDraft>({ ...EMPTY_MOBILE_ADDRESS });

  const authCaps = storeConfig?.authCapabilities || {};
  const googleWebClientId = authCaps.googleWebClientId || '';
  const googleAuthEnabled = Boolean(authCaps.googleAuthEnabled && googleWebClientId);
  const otpSmsEnabled = authCaps.otpSmsEnabled === true;

  useEffect(() => {
    if (googleWebClientId) {
      try {
        GoogleSignin.configure({
          webClientId: googleWebClientId,
          offlineAccess: false
        });
      } catch {}
    }
  }, [googleWebClientId]);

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
  }, [user?._id, user?.phone]);

  const sendOtp = async () => {
    if (!otpSmsEnabled) {
      Alert.alert(strings.mobileOtpTab || 'Mobile OTP', strings.smsUnavailableNotice || 'SMS OTP is currently unavailable.');
      return;
    }
    setAuthBusy(true);
    try {
      const { data } = await MobileAPI.post('/auth/otp/request', { phone, source: 'mobile' });
      setOtpSent(true);
      const otpHint = data.testOtp || data.devOtp;
      if (otpHint) Alert.alert('OTP', `Code: ${otpHint}`);
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Failed to send OTP'));
    } finally {
      setAuthBusy(false);
    }
  };

  const verifyOtp = async () => {
    setAuthBusy(true);
    try {
      const { data } = await MobileAPI.post('/auth/otp/verify', { phone, otp });
      await setUserSession(data);
      setOtpSent(false);
      setOtp('');
    } catch (err: any) {
      Alert.alert('Error', formatApiError(err, 'Invalid OTP'));
    } finally {
      setAuthBusy(false);
    }
  };

  const loginWithPassword = async () => {
    const identifier = (email || phone).trim();
    if (!identifier || !password) {
      Alert.alert('Required', 'Enter Email or 10-digit Mobile and password.');
      return;
    }
    setAuthBusy(true);
    try {
      const payload = identifier.includes('@')
        ? { email: identifier.toLowerCase(), password }
        : { phone: identifier.replace(/\D/g, '').slice(-10), password };
      const { data } = await MobileAPI.post('/auth/login', payload);
      await setUserSession(data);
      setPassword('');
    } catch (err: any) {
      Alert.alert('Login Failed', formatApiError(err, 'Invalid email/mobile or password'));
    } finally {
      setAuthBusy(false);
    }
  };

  const registerAccount = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (!name.trim() || !cleanEmail.includes('@') || password.length < 8) {
      Alert.alert('Check Details', 'Enter full name, valid email address, and password (min 8 chars).');
      return;
    }
    if (cleanPhone && cleanPhone.length !== 10) {
      Alert.alert('Check Mobile', 'Enter a valid 10-digit mobile number or leave it blank.');
      return;
    }
    setAuthBusy(true);
    try {
      const mobileChallenge = await solveMobileChallenge('register');
      const { data } = await MobileAPI.post('/auth/register', {
        name: name.trim(),
        email: cleanEmail,
        ...(cleanPhone.length === 10 ? { phone: cleanPhone } : {}),
        password,
        preferredLanguage: lang,
        source: 'mobile',
        mobileChallenge
      });
      await setUserSession(data);
      setPassword('');
      if (data.requiresEmailVerification) {
        Alert.alert(
          strings.emailVerifyTitle || 'Verify Your Email',
          `Verification code sent to ${cleanEmail}. Enter the 6-digit code below.`
        );
      }
    } catch (err: any) {
      Alert.alert('Registration Failed', formatApiError(err, 'Unable to create account'));
    } finally {
      setAuthBusy(false);
    }
  };

  const sendEmailVerification = async (targetEmail?: string) => {
    const dest = (targetEmail || user?.email || email).trim().toLowerCase();
    if (!dest.includes('@')) {
      Alert.alert('Email Required', 'Enter your valid email address.');
      return;
    }
    setAuthBusy(true);
    try {
      const mobileChallenge = await solveMobileChallenge('send_email_verification');
      await MobileAPI.post('/auth/email/send-verification', { email: dest, source: 'mobile', mobileChallenge });
      Alert.alert('Sent', `Verification code sent to ${dest}.`);
    } catch (err: any) {
      Alert.alert('Email Error', formatApiError(err, 'Could not send verification code'));
    } finally {
      setAuthBusy(false);
    }
  };

  const submitEmailVerification = async (targetEmail?: string) => {
    const dest = (targetEmail || user?.email || email).trim().toLowerCase();
    if (!dest.includes('@') || emailCode.trim().length < 6) {
      Alert.alert('Enter Code', 'Enter your email and 6-digit verification code.');
      return;
    }
    setAuthBusy(true);
    try {
      const { data } = await MobileAPI.post('/auth/email/verify', { email: dest, code: emailCode.trim() });
      await setUserSession(data);
      setEmailCode('');
      setAuthMode('password');
      Alert.alert('Verified', 'Your email is verified! You can now place orders.');
    } catch (err: any) {
      Alert.alert('Verification Failed', formatApiError(err, 'Invalid or expired verification code'));
    } finally {
      setAuthBusy(false);
    }
  };

  const requestResetCode = async () => {
    const dest = email.trim().toLowerCase();
    if (!dest.includes('@')) {
      Alert.alert('Email Required', 'Enter your registered email address.');
      return;
    }
    setAuthBusy(true);
    try {
      const mobileChallenge = await solveMobileChallenge('forgot_password');
      await MobileAPI.post('/auth/password/forgot', { email: dest, source: 'mobile', mobileChallenge });
      setResetSent(true);
      Alert.alert('Check Email', 'If the email is registered, a 6-digit reset code has been sent.');
    } catch (err: any) {
      Alert.alert('Reset Error', formatApiError(err, 'Unable to send reset code'));
    } finally {
      setAuthBusy(false);
    }
  };

  const confirmResetPassword = async () => {
    const dest = email.trim().toLowerCase();
    if (!dest.includes('@') || resetCode.trim().length < 6 || newPassword.length < 8) {
      Alert.alert('Check Details', 'Enter email, 6-digit reset code, and new password (min 8 chars).');
      return;
    }
    setAuthBusy(true);
    try {
      await MobileAPI.post('/auth/password/reset', {
        email: dest,
        code: resetCode.trim(),
        newPassword
      });
      setResetSent(false);
      setResetCode('');
      setNewPassword('');
      setAuthMode('password');
      Alert.alert('Success', 'Password reset complete. Sign in with your new password.');
    } catch (err: any) {
      Alert.alert('Reset Failed', formatApiError(err, 'Invalid or expired reset code'));
    } finally {
      setAuthBusy(false);
    }
  };

  const loginWithGoogle = async () => {
    if (!googleAuthEnabled) {
      Alert.alert('Google Sign-In Unavailable', strings.googleAuthNotConfigured || 'Google Sign-In is not configured yet on the server.');
      return;
    }
    setAuthBusy(true);
    try {
      GoogleSignin.configure({ webClientId: googleWebClientId, offlineAccess: false });
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const signInResult = await GoogleSignin.signIn();
      const idToken = (signInResult as any)?.data?.idToken || (signInResult as any)?.idToken;
      if (!idToken) {
        Alert.alert('Google Sign-In Failed', 'Google did not return an identity token.');
        return;
      }
      const { data } = await MobileAPI.post('/auth/google', {
        idToken,
        preferredLanguage: lang
      });
      await setUserSession(data);
    } catch (err: any) {
      if (err?.code === statusCodes.SIGN_IN_CANCELLED) {
        return;
      }
      Alert.alert('Google Sign-In Error', formatApiError(err, 'Unable to sign in with Google'));
    } finally {
      setAuthBusy(false);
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
              {[user.email, user.phone, user.customerCode].filter(Boolean).join(' • ')}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: user.isEmailVerified ? '#dcfce7' : '#fef3c7' }}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: user.isEmailVerified ? '#15803d' : '#92400e' }}>
                  {user.isEmailVerified ? (strings.emailVerifiedBadge || 'Email Verified ✓') : 'Email Unverified'}
                </Text>
              </View>
              <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: user.isPhoneVerified ? '#dcfce7' : '#f1f5f9' }}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: user.isPhoneVerified ? '#15803d' : '#475569' }}>
                  {user.isPhoneVerified ? (strings.phoneVerifiedBadge || 'Mobile Verified ✓') : 'Mobile Unverified'}
                </Text>
              </View>
            </View>
            {!user.isEmailVerified && user.email && (
              <View style={{ backgroundColor: '#fffbeb', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#fcd34d', gap: 8 }}>
                <Text style={{ fontWeight: '800', fontSize: 12, color: '#92400e' }}>
                  {strings.emailVerifyTitle || 'Verify Your Email'} ({user.email})
                </Text>
                <TextInput
                  placeholder="6-digit Email Verification Code"
                  keyboardType="number-pad"
                  value={emailCode}
                  onChangeText={setEmailCode}
                  style={styles.input}
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => submitEmailVerification(user.email)}
                    disabled={authBusy}
                    style={[styles.primaryBtn, { flex: 1, minHeight: 42 }]}
                  >
                    <Text style={styles.btnText}>Verify Email</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => sendEmailVerification(user.email)}
                    disabled={authBusy}
                    style={[styles.langBtn, { minHeight: 42 }]}
                  >
                    <Text style={styles.langText}>Resend Code</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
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
          <Text style={styles.label}>{strings.authMethodsHeading || 'Customer Sign In & Verification'}</Text>

          <TouchableOpacity
            onPress={loginWithGoogle}
            disabled={authBusy || !googleAuthEnabled}
            style={{
              minHeight: 48,
              borderRadius: 12,
              borderWidth: 1.5,
              borderColor: googleAuthEnabled ? '#0f172a' : '#cbd5e1',
              backgroundColor: googleAuthEnabled ? '#fff' : '#f1f5f9',
              justifyContent: 'center',
              alignItems: 'center'
            }}
          >
            <Text style={{ fontWeight: '900', fontSize: 15, color: googleAuthEnabled ? '#0f172a' : '#64748b' }}>
              G  {strings.continueWithGoogle || 'Continue with Google'}
            </Text>
          </TouchableOpacity>
          {!googleAuthEnabled && (
            <Text style={{ fontSize: 11, color: '#64748b', fontWeight: '600' }}>
              {strings.googleAuthNotConfigured || 'Google Sign-In unavailable until Google OAuth is configured on the server.'}
            </Text>
          )}

          <View style={styles.langRow}>
            {[
              { id: 'password', label: strings.loginBtn || 'Password Login' },
              { id: 'register', label: 'New Account' },
              { id: 'verify_email', label: 'Verify Email' },
              { id: 'reset', label: 'Forgot Password' },
              { id: 'otp', label: 'Mobile OTP' }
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

          {authMode === 'password' && (
            <>
              <TextInput
                placeholder="Email address or 10-digit Mobile"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
                style={styles.input}
              />
              <TextInput
                placeholder="Password"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                style={styles.input}
              />
              <TouchableOpacity onPress={loginWithPassword} disabled={authBusy} style={styles.primaryBtn}>
                <Text style={styles.btnText}>{strings.loginBtn}</Text>
              </TouchableOpacity>
            </>
          )}

          {authMode === 'register' && (
            <>
              <TextInput placeholder="Full Name" value={name} onChangeText={setName} style={styles.input} />
              <TextInput
                placeholder="Email Address (for verification)"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
                style={styles.input}
              />
              <TextInput
                placeholder="10-digit Mobile (optional)"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
                style={styles.input}
              />
              <TextInput
                placeholder="Password (min 8 chars)"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                style={styles.input}
              />
              <TouchableOpacity onPress={registerAccount} disabled={authBusy} style={styles.primaryBtn}>
                <Text style={styles.btnText}>Create Account &amp; Verify Email</Text>
              </TouchableOpacity>
            </>
          )}

          {authMode === 'verify_email' && (
            <>
              <TextInput
                placeholder="Registered Email Address"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
                style={styles.input}
              />
              <TextInput
                placeholder="6-digit Email Verification Code"
                keyboardType="number-pad"
                value={emailCode}
                onChangeText={setEmailCode}
                style={styles.input}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity onPress={() => submitEmailVerification()} disabled={authBusy} style={[styles.primaryBtn, { flex: 1 }]}>
                  <Text style={styles.btnText}>Verify Code</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => sendEmailVerification()} disabled={authBusy} style={[styles.langBtn, { minHeight: 48 }]}>
                  <Text style={styles.langText}>Send Code</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {authMode === 'reset' && (
            <>
              <TextInput
                placeholder="Registered Email Address"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
                style={styles.input}
              />
              {!resetSent ? (
                <TouchableOpacity onPress={requestResetCode} disabled={authBusy} style={styles.primaryBtn}>
                  <Text style={styles.btnText}>Send Password Reset Code</Text>
                </TouchableOpacity>
              ) : (
                <>
                  <TextInput
                    placeholder="6-digit Reset Code"
                    keyboardType="number-pad"
                    value={resetCode}
                    onChangeText={setResetCode}
                    style={styles.input}
                  />
                  <TextInput
                    placeholder="New Password (min 8 chars)"
                    secureTextEntry
                    value={newPassword}
                    onChangeText={setNewPassword}
                    style={styles.input}
                  />
                  <TouchableOpacity onPress={confirmResetPassword} disabled={authBusy} style={styles.primaryBtn}>
                    <Text style={styles.btnText}>Reset Password</Text>
                  </TouchableOpacity>
                </>
              )}
            </>
          )}

          {authMode === 'otp' && (
            otpSmsEnabled ? (
              <>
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
                <TouchableOpacity onPress={otpSent ? verifyOtp : sendOtp} disabled={authBusy} style={styles.primaryBtn}>
                  <Text style={styles.btnText}>{otpSent ? strings.verifyOtp : strings.sendOtp}</Text>
                </TouchableOpacity>
              </>
            ) : (
              <View style={{ backgroundColor: '#f8fafc', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#cbd5e1' }}>
                <Text style={{ fontSize: 12, color: '#475569', fontWeight: '700' }}>
                  {strings.smsUnavailableNotice || 'Mobile SMS OTP is currently unavailable in production without DLT SMS credentials. Use Email or Google sign-in.'}
                </Text>
              </View>
            )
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
