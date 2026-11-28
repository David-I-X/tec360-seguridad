import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Share,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { OrvaLogo } from '@/components/brand/orva-logo';
import {
  DOCK_CLEARANCE,
  MONO_FONT,
  NEU,
  RADIUS,
  TABULAR_NUMS,
  type ThemePalette,
} from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';
import { safeOpenHttpsBrowser } from '@/lib/safe-url';
import { NeuFlatReadout, NeuWell, NeuButton, StatusLed } from '@/components/neu';
import {
  getCertificateDetails,
  type CertificateInfo,
  API_URL,
} from '@/lib/api';

export default function CertificateScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const [cert, setCert] = useState<CertificateInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadCert = useCallback(async () => {
    if (!code) return;
    try {
      setIsLoading(true);
      const res = await getCertificateDetails(code);
      setCert(res);
    } catch (err: unknown) {
      console.error('Error cargando certificado:', err);
      Alert.alert('Error', 'No se pudo cargar el certificado solicitado.');
    } finally {
      setIsLoading(false);
    }
  }, [code]);

  useEffect(() => {
    loadCert();
  }, [loadCert]);

  const handleShare = async () => {
    if (!code) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      await Share.share({
        title: 'Certificado Oficial ORVA',
        message: `He completado con éxito la certificación "${cert?.course_title || 'Técnico Especializado'}" en Escuela ORVA.\n\nPuedes verificar mi credencial oficial aquí: https://tec-360.tech/escuela/verificar?code=${code}`,
      });
    } catch (err: unknown) {
      console.error('Error al compartir:', err);
    }
  };

  const handleDownloadPdf = async () => {
    if (!code) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const downloadUrl = `${API_URL}/courses/certificates/${code}/download`;
    try {
      await safeOpenHttpsBrowser(downloadUrl, {
        toolbarColor: palette.surface,
        controlsColor: accentFg,
        showTitle: true,
      });
    } catch (err: unknown) {
      console.error('Error abriendo descarga de PDF:', err);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={accentFg} />
        <Text style={styles.loadingText}>Cargando certificado oficial...</Text>
      </View>
    );
  }

  if (!cert) {
    return (
      <View style={[styles.centered, styles.errorContainer, { paddingTop: insets.top }]}>
        <NeuFlatReadout style={styles.errorCard}>
          <StatusLed tone="red" />
          <Text style={styles.errorTitle}>No se pudo cargar el certificado</Text>
          <Text style={styles.loadingText}>
            Verifica tu conexión e intenta nuevamente.
          </Text>
          <View style={styles.errorActions}>
            <NeuButton label="Reintentar" icon="refresh-outline" onPress={loadCert} />
            <NeuButton label="Volver" icon="arrow-back" tone="surface" onPress={() => router.back()} />
          </View>
        </NeuFlatReadout>
      </View>
    );
  }

  const dateFormatted = cert.completion_date
    ? new Date(cert.completion_date).toLocaleDateString('es-CO', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'Reciente';

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Top Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backButton, raisedSmSurface, pressed && insetSurface]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Volver"
        >
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Credencial Oficial</Text>
        <Pressable
          onPress={handleShare}
          style={({ pressed }) => [styles.shareButton, raisedSmSurface, pressed && insetSurface]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Compartir certificado"
        >
          <Ionicons name="share-outline" size={20} color={accentFg} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: DOCK_CLEARANCE + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Certificate Plaque Card */}
        <NeuFlatReadout style={styles.certCard}>
          <View style={styles.brandHeader}>
            <OrvaLogo size="sm" badgeLabel="CERTIFICADO" />
          </View>

          {/* Top Seal */}
          <View style={styles.sealWrapper}>
            <View style={styles.sealCircle}>
              <Ionicons name="shield-checkmark" size={30} color={palette.onAmber} />
            </View>
          </View>

          <Text style={styles.institutionName}>ORVA — ESCUELA TÉCNICA Y TELEMÁTICA</Text>
          <Text style={styles.certTypeTitle}>CERTIFICADO DE COMPETENCIA TÉCNICA</Text>

          <View style={styles.divider} />

          <Text style={styles.conferText}>Otorga el presente reconocimiento oficial a:</Text>
          <Text style={styles.studentName}>{cert.student_name}</Text>

          <Text style={styles.courseIntro}>
            Por haber aprobado con el 100% de rigor la especialización:
          </Text>
          <Text style={styles.courseTitle}>{cert.course_title}</Text>

          {/* Validation Code & Date Well */}
          <NeuWell style={styles.metaWell}>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>CÓDIGO ÚNICO:</Text>
              <Text style={styles.metaCode}>{cert.certificate_code}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>FECHA DE EMISIÓN:</Text>
              <Text style={styles.metaValue}>{dateFormatted}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>CALIFICACIÓN:</Text>
              <Text style={styles.metaScoreValue}>{cert.score}% (APROBADO)</Text>
            </View>
          </NeuWell>

          {/* Authentic Badge */}
          <View style={styles.authenticBadge}>
            <StatusLed tone="violet" />
            <Text style={styles.authenticText}>Documento Verificado y Auténtico</Text>
          </View>

          {/* Signatures */}
          <View style={styles.signatureRow}>
            <View style={styles.signatureBox}>
              <Text style={styles.signatureName}>{cert.instructor_name || 'Equipo Técnico ORVA'}</Text>
              <Text style={styles.signatureRole}>Instructor Especialista</Text>
            </View>
            <View style={styles.signatureBox}>
              <Text style={styles.signatureName}>ORVA Seguridad</Text>
              <Text style={styles.signatureRole}>Dirección Telemática</Text>
            </View>
          </View>
        </NeuFlatReadout>

        {/* Action Buttons */}
        <View style={styles.actionCol}>
          <NeuButton
            label="Descargar Diploma en PDF"
            icon="download-outline"
            onPress={handleDownloadPdf}
          />
          <NeuButton
            label="Compartir Certificado"
            icon="share-social-outline"
            tone="surface"
            onPress={handleShare}
          />
        </View>
      </ScrollView>
    </View>
  );
}

function createStyles(palette: ThemePalette, isDark: boolean) {
  const accentFg = isDark ? palette.text : palette.primary;
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: palette.bg,
    },
    centered: {
      flex: 1,
      backgroundColor: palette.bg,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
    },
    loadingText: {
      color: palette.textMuted,
      fontSize: 14,
      textAlign: 'center',
    },
    errorContainer: {
      paddingHorizontal: 20,
    },
    errorCard: {
      width: '100%',
      padding: 20,
      gap: 12,
      alignItems: 'center',
    },
    errorTitle: {
      color: palette.text,
      fontSize: 17,
      fontWeight: '800',
      textAlign: 'center',
    },
    errorActions: {
      width: '100%',
      gap: 10,
      marginTop: 6,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingVertical: 14,
    },
    backButton: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.round,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      color: palette.text,
      fontSize: 18,
      fontWeight: '800',
      letterSpacing: -0.3,
    },
    shareButton: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.round,
      alignItems: 'center',
      justifyContent: 'center',
    },
    content: {
      paddingHorizontal: 20,
      gap: 20,
    },

    /* Plaque */
    certCard: {
      padding: 24,
      alignItems: 'center',
    },
    brandHeader: {
      marginBottom: 14,
    },
    sealWrapper: {
      marginBottom: 14,
    },
    sealCircle: {
      width: 60,
      height: 60,
      borderRadius: RADIUS.round,
      backgroundColor: palette.amber,
      borderWidth: 1,
      borderColor: isDark ? palette.borderNeutral : palette.obsidian,
      alignItems: 'center',
      justifyContent: 'center',
    },
    institutionName: {
      color: palette.textMuted,
      fontFamily: MONO_FONT,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 1.0,
      textAlign: 'center',
    },
    certTypeTitle: {
      color: accentFg,
      fontSize: 15,
      fontWeight: '800',
      letterSpacing: 0.5,
      marginTop: 4,
      textAlign: 'center',
    },
    divider: {
      width: 60,
      height: 2,
      backgroundColor: palette.borderNeutral,
      marginVertical: 16,
    },
    conferText: {
      color: palette.textMuted,
      fontSize: 12,
      textAlign: 'center',
    },
    studentName: {
      color: palette.text,
      fontSize: 22,
      fontWeight: '800',
      marginVertical: 6,
      textAlign: 'center',
    },
    courseIntro: {
      color: palette.textMuted,
      fontSize: 12,
      textAlign: 'center',
      marginTop: 6,
    },
    courseTitle: {
      color: accentFg,
      fontSize: 17,
      fontWeight: '800',
      marginTop: 4,
      textAlign: 'center',
      lineHeight: 22,
    },

    /* Meta Box */
    metaWell: {
      width: '100%',
      padding: 14,
      borderRadius: RADIUS.md,
      marginVertical: 18,
      gap: 8,
    },
    metaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 8,
    },
    metaLabel: {
      color: palette.textMuted,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.5,
    },
    metaCode: {
      color: accentFg,
      fontSize: 12,
      fontWeight: '800',
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
    },
    metaValue: {
      color: palette.text,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 12,
      fontWeight: '600',
    },
    metaScoreValue: {
      color: accentFg,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 12,
      fontWeight: '800',
    },

    /* Verified Badge */
    authenticBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: palette.sunken,
      borderWidth: 1,
      borderColor: palette.borderNeutral,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADIUS.control,
      marginBottom: 18,
    },
    authenticText: {
      color: palette.text,
      fontSize: 11,
      fontWeight: '700',
    },

    /* Signatures */
    signatureRow: {
      flexDirection: 'row',
      width: '100%',
      justifyContent: 'space-around',
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: palette.borderNeutral,
      gap: 12,
    },
    signatureBox: {
      flex: 1,
      alignItems: 'center',
    },
    signatureName: {
      color: palette.text,
      fontSize: 11,
      fontWeight: '700',
      textAlign: 'center',
    },
    signatureRole: {
      color: palette.textMuted,
      fontSize: 10,
      marginTop: 2,
      textAlign: 'center',
    },

    /* Action Col */
    actionCol: {
      gap: 12,
    },
  });
}
