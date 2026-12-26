import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../theme/colors';

export type TabKey = 'home' | 'booking' | 'activity' | 'profile' | 'mitra-home' | 'mitra-earnings' | 'mitra-history' | 'mitra-profile';

interface TabDef {
  key: TabKey;
  icon: any; // ionic icon name
  label: string;
}

interface BottomNavProps {
  tabs: TabDef[];
  active: TabKey;
  onTab: (key: TabKey) => void;
}

export default function BottomNav({ tabs, active, onTab }: BottomNavProps) {
  return (
    <View style={styles.nav}>
      {tabs.map(({ key, icon, label }) => (
        <TouchableOpacity key={key} style={styles.navItem} onPress={() => onTab(key)} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: active === key }}>
          <Ionicons
            name={active === key ? icon : `${icon}-outline` as any}
            size={23}
            color={active === key ? theme.brandStrong : theme.muted}
          />
          <Text style={[styles.navLabel, active === key && styles.navActive]}>
            {label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    height: 78,
    backgroundColor: theme.surface,
    borderTopWidth: 1,
    borderTopColor: theme.line,
    flexDirection: 'row',
    paddingBottom: 8,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  navLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.muted,
  },
  navActive: {
    color: theme.brandStrong,
    fontWeight: '800',
  },
});
