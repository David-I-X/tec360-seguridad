import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  DOCK_CLEARANCE,
  MONO_FONT,
  NEU,
  RADIUS,
  SPACING,
  TABULAR_NUMS,
} from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';
import { NeuButton, NeuFlatReadout, NeuIcon, NeuWell } from '@/components/neu';
import { useAuth } from '@/lib/auth-context';

export default function SupportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const raisedSurface = isDark ? NEU.raised : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;

  const { user } = useAuth();
  const [message, setMessage] = useState('');

  const openExternalUrl = (url: string, errorMessage: string) => {
    Linking.openURL(url).catch(() => {
      Alert.alert('Canal no disponible', errorMessage);
    });
  };

  const handleSend = () => {
    if (!message.trim()) {
      Alert.alert('Mensaje requerido', 'Escribe un mensaje antes de enviarlo por WhatsApp.');
      return;
    }
    const whatsappText = `Hola, soy ${user?.full_name || 'un usuario'} (${user?.phone || ''}).\n\n${message.trim()}`;
    openExternalUrl(
      `https://wa.me/573052156601?text=${encodeURIComponent(whatsappText)}`,
      'No se pudo abrir WhatsApp en este dispositivo.'
    );
  };

  const handleEmail = () => {
    const body = encodeURIComponent(
      `Hola, soy ${user?.full_name || 'un usuario'} (${user?.phone || ''}).\n\n`
    );
    openExternalUrl(
      `mailto:soporte@tec-360.tech?subject=Soporte%20ORVA&body=${body}`,
      'No se encontró una aplicación de correo configurada.'
    );
  };

  const handleCall = () => {
    openExternalUrl('tel:+573001234567', 'No se pudo iniciar la llamada telefónica.');
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: palette.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={{ paddingBottom: DOCK_CLEARANCE }}>
        <View
          style={[
            styles.header,
            { paddingTop: insets.top + SPACING.sm, borderBottomColor: palette.borderNeutral },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver"
            onPress={() => router.back()}
            style={[raisedSmSurface, styles.backBtn, { borderColor: palette.borderNeutral }]}
          >
            <Ionicons name="arrow-back" size={20} color={palette.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Contactar Soporte</Text>
          <View style={styles.headerSpacer} />
        </View>

        {/* Contact Options */}
        <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
          01 / CANALES DE CONTACTO
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Contactar soporte por WhatsApp"
          style={({ pressed }) => [
            raisedSurface,
            pressed && insetSurface,
            pressed && styles.channelPressed,
            styles.channelCard,
          ]}
          onPress={() =>
            openExternalUrl(
              'https://wa.me/573052156601',
              'No se pudo abrir WhatsApp en este dispositivo.'
            )
          }
        >
          <NeuIcon name="logo-whatsapp" size={44} color={accentFg} />
          <View style={styles.channelTextWrap}>
            <Text style={[styles.channelTitle, { color: palette.text }]}>WhatsApp</Text>
            <Text style={[styles.channelSub, { color: palette.textSecondary }]}>
              Respuesta rápida · Horario extendido
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={palette.textSecondary} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Enviar correo electrónico a soporte"
          style={({ pressed }) => [
            raisedSurface,
            pressed && insetSurface,
            pressed && styles.channelPressed,
            styles.channelCard,
          ]}
          onPress={handleEmail}
        >
          <NeuIcon name="mail-outline" size={44} color={accentFg} />
          <View style={styles.channelTextWrap}>
            <Text style={[styles.channelTitle, { color: palette.text }]}>Correo electrónico</Text>
            <Text style={[styles.channelSub, { color: palette.textSecondary }]}>
              soporte@tec-360.tech
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={palette.textSecondary} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Llamar a la línea de soporte"
          style={({ pressed }) => [
            raisedSurface,
            pressed && insetSurface,
            pressed && styles.channelPressed,
            styles.channelCard,
          ]}
          onPress={handleCall}
        >
          <NeuIcon name="call-outline" size={44} color={accentFg} />
          <View style={styles.channelTextWrap}>
            <Text style={[styles.channelTitle, { color: palette.text }]}>Llamar</Text>
            <Text style={[styles.channelSub, styles.scheduleText, { color: palette.textSecondary }]}>
              Lun - Sáb, 07:00 - 18:00
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={palette.textSecondary} />
        </Pressable>

        {/* Quick Message */}
        <Text style={[styles.sectionTitle, styles.quickSectionTitle, { color: palette.textSecondary }]}>
          02 / MENSAJE RÁPIDO
        </Text>
        <NeuFlatReadout style={styles.messageCard}>
          <NeuWell style={styles.inputWell}>
            <TextInput
              style={[styles.messageInput, { color: palette.text }]}
              value={message}
              onChangeText={setMessage}
              placeholder="Describe tu problema o pregunta..."
              placeholderTextColor={palette.textSecondary}
              accessibilityLabel="Describe tu problema o pregunta"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </NeuWell>
          <NeuButton
            label="ENVIAR POR WHATSAPP →"
            icon="send-outline"
            ledTone="violet"
            onPress={handleSend}
          />
        </NeuFlatReadout>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  headerSpacer: {
    width: 44,
  },
  sectionTitle: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    paddingHorizontal: 20,
    marginBottom: 12,
    marginTop: 20,
  },
  quickSectionTitle: {
    marginTop: 24,
  },
  channelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 64,
    marginHorizontal: 20,
    marginBottom: 10,
    borderRadius: RADIUS.md,
    padding: 14,
  },
  channelPressed: {
    transform: [{ scale: 0.985 }],
  },
  channelTextWrap: {
    flex: 1,
  },
  channelTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  channelSub: {
    fontSize: 12,
    marginTop: 2,
  },
  scheduleText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
  },
  messageCard: {
    marginHorizontal: 20,
    padding: 16,
    gap: 14,
  },
  inputWell: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  messageInput: {
    fontSize: 14,
    minHeight: 100,
    lineHeight: 20,
  },
});
