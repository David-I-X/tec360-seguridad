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

const FAQ_ITEMS = [
  {
    q: '¿Cómo solicito un servicio?',
    a: 'Ve a la pestaña "Nuevo", selecciona la línea de servicio, define la dirección y datos del vehículo, y envía tu solicitud. Los técnicos certificados disponibles te enviarán cotizaciones.',
    icon: 'add-circle-outline' as const,
  },
  {
    q: '¿Cómo funciona el seguimiento en vivo?',
    a: 'Cuando un técnico acepta tu servicio y va en ruta, puedes ver su posición y progreso en tiempo real sobre el mapa.',
    icon: 'navigate-outline' as const,
  },
  {
    q: '¿Puedo cancelar un servicio?',
    a: 'Puedes cancelar una solicitud en estado "Pendiente" o "Cotizado". Si el técnico ya fue asignado, usa el canal de soporte para gestionar la cancelación.',
    icon: 'close-circle-outline' as const,
  },
  {
    q: '¿Cómo califico a un técnico?',
    a: 'Al finalizar la orden recibirás la pantalla de cierre para calificar el trabajo con estrellas y dejar una observación.',
    icon: 'star-outline' as const,
  },
  {
    q: '¿Mis datos están seguros?',
    a: 'Toda la información viaja cifrada por HTTPS/TLS y las credenciales locales permanecen protegidas en el almacenamiento seguro del dispositivo.',
    icon: 'shield-checkmark-outline' as const,
  },
  {
    q: '¿Qué métodos de pago aceptan?',
    a: 'Puedes pagar por medios digitales integrados (Wompi) o coordinar el método habilitado en el resumen final de tu servicio.',
    icon: 'card-outline' as const,
  },
];

export default function HelpScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;

  const openWhatsAppHelp = () => {
    Linking.openURL('https://wa.me/573052156601?text=Hola,%20necesito%20ayuda%20con%20ORVA').catch(
      () => {}
    );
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
        <Text style={[styles.headerTitle, { color: palette.text }]}>Centro de Ayuda</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Hero */}
      <NeuFlatReadout style={styles.heroCard}>
        <NeuIcon name="help-buoy-outline" size={52} inset color={accentFg} />
        <Text style={[styles.heroTitle, { color: palette.text }]}>¿En qué podemos ayudarte?</Text>
        <Text style={[styles.heroSub, { color: palette.textSecondary }]}>
          Guía rápida sobre solicitudes, telemetría y soporte operativo ORVA
        </Text>
      </NeuFlatReadout>

      {/* FAQ */}
      <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
        01 / PREGUNTAS FRECUENTES
      </Text>
      {FAQ_ITEMS.map((item, i) => (
        <NeuFlatReadout key={item.q} style={styles.faqCard}>
          <View style={styles.faqHeader}>
            <View
              style={[
                styles.faqIconBox,
                { backgroundColor: palette.bg, borderColor: palette.borderNeutral },
              ]}
            >
              <Ionicons name={item.icon} size={18} color={accentFg} />
            </View>
            <View style={styles.faqTitleWrap}>
              <Text style={[styles.faqIndex, { color: palette.textSecondary }]}>
                {String(i + 1).padStart(2, '0')}
              </Text>
              <Text style={[styles.faqQuestion, { color: palette.text }]}>{item.q}</Text>
            </View>
          </View>
          <Text style={[styles.faqAnswer, { color: palette.textSecondary }]}>{item.a}</Text>
        </NeuFlatReadout>
      ))}

      {/* Contact */}
      <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
        02 / ATENCIÓN DIRECTA
      </Text>
      <View style={styles.ctaWrap}>
        <NeuButton
          label="ESCRIBIR POR WHATSAPP →"
          icon="logo-whatsapp"
          ledTone="violet"
          onPress={openWhatsAppHelp}
        />
        <Text style={[styles.ctaCaption, { color: palette.textSecondary }]}>
          Tiempo estimado de respuesta menor a 1 hora
        </Text>
      </View>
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
  heroCard: {
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 24,
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  heroTitle: {
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 4,
  },
  heroSub: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  sectionTitle: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    paddingHorizontal: 20,
    marginBottom: 12,
    marginTop: 4,
  },
  faqCard: {
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 16,
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  faqIconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  faqTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  faqIndex: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
  },
  faqQuestion: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  faqAnswer: {
    fontSize: 13,
    lineHeight: 20,
    paddingLeft: 48,
  },
  ctaWrap: {
    marginHorizontal: 20,
    marginTop: 4,
    gap: 8,
  },
  ctaCaption: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    textAlign: 'center',
  },
});
