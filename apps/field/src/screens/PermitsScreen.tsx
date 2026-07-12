import * as React from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth";
import { api, type PermitItem, type ZoneRefFull } from "../api";
import { SyncBadge } from "../components/SyncBadge";
import { colors, TOUCH } from "../theme";

const TYPES = [
  "HOT_WORK",
  "LIFTING",
  "CONFINED_SPACE",
  "EXCAVATION",
  "WORK_AT_HEIGHT",
] as const;

const statusColor: Record<string, string> = {
  REQUESTED: "#E7EEF9",
  APPROVED: "#E6F0E7",
  ACTIVE: "#DDF0E4",
  HELD: "#FBF1E0",
  CLOSED: "#EEF1F5",
  REJECTED: "#FBEAE9",
};

export function PermitsScreen() {
  const { t } = useTranslation();
  const { token } = useAuth();
  const [projectId, setProjectId] = React.useState<string | null>(null);
  const [zones, setZones] = React.useState<ZoneRefFull[]>([]);
  const [zoneId, setZoneId] = React.useState<string | null>(null);
  const [type, setType] = React.useState<(typeof TYPES)[number]>("HOT_WORK");
  const [description, setDescription] = React.useState("");
  const [permits, setPermits] = React.useState<PermitItem[]>([]);
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    if (!token || !projectId) return;
    setPermits(await api.permits(token, projectId));
  }, [token, projectId]);

  React.useEffect(() => {
    (async () => {
      if (!token) return;
      const ps = await api.projects(token);
      if (ps[0]) {
        setProjectId(ps[0].id);
        const zs = await api.zones(token, ps[0].id);
        setZones(zs);
        setZoneId(zs[0]?.id ?? null);
      }
    })().catch(() => undefined);
  }, [token]);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function submit() {
    if (!token || !projectId || !zoneId || !description.trim()) return;
    setBusy(true);
    try {
      await api.requestPermit(token, projectId, { type, zoneId, description });
      setDescription("");
      await load();
      Alert.alert(t("permits.requested"));
    } catch {
      Alert.alert(t("dailyLog.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16 }}>
      <View style={styles.headerRow}>
        <Text style={styles.h1}>{t("nav.permits")}</Text>
        <SyncBadge />
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>{t("permits.newRequest")}</Text>
        <Chips
          items={TYPES.map((x) => ({ id: x, label: t(`permitType.${x}`) }))}
          selected={type}
          onSelect={(v) => setType(v as (typeof TYPES)[number])}
        />
        <View style={{ height: 8 }} />
        <Chips
          items={zones.map((z) => ({ id: z.id, label: z.nameAr }))}
          selected={zoneId ?? ""}
          onSelect={setZoneId}
        />
        <TextInput
          style={styles.input}
          value={description}
          onChangeText={setDescription}
          placeholder={t("permits.description")}
          placeholderTextColor="#9ab"
        />
        <TouchableOpacity style={styles.submit} disabled={busy} onPress={submit}>
          <Text style={styles.submitText}>{t("permits.request")}</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.section}>{t("permits.myPermits")}</Text>
      {permits.map((p) => (
        <View key={p.id} style={styles.permit}>
          <View style={{ flex: 1 }}>
            <Text style={styles.permitNo}>{p.number}</Text>
            <Text style={styles.permitDesc}>{p.description}</Text>
          </View>
          <Text style={[styles.status, { backgroundColor: statusColor[p.status] ?? "#eee" }]}>
            {t(`permitStatus.${p.status}`)}
          </Text>
        </View>
      ))}
      {permits.length === 0 ? <Text style={styles.empty}>{t("permits.none")}</Text> : null}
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
  card: { backgroundColor: colors.white, borderRadius: 16, padding: 14, marginBottom: 20 },
  section: { fontSize: 16, fontWeight: "700", color: colors.navy, marginBottom: 10 },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { backgroundColor: colors.surface, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  chipActive: { backgroundColor: colors.navy },
  chipText: { color: colors.navy, fontSize: 13 },
  chipTextActive: { color: colors.white, fontWeight: "600", fontSize: 13 },
  input: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    textAlign: "right",
    fontSize: 15,
  },
  submit: {
    backgroundColor: colors.navy,
    height: TOUCH,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  submitText: { color: colors.white, fontWeight: "700" },
  permit: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    flexDirection: "row",
    alignItems: "center",
  },
  permitNo: { fontWeight: "800", color: colors.navy },
  permitDesc: { color: colors.navy, opacity: 0.6, marginTop: 2, fontSize: 13, textAlign: "right" },
  status: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, color: colors.navy, fontSize: 12, fontWeight: "700", overflow: "hidden" },
  empty: { color: colors.navy, opacity: 0.5, textAlign: "center", marginTop: 12 },
});
