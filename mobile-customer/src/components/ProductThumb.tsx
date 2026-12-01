import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { resolveMobileImageUri } from '../services/api';

function pickFallbackIcon(category = '', subcategory = ''): keyof typeof Ionicons.glyphMap {
  const s = `${category} ${subcategory}`.toLowerCase();
  if (/oil|masala|spice|salt|sugar|ghee/.test(s)) return 'flame-outline';
  if (/rice|atta|flour|dal|grain|pulse|poha/.test(s)) return 'nutrition-outline';
  if (/tea|coffee|snack|namkeen|noodle|dry fruit/.test(s)) return 'cafe-outline';
  return 'bag-handle-outline';
}

export default function ProductThumb({
  image,
  category = '',
  subcategory = '',
  size = 82
}: {
  image?: string;
  category?: string;
  subcategory?: string;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const resolvedUri = resolveMobileImageUri(image);

  if (!resolvedUri || failed) {
    return (
      <View style={[styles.fallback, { width: size, height: size }]}>
        <Ionicons name={pickFallbackIcon(category, subcategory)} size={Math.round(size * 0.42)} color="#15803d" />
      </View>
    );
  }

  return (
    <Image
      source={{ uri: resolvedUri }}
      onError={() => setFailed(true)}
      resizeMode="cover"
      style={[styles.img, { width: size, height: size }]}
    />
  );
}

const styles = StyleSheet.create({
  img: {
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#dcfce7'
  },
  fallback: {
    borderRadius: 12,
    backgroundColor: '#dcfce7',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#bbf7d0'
  }
});
