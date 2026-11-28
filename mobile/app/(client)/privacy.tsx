import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import { NeuFlatReadout, NeuIcon } from '@/components/neu';

const PRIVACY_SECTIONS = [
  {
    title: 'Datos que recopilamos',
    icon: 'document-text-outline' as const,
    items: [
      'Nombre completo y número de teléfono al registrarte',
      'Dirección del servicio para asignar al técnico certificado',
      'Ubicación GPS únicamente durante servicios activos o rastreo autorizado',
      'Fotos del vehículo para auditoría e identificación de la orden',
    ],
  },
  {
    title: 'Cómo usamos tu información',
    icon: 'shield-checkmark-outline' as const,
    items: [
      'Conectarte con técnicos certificados cercanos',
      'Seguimiento en vivo de servicios y comandos GPS',
      'Soporte operativo sobre órdenes activas y garantías',
      'Notificaciones de estado y seguridad de tu cuenta',
    ],
  },
  {
    title: 'Protección de datos',
    icon: 'lock-closed-outline' as const,
    items: [
      'Toda la comunicación viaja cifrada por HTTPS/TLS',
      'Sesiones almacenadas de forma protegida en tu dispositivo',
      'No comercializamos tus datos personales con terceros',
      'Los registros temporales de despacho se cierran al completar el servicio',
    ],
  },
  {
    title: 'Tus derechos',
    icon: 'person-outline' as const,
    items: [
      'Puedes solicitar la eliminación de tu cuenta',
      'Puedes actualizar tus datos desde "Editar Perfil"',
      'Puedes revocar permisos de ubicación en cualquier momento',
      'Puedes contactarnos para consultas de privacidad y habeas data',
    ],
  },
];

export default function PrivacyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: palette.bg }]}
      contentContainerStyle={{ paddingBottom: DOCK_CLEARANCE }}
    >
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
        <Text style={[styles.headerTitle, { color: palette.text }]}>Privacidad</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Hero */}
      <View style={styles.hero}>
        <NeuIcon name="shield-checkmark-outline" size={56} inset color={accentFg} />
        <Text style={[styles.heroTitle, { color: palette.text }]}>Tu privacidad importa</Text>
        <Text style={[styles.heroSub, { color: palette.textSecondary }]}>
          En ORVA protegemos tu información personal y la telemetría de tus vehículos
        </Text>
      </View>

      {/* Sections */}
      {PRIVACY_SECTIONS.map((section, i) => (
        <NeuFlatReadout key={section.title} style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View
              style={[
                styles.sectionIconBox,
                { backgroundColor: palette.bg, borderColor: palette.borderNeutral },
              ]}
            >
              <Ionicons name={section.icon} size={18} color={accentFg} />
            </View>
            <View style={styles.sectionTitleWrap}>
              <Text style={[styles.sectionIndex, { color: palette.textSecondary }]}>
                {String(i + 1).padStart(2, '0')}
              </Text>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>{section.title}</Text>
            </View>
          </View>
          {section.items.map((item) => (
            <View key={item} style={styles.bulletRow}>
              <View style={[styles.bullet, { backgroundColor: accentFg }]} />
              <Text style={[styles.bulletText, { color: palette.textSecondary }]}>{item}</Text>
            </View>
          ))}
        </NeuFlatReadout>
      ))}

      <Text style={[styles.footer, { color: palette.textSecondary }]}>
        Última actualización: Noviembre 2026
      </Text>
    </ScrollView>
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
  hero: {
    alignItems: 'center',
    paddingVertical: 26,
    marginHorizontal: 20,
    marginBottom: 8,
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '800',
    marginTop: 14,
    textAlign: 'center',
  },
  heroSub: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 6,
  },
  sectionCard: {
    marginHorizontal: 20,
    marginBottom: 14,
    padding: 18,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  sectionIconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionIndex: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  bulletRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
    paddingLeft: 4,
  },
  bullet: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginTop: 7,
  },
  bulletText: {
    fontSize: 13,
    lineHeight: 20,
    flex: 1,
  },
  footer: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    textAlign: 'center',
    fontSize: 11,
    marginTop: 12,
    marginBottom: 24,
  },
});
