import { StatusBar } from "expo-status-bar";
import { I18nManager, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import "./src/i18n";

// RASID palette (spec §3). Kept inline: the mobile app must not depend on the
// web-only @rasid/ui package. A shared RN-safe token module can be extracted
// later if duplication grows.
const colors = { navy: "#1A3A6B", gold: "#C8961E" } as const;

// Force RTL layout — Arabic is the default (spec §3).
if (!I18nManager.isRTL) {
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);
}

export default function App() {
  const { t } = useTranslation();
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t("app.name")}</Text>
      <Text style={styles.tagline}>{t("app.tagline")}</Text>
      <Text style={styles.badge}>{t("health.ok")} · M0</Text>
      <StatusBar style="light" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.navy,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  title: { color: "#fff", fontSize: 40, fontWeight: "700" },
  tagline: {
    color: "#fff",
    opacity: 0.8,
    fontSize: 14,
    marginTop: 8,
    textAlign: "center",
  },
  badge: { color: colors.gold, marginTop: 24, fontSize: 13, fontWeight: "600" },
});
