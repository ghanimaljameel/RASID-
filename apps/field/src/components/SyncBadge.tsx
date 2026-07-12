import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useSync } from "../sync/provider";
import { colors } from "../theme";

/** Global sync indicator (spec §7): green synced / amber N queued / grey offline. */
export function SyncBadge() {
  const { t } = useTranslation();
  const { badge, pending } = useSync();

  const map = {
    synced: { bg: "#E6F0E7", fg: colors.success, label: t("common.synced") },
    queued: { bg: "#FBF1E0", fg: colors.warning, label: t("sync.queued", { count: pending }) },
    offline: { bg: "#E7EAF0", fg: "#5b6b85", label: t("common.offline") },
  }[badge];

  return (
    <View style={[styles.badge, { backgroundColor: map.bg }]}>
      <View style={[styles.dot, { backgroundColor: map.fg }]} />
      <Text style={[styles.text, { color: map.fg }]}>{map.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontSize: 12, fontWeight: "700" },
});
