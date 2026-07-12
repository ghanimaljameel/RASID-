import * as React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useTranslation } from "react-i18next";
import { HomeScreen } from "./HomeScreen";
import { DailyLogScreen } from "./DailyLogScreen";
import { PermitsScreen } from "./PermitsScreen";
import { SafetyScreen } from "./SafetyScreen";
import { colors } from "../theme";

type Tab = "home" | "dailyLog" | "permits" | "safety";

/** Bottom-nav shell (spec §7): Home / Daily Log / Permits / Safety. */
export function MainShell() {
  const { t } = useTranslation();
  const [tab, setTab] = React.useState<Tab>("home");

  const screen = {
    home: <HomeScreen />,
    dailyLog: <DailyLogScreen />,
    permits: <PermitsScreen />,
    safety: <SafetyScreen />,
  }[tab];

  const items: { key: Tab; label: string }[] = [
    { key: "home", label: t("nav.home") },
    { key: "dailyLog", label: t("nav.dailyLog") },
    { key: "permits", label: t("nav.permits") },
    { key: "safety", label: t("nav.safety") },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.screen}>{screen}</View>
      <View style={styles.nav}>
        {items.map((it) => (
          <TouchableOpacity key={it.key} style={styles.navItem} onPress={() => setTab(it.key)}>
            <Text style={[styles.navText, tab === it.key ? styles.navTextActive : null]}>
              {it.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  screen: { flex: 1 },
  nav: {
    flexDirection: "row",
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    paddingBottom: 20,
    paddingTop: 8,
  },
  navItem: { flex: 1, alignItems: "center", paddingVertical: 8 },
  navText: { color: colors.navy, opacity: 0.5, fontWeight: "600", fontSize: 13 },
  navTextActive: { opacity: 1, color: colors.navy },
});
