import * as React from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as Location from "expo-location";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth";
import { api } from "../api";
import { useSync, newOpId } from "../sync/provider";
import { SyncBadge } from "../components/SyncBadge";
import { colors, TOUCH } from "../theme";

const OBS_TYPES = ["UNSAFE_CONDITION", "UNSAFE_ACT", "NEAR_MISS"] as const;
const SEVERITIES = ["LOW", "MEDIUM", "HIGH"] as const;

export function SafetyScreen() {
  const { t } = useTranslation();
  const { token } = useAuth();
  const { enqueue } = useSync();
  const [projectId, setProjectId] = React.useState<string | null>(null);
  const [zoneId, setZoneId] = React.useState<string | null>(null);
  const [obsType, setObsType] = React.useState<(typeof OBS_TYPES)[number]>("UNSAFE_CONDITION");
  const [severity, setSeverity] = React.useState<(typeof SEVERITIES)[number]>("MEDIUM");
  const [description, setDescription] = React.useState("");

  React.useEffect(() => {
    (async () => {
      if (!token) return;
      const ps = await api.projects(token);
      if (ps[0]) {
        setProjectId(ps[0].id);
        const zs = await api.zones(token, ps[0].id);
        setZoneId(zs[0]?.id ?? null);
      }
    })().catch(() => undefined);
  }, [token]);

  async function raiseSos() {
    if (!projectId || !zoneId) return;
    let coords: { lat?: number; lng?: number } = {};
    try {
      const loc = await Location.getCurrentPositionAsync({});
      coords = { lat: loc.coords.latitude, lng: loc.coords.longitude };
    } catch {
      /* geo optional */
    }
    // SOS is queued (SOS-first) so it fires immediately on reconnect (spec §7/§9).
    await enqueue({
      opId: newOpId(),
      entity: "sos",
      action: "create",
      id: newOpId(),
      projectId,
      clientCreatedAt: new Date().toISOString(),
      data: { zoneId, ...coords },
    });
    Alert.alert(t("safety.sosSent"));
  }

  async function report() {
    if (!projectId || !zoneId || !description.trim()) return;
    await enqueue({
      opId: newOpId(),
      entity: "observation",
      action: "create",
      id: newOpId(),
      projectId,
      clientCreatedAt: new Date().toISOString(),
      data: { zoneId, type: obsType, severity, description },
    });
    setDescription("");
    Alert.alert(t("safety.reported"));
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16 }}>
      <View style={styles.headerRow}>
        <Text style={styles.h1}>{t("nav.safety")}</Text>
        <SyncBadge />
      </View>

      <Pressable
        onLongPress={raiseSos}
        delayLongPress={1500}
        style={({ pressed }) => [styles.sos, pressed ? styles.sosPressed : null]}
      >
        <Text style={styles.sosText}>SOS</Text>
        <Text style={styles.sosHint}>{t("safety.sosHold")}</Text>
      </Pressable>

      <Text style={styles.section}>{t("safety.observation")}</Text>

      <Text style={styles.label}>{t("safety.type")}</Text>
      <Chips
        items={OBS_TYPES.map((x) => ({ id: x, label: t(`obsType.${x}`) }))}
        selected={obsType}
        onSelect={(v) => setObsType(v as (typeof OBS_TYPES)[number])}
      />

      <Text style={styles.label}>{t("safety.severity")}</Text>
      <Chips
        items={SEVERITIES.map((x) => ({ id: x, label: t(`severity.${x}`) }))}
        selected={severity}
        onSelect={(v) => setSeverity(v as (typeof SEVERITIES)[number])}
      />

      <TextInput
        style={styles.textarea}
        multiline
        value={description}
        onChangeText={setDescription}
        placeholder={t("safety.description")}
        placeholderTextColor="#9ab"
      />

      <TouchableOpacity style={styles.report} onPress={report}>
        <Text style={styles.reportText}>{t("safety.report")}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function Chips({
  items,
  selected,
  onSelect,
}: {
  items: { id: string; label: string }[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  return (
    <View style={styles.chipsRow}>
      {items.map((it) => (
        <TouchableOpacity
          key={it.id}
          onPress={() => onSelect(it.id)}
          style={[styles.chip, selected === it.id ? styles.chipActive : null]}
        >
          <Text style={selected === it.id ? styles.chipTextActive : styles.chipText}>
            {it.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  h1: { fontSize: 22, fontWeight: "700", color: colors.navy },
  sos: {
    backgroundColor: colors.danger,
    borderRadius: 20,
    height: 160,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  sosPressed: { opacity: 0.85 },
  sosText: { color: colors.white, fontSize: 48, fontWeight: "900", letterSpacing: 4 },
  sosHint: { color: colors.white, opacity: 0.9, marginTop: 8 },
  section: { fontSize: 16, fontWeight: "700", color: colors.navy, marginBottom: 8 },
  label: { color: colors.navy, opacity: 0.7, marginTop: 12, marginBottom: 6, textAlign: "right" },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { backgroundColor: colors.white, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  chipActive: { backgroundColor: colors.navy },
  chipText: { color: colors.navy },
  chipTextActive: { color: colors.white, fontWeight: "600" },
  textarea: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 12,
    minHeight: 90,
    marginTop: 12,
    textAlign: "right",
    textAlignVertical: "top",
    fontSize: 16,
  },
  report: {
    backgroundColor: colors.navy,
    height: TOUCH,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
  },
  reportText: { color: colors.white, fontWeight: "700", fontSize: 16 },
});
