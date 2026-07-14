import * as React from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth";
import { ApiError } from "../api";
import { colors, TOUCH } from "../theme";

export function LoginScreen() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const [phone, setPhone] = React.useState("");
  const [pin, setPin] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const canSubmit = /^\+?[0-9]{7,15}$/.test(phone) && /^[0-9]{6}$/.test(pin);

  async function onSubmit() {
    setBusy(true);
    setError(null);
    try {
      await login(phone.trim(), pin.trim());
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 401
          ? t("login.invalid")
          : t("login.failed"),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.brand}>{t("app.name")}</Text>
      <Text style={styles.subtitle}>{t("login.title")}</Text>

      <TextInput
        style={styles.input}
        placeholder={t("login.phone")}
        placeholderTextColor="#8aa"
        keyboardType="phone-pad"
        autoCapitalize="none"
        value={phone}
        onChangeText={setPhone}
      />
      <TextInput
        style={styles.input}
        placeholder={t("login.pin")}
        placeholderTextColor="#8aa"
        keyboardType="number-pad"
        secureTextEntry
        maxLength={6}
        value={pin}
        onChangeText={setPin}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <TouchableOpacity
        style={[styles.button, !canSubmit || busy ? styles.buttonDisabled : null]}
        disabled={!canSubmit || busy}
        onPress={onSubmit}
      >
        {busy ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.buttonText}>{t("login.submit")}</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.navy, padding: 24, justifyContent: "center" },
  brand: { color: colors.white, fontSize: 44, fontWeight: "700", textAlign: "center" },
  subtitle: { color: colors.white, opacity: 0.8, textAlign: "center", marginBottom: 32 },
  input: {
    backgroundColor: colors.white,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: TOUCH,
    marginBottom: 12,
    fontSize: 16,
    textAlign: "right",
  },
  button: {
    backgroundColor: colors.gold,
    height: TOUCH,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: colors.navyDark, fontSize: 17, fontWeight: "700" },
  error: { color: "#ffd7d3", textAlign: "center", marginBottom: 8 },
});
