import * as React from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth";
import {
  api,
  type DailyLog,
  type ProjectRef,
  type ZoneRefFull,
} from "../api";
import { colors, TOUCH } from "../theme";

export function DailyLogScreen() {
  const { t } = useTranslation();
  const { token } = useAuth();
  const [projects, setProjects] = React.useState<ProjectRef[]>([]);
  const [zones, setZones] = React.useState<ZoneRefFull[]>([]);
  const [projectId, setProjectId] = React.useState<string | null>(null);
  const [zoneId, setZoneId] = React.useState<string | null>(null);
  const [headcount, setHeadcount] = React.useState(0);
  const [workDoneAr, setWorkDoneAr] = React.useState("");
  const [log, setLog] = React.useState<DailyLog | null>(null);
  const [photoCount, setPhotoCount] = React.useState(0);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    (async () => {
      if (!token) return;
      const ps = await api.projects(token);
      setProjects(ps);
      if (ps[0]) {
        setProjectId(ps[0].id);
        const zs = await api.zones(token, ps[0].id);
        setZones(zs);
        if (zs[0]) setZoneId(zs[0].id);
      }
    })().catch(() => undefined);
  }, [token]);

  async function saveDraft(): Promise<DailyLog | null> {
    if (!token || !projectId || !zoneId) return null;
    const created = await api.createLog(token, projectId, {
      zoneId,
      date: new Date().toISOString().slice(0, 10),
      headcount,
      workDoneAr: workDoneAr || undefined,
    });
    setLog(created);
    return created;
  }

  async function onSaveDraft() {
    setBusy(true);
    try {
      await saveDraft();
      Alert.alert(t("dailyLog.saved"));
    } catch {
      Alert.alert(t("dailyLog.error"));
    } finally {
      setBusy(false);
    }
  }

  async function onAddPhoto() {
    if (!token) return;
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    const picker = perm.granted
      ? ImagePicker.launchCameraAsync
      : ImagePicker.launchImageLibraryAsync;
    const result = await picker({ quality: 0.6 });
    if (result.canceled || !result.assets?.[0]) return;

    setBusy(true);
    try {
      const current = log ?? (await saveDraft());
      if (!current) return;
      const asset = result.assets[0];
      const mime = asset.mimeType ?? "image/jpeg";

      // Geotag (spec §7) — best effort.
      let coords: { lat?: number; lng?: number } = {};
      const loc = await Location.requestForegroundPermissionsAsync();
      if (loc.granted) {
        const pos = await Location.getCurrentPositionAsync({});
        coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      }

      const pre = await api.presign(token, mime, "jpg");
      const size = await api.uploadToPresigned(pre.uploadUrl, mime, asset.uri);
      await api.attachPhoto(token, current.id, {
        key: pre.key,
        mime,
        sizeBytes: size,
        takenAt: new Date().toISOString(),
        ...coords,
      });
      setPhotoCount((n) => n + 1);
    } catch {
      Alert.alert(t("dailyLog.photoFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function onSubmit() {
    if (!token) return;
    setBusy(true);
    try {
      const current = log ?? (await saveDraft());
      if (!current) return;
      const res = await api.submitLog(token, current.id);
      setLog(res);
      Alert.alert(t("dailyLog.submitted"));
    } catch {
      Alert.alert(t("dailyLog.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16 }}>
      <Text style={styles.h1}>{t("dailyLog.title")}</Text>

      <Field label={t("dailyLog.project")}>
        <Chips
          items={projects.map((p) => ({ id: p.id, label: p.nameAr }))}
          selected={projectId}
          onSelect={async (id) => {
            setProjectId(id);
            if (token) {
              const zs = await api.zones(token, id);
              setZones(zs);
              setZoneId(zs[0]?.id ?? null);
            }
          }}
        />
      </Field>

      <Field label={t("dailyLog.zone")}>
        <Chips
          items={zones.map((z) => ({ id: z.id, label: z.nameAr }))}
          selected={zoneId}
          onSelect={setZoneId}
        />
      </Field>

      <Field label={t("dailyLog.headcount")}>
        <View style={styles.stepper}>
          <TouchableOpacity
            style={styles.stepBtn}
            onPress={() => setHeadcount((n) => Math.max(0, n - 1))}
          >
            <Text style={styles.stepText}>−</Text>
          </TouchableOpacity>
          <Text style={styles.stepValue}>{headcount}</Text>
          <TouchableOpacity style={styles.stepBtn} onPress={() => setHeadcount((n) => n + 1)}>
            <Text style={styles.stepText}>+</Text>
          </TouchableOpacity>
        </View>
      </Field>

      <Field label={t("dailyLog.workDone")}>
        <TextInput
          style={styles.textarea}
          multiline
          value={workDoneAr}
          onChangeText={setWorkDoneAr}
          placeholder={t("dailyLog.workDonePlaceholder")}
          placeholderTextColor="#9ab"
        />
      </Field>

      <View style={styles.row}>
        <StatusChip status={log?.status ?? "DRAFT"} label={t(`status.${log?.status ?? "DRAFT"}`)} />
        <Text style={styles.photoCount}>{t("dailyLog.photos", { count: photoCount })}</Text>
      </View>
      {log?.status === "RETURNED" && log.returnReason ? (
        <Text style={styles.returned}>
          {t("dailyLog.returnedReason")}: {log.returnReason}
        </Text>
      ) : null}

      <TouchableOpacity style={[styles.btn, styles.secondary]} disabled={busy} onPress={onAddPhoto}>
        <Text style={styles.secondaryText}>{t("dailyLog.addPhoto")}</Text>
      </TouchableOpacity>
      <View style={styles.actions}>
        <TouchableOpacity style={[styles.btn, styles.ghost]} disabled={busy} onPress={onSaveDraft}>
          <Text style={styles.ghostText}>{t("dailyLog.saveDraft")}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, styles.primary]} disabled={busy} onPress={onSubmit}>
          {busy ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.primaryText}>{t("dailyLog.submit")}</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

function Chips({
  items,
  selected,
  onSelect,
}: {
  items: { id: string; label: string }[];
  selected: string | null;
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

function StatusChip({ status, label }: { status: string; label: string }) {
  const bg =
    status === "APPROVED"
      ? "#E6F0E7"
      : status === "SUBMITTED"
        ? "#E7EEF9"
        : status === "RETURNED"
          ? "#FBEAE9"
          : "#EEF1F5";
  return <Text style={[styles.statusChip, { backgroundColor: bg }]}>{label}</Text>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  h1: { fontSize: 22, fontWeight: "700", color: colors.navy, marginBottom: 16, textAlign: "right" },
  label: { color: colors.navy, opacity: 0.7, marginBottom: 6, textAlign: "right" },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { backgroundColor: colors.white, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  chipActive: { backgroundColor: colors.navy },
  chipText: { color: colors.navy },
  chipTextActive: { color: colors.white, fontWeight: "600" },
  stepper: { flexDirection: "row", alignItems: "center", gap: 16 },
  stepBtn: {
    width: TOUCH,
    height: TOUCH,
    borderRadius: 12,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  stepText: { fontSize: 26, color: colors.navy },
  stepValue: { fontSize: 28, fontWeight: "800", color: colors.navy, minWidth: 48, textAlign: "center" },
  textarea: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 12,
    minHeight: 96,
    textAlign: "right",
    textAlignVertical: "top",
    fontSize: 16,
  },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  statusChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, color: colors.navy, fontWeight: "700", overflow: "hidden" },
  photoCount: { color: colors.navy, opacity: 0.7 },
  returned: { color: colors.danger, marginBottom: 8, textAlign: "right" },
  actions: { flexDirection: "row", gap: 12, marginTop: 8 },
  btn: { height: TOUCH, borderRadius: 12, alignItems: "center", justifyContent: "center", flex: 1 },
  primary: { backgroundColor: colors.navy },
  primaryText: { color: colors.white, fontWeight: "700", fontSize: 16 },
  secondary: { backgroundColor: colors.gold, marginBottom: 4 },
  secondaryText: { color: colors.navyDark, fontWeight: "700" },
  ghost: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.navy },
  ghostText: { color: colors.navy, fontWeight: "600" },
});
