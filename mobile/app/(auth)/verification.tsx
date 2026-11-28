import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { fetchWithAuth } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useAppTheme } from '@/lib/theme-context';
import { MONO_FONT, RADIUS, TABULAR_NUMS } from '@/constants/theme';
import { OrvaLogo } from '@/components/brand/orva-logo';
import { NeuButton } from '@/components/neu';

interface UploadFile {
  uri: string;
  name: string;
  type: string;
}

export default function VerificationScreen() {
  const insets = useSafeAreaInsets();
  const { polarity, palette, isDark } = useAppTheme();
  const { logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState<string>('incomplete');
  const [docsCount, setDocsCount] = useState(0);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetchWithAuth('/verification/status');
      if (!res.ok) return;
      const data = await res.json();
      setStatus(data.status);
      setDocsCount(data.documents?.length || 0);

      if (data.status === 'verified') {
        router.replace('/(tech)/dashboard');
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const pickAndUploadDocument = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setUploading(true);
        const asset = result.assets[0];
        const uri = asset.uri;
        const ext = uri.split('.').pop() || 'jpg';
        const docType = docsCount === 0 ? 'id_front' : docsCount === 1 ? 'id_back' : 'sena_cert';

        const formData = new FormData();
        const filePayload: UploadFile = {
          uri,
          name: `document_${docType}.${ext}`,
          type: `image/${ext === 'jpg' ? 'jpeg' : ext}`,
        };
        formData.append('file', filePayload as unknown as Blob);
        formData.append('document_type', docType);

        const res = await fetchWithAuth('/verification/documents', {
          method: 'POST',
          body: formData,
        });

        if (res.ok) {
          Alert.alert('Éxito', 'Documento subido correctamente');
          loadStatus();
        } else {
          const errorData = await res.json().catch(() => null);
          Alert.alert('Error', errorData?.detail || 'No se pudo subir el documento');
        }
      }
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Ocurrió un error al subir el documento');
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={isDark ? palette.text : palette.primary} />
      </View>
    );
  }

  const renderStep = (
    stepIndex: number,
    title: string,
    desc: string,
    isCompleted: boolean,
    isCurrent: boolean,
    action?: () => void,
    btnText?: string
  ) => (
    <View
      style={[
        styles.stepContainer,
        {
          backgroundColor: palette.bgFlat,
          borderColor: palette.borderNeutral,
          borderLeftColor: isCompleted || isCurrent ? palette.primary : palette.borderNeutral,
        },
      ]}
    >
      <View style={styles.stepHeader}>
        <View
          style={[
            styles.stepIcon,
            {
              backgroundColor: isCompleted ? palette.primary : palette.surface,
              borderColor: isCompleted
                ? isDark
                  ? '#E2E8F0'
                  : '#0B0B0D'
                : palette.borderNeutral,
            },
          ]}
        >
          {isCompleted ? (
            <Ionicons name="checkmark" size={15} color={palette.onPrimary} />
          ) : (
            <Text style={[styles.stepNum, { color: palette.text }]}>{stepIndex}</Text>
          )}
        </View>
        <Text style={[styles.stepTitle, { color: palette.text }]}>{title}</Text>
      </View>
      <Text style={[styles.stepDesc, { color: palette.textSecondary }]}>{desc}</Text>

      {isCurrent && action && btnText ? (
        <View style={styles.actionWrap}>
          <NeuButton
            label={btnText.toUpperCase()}
            icon="document-attach-outline"
            tone="primary"
            ledTone="violet"
            polarity={polarity}
            loading={uploading}
            disabled={uploading}
            onPress={action}
          />
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: Math.max(insets.top, 20) + 16,
            paddingBottom: Math.max(insets.bottom, 24) + 20,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <OrvaLogo size="sm" tone="adaptive" badgeLabel="CAMPO" />
          <Text style={[styles.title, { color: palette.text }]}>Verificación de Técnico</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            Para garantizar la seguridad de nuestros clientes, verificamos tu identidad y competencias técnicas antes de habilitar cotizaciones.
          </Text>
        </View>

        <View style={styles.stepsWrapper}>
          {renderStep(
            1,
            'Completar Perfil',
            'Información básica y especializaciones seleccionadas.',
            true,
            false
          )}

          {renderStep(
            2,
            'Documentos de Identidad',
            status === 'pending_review'
              ? 'Documentos en revisión por el equipo de ORVA. Te notificaremos cuando sean aprobados.'
              : status === 'documents_rejected'
                ? 'Tus documentos fueron rechazados. Por favor, súbelos nuevamente.'
                : 'Sube una foto legible de tu cédula por ambos lados.',
            status === 'documents_approved' || status === 'quiz_available' || status === 'verified',
            status === 'incomplete' || status === 'documents_rejected',
            pickAndUploadDocument,
            docsCount === 0
              ? 'Subir Frente de Cédula →'
              : docsCount === 1
                ? 'Subir Reverso de Cédula →'
                : 'Subir Certificado Técnico →'
          )}

          {renderStep(
            3,
            'Quiz de Conocimiento',
            'Prueba técnica de 10 preguntas sobre tu especialización. Necesitas 70% para aprobar.',
            status === 'verified',
            status === 'quiz_available',
            () => router.push('/(auth)/quiz'),
            'Comenzar Quiz →'
          )}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar Sesión"
          style={[
            styles.logoutBtn,
            { backgroundColor: palette.bgFlat, borderColor: palette.borderNeutral },
          ]}
          onPress={logout}
        >
          <Text style={[styles.logoutText, { color: palette.textSecondary }]}>Cerrar Sesión</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scroll: {
    paddingHorizontal: 20,
  },
  header: {
    alignItems: 'flex-start',
    marginBottom: 24,
    gap: 10,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  stepsWrapper: {
    gap: 14,
  },
  stepContainer: {
    borderRadius: RADIUS.none,
    padding: 16,
    borderWidth: 1,
    borderLeftWidth: 3,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  stepIcon: {
    width: 26,
    height: 26,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepNum: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  stepDesc: {
    fontSize: 14,
    lineHeight: 20,
  },
  actionWrap: {
    marginTop: 14,
  },
  logoutBtn: {
    marginTop: 28,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
});
