import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, I18nManager, View } from "react-native";
import "./src/i18n";
import { AuthProvider, useAuth } from "./src/auth";
import { SyncProvider } from "./src/sync/provider";
import { LoginScreen } from "./src/screens/LoginScreen";
import { MainShell } from "./src/screens/MainShell";
import { colors } from "./src/theme";

// Force RTL layout — Arabic is the default (spec §3).
if (!I18nManager.isRTL) {
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);
}

function Root() {
  const { token, loading } = useAuth();
  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.navy, justifyContent: "center" }}>
        <ActivityIndicator color={colors.white} />
      </View>
    );
  }
  return token ? (
    <SyncProvider>
      <MainShell />
    </SyncProvider>
  ) : (
    <LoginScreen />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Root />
      <StatusBar style="light" />
    </AuthProvider>
  );
}
