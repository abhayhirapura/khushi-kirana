import React, { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';

export default function BarcodeModal({
  visible,
  onClose,
  onScanned
}: {
  visible: boolean;
  onClose: () => void;
  onScanned: (code: string) => void;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (visible) {
      setLocked(false);
      if (permission && !permission.granted) {
        requestPermission();
      }
    }
  }, [visible, permission?.granted]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.wrap}>
        <View style={styles.header}>
          <Text style={styles.title}>Scan Product Barcode</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeText}>Close</Text>
          </TouchableOpacity>
        </View>
        {!permission?.granted ? (
          <View style={styles.center}>
            <Text style={styles.msg}>Camera permission is needed to scan barcodes.</Text>
            <TouchableOpacity onPress={requestPermission} style={styles.permBtn}>
              <Text style={styles.closeText}>Allow Camera</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            barcodeScannerSettings={{
              barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'qr']
            }}
            onBarcodeScanned={(res) => {
              if (locked || !res?.data) return;
              setLocked(true);
              onScanned(String(res.data).trim());
              onClose();
            }}
          />
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#0f172a' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingTop: 42,
    backgroundColor: '#064e3b'
  },
  title: { color: '#fff', fontSize: 17, fontWeight: '900' },
  closeBtn: { backgroundColor: '#dc2626', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  closeText: { color: '#fff', fontWeight: '800' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 16 },
  msg: { color: '#fff', textAlign: 'center', fontWeight: '700', fontSize: 15 },
  permBtn: { backgroundColor: '#15803d', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10 }
});
