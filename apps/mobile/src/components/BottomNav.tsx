import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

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
        <TouchableOpacity key={key} style={styles.navItem} onPress={() => onTab(key)}>
          <Ionicons
            name={active === key ? icon : `${icon}-outline` as any}
            size={23}
            color={active === key ? '#147a6d' : '#87938f'}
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
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#dfe8e5',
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
    fontSize: 10.5,
    fontWeight: '600',
    color: '#87938f',
  },
  navActive: {
    color: '#147a6d',
    fontWeight: '800',
  },
});
