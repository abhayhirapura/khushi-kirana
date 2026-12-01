import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';

export interface AddressDraft {
  label: string;
  recipientName: string;
  phone: string;
  alternatePhone: string;
  houseNumber: string;
  village: string;
  mohalla: string;
  street: string;
  landmark: string;
  postOffice: string;
  tehsil: string;
  district: string;
  state: string;
  zipCode: string;
  latitude: string;
  longitude: string;
  locationSource: 'gps' | 'manual';
  deliveryInstructions: string;
}

export const EMPTY_MOBILE_ADDRESS: AddressDraft = {
  label: 'Home',
  recipientName: '',
  phone: '',
  alternatePhone: '',
  houseNumber: '',
  village: '',
  mohalla: '',
  street: '',
  landmark: '',
  postOffice: '',
  tehsil: '',
  district: '',
  state: '',
  zipCode: '',
  latitude: '',
  longitude: '',
  locationSource: 'manual',
  deliveryInstructions: ''
};

const LABELS = ['Home', 'Work', 'Shop', 'Other'];

export default function MobileAddressForm({
  value,
  onChange
}: {
  value: AddressDraft;
  onChange: (next: AddressDraft) => void;
}) {
  const set = (k: keyof AddressDraft, v: string) => onChange({ ...value, [k]: v });

  return (
    <View style={styles.wrap}>
      <View style={styles.chipRow}>
        {LABELS.map((lbl) => (
          <TouchableOpacity
            key={lbl}
            onPress={() => set('label', lbl)}
            style={[styles.chip, value.label === lbl && styles.chipActive]}
          >
            <Text style={[styles.chipText, value.label === lbl && { color: '#fff' }]}>{lbl}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TextInput placeholder="Full Name *" value={value.recipientName} onChangeText={(v) => set('recipientName', v)} style={styles.input} />
      <TextInput placeholder="10-Digit Mobile Number *" keyboardType="phone-pad" value={value.phone} onChangeText={(v) => set('phone', v)} style={styles.input} />
      <TextInput placeholder="Alternate Mobile (Optional)" keyboardType="phone-pad" value={value.alternatePhone} onChangeText={(v) => set('alternatePhone', v)} style={styles.input} />
      <TextInput placeholder="House No. (Optional for village)" value={value.houseNumber} onChangeText={(v) => set('houseNumber', v)} style={styles.input} />
      <TextInput placeholder="Village / Town (गांव / कस्बा) *" value={value.village} onChangeText={(v) => set('village', v)} style={styles.input} />
      <TextInput placeholder="Mohalla / Colony / Ward" value={value.mohalla} onChangeText={(v) => set('mohalla', v)} style={styles.input} />
      <TextInput placeholder="Street / Lane (Optional)" value={value.street} onChangeText={(v) => set('street', v)} style={styles.input} />
      <TextInput placeholder="Nearby Landmark" value={value.landmark} onChangeText={(v) => set('landmark', v)} style={styles.input} />
      <TextInput placeholder="Post Office (डाकघर)" value={value.postOffice} onChangeText={(v) => set('postOffice', v)} style={styles.input} />
      <TextInput placeholder="Tehsil / Block (तहसील)" value={value.tehsil} onChangeText={(v) => set('tehsil', v)} style={styles.input} />
      <TextInput placeholder="District (जिला) *" value={value.district} onChangeText={(v) => set('district', v)} style={styles.input} />
      <TextInput placeholder="State (राज्य) *" value={value.state} onChangeText={(v) => set('state', v)} style={styles.input} />
      <TextInput placeholder="6-Digit PIN Code *" keyboardType="number-pad" maxLength={6} value={value.zipCode} onChangeText={(v) => set('zipCode', v)} style={styles.input} />
      <TextInput placeholder="Delivery Instructions (Optional)" value={value.deliveryInstructions} onChangeText={(v) => set('deliveryInstructions', v)} style={styles.input} />

      <View style={styles.chipRow}>
        <TouchableOpacity
          onPress={() => onChange({ ...value, locationSource: 'manual', latitude: '', longitude: '' })}
          style={[styles.chip, value.locationSource === 'manual' && styles.chipActive]}
        >
          <Text style={[styles.chipText, value.locationSource === 'manual' && { color: '#fff' }]}>Manual Location</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onChange({ ...value, locationSource: 'gps' })}
          style={[styles.chip, value.locationSource === 'gps' && styles.chipActive]}
        >
          <Text style={[styles.chipText, value.locationSource === 'gps' && { color: '#fff' }]}>GPS Coordinates</Text>
        </TouchableOpacity>
      </View>

      {value.locationSource === 'gps' && (
        <View style={styles.gpsRow}>
          <TextInput
            placeholder="Latitude (e.g. 26.8851)"
            keyboardType="numeric"
            value={value.latitude}
            onChangeText={(v) => set('latitude', v)}
            style={[styles.input, { flex: 1 }]}
          />
          <TextInput
            placeholder="Longitude (e.g. 75.7412)"
            keyboardType="numeric"
            value={value.longitude}
            onChangeText={(v) => set('longitude', v)}
            style={[styles.input, { flex: 1 }]}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, minHeight: 36, borderRadius: 10, borderWidth: 1.5, borderColor: '#15803d', justifyContent: 'center' },
  chipActive: { backgroundColor: '#15803d' },
  chipText: { fontWeight: '800', fontSize: 12, color: '#15803d' },
  input: { borderWidth: 1.5, borderColor: '#bbf7d0', borderRadius: 10, paddingHorizontal: 12, minHeight: 44, fontSize: 14, backgroundColor: '#fff' },
  gpsRow: { flexDirection: 'row', gap: 8 }
});
