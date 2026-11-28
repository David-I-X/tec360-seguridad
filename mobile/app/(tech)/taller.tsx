import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { OrvaLogo } from '@/components/brand/orva-logo';
import {
  COLORS,
  DOCK_CLEARANCE,
  FONTS,
  MONO_FONT,
  NEU,
  RADIUS,
  SPACING,
  TABULAR_NUMS,
} from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';
import {
  type LedTone,
  NeuButton,
  NeuFlatReadout,
  NeuIcon,
  NeuWell,
  StatusLed,
} from '@/components/neu';
import {
  addOrganizationMember,
  type ApiServiceRecord,
  assignServiceToMember,
  getMyOrganization,
  getMyTopUpRequests,
  getOrganizationServices,
  type OrganizationDashboardData,
  type OrganizationMemberInfo,
  removeOrganizationMember,
  subscribeUserTopUpEvents,
  type TopUpRequestItem,
  updateMemberQuota,
  updateMyOrganization,
  validateMemberCourses,
} from '@/lib/api';
import { BreBTopUpModal } from '@/components/topup/BreBTopUpModal';

function formatCOP(value: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
  }).format(value || 0);
}

export default function TallerConsoleScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tab?: string }>();
  const { palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;

  const [org, setOrg] = useState<OrganizationDashboardData | null>(null);
  const [availableServices, setAvailableServices] = useState<ApiServiceRecord[]>([]);
  const [teamServices, setTeamServices] = useState<ApiServiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'team' | 'dispatch'>('team');
  const [togglingDispatch, setTogglingDispatch] = useState(false);

  // Add Member Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newQuota, setNewQuota] = useState('');
  const [validateImmediately, setValidateImmediately] = useState(true);
  const [submittingMember, setSubmittingMember] = useState(false);

  // Quota Modal
  const [editingMember, setEditingMember] = useState<OrganizationMemberInfo | null>(null);
  const [quotaInput, setQuotaInput] = useState('');
  const [resetUsed, setResetUsed] = useState(false);
  const [savingQuota, setSavingQuota] = useState(false);

  // Recharge Modal
  const [showRechargeModal, setShowRechargeModal] = useState(false);
  const [topUpRequests, setTopUpRequests] = useState<TopUpRequestItem[]>([]);

  // Assign Service Modal
  const [assigningService, setAssigningService] = useState<ApiServiceRecord | null>(null);
  const [submittingAssign, setSubmittingAssign] = useState(false);

  useEffect(() => {
    if (params.tab === 'dispatch') {
      setActiveTab('dispatch');
    } else if (params.tab === 'wallet') {
      setShowRechargeModal(true);
    } else if (params.tab === 'team') {
      setActiveTab('team');
    }
  }, [params.tab]);

  const loadData = useCallback(async () => {
    try {
      const [orgData, srvData, reqsData] = await Promise.all([
        getMyOrganization(),
        getOrganizationServices().catch(() => ({
          organization_id: '',
          dispatch_mode: 'manual' as const,
          available_services: [] as ApiServiceRecord[],
          team_services: [] as ApiServiceRecord[],
        })),
        getMyTopUpRequests(3).catch(() => [] as TopUpRequestItem[]),
      ]);
      setOrg(orgData);
      setAvailableServices(srvData.available_services || []);
      setTeamServices(srvData.team_services || []);
      setTopUpRequests(reqsData);
    } catch (err: unknown) {
      console.error('[TallerConsole] Error loading organization:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const hasPendingTopUp = topUpRequests.some((r) => r.status === 'pending');

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  useEffect(() => {
    if (!hasPendingTopUp) return;
    return subscribeUserTopUpEvents(loadData);
  }, [loadData, hasPendingTopUp]);

  const handleToggleDispatchMode = async (nextMode: 'manual' | 'direct') => {
    if (!org || org.dispatch_mode === nextMode) return;
    setTogglingDispatch(true);
    try {
      const updated = await updateMyOrganization({ dispatch_mode: nextMode });
      setOrg(updated);
      Alert.alert(
        'Modo de Despacho Actualizado',
        nextMode === 'manual'
          ? 'El Taller asigna manualmente los trabajos a sus técnicos.'
          : 'Tus técnicos certificados pueden aceptar servicios directamente usando su cupo.'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo cambiar el modo de despacho';
      Alert.alert('Error', msg);
    } finally {
      setTogglingDispatch(false);
    }
  };

  const handleAddTechnician = async () => {
    if (!newName.trim() || !newPhone.trim()) {
      Alert.alert('Datos incompletos', 'Ingresa el nombre completo y el teléfono del técnico.');
      return;
    }
    setSubmittingMember(true);
    try {
      const parsedQuota = newQuota.trim() === '' ? null : Number(newQuota);
      await addOrganizationMember({
        full_name: newName.trim(),
        phone: newPhone.trim(),
        org_role: 'technician',
        credit_quota: parsedQuota,
        validate_courses_immediately: validateImmediately,
      });
      setShowAddModal(false);
      setNewName('');
      setNewPhone('');
      setNewQuota('');
      setValidateImmediately(true);
      await loadData();
      Alert.alert('Técnico Vinculado', 'La subcuenta del técnico fue vinculada a tu taller.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo vincular el técnico';
      Alert.alert('Error', msg);
    } finally {
      setSubmittingMember(false);
    }
  };

  const handleSaveQuota = async () => {
    if (!editingMember) return;
    setSavingQuota(true);
    try {
      const parsedQuota = quotaInput.trim() === '' ? null : Number(quotaInput);
      await updateMemberQuota(editingMember.id, {
        credit_quota: parsedQuota,
        reset_used: resetUsed,
      });
      setEditingMember(null);
      await loadData();
      Alert.alert('Cupo Actualizado', 'El cupo operativo del técnico fue actualizado.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo actualizar el cupo';
      Alert.alert('Error', msg);
    } finally {
      setSavingQuota(false);
    }
  };

  const handleValidateCourses = async (member: OrganizationMemberInfo) => {
    try {
      await validateMemberCourses(member.id);
      await loadData();
      Alert.alert(
        'Cursos Validados',
        `${member.full_name || member.phone} quedó habilitado por tu taller para operar sin trabas.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudieron validar los cursos';
      Alert.alert('Error', msg);
    }
  };

  const handleRemoveMember = (member: OrganizationMemberInfo) => {
    Alert.alert(
      'Retirar técnico del taller',
      `¿Deseas desvincular a ${member.full_name || member.phone} de tu taller?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Retirar',
          style: 'destructive',
          onPress: async () => {
            try {
              await removeOrganizationMember(member.id);
              await loadData();
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : 'No se pudo retirar al técnico';
              Alert.alert('Error', msg);
            }
          },
        },
      ]
    );
  };

  const handleAssignService = async (technicianUserId: string) => {
    if (!assigningService) return;
    setSubmittingAssign(true);
    try {
      const res = await assignServiceToMember(assigningService.id, technicianUserId);
      setAssigningService(null);
      await loadData();
      Alert.alert('Servicio Asignado', res.message);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al asignar el servicio';
      Alert.alert('No se pudo asignar', msg);
    } finally {
      setSubmittingAssign(false);
    }
  };

  const technicians = (org?.members || []).filter((m) => m.org_role === 'technician');

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={accentFg} />
      </View>
    );
  }

  if (!org) {
    return (
      <View style={[styles.centered, styles.emptyPad, { backgroundColor: palette.bg }]}>
        <NeuIcon name="business-outline" size={56} inset color={accentFg} />
        <Text style={[styles.orgName, styles.emptyOrgTitle, { color: palette.text }]}>
          Sin Taller Vinculado
        </Text>
        <Text style={[styles.subText, styles.emptyOrgSub, { color: palette.textSecondary }]}>
          Esta cuenta no tiene un Taller activo asociado.
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: palette.bg, paddingTop: Math.max(insets.top, 12) + SPACING.xs },
      ]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
            tintColor={palette.text}
            colors={[accentFg]}
            progressBackgroundColor={palette.surface}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Top Corporate Brand Bar */}
        <NeuFlatReadout style={styles.brandBar}>
          <OrvaLogo size="sm" badgeLabel="TALLER" />
          <Text style={[styles.brandRightLabel, { color: palette.textSecondary }]}>
            CONSOLA EMPRESA
          </Text>
        </NeuFlatReadout>

        {/* Workshop Header */}
        <NeuFlatReadout style={styles.headerCard}>
          <View style={styles.badgeRow}>
            <NeuFlatReadout style={[styles.statusBadge, { backgroundColor: palette.bg }]}>
              <StatusLed tone="violet" />
              <Text style={[styles.statusBadgeText, { color: palette.text }]}>
                CUENTA EMPRESA · TALLER
              </Text>
            </NeuFlatReadout>
            <NeuFlatReadout style={[styles.statusBadge, { backgroundColor: palette.bg }]}>
              <Text style={[styles.statusBadgeText, { color: palette.textSecondary }]}>
                Admin (No opera como técnico)
              </Text>
            </NeuFlatReadout>
          </View>

          <Text style={[styles.orgName, { color: palette.text }]}>{org.name}</Text>
          <Text style={[styles.subText, styles.monoText, { color: palette.textSecondary }]}>
            {org.city}
            {org.nit ? ` · NIT ${org.nit}` : ''} · {technicians.length} técnicos en plantilla
          </Text>

          {/* Dispatch Mode Switch */}
          <View style={styles.dispatchSection}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
              MODO DE DESPACHO DEL TALLER
            </Text>
            <View
              style={styles.dispatchPillRow}
              accessibilityRole="radiogroup"
              accessibilityLabel="Modo de despacho del taller"
            >
              <Pressable
                accessibilityRole="radio"
                accessibilityLabel="El Taller Asigna, despacho manual"
                accessibilityState={{ selected: org.dispatch_mode === 'manual', disabled: togglingDispatch }}
                style={({ pressed }) => [
                  styles.dispatchPill,
                  org.dispatch_mode === 'manual' ? insetSurface : raisedSmSurface,
                  pressed && insetSurface,
                  org.dispatch_mode === 'manual' && { borderColor: accentFg },
                ]}
                disabled={togglingDispatch}
                onPress={() => handleToggleDispatchMode('manual')}
              >
                <StatusLed tone={org.dispatch_mode === 'manual' ? 'amber' : 'neutral'} />
                <View style={styles.flexOne}>
                  <Text style={[styles.dispatchPillTitle, { color: palette.text }]}>
                    El Taller Asigna
                  </Text>
                  <Text style={[styles.dispatchPillHint, { color: palette.textSecondary }]}>
                    Despacho manual
                  </Text>
                </View>
              </Pressable>

              <Pressable
                accessibilityRole="radio"
                accessibilityLabel="Técnico Acepta, autónomo con cupo"
                accessibilityState={{ selected: org.dispatch_mode === 'direct', disabled: togglingDispatch }}
                style={({ pressed }) => [
                  styles.dispatchPill,
                  org.dispatch_mode === 'direct' ? insetSurface : raisedSmSurface,
                  pressed && insetSurface,
                  org.dispatch_mode === 'direct' && { borderColor: accentFg },
                ]}
                disabled={togglingDispatch}
                onPress={() => handleToggleDispatchMode('direct')}
              >
                <StatusLed tone={org.dispatch_mode === 'direct' ? 'violet' : 'neutral'} />
                <View style={styles.flexOne}>
                  <Text style={[styles.dispatchPillTitle, { color: palette.text }]}>
                    Técnico Acepta
                  </Text>
                  <Text style={[styles.dispatchPillHint, { color: palette.textSecondary }]}>
                    Autónomo con cupo
                  </Text>
                </View>
              </Pressable>
            </View>
          </View>
        </NeuFlatReadout>

        {/* Corporate Shared Wallet Card */}
        <NeuFlatReadout style={styles.walletCard}>
          <View style={styles.walletHeaderRow}>
            <View style={styles.flexOne}>
              <Text style={[styles.walletLabel, { color: palette.textSecondary }]}>
                BILLETERA ÚNICA DEL TALLER
              </Text>
              <Text style={[styles.walletAmount, { color: palette.text }]}>
                {formatCOP(org.wallet_balance)}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Recargar billetera del taller"
              style={({ pressed }) => [
                raisedSmSurface,
                pressed && insetSurface,
                styles.rechargeBtn,
                { borderColor: palette.borderNeutral },
              ]}
              onPress={() => setShowRechargeModal(true)}
            >
              <StatusLed tone="violet" />
              <Ionicons name="add-circle-outline" size={16} color={palette.text} />
              <Text style={[styles.rechargeBtnText, { color: palette.text }]}>Recargar</Text>
            </Pressable>
          </View>

          <NeuFlatReadout style={[styles.bonusBanner, { backgroundColor: palette.bg }]}>
            <StatusLed tone="violet" />
            <Text style={[styles.bonusBannerText, { color: palette.text }]}>
              Bono de bienvenida del taller: {formatCOP(org.welcome_bonus_amount || 200000)}
            </Text>
          </NeuFlatReadout>

          <View style={[styles.walletStatsRow, { borderTopColor: palette.borderNeutral }]}>
            <View style={styles.walletStatCell}>
              <Text style={[styles.walletStatLabel, { color: palette.textSecondary }]}>
                RECARGADO
              </Text>
              <Text style={[styles.walletStatVal, { color: palette.text }]}>
                {formatCOP(org.total_recharged)}
              </Text>
            </View>
            <View style={[styles.walletStatDivider, { backgroundColor: palette.borderNeutral }]} />
            <View style={styles.walletStatCell}>
              <Text style={[styles.walletStatLabel, { color: palette.textSecondary }]}>
                CONSUMIDO EQUIPO
              </Text>
              <Text style={[styles.walletStatVal, { color: accentFg }]}>
                {formatCOP(org.total_consumed)}
              </Text>
            </View>
          </View>

          {topUpRequests.length > 0 && (
            <View style={[styles.topUpBox, { borderTopColor: palette.borderNeutral }]}>
              <Text style={[styles.topUpTitle, { color: palette.textSecondary }]}>
                ÚLTIMAS SOLICITUDES BRE-B
              </Text>
              {topUpRequests.map((req) => {
                const isPending = req.status === 'pending';
                const isApproved = req.status === 'approved';
                const ledTone: LedTone = isPending ? 'amber' : isApproved ? 'violet' : 'red';
                const label = isPending ? 'En revisión' : isApproved ? 'Aprobada' : 'Rechazada';
                return (
                  <View key={req.id} style={styles.topUpRow}>
                    <StatusLed tone={ledTone} />
                    <Text style={[styles.topUpDesc, { color: palette.text }]} numberOfLines={1}>
                      {formatCOP(req.amount)}
                      {req.reject_reason ? ` · ${req.reject_reason}` : ''}
                    </Text>
                    <Text style={[styles.topUpStatus, { color: palette.text }]}>{label}</Text>
                  </View>
                );
              })}
            </View>
          )}
        </NeuFlatReadout>

        {/* Sub-navigation Tabs */}
        <View style={styles.tabSwitchRow}>
          <View
            style={styles.tabGroup}
            accessibilityRole="tablist"
            accessibilityLabel="Secciones de taller"
          >
            <Pressable
              accessibilityRole="tab"
              accessibilityLabel={`Subcuentas, ${technicians.length} técnicos`}
              accessibilityState={{ selected: activeTab === 'team' }}
              style={({ pressed }) => [
                styles.tabBtn,
                activeTab === 'team' ? insetSurface : raisedSmSurface,
                pressed && insetSurface,
                { borderColor: activeTab === 'team' ? accentFg : palette.borderNeutral },
              ]}
              onPress={() => setActiveTab('team')}
            >
              <StatusLed tone={activeTab === 'team' ? 'violet' : 'neutral'} />
              <Text
                style={[styles.tabBtnText, { color: palette.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                Subcuentas ({technicians.length})
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="tab"
              accessibilityLabel={`Despacho, ${availableServices.length} servicios`}
              accessibilityState={{ selected: activeTab === 'dispatch' }}
              style={({ pressed }) => [
                styles.tabBtn,
                activeTab === 'dispatch' ? insetSurface : raisedSmSurface,
                pressed && insetSurface,
                { borderColor: activeTab === 'dispatch' ? accentFg : palette.borderNeutral },
              ]}
              onPress={() => setActiveTab('dispatch')}
            >
              <StatusLed tone={activeTab === 'dispatch' ? 'violet' : 'neutral'} />
              <Text
                style={[styles.tabBtnText, { color: palette.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                Despacho ({availableServices.length})
              </Text>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Abrir recarga de billetera"
            style={({ pressed }) => [
              styles.tabBtn,
              raisedSmSurface,
              { borderColor: palette.borderNeutral },
              pressed && insetSurface,
            ]}
            onPress={() => setShowRechargeModal(true)}
          >
            <Ionicons name="wallet-outline" size={14} color={palette.text} />
            <Text
              style={[styles.tabBtnText, { color: palette.text }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              Billetera
            </Text>
          </Pressable>
        </View>

        {activeTab === 'team' ? (
          <View>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>
                Técnicos del Taller
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Vincular técnico al taller"
                style={({ pressed }) => [
                  raisedSmSurface,
                  pressed && insetSurface,
                  styles.addTechBtn,
                  { borderColor: palette.borderNeutral },
                ]}
                onPress={() => setShowAddModal(true)}
              >
                <StatusLed tone="violet" />
                <Ionicons name="person-add-outline" size={15} color={palette.text} />
                <Text style={[styles.addTechBtnText, { color: palette.text }]}>
                  Vincular Técnico
                </Text>
              </Pressable>
            </View>

            {technicians.length === 0 ? (
              <NeuFlatReadout style={styles.emptyCard}>
                <NeuIcon name="people-outline" size={52} inset color={accentFg} />
                <Text style={[styles.emptyTitle, { color: palette.text }]}>
                  Sin técnicos vinculados aún
                </Text>
                <Text style={[styles.emptySub, { color: palette.textSecondary }]}>
                  Agrega subcuentas para tus técnicos, asígnales un cupo de la billetera del
                  taller y valida sus cursos.
                </Text>
              </NeuFlatReadout>
            ) : (
              technicians.map((member) => {
                const hasCap = member.credit_quota !== null && member.credit_quota !== undefined;
                const usagePct =
                  hasCap && member.credit_quota! > 0
                    ? Math.min(100, Math.round((member.quota_used / member.credit_quota!) * 100))
                    : 0;
                const validated = Boolean(member.courses_validated_by_org || member.is_verified);

                return (
                  <NeuFlatReadout key={member.id} style={styles.memberCard}>
                    <View style={styles.memberTopRow}>
                      <View
                        style={[
                          styles.memberAvatar,
                          {
                            backgroundColor: palette.bg,
                            borderColor: palette.borderNeutral,
                          },
                        ]}
                      >
                        <Text style={[styles.memberAvatarText, { color: palette.text }]}>
                          {(member.full_name || 'T')[0]?.toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.flexOne}>
                        <Text style={[styles.memberName, { color: palette.text }]}>
                          {member.full_name || 'Técnico'}
                        </Text>
                        <Text
                          style={[styles.memberPhone, styles.monoText, { color: palette.textSecondary }]}
                        >
                          {member.phone}
                        </Text>
                      </View>
                      <NeuFlatReadout style={[styles.statusTag, { backgroundColor: palette.bg }]}>
                        <StatusLed tone={validated ? 'violet' : 'amber'} />
                        <Text style={[styles.statusTagText, { color: palette.text }]}>
                          {validated ? 'Cursos Validados' : 'Curso Pendiente'}
                        </Text>
                      </NeuFlatReadout>
                    </View>

                    {/* Quota Box */}
                    <NeuFlatReadout style={[styles.quotaWell, { backgroundColor: palette.bg }]}>
                      <View style={styles.quotaHeaderRow}>
                        <Text style={[styles.quotaLabel, { color: palette.textSecondary }]}>
                          Cupo:{' '}
                          <Text style={[styles.monoBold, { color: palette.text }]}>
                            {hasCap
                              ? formatCOP(member.credit_quota!)
                              : 'Sin tope (Saldo taller)'}
                          </Text>
                        </Text>
                        <Text style={[styles.quotaUsedText, { color: accentFg }]}>
                          Usado: {formatCOP(member.quota_used)}
                        </Text>
                      </View>
                      {hasCap && (
                        <View style={[styles.progressTrack, { backgroundColor: palette.sunken }]}>
                          <View
                            style={[
                              styles.progressFill,
                              { width: `${usagePct}%`, backgroundColor: accentFg },
                            ]}
                          />
                        </View>
                      )}
                    </NeuFlatReadout>

                    {/* Member Actions */}
                    <View style={styles.memberActionsRow}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Asignar cupo a ${member.full_name || member.phone}`}
                        style={({ pressed }) => [
                          raisedSmSurface,
                          pressed && insetSurface,
                          styles.memberActionBtn,
                        ]}
                        onPress={() => {
                          setEditingMember(member);
                          setQuotaInput(
                            member.credit_quota !== null && member.credit_quota !== undefined
                              ? String(member.credit_quota)
                              : ''
                          );
                          setResetUsed(false);
                        }}
                      >
                        <Ionicons name="wallet-outline" size={15} color={accentFg} />
                        <Text style={[styles.memberActionText, { color: accentFg }]}>
                          Asignar Cupo
                        </Text>
                      </Pressable>

                      {!member.courses_validated_by_org && (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Validar cursos de ${member.full_name || member.phone}`}
                          style={({ pressed }) => [
                            raisedSmSurface,
                            pressed && insetSurface,
                            styles.memberActionBtn,
                          ]}
                          onPress={() => handleValidateCourses(member)}
                        >
                          <Ionicons name="checkmark-done-outline" size={15} color={accentFg} />
                          <Text style={[styles.memberActionText, { color: accentFg }]}>
                            Validar Cursos
                          </Text>
                        </Pressable>
                      )}

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Retirar a ${member.full_name || member.phone} del taller`}
                        style={({ pressed }) => [
                          raisedSmSurface,
                          pressed && insetSurface,
                          styles.memberRemoveBtn,
                        ]}
                        onPress={() => handleRemoveMember(member)}
                      >
                        <Ionicons name="trash-outline" size={16} color={COLORS.red} />
                      </Pressable>
                    </View>
                  </NeuFlatReadout>
                );
              })
            )}
          </View>
        ) : (
          <View>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              Servicios Disponibles para Asignar
            </Text>
            {availableServices.length === 0 ? (
              <NeuFlatReadout style={[styles.emptyCard, styles.mtSmall]}>
                <NeuIcon name="radio-outline" size={52} inset color={accentFg} />
                <Text style={[styles.emptyTitle, { color: palette.text }]}>
                  No hay solicitudes pendientes ahora
                </Text>
                <Text style={[styles.emptySub, { color: palette.textSecondary }]}>
                  Cuando entren solicitudes en la zona, podrás asignarlas aquí al técnico de tu
                  taller.
                </Text>
              </NeuFlatReadout>
            ) : (
              availableServices.map((srv) => (
                <NeuFlatReadout key={srv.id} style={styles.serviceCard}>
                  <View style={styles.serviceTopRow}>
                    <Text style={[styles.serviceTitle, { color: palette.text }]}>
                      {srv.title || srv.service_type}
                    </Text>
                    <Text style={[styles.servicePrice, { color: palette.text }]}>
                      {srv.estimated_price ? formatCOP(srv.estimated_price) : 'Por cotizar'}
                    </Text>
                  </View>
                  <Text
                    style={[styles.serviceAddress, { color: palette.textSecondary }]}
                    numberOfLines={2}
                  >
                    {srv.service_address} ({srv.service_city})
                  </Text>
                  <View style={styles.assignBtnWrap}>
                    <NeuButton
                      label="ASIGNAR A TÉCNICO DEL TALLER →"
                      icon="person-add-outline"
                      ledTone="violet"
                      onPress={() => setAssigningService(srv)}
                    />
                  </View>
                </NeuFlatReadout>
              ))
            )}

            <Text style={[styles.sectionTitle, styles.teamSectionHeading, { color: palette.text }]}>
              Servicios Activos del Equipo ({teamServices.length})
            </Text>
            {teamServices.map((ts) => (
              <NeuFlatReadout key={ts.id} style={styles.serviceCard}>
                <View style={styles.serviceTopRow}>
                  <Text style={[styles.serviceTitle, { color: palette.text }]}>
                    {ts.title || ts.service_type}
                  </Text>
                  <NeuFlatReadout style={[styles.statusTag, { backgroundColor: palette.bg }]}>
                    <StatusLed tone="violet" />
                    <Text style={[styles.teamStatusText, { color: palette.text }]}>
                      {ts.status.toUpperCase()}
                    </Text>
                  </NeuFlatReadout>
                </View>
                <Text style={[styles.serviceAddress, { color: palette.textSecondary }]}>
                  {ts.service_address}
                </Text>
              </NeuFlatReadout>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Modal: Vincular Técnico */}
      <Modal
        visible={showAddModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAddModal(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: COLORS.bgOverlay }]}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={[
              styles.modalCard,
              { backgroundColor: palette.surface, borderColor: palette.borderNeutral },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>
                Vincular Técnico al Taller
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar modal vincular técnico"
                style={({ pressed }) => [
                  raisedSmSurface,
                  pressed && insetSurface,
                  styles.modalCloseBtn,
                ]}
                onPress={() => setShowAddModal(false)}
              >
                <Ionicons name="close" size={20} color={palette.text} />
              </Pressable>
            </View>

            <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
              NOMBRE COMPLETO *
            </Text>
            <NeuWell style={styles.modalInputWell}>
              <TextInput
                style={[styles.modalInput, { color: palette.text }]}
                placeholder="Ej. Carlos Ramírez"
                placeholderTextColor={palette.textSecondary}
                accessibilityLabel="Nombre completo del técnico"
                value={newName}
                onChangeText={setNewName}
              />
            </NeuWell>

            <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
              TELÉFONO CELULAR (+57 O 10 DÍGITOS) *
            </Text>
            <NeuWell style={styles.modalInputWell}>
              <TextInput
                style={[styles.modalInput, styles.monoText, { color: palette.text }]}
                placeholder="+573001234567"
                placeholderTextColor={palette.textSecondary}
                accessibilityLabel="Teléfono celular del técnico"
                keyboardType="phone-pad"
                value={newPhone}
                onChangeText={setNewPhone}
              />
            </NeuWell>

            <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
              CUPO DE CRÉDITO EN COP (VACÍO = SIN TOPE)
            </Text>
            <NeuWell style={styles.modalInputWell}>
              <TextInput
                style={[styles.modalInput, styles.monoText, { color: palette.text }]}
                placeholder="Ej. 50000"
                placeholderTextColor={palette.textSecondary}
                accessibilityLabel="Cupo de crédito en pesos colombianos"
                keyboardType="numeric"
                value={newQuota}
                onChangeText={setNewQuota}
              />
            </NeuWell>

            <View style={styles.switchRow}>
              <View style={styles.flexOne}>
                <Text style={[styles.switchTitle, { color: palette.text }]}>
                  Dar cursos por validados
                </Text>
                <Text style={[styles.switchSub, { color: palette.textSecondary }]}>
                  Permite al técnico operar respaldado por tu taller.
                </Text>
              </View>
              <Switch
                value={validateImmediately}
                accessibilityLabel="Dar cursos por validados"
                onValueChange={setValidateImmediately}
                trackColor={{ false: palette.sunken, true: COLORS.primary }}
                thumbColor={COLORS.onPrimary}
              />
            </View>

            <View style={styles.modalBtnWrap}>
              <NeuButton
                label="GUARDAR SUBCUENTA →"
                ledTone="violet"
                loading={submittingMember}
                onPress={handleAddTechnician}
              />
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Modal: Editar Cupo */}
      <Modal
        visible={!!editingMember}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingMember(null)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: COLORS.bgOverlay }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: palette.surface, borderColor: palette.borderNeutral },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>
                Cupo de {editingMember?.full_name || 'Técnico'}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar modal editar cupo"
                style={({ pressed }) => [
                  raisedSmSurface,
                  pressed && insetSurface,
                  styles.modalCloseBtn,
                ]}
                onPress={() => setEditingMember(null)}
              >
                <Ionicons name="close" size={20} color={palette.text} />
              </Pressable>
            </View>

            <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
              TOPE EN COP (VACÍO PARA USAR SALDO DEL TALLER)
            </Text>
            <NeuWell style={styles.modalInputWell}>
              <TextInput
                style={[styles.modalInput, styles.monoText, { color: palette.text }]}
                placeholder="Ej. 80000"
                placeholderTextColor={palette.textSecondary}
                accessibilityLabel="Tope de comisiones en pesos colombianos"
                keyboardType="numeric"
                value={quotaInput}
                onChangeText={setQuotaInput}
              />
            </NeuWell>

            <View style={styles.switchRow}>
              <Text style={[styles.switchTitle, { color: palette.text }]}>
                Reiniciar consumo acumulado a $0
              </Text>
              <Switch
                value={resetUsed}
                accessibilityLabel="Reiniciar consumo acumulado a cero"
                onValueChange={setResetUsed}
                trackColor={{ false: palette.sunken, true: COLORS.primary }}
                thumbColor={COLORS.onPrimary}
              />
            </View>

            <View style={styles.modalBtnWrap}>
              <NeuButton
                label="ACTUALIZAR CUPO →"
                ledTone="violet"
                loading={savingQuota}
                onPress={handleSaveQuota}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal: Recargar Billetera Corporativa vía Bre-B */}
      <BreBTopUpModal
        visible={showRechargeModal}
        onClose={() => setShowRechargeModal(false)}
        onSubmitted={loadData}
        title="Recargar Billetera del Taller"
        subtitle="Transfiere por Bre-B y sube la captura para acreditar al taller"
        presetAmounts={[50000, 100000, 200000, 500000]}
      />

      {/* Modal: Asignar Servicio a Técnico */}
      <Modal
        visible={!!assigningService}
        transparent
        animationType="slide"
        onRequestClose={() => setAssigningService(null)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: COLORS.bgOverlay }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: palette.surface, borderColor: palette.borderNeutral },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>
                Selecciona Técnico a Asignar
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar selector de técnico"
                style={({ pressed }) => [
                  raisedSmSurface,
                  pressed && insetSurface,
                  styles.modalCloseBtn,
                ]}
                onPress={() => setAssigningService(null)}
              >
                <Ionicons name="close" size={20} color={palette.text} />
              </Pressable>
            </View>
            {technicians.map((tech) => (
              <Pressable
                key={tech.id}
                accessibilityRole="button"
                accessibilityLabel={`Asignar servicio a ${tech.full_name || tech.phone}`}
                accessibilityState={{ disabled: submittingAssign }}
                style={({ pressed }) => [
                  styles.techPickRow,
                  {
                    borderBottomColor: palette.borderNeutral,
                    backgroundColor: pressed ? palette.bgFlat : 'transparent',
                  },
                ]}
                disabled={submittingAssign}
                onPress={() => handleAssignService(tech.user_id)}
              >
                <View style={styles.flexOne}>
                  <Text style={[styles.memberName, { color: palette.text }]}>
                    {tech.full_name || tech.phone}
                  </Text>
                  <Text
                    style={[styles.memberPhone, styles.monoText, { color: palette.textSecondary }]}
                  >
                    {tech.credit_quota !== null
                      ? `Cupo disp: ${formatCOP(tech.quota_remaining || 0)}`
                      : 'Cupo abierto del taller'}
                  </Text>
                </View>
                <Ionicons name="arrow-forward-circle-outline" size={22} color={accentFg} />
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyPad: {
    padding: SPACING.lg,
  },
  emptyOrgTitle: {
    marginTop: 12,
    textAlign: 'center',
  },
  emptyOrgSub: {
    textAlign: 'center',
    marginTop: 6,
  },
  flexOne: {
    flex: 1,
  },
  monoText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
  },
  monoBold: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingBottom: DOCK_CLEARANCE,
  },
  brandBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: SPACING.sm,
  },
  brandRightLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontWeight: '700',
    fontSize: 10,
    letterSpacing: 1.1,
  },
  headerCard: {
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusBadgeText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  orgName: {
    fontSize: FONTS.sizes.xl,
    fontWeight: '800',
  },
  subText: {
    fontSize: FONTS.sizes.xs,
    marginTop: 3,
  },
  dispatchSection: {
    marginTop: SPACING.md,
  },
  sectionLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 8,
  },
  dispatchPillRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dispatchPill: {
    flex: 1,
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: RADIUS.control,
  },
  dispatchPillTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  dispatchPillHint: {
    fontSize: 10,
    marginTop: 1,
  },
  walletCard: {
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  walletHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  walletLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  walletAmount: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 26,
    fontWeight: '800',
    marginTop: 2,
  },
  rechargeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  rechargeBtnText: {
    fontWeight: '700',
    fontSize: 13,
  },
  bonusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    padding: 10,
  },
  bonusBannerText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  walletStatsRow: {
    flexDirection: 'row',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  walletStatCell: {
    flex: 1,
  },
  walletStatDivider: {
    width: 1,
    marginHorizontal: 12,
  },
  walletStatLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
  },
  walletStatVal: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  topUpBox: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 6,
  },
  topUpTitle: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
  },
  topUpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topUpDesc: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 12,
    flex: 1,
  },
  topUpStatus: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
  },
  tabSwitchRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: SPACING.md,
  },
  tabGroup: {
    flex: 2,
    flexDirection: 'row',
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  tabBtnText: {
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: FONTS.sizes.md,
    fontWeight: '800',
  },
  teamSectionHeading: {
    marginTop: SPACING.lg,
  },
  addTechBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  addTechBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  mtSmall: {
    marginTop: 8,
  },
  emptyCard: {
    padding: SPACING.lg,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 4,
  },
  emptySub: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  memberCard: {
    padding: SPACING.md,
    marginBottom: 12,
  },
  memberTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  memberAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberAvatarText: {
    fontWeight: '800',
    fontSize: 16,
  },
  memberName: {
    fontSize: 15,
    fontWeight: '700',
  },
  memberPhone: {
    fontSize: 12,
    marginTop: 2,
  },
  statusTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusTagText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
  },
  quotaWell: {
    marginTop: 10,
    padding: 10,
  },
  quotaHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  quotaLabel: {
    fontSize: 12,
  },
  quotaUsedText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 12,
    fontWeight: '700',
  },
  progressTrack: {
    height: 6,
    borderRadius: RADIUS.none,
    marginTop: 8,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: RADIUS.none,
  },
  memberActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    flexWrap: 'wrap',
  },
  memberActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADIUS.control,
  },
  memberActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  memberRemoveBtn: {
    marginLeft: 'auto',
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceCard: {
    padding: SPACING.md,
    marginTop: 10,
  },
  serviceTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  serviceTitle: {
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  servicePrice: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 14,
    fontWeight: '800',
  },
  teamStatusText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
  },
  serviceAddress: {
    fontSize: 12,
    marginTop: 4,
  },
  assignBtnWrap: {
    marginTop: 12,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.md,
  },
  modalCard: {
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    borderWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    flex: 1,
  },
  modalCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 10,
    marginBottom: 6,
  },
  modalInputWell: {
    paddingHorizontal: 12,
    minHeight: 46,
    justifyContent: 'center',
  },
  modalInput: {
    minHeight: 44,
    fontSize: 14,
    paddingVertical: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 14,
  },
  switchTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  switchSub: {
    fontSize: 11,
    marginTop: 2,
  },
  modalBtnWrap: {
    marginTop: 18,
  },
  techPickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
  },
});
