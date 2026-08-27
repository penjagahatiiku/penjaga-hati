import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

interface InputProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'numeric' | 'email-address' | 'phone-pad';
  error?: string;
  iconName?: string;
  multiline?: boolean;
  numberOfLines?: number;
  style?: any;
}

export default function Input({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry = false,
  keyboardType = 'default',
  error,
  iconName,
  multiline = false,
  numberOfLines = 1,
  style
}: InputProps) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(secureTextEntry);

  return (
    <View style={[styles.container, style]}>
      <Text style={styles.label}>{label}</Text>
      <View style={[
        styles.inputContainer,
        focused ? styles.inputFocused : null,
        error ? styles.inputError : null,
        multiline ? styles.inputMultiline : null
      ]}>
        {iconName && (
          <Ionicons
            name={iconName as any}
            size={18}
            color={focused ? colors.primary : colors.textLight}
            style={styles.icon}
          />
        )}
        <TextInput
          style={[styles.textInput, multiline ? styles.textArea : null]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#9DB0AA"
          secureTextEntry={hidden}
          keyboardType={keyboardType}
          multiline={multiline}
          numberOfLines={numberOfLines}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {secureTextEntry && (
          <Ionicons
            name={hidden ? 'eye-outline' : 'eye-off-outline'}
            size={19}
            color={colors.textLight}
            onPress={() => setHidden((h) => !h)}
            style={styles.eye}
          />
        )}
      </View>
      {error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={13} color={colors.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
    width: '100%',
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textDark,
    marginBottom: 7,
  },
  inputContainer: {
    minHeight: 50,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    backgroundColor: '#FBFDFC',
  },
  inputFocused: {
    borderColor: colors.primary,
    backgroundColor: '#FFFFFF',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 2,
  },
  inputMultiline: {
    minHeight: 100,
    alignItems: 'flex-start',
    paddingVertical: 12,
  },
  icon: {
    marginRight: 9,
  },
  eye: {
    marginLeft: 8,
    padding: 2,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    color: colors.textDark,
    paddingVertical: 12,
  },
  textArea: {
    textAlignVertical: 'top',
    minHeight: 76,
  },
  inputError: {
    borderColor: colors.error,
    backgroundColor: '#FEF2F2',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 5,
  },
  errorText: {
    fontSize: 12,
    color: colors.error,
    fontWeight: '600',
  },
});
