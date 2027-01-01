import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, theme } from '../theme/colors';

interface ButtonProps {
  title: string;
  onPress: () => void;
  type?: 'primary' | 'accent' | 'secondary' | 'outline' | 'text';
  disabled?: boolean;
  loading?: boolean;
  iconName?: string;
  style?: any;
}

export default function Button({
  title,
  onPress,
  type = 'primary',
  disabled = false,
  loading = false,
  iconName,
  style
}: ButtonProps) {
  const getButtonStyle = () => {
    if (disabled) return styles.disabled;
    switch (type) {
      case 'accent':
        return styles.accent;
      case 'secondary':
        return styles.secondary;
      case 'outline':
        return styles.outline;
      case 'text':
        return styles.textBtn;
      default:
        return styles.primary;
    }
  };

  const getTextStyle = () => {
    if (disabled) return styles.disabledText;
    switch (type) {
      case 'accent':
        return styles.accentText;
      case 'outline':
      case 'text':
        return styles.outlineText;
      case 'secondary':
        return styles.secondaryText;
      default:
        return styles.primaryText;
    }
  };

  return (
    <TouchableOpacity
      style={[styles.baseButton, getButtonStyle(), style]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
    >
      {loading ? (
        <ActivityIndicator color={type === 'accent' ? theme.brandDeep : type === 'outline' || type === 'text' ? colors.primary : colors.white} size="small" />
      ) : (
        <View style={styles.contentRow}>
          {iconName && (
            <Ionicons
              name={iconName as any}
              size={18}
              color={type === 'accent' ? theme.brandDeep : type === 'outline' || type === 'text' ? colors.primary : colors.white}
              style={styles.icon}
            />
          )}
          <Text style={[styles.baseText, getTextStyle()]}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  baseButton: {
    minHeight: theme.buttonPrimaryHeight,
    borderRadius: theme.radiusPill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    flexDirection: 'row',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    marginRight: 8,
  },
  baseText: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  primary: {
    backgroundColor: colors.primary,
  },
  primaryText: {
    color: colors.white,
  },
  // Kuning aksen hanya untuk tombol pesan (Arah B), teks hijau pekat.
  accent: {
    backgroundColor: theme.accent,
  },
  accentText: {
    color: theme.brandDeep,
  },
  secondary: {
    backgroundColor: colors.primaryLight,
  },
  secondaryText: {
    color: colors.primaryDark,
  },
  outline: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  outlineText: {
    color: colors.primary,
  },
  textBtn: {
    backgroundColor: 'transparent',
    minHeight: 44,
    paddingHorizontal: 0,
  },
  disabled: {
    backgroundColor: colors.border,
  },
  disabledText: {
    color: colors.textLight,
  },
});
