import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../src/providers/AuthProvider';
import PushRegistrar from '../src/components/PushRegistrar';
import { theme } from '../src/theme/colors';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <PushRegistrar />
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: theme.page },
            headerStyle: { backgroundColor: theme.surface },
            headerTintColor: theme.ink,
            headerTitleStyle: { fontWeight: '800', color: theme.ink },
          }}
        />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
