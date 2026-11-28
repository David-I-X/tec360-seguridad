import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import { NeuButton, NeuFlatReadout, NeuIcon } from '@/components/neu';

const TERMS_SECTIONS = [
  {
    title: 'Identificación de las Partes',
    icon: 'business-outline' as const,
    items: [
      'Plataforma operada por TrackTec S.A.S., Medellín, Colombia',
      'Usuario: toda persona que se registre como Cliente o Técnico',
      'El uso de la plataforma implica aceptación de estos términos',
    ],
  },
  {
    title: 'Portal de Contacto',
    icon: 'globe-outline' as const,
    items: [
      'ORVA (operada por TrackTec S.A.S.) actúa como intermediario tecnológico (Art. 53, Ley 1480 de 2011)',
      'Conectamos clientes con técnicos independientes certificados',
      'No somos empleadores ni contratantes directos de los técnicos',
    ],
  },
  {
    title: 'Autonomía de los Técnicos',
    icon: 'construct-outline' as const,
    items: [
      'Los técnicos son profesionales independientes',
      'Definen su disponibilidad, tarifas y área de cobertura',
      'Responden directamente por la calidad de su trabajo',
    ],
  },
  {
    title: 'Modelo Económico',
    icon: 'wallet-outline' as const,
    items: [
      'Comisión de plataforma del 10% sobre cada servicio',
      'IVA del 19% aplicable según normativa DIAN',
      'Billetera virtual para gestión de pagos y retiros',
      'Facturación electrónica conforme a la regulación colombiana',
    ],
  },
  {
    title: 'Auditoría Fotográfica',
    icon: 'camera-outline' as const,
    items: [
      'Protocolo obligatorio de evidencia: fotos antes, durante y al cierre',
      'Respaldo probatorio para garantías y reclamaciones',
      'Las fotos se almacenan de forma segura en la plataforma',
    ],
  },
  {
    title: 'Garantías y Retracto',
    icon: 'shield-outline' as const,
    items: [
      'Derecho de retracto según Art. 47, Ley 1480 de 2011',
      'Garantía sobre servicios prestados según la normativa vigente',
      'Procedimiento de reclamación disponible en la plataforma',
    ],
  },
  {
    title: 'Reversión del Pago',
    icon: 'card-outline' as const,
    items: [
      'Aplica según Art. 51, Ley 1480 y Dec. 587 de 2016',
      'Solicitudes procesadas en un plazo máximo de 15 días hábiles',
      'Requiere evidencia del incumplimiento o problema',
    ],
  },
  {
    title: 'Cancelaciones y Penalidades',
    icon: 'alert-circle-outline' as const,
    items: [
      'Cancelaciones sin cargo hasta 30 minutos antes del servicio',
      'Tabla de infracciones progresiva para técnicos y clientes',
      'Suspensión temporal o permanente por incumplimientos graves',
    ],
  },
  {
    title: 'Propiedad Intelectual',
    icon: 'ribbon-outline' as const,
    items: [
      'Marca ORVA, diseño y software son propiedad de TrackTec S.A.S.',
      'Prohibida la reproducción sin autorización expresa',
      'El contenido generado por usuarios se licencia para uso en la plataforma',
    ],
  },
  {
    title: 'Jurisdicción y Ley Aplicable',
    icon: 'scale-outline' as const,
    items: [
      'Ley colombiana aplica a todos los términos',
      'Jurisdicción: Medellín, Colombia',
      'Controversias se resuelven primero por mediación',
    ],
  },
];

export default function TermsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;

  const openFullTerms = () => {
    Linking.openURL('https://tec-360.tech/terminos').catch(() => {});
  };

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
        <Text style={[styles.headerTitle, { color: palette.text }]}>Términos y Condiciones</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Hero */}
      <View style={styles.hero}>
        <NeuIcon name="document-text-outline" size={56} inset color={accentFg} />
        <Text style={[styles.heroTitle, { color: palette.text }]}>Términos de Uso</Text>
        <Text style={[styles.heroSub, { color: palette.textSecondary }]}>
          Plataforma ORVA · TrackTec S.A.S.
        </Text>
        <Text style={[styles.heroDate, { color: palette.textSecondary }]}>
          Última actualización: Noviembre 2026
        </Text>
      </View>

      {/* Sections */}
      {TERMS_SECTIONS.map((section, i) => (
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

      {/* Full terms link */}
      <View style={styles.ctaWrap}>
        <NeuButton
          label="VER TÉRMINOS COMPLETOS EN LA WEB →"
          icon="open-outline"
          ledTone="violet"
          onPress={openFullTerms}
        />
      </View>

      <Text style={[styles.footer, { color: palette.textSecondary }]}>
        En cumplimiento de la Ley 1480 de 2011 y Ley 527 de 1999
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
    textAlign: 'center',
    marginTop: 6,
  },
  heroDate: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    marginTop: 8,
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
  ctaWrap: {
    marginHorizontal: 20,
    marginTop: 4,
    marginBottom: 14,
  },
  footer: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    textAlign: 'center',
    fontSize: 11,
    marginTop: 4,
    marginBottom: 24,
  },
});
