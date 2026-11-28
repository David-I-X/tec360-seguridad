import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ScrollView,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth-context';
import { completeOnboarding, getPublicOrganizations } from '@/lib/api';
import { useAppTheme } from '@/lib/theme-context';
import { FONTS, MONO_FONT, RADIUS, SPACING, TABULAR_NUMS } from '@/constants/theme';
import { OrvaLogo } from '@/components/brand/orva-logo';
import { NeuButton, NeuWell } from '@/components/neu';

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { polarity, palette, isDark } = useAppTheme();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'client' | 'technician' | 'company_admin'>('client');
  const [companyName, setCompanyName] = useState('');
  const [nit, setNit] = useState('');
  const [city, setCity] = useState('Medellín');
  const [dispatchMode, setDispatchMode] = useState<'manual' | 'direct'>('manual');
  const [organizationId, setOrganizationId] = useState('');
  const [organizations, setOrganizations] = useState<{ id: string; name: string; city: string }[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { refreshUser } = useAuth();
  const router = useRouter();

  useEffect(() => {
    getPublicOrganizations()
      .then((res) => {
        if (res?.organizations) setOrganizations(res.organizations);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async () => {
    if (!fullName.trim()) {
      Alert.alert('Requerido', 'Por favor ingresa tu nombre completo');
      return;
    }
    if (role === 'company_admin' && !companyName.trim()) {
      Alert.alert('Requerido', 'Por favor ingresa el nombre de tu Taller o Empresa');
      return;
    }

    setIsLoading(true);
    try {
      const response = await completeOnboarding({
        full_name: fullName.trim(),
        email: email.trim() || undefined,
        user_type: role,
        company_name: role === 'company_admin' ? companyName.trim() : undefined,
        nit: role === 'company_admin' ? nit.trim() || undefined : undefined,
        city: role === 'company_admin' ? city.trim() || 'Medellín' : undefined,
        dispatch_mode: role === 'company_admin' ? dispatchMode : undefined,
        organization_id: role === 'technician' && organizationId ? organizationId : undefined,
      });

      await refreshUser();

      if (role === 'company_admin') {
        router.replace('/(tech)/taller' as Href);
      } else if (role === 'technician') {
        router.replace({
          pathname: '/(tech)/dashboard',
          params: response.user?.is_new_technician ? { isNewTech: '1' } : {},
        });
      } else {
        router.replace('/(client)/services');
      }
    } catch (err: unknown) {
      const message = err instanceof Error && err.message ? err.message : 'No se pudo completar el registro';
      Alert.alert('Error', message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: palette.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: Math.max(insets.top, 20) + 16,
            paddingBottom: Math.max(insets.bottom, 24) + 20,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandRow}>
          <OrvaLogo size="sm" tone="adaptive" badgeLabel="PERFIL" />
        </View>
        <Text style={[styles.title, { color: palette.text }]}>Completa tu perfil</Text>
        <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
          Cuéntanos sobre tu rol operativo para configurar tu consola.
        </Text>

        <Text style={[styles.label, { color: palette.textSecondary }]}>¿Cómo usarás ORVA?</Text>
        <View accessibilityRole="radiogroup" style={styles.roleRow}>
          <Pressable
            accessibilityRole="radio"
            accessibilityLabel="Cliente: Solicitar servicios"
            accessibilityState={{ checked: role === 'client' }}
            style={[
              styles.roleCard,
              {
                backgroundColor: role === 'client' ? palette.surface : palette.bgFlat,
                borderColor: palette.borderNeutral,
                borderLeftColor: role === 'client' ? palette.primary : palette.borderNeutral,
                borderLeftWidth: role === 'client' ? 3 : 1,
              },
            ]}
            onPress={() => setRole('client')}
          >
            <Ionicons
              name="person-outline"
              size={22}
              color={role === 'client' ? (isDark ? palette.text : palette.primary) : palette.textSecondary}
            />
            <Text style={[styles.roleTitle, { color: palette.text }]}>Cliente</Text>
            <Text style={[styles.roleDesc, { color: palette.textSecondary }]}>Solicitar servicios</Text>
          </Pressable>

          <Pressable
            accessibilityRole="radio"
            accessibilityLabel="Técnico independiente"
            accessibilityState={{ checked: role === 'technician' }}
            style={[
              styles.roleCard,
              {
                backgroundColor: role === 'technician' ? palette.surface : palette.bgFlat,
                borderColor: palette.borderNeutral,
                borderLeftColor: role === 'technician' ? palette.primary : palette.borderNeutral,
                borderLeftWidth: role === 'technician' ? 3 : 1,
              },
            ]}
            onPress={() => setRole('technician')}
          >
            <Ionicons
              name="construct-outline"
              size={22}
              color={role === 'technician' ? (isDark ? palette.text : palette.primary) : palette.textSecondary}
            />
            <Text style={[styles.roleTitle, { color: palette.text }]}>Técnico</Text>
            <Text style={[styles.roleDesc, { color: palette.textSecondary }]}>Independiente</Text>
          </Pressable>

          <Pressable
            accessibilityRole="radio"
            accessibilityLabel="Organización: Taller o Empresa"
            accessibilityState={{ checked: role === 'company_admin' }}
            style={[
              styles.roleCard,
              {
                backgroundColor: role === 'company_admin' ? palette.surface : palette.bgFlat,
                borderColor: palette.borderNeutral,
                borderLeftColor: role === 'company_admin' ? palette.amber : palette.borderNeutral,
                borderLeftWidth: role === 'company_admin' ? 3 : 1,
              },
            ]}
            onPress={() => setRole('company_admin')}
          >
            <Ionicons
              name="business-outline"
              size={22}
              color={role === 'company_admin' ? palette.text : palette.textSecondary}
            />
            <Text style={[styles.roleTitle, { color: palette.text }]}>Organización</Text>
            <Text style={[styles.roleDesc, { color: palette.textSecondary }]}>Taller / Empresa</Text>
          </Pressable>
        </View>

        <Text style={[styles.label, { color: palette.textSecondary }]}>
          {role === 'company_admin' ? 'Nombre del Administrador / Dueño *' : 'Nombre completo *'}
        </Text>
        <NeuWell polarity={polarity} style={styles.inputRow}>
          <Ionicons name="person-outline" size={18} color={palette.textSecondary} />
          <TextInput
            style={[styles.input, { color: palette.text }]}
            placeholder="Juan Pérez"
            placeholderTextColor={palette.textSecondary}
            accessibilityLabel={
              role === 'company_admin' ? 'Nombre del Administrador o Dueño' : 'Nombre completo'
            }
            value={fullName}
            onChangeText={setFullName}
          />
        </NeuWell>

        <Text style={[styles.label, { color: palette.textSecondary }]}>
          Correo electrónico (opcional)
        </Text>
        <NeuWell polarity={polarity} style={styles.inputRow}>
          <Ionicons name="mail-outline" size={18} color={palette.textSecondary} />
          <TextInput
            style={[styles.input, { color: palette.text }]}
            placeholder="correo@ejemplo.com"
            placeholderTextColor={palette.textSecondary}
            keyboardType="email-address"
            autoCapitalize="none"
            accessibilityLabel="Correo electrónico"
            value={email}
            onChangeText={setEmail}
          />
        </NeuWell>

        {role === 'technician' && organizations.length > 0 ? (
          <View
            style={[
              styles.workshopBox,
              {
                backgroundColor: palette.bgFlat,
                borderColor: palette.borderNeutral,
                borderLeftColor: palette.primary,
              },
            ]}
          >
            <View style={styles.workshopBoxHeader}>
              <Ionicons name="business-outline" size={17} color={isDark ? palette.text : palette.primary} />
              <Text style={[styles.workshopBoxTitle, { color: palette.text }]}>
                Organización / Taller (Opcional)
              </Text>
            </View>
            <Text style={[styles.workshopBoxDesc, { color: palette.textSecondary }]}>
              Si trabajas para una organización registrada, escógela para operar con su billetera corporativa.
            </Text>
            <View accessibilityRole="radiogroup" style={styles.orgList}>
              <Pressable
                accessibilityRole="radio"
                accessibilityLabel="Soy Técnico Independiente (Sin organización)"
                accessibilityState={{ checked: !organizationId }}
                style={[
                  styles.dispatchChip,
                  {
                    backgroundColor: !organizationId ? palette.surface : palette.bgFlat,
                    borderColor: palette.borderNeutral,
                    borderLeftColor: !organizationId ? palette.primary : palette.borderNeutral,
                    borderLeftWidth: !organizationId ? 3 : 1,
                  },
                ]}
                onPress={() => setOrganizationId('')}
              >
                <Text style={[styles.dispatchChipTitle, { color: palette.text }]}>
                  Soy Técnico Independiente (Sin organización)
                </Text>
              </Pressable>
              {organizations.map((org) => {
                const selected = organizationId === org.id;
                return (
                  <Pressable
                    key={org.id}
                    accessibilityRole="radio"
                    accessibilityLabel={`${org.name} (${org.city})`}
                    accessibilityState={{ checked: selected }}
                    style={[
                      styles.dispatchChip,
                      {
                        backgroundColor: selected ? palette.surface : palette.bgFlat,
                        borderColor: palette.borderNeutral,
                        borderLeftColor: selected ? palette.primary : palette.borderNeutral,
                        borderLeftWidth: selected ? 3 : 1,
                      },
                    ]}
                    onPress={() => setOrganizationId(org.id)}
                  >
                    <Text style={[styles.dispatchChipTitle, { color: palette.text }]}>
                      {org.name} ({org.city})
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {role === 'company_admin' ? (
          <View
            style={[
              styles.workshopBox,
              {
                backgroundColor: palette.bgFlat,
                borderColor: palette.borderNeutral,
                borderLeftColor: palette.amber,
              },
            ]}
          >
            <View style={styles.workshopBoxHeader}>
              <Ionicons name="shield-checkmark-outline" size={17} color={palette.text} />
              <Text style={[styles.workshopBoxTitle, { color: palette.text }]}>
                Configuración de Taller (+Bono $200.000 COP)
              </Text>
            </View>
            <Text style={[styles.workshopBoxDesc, { color: palette.textSecondary }]}>
              Tu taller recibe una billetera corporativa con $200.000 COP de bienvenida para asignar cupos a tus técnicos certificados. El administrador gestiona el taller y no opera como técnico.
            </Text>

            <Text style={[styles.label, { color: palette.textSecondary }]}>
              Nombre del Taller / Empresa *
            </Text>
            <NeuWell polarity={polarity} style={styles.inputRow}>
              <Ionicons name="business-outline" size={18} color={palette.textSecondary} />
              <TextInput
                style={[styles.input, { color: palette.text }]}
                placeholder="Ej. Taller Central Alarmas y GPS"
                placeholderTextColor={palette.textSecondary}
                accessibilityLabel="Nombre del Taller o Empresa"
                value={companyName}
                onChangeText={setCompanyName}
              />
            </NeuWell>

            <View style={styles.twoColRow}>
              <View style={styles.colHalf}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>NIT / RFC</Text>
                <NeuWell polarity={polarity} style={styles.inputRow}>
                  <TextInput
                    style={[styles.input, styles.monoInput, { color: palette.text }]}
                    placeholder="900.123.456-7"
                    placeholderTextColor={palette.textSecondary}
                    accessibilityLabel="NIT o RFC"
                    value={nit}
                    onChangeText={setNit}
                  />
                </NeuWell>
              </View>
              <View style={styles.colHalf}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>Ciudad</Text>
                <NeuWell polarity={polarity} style={styles.inputRow}>
                  <TextInput
                    style={[styles.input, { color: palette.text }]}
                    placeholder="Medellín"
                    placeholderTextColor={palette.textSecondary}
                    accessibilityLabel="Ciudad"
                    value={city}
                    onChangeText={setCity}
                  />
                </NeuWell>
              </View>
            </View>

            <Text style={[styles.label, { color: palette.textSecondary }]}>
              Modo de Despacho Inicial
            </Text>
            <View accessibilityRole="radiogroup" style={styles.dispatchToggleRow}>
              <Pressable
                accessibilityRole="radio"
                accessibilityLabel="El Taller Asigna: Despacho centralizado"
                accessibilityState={{ checked: dispatchMode === 'manual' }}
                style={[
                  styles.dispatchChip,
                  {
                    backgroundColor: dispatchMode === 'manual' ? palette.surface : palette.bgFlat,
                    borderColor: palette.borderNeutral,
                    borderLeftColor:
                      dispatchMode === 'manual' ? palette.amber : palette.borderNeutral,
                    borderLeftWidth: dispatchMode === 'manual' ? 3 : 1,
                  },
                ]}
                onPress={() => setDispatchMode('manual')}
              >
                <Text style={[styles.dispatchChipTitle, { color: palette.text }]}>
                  El Taller Asigna
                </Text>
                <Text style={[styles.dispatchChipSub, { color: palette.textSecondary }]}>
                  Despacho centralizado
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="radio"
                accessibilityLabel="Técnico Acepta: Autónomo con cupo"
                accessibilityState={{ checked: dispatchMode === 'direct' }}
                style={[
                  styles.dispatchChip,
                  {
                    backgroundColor: dispatchMode === 'direct' ? palette.surface : palette.bgFlat,
                    borderColor: palette.borderNeutral,
                    borderLeftColor:
                      dispatchMode === 'direct' ? palette.amber : palette.borderNeutral,
                    borderLeftWidth: dispatchMode === 'direct' ? 3 : 1,
                  },
                ]}
                onPress={() => setDispatchMode('direct')}
              >
                <Text style={[styles.dispatchChipTitle, { color: palette.text }]}>
                  Técnico Acepta
                </Text>
                <Text style={[styles.dispatchChipSub, { color: palette.textSecondary }]}>
                  Autónomo con cupo
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <NeuButton
          label={role === 'company_admin' ? 'CREAR CUENTA DE TALLER →' : 'COMENZAR →'}
          icon="checkmark-circle-outline"
          tone="primary"
          ledTone={role === 'company_admin' ? 'amber' : 'violet'}
          polarity={polarity}
          loading={isLoading}
          disabled={isLoading}
          onPress={handleSubmit}
          style={styles.submitBtn}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: SPACING.lg,
  },
  brandRow: {
    marginBottom: SPACING.md,
  },
  title: {
    fontSize: FONTS.sizes.xxl,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: SPACING.xs,
  },
  subtitle: {
    fontSize: FONTS.sizes.sm,
    lineHeight: 20,
    marginBottom: SPACING.lg,
  },
  label: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: SPACING.sm,
    marginTop: SPACING.md,
  },
  roleRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  roleCard: {
    flex: 1,
    minHeight: 88,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  roleTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  roleDesc: {
    fontSize: 11,
    textAlign: 'center',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: SPACING.md,
    minHeight: 50,
  },
  input: {
    flex: 1,
    fontSize: FONTS.sizes.md,
    paddingVertical: 12,
  },
  monoInput: {
    fontFamily: MONO_FONT,
    fontSize: 14,
    ...TABULAR_NUMS,
  },
  workshopBox: {
    marginTop: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS.none,
    borderWidth: 1,
    borderLeftWidth: 3,
  },
  workshopBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  workshopBoxTitle: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  workshopBoxDesc: {
    fontSize: 13,
    lineHeight: 19,
    ...TABULAR_NUMS,
  },
  orgList: {
    gap: 8,
    marginTop: 10,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  colHalf: {
    flex: 1,
  },
  dispatchToggleRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  dispatchChip: {
    flex: 1,
    minHeight: 48,
    padding: 10,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    justifyContent: 'center',
  },
  dispatchChipTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  dispatchChipSub: {
    fontSize: 11,
    marginTop: 2,
  },
  submitBtn: {
    marginTop: SPACING.xl,
  },
});
