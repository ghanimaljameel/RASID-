import * as React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useTranslation } from "react-i18next";
import { HomeScreen } from "./HomeScreen";
import { DailyLogScreen } from "./DailyLogScreen";
import { colors } from "../theme";

type Tab = "home" | "dailyLog";

/**
 * Bottom-nav shell (spec §7). Home + Daily Log land in M3; Permits and Safety
 * arrive in M5. Kept as a simple tab switch — no navigation library yet.
 */
export function MainShell() {
  const { t } = useTranslation();
  const [tab, setTab] = React.useState<Tab>("home");

  return (
    <View style={styles.container}>
      <View style={styles.screen}>
        {tab === "home" ? <HomeScreen /> : <DailyLogScreen />}
      </View>
      <View style={styles.nav}>
        <NavItem
          label={t("nav.home")}
          active={tab === "home"}
          onPress={() => setTab("home")}
        />
        <NavItem
          label={t("nav.dailyLog")}
          active={tab === "dailyLog"}
          onPress={() => setTab("dailyLog")}
        />
      </View>
    </View>
  );
}

function NavItem({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.navItem} onPress={onPress}>
      <Text style={[styles.navText, active ? styles.navTextActive : null]}>
        {label}
      </Text>
    </TouchableOpacity>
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
  navText: { color: colors.navy, opacity: 0.5, fontWeight: "600" },
  navTextActive: { opacity: 1, color: colors.navy },
});
