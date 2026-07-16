import * as React from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth";
import { api, ApiError, type TaskItem } from "../api";
import { useSync, newOpId } from "../sync/provider";
import { SyncBadge } from "../components/SyncBadge";
import { colors, TOUCH } from "../theme";

export function HomeScreen() {
  const { t } = useTranslation();
  const { token, user, logout } = useAuth();
  const { enqueue, readMirror } = useSync();
  const [tasks, setTasks] = React.useState<TaskItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [completing, setCompleting] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    if (!token) return;
    try {
      setTasks(await api.myTasks(token));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        await logout();
        return;
      }
      // Offline: serve the SQLite mirror populated by sync pulls (spec §9).
      const cached = await readMirror<TaskItem>("tasks");
      if (cached.length > 0) setTasks(cached);
    } finally {
      setLoading(false);
    }
  }, [token, logout, readMirror]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const open = tasks.filter((x) => x.status === "OPEN");
  const done = tasks.filter((x) => x.status !== "OPEN");

  function onComplete(task: TaskItem) {
    Alert.alert(t("home.completeTitle"), task.titleAr, [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("home.complete"),
        onPress: async () => {
          setCompleting(task.id);
          try {
            // Queue the completion in the outbox — works offline; the sync
            // engine flushes it to the server on reconnect (spec §9).
            await enqueue({
              opId: newOpId(),
              entity: "task",
              action: "complete",
              id: task.id,
              clientCreatedAt: new Date().toISOString(),
            });
            // Optimistic local update.
            setTasks((prev) =>
              prev.map((x) => (x.id === task.id ? { ...x, status: "DONE" } : x)),
            );
          } finally {
            setCompleting(null);
          }
        },
      },
    ]);
  }

  const renderItem = ({ item }: { item: TaskItem }) => {
    const isOpen = item.status === "OPEN";
    return (
      <TouchableOpacity
        style={styles.task}
        disabled={!isOpen || completing === item.id}
        onPress={() => onComplete(item)}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.taskTitle}>{item.titleAr}</Text>
          <Text style={styles.taskMeta}>{item.zone.nameAr}</Text>
        </View>
        {completing === item.id ? (
          <ActivityIndicator color={colors.navy} />
        ) : (
          <Text style={[styles.badge, isOpen ? styles.badgeOpen : styles.badgeDone]}>
            {isOpen ? t("home.tapDone") : t(`status.${item.status}`)}
          </Text>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting}>
            {t("home.greeting", { name: user?.fullNameAr ?? "" })}
          </Text>
          <Text style={styles.sub}>{t("home.tasksToday", { count: open.length })}</Text>
        </View>
        <View style={{ alignItems: "flex-end", gap: 8 }}>
          <SyncBadge />
          <TouchableOpacity onPress={logout} accessibilityLabel={t("home.logout")}>
            <Text style={styles.logout}>{t("home.logout")}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.chips}>
        <Chip label={t("home.open")} value={open.length} />
        <Chip label={t("home.completed")} value={done.length} />
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.navy} />
      ) : (
        <FlatList
          data={tasks}
          keyExtractor={(x) => x.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
          ListEmptyComponent={
            <Text style={styles.empty}>{t("home.noTasks")}</Text>
          }
        />
      )}
    </View>
  );
}

function Chip({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.chip}>
      <Text style={styles.chipValue}>{value}</Text>
      <Text style={styles.chipLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    backgroundColor: colors.navy,
    paddingTop: 56,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
  },
  greeting: { color: colors.white, fontSize: 22, fontWeight: "700" },
  sub: { color: colors.white, opacity: 0.8, marginTop: 4 },
  logout: { color: colors.gold, fontWeight: "600" },
  chips: { flexDirection: "row", gap: 12, padding: 16 },
  chip: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
  },
  chipValue: { fontSize: 26, fontWeight: "800", color: colors.navy },
  chipLabel: { color: colors.navy, opacity: 0.6, marginTop: 2 },
  task: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 16,
    minHeight: TOUCH,
    flexDirection: "row",
    alignItems: "center",
  },
  taskTitle: { fontSize: 16, fontWeight: "600", color: colors.navyDark, textAlign: "right" },
  taskMeta: { color: colors.navy, opacity: 0.6, marginTop: 4, textAlign: "right" },
  badge: { fontSize: 12, fontWeight: "700", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, overflow: "hidden" },
  badgeOpen: { backgroundColor: "#E7EEF9", color: colors.navy },
  badgeDone: { backgroundColor: "#E6F0E7", color: colors.success },
  empty: { textAlign: "center", color: colors.navy, opacity: 0.6, marginTop: 40 },
});
