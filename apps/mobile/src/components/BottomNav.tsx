import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../theme/colors';

export type TabKey = 'home' | 'booking' | 'activity' | 'directory' | 'profile' | 'mitra-home' | 'mitra-earnings' | 'mitra-history' | 'mitra-profile';

interface TabDef {
  key: TabKey;
  icon: any; // ionic icon name
  label: string;
  /** Tab tengah customer: lingkaran hijau menonjol, label teks tetap tampil. */
  center?: boolean;
  /** Titik penanda ada pesanan aktif (bukan angka karangan). */
  badge?: boolean;
}

interface BottomNavProps {
  tabs: TabDef[];
  active: TabKey;
  onTab: (key: TabKey) => void;
}

/**
 * Tab bar bawah Arah B: 5 tab berlabel teks, tombol tengah lingkaran
 * hijau untuk Pesan (bukan ikon saja). Tab aktif duduk di wadah
 * hijau lembut. Semua target sentuh minimal 44px.
 */
export default function BottomNav({ tabs, active, onTab }: BottomNavProps) {
  return (
    <View style={styles.nav}>
      {tabs.map(({ key, icon, label, center, badge }) => {
        const selected = active === key;
        if (center) {
          return (
            <TouchableOpacity
              key={key}
              style={styles.navItem}
              onPress={() => onTab(key)}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
            >
              <View style={[styles.centerCircle, selected && styles.centerCircleActive]}>
                <Ionicons name={icon} size={26} color={theme.surface} />
              </View>
              <Text style={[styles.navLabel, styles.centerLabel, selected && styles.navActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        }
        return (
          <TouchableOpacity
            key={key}
            style={styles.navItem}
            onPress={() => onTab(key)}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
          >
            <View style={[styles.iconWrap, selected && styles.iconWrapActive]}>
              {badge ? <View style={styles.badgeDot} /> : null}
              <Ionicons
                name={selected ? icon : (`${icon}-outline` as any)}
                size={23}
                color={selected ? theme.brandStrong : theme.muted}
              />
            </View>
            <Text style={[styles.navLabel, selected && styles.navActive]}>{label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    minHeight: 84,
    backgroundColor: theme.surface,
    borderTopWidth: 1,
    borderTopColor: theme.line,
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 6,
    paddingTop: 8,
    paddingBottom: 10,
    shadowColor: theme.brandDeep,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 6,
  },
  navItem: {
    flex: 1,
    minHeight: 56,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 3,
  },
  iconWrap: {
    position: 'relative',
    width: 52,
    height: 32,
    borderRadius: theme.radiusPill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: theme.brandSoft,
  },
  badgeDot: {
    position: 'absolute',
    top: 2,
    right: 10,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: theme.danger,
    borderWidth: 1.5,
    borderColor: theme.surface,
    zIndex: 2,
  },
  centerCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginTop: -22,
    backgroundColor: theme.brand,
    borderWidth: 4,
    borderColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: theme.brandDeep,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 5,
  },
  centerCircleActive: {
    backgroundColor: theme.brandDeep,
  },
  navLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.muted,
  },
  centerLabel: {
    marginTop: 1,
    fontWeight: '800',
    color: theme.brandStrong,
  },
  navActive: {
    color: theme.brandDeep,
    fontWeight: '800',
  },
});
