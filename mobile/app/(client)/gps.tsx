import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type Href, useRouter } from 'expo-router';
import { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { TecMapView, FleetMarker } from '@/components/map';
import { OrvaLogo } from '@/components/brand/orva-logo';
import {
  DOCK_CLEARANCE,
  MONO_FONT,
  NEU,
  RADIUS,
  SPACING,
  TABULAR_NUMS,
} from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';
import {
  CorteMotorButton,
  NeuButton,
  NeuFlatReadout,
  NeuWell,
  SolicitarServicioButton,
  StatusLed,
  Token24hButton,
} from '@/components/neu';
import { fetchWithAuth } from '@/lib/api';

const NEW_SERVICE_ROUTE: Href = '/(client)/new-service';

interface ClientDevice {
  id: string;
  plate: string;
  alias: string;
  vehicle_type: string;
  imei_raw: string;
  status: string;
  is_online: boolean;
  model_name: string;
  network_type: string;
  sim_operator: string;
  sim_phone: string | null;
  sim_monthly_cost_cop: number;
  telemetry: {
    lat: number | null;
    lng: number | null;
    speed_kmh: number;
    course: number;
    ignition: boolean;
    engine_blocked: boolean;
    battery_level: number | null;
    power_voltage: number | null;
    gsm_signal: number | null;
    power_cut_alert: boolean;
    last_seen_at: string | null;
  };
  subscription: {
    id: string | null;
    status: string;
    is_first_month: boolean;
    expires_at: string | null;
    grace_ends_at: string | null;
    days_remaining: number;
  };
  head_technician: {
    id: string | null;
    full_name: string;
    phone: string | null;
  };
  emergency_share_token: string | null;
}

interface GpsPlanOption {
  id: string;
  code: string;
  name: string;
  months: number;
  pricing: {
    client_price_cop: number;
    price_per_vehicle_month_cop: number;
  };
}

interface SmsFallbackInfo {
  recommended: boolean;
  phone_number: string | null;
  sms_body: string;
  reason: string;
}

function formatCOP(amount: number): string {
  return `$${Math.round(amount).toLocaleString('es-CO')} COP`;
}

function formatCoord(lat: number | null, lng: number | null): string {
  if (lat === null || lng === null) return 'SIN FIX SATELITAL ACTIVO';
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lng >= 0 ? 'E' : 'W';
  return `LAT ${Math.abs(lat).toFixed(4)}° ${ns} · LON ${Math.abs(lng).toFixed(4)}° ${ew}`;
}

export default function ClientGpsScreen() {
  const router = useRouter();
  const { polarity, palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const raisedSurface = isDark ? NEU.raised : NEU.raisedLight;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;
  const flatSurface = isDark ? NEU.flatReadout : NEU.flatReadoutLight;

  const [devices, setDevices] = useState<ClientDevice[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [plans, setPlans] = useState<GpsPlanOption[]>([]);
  const [selectedPlanCode, setSelectedPlanCode] = useState<string>('monthly');
  const [selectedRenewalIds, setSelectedRenewalIds] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'live' | 'manage'>('live');
  const [pendingEngineAction, setPendingEngineAction] = useState<'stop' | 'resume' | null>(null);
  const [claimCode, setClaimCode] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [sendingCmd, setSendingCmd] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const [smsFallback, setSmsFallback] = useState<SmsFallbackInfo | null>(null);

  const selectedDevice = useMemo(
    () => devices.find((d) => d.id === selectedId) || devices[0] || null,
    [devices, selectedId]
  );

  const loadData = useCallback(async () => {
    try {
      const [devRes, planRes] = await Promise.all([
        fetchWithAuth('/gps/my-devices'),
        fetchWithAuth('/gps/plans?sim_cost_cop=7000&vehicle_count=1'),
      ]);
      if (devRes.ok) {
        const data = await devRes.json();
        const list: ClientDevice[] = data.devices || [];
        setDevices(list);
        if (list.length > 0) {
          setSelectedId((prev) => (prev && list.some((d) => d.id === prev) ? prev : list[0].id));
          setSelectedRenewalIds((prev) => (prev.length > 0 ? prev : [list[0].id]));
        }
      }
      if (planRes.ok) {
        const pData = await planRes.json();
        setPlans(pData.plans || []);
      }
    } catch {
      // Silenciado si aún carga sesión
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleClaim = async () => {
    if (!claimCode.trim()) {
      Alert.alert('Código requerido', 'Ingresa el código recibido por SMS para vincular tu GPS.');
      return;
    }
    setClaiming(true);
    try {
      const res = await fetchWithAuth('/gps/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claim_code: claimCode.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Código inválido o expirado.');
      }
      setClaimCode('');
      Alert.alert('Vehículo vinculado', 'El rastreador quedó asociado a tu cuenta.');
      await loadData();
    } catch (e) {
      Alert.alert('Error al vincular', e instanceof Error ? e.message : 'Intenta nuevamente.');
    } finally {
      setClaiming(false);
    }
  };

  const executeEngineCommand = async (action: 'stop' | 'resume') => {
    if (!selectedDevice) return;
    setSendingCmd(true);
    try {
      const res = await fetchWithAuth(`/gps/devices/${selectedDevice.id}/command`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'No se pudo enviar el comando.');
      }
      const data = await res.json();
      setSmsFallback(data.sms_fallback || null);
      Alert.alert(
        data.gprs_sent ? 'Comando enviado por 4G' : 'Respaldo SMS requerido',
        data.gprs_sent
          ? action === 'stop'
            ? 'Orden de corte ejecutada sobre la bomba/encendido.'
            : 'Motor habilitado correctamente.'
          : data.sms_fallback?.reason || 'Usa el enlace SMS directo debajo para operar sin datos.'
      );
      await loadData();
    } catch (e) {
      Alert.alert('Error de comando', e instanceof Error ? e.message : 'Fallo de comunicación.');
    } finally {
      setSendingCmd(false);
    }
  };

  const confirmEngineAction = (action: 'stop' | 'resume') => {
    if (!selectedDevice) return;
    setPendingEngineAction(action);
  };

  const handleToken24h = async () => {
    if (!selectedDevice) return;
    try {
      const res = await fetchWithAuth(`/gps/devices/${selectedDevice.id}/emergency`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('No se pudo generar el token 24h.');
      const data = await res.json();
      const shareUrl = `https://tec-360.tech${data.share_path}?token=${data.share_token}`;
      await Share.share({
        message: `Enlace en vivo ORVA (24h) para ${selectedDevice.plate}: ${shareUrl}`,
      });
    } catch (e) {
      Alert.alert('Error Token 24h', e instanceof Error ? e.message : 'Intenta nuevamente.');
    }
  };

  const handleRenewal = async () => {
    if (selectedRenewalIds.length === 0) {
      Alert.alert('Selección vacía', 'Marca al menos un vehículo para renovar.');
      return;
    }
    setRenewing(true);
    try {
      const chk = await fetchWithAuth('/gps/subscriptions/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          device_ids: selectedRenewalIds,
          plan_code: selectedPlanCode,
        }),
      });
      if (!chk.ok) {
        const err = await chk.json().catch(() => ({}));
        throw new Error(err.detail || 'Error preparando renovación.');
      }
      const order = await chk.json();
      const conf = await fetchWithAuth('/gps/subscriptions/confirm-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payment_reference: order.payment_reference,
          external_tx_id: `APP-WOMPI-${Date.now()}`,
        }),
      });
      if (!conf.ok) throw new Error('Error confirmando pago.');
      Alert.alert(
        'Suscripción renovada',
        `Total ${formatCOP(order.amount_cop)} aplicado. Tu SIM entra en cola de recarga.`
      );
      await loadData();
    } catch (e) {
      Alert.alert('Error al renovar', e instanceof Error ? e.message : 'Intenta más tarde.');
    } finally {
      setRenewing(false);
    }
  };

  const openSmsFallback = () => {
    if (!smsFallback?.phone_number) return;
    Linking.openURL(
      `sms:${smsFallback.phone_number}?body=${encodeURIComponent(smsFallback.sms_body)}`
    ).catch(() => {});
  };

  const hasCoords =
    selectedDevice?.telemetry.lat !== null &&
    selectedDevice?.telemetry.lat !== undefined &&
    selectedDevice?.telemetry.lng !== null &&
    selectedDevice?.telemetry.lng !== undefined;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: palette.bg }]} edges={['top']}>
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
          />
        }
      >
        {/* Cabecera ORVA v4.5 */}
        <View style={[styles.headerRow, { borderBottomColor: palette.borderNeutral }]}>
          <OrvaLogo size="sm" badgeLabel="LIVE" />
          <View style={styles.headerRight}>
            <Text style={[styles.headerSub, { color: palette.textSecondary }]}>
              ORVA LIVE · GPS 4G
            </Text>
            {selectedDevice && (
              <View style={[flatSurface, styles.activePlateChip]}>
                <StatusLed tone={selectedDevice.is_online ? 'amber' : 'neutral'} />
                <Text style={[styles.activePlateText, { color: palette.text }]}>
                  {selectedDevice.plate}
                </Text>
              </View>
            )}
          </View>
        </View>

        {loading ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator color={accentFg} size="large" />
            <Text style={[styles.monoCaption, { color: palette.textSecondary }]}>
              SINCRONIZANDO TELEMETRÍA GPS...
            </Text>
          </View>
        ) : (
          <>
            {/* Selector de vehículos + segmentación operativa En Vivo / Gestión */}
            {devices.length > 0 && (
              <>
                <View accessibilityRole="radiogroup" accessibilityLabel="Flota GPS disponible">
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.fleetStrip}
                    contentContainerStyle={styles.fleetStripContent}
                  >
                    {devices.map((dev) => {
                      const active = selectedDevice?.id === dev.id;
                      return (
                        <Pressable
                          key={dev.id}
                          accessibilityRole="radio"
                          accessibilityLabel={`Seleccionar vehículo ${dev.plate} ${dev.alias}`}
                          accessibilityState={{ selected: active }}
                          onPress={() => {
                            setSelectedId(dev.id);
                            setSmsFallback(null);
                          }}
                          style={[active ? raisedSurface : insetSurface, styles.fleetPill]}
                        >
                          <StatusLed tone={dev.is_online ? 'violet' : 'neutral'} />
                          <View>
                            <Text style={[styles.fleetPlate, { color: palette.text }]}>
                              {dev.plate}
                            </Text>
                            <Text style={[styles.fleetMeta, { color: palette.textSecondary }]}>
                              {dev.alias} · {dev.is_online ? 'EN LÍNEA' : dev.status.toUpperCase()}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>

                <View
                  style={styles.tabRow}
                  accessibilityRole="tablist"
                  accessibilityLabel="Modo de consola GPS"
                >
                  {(
                    [
                      { key: 'live', label: 'En Vivo', led: 'violet' },
                      {
                        key: 'manage',
                        label: 'Gestión',
                        led:
                          selectedDevice && selectedDevice.subscription.days_remaining <= 5
                            ? 'red'
                            : 'neutral',
                      },
                    ] as const
                  ).map((tab) => {
                    const active = activeTab === tab.key;
                    return (
                      <Pressable
                        key={tab.key}
                        accessibilityRole="tab"
                        accessibilityLabel={`Vista ${tab.label}`}
                        accessibilityState={{ selected: active }}
                        onPress={() => setActiveTab(tab.key)}
                        style={[active ? insetSurface : raisedSmSurface, styles.tabBtn]}
                      >
                        <StatusLed tone={active ? 'violet' : tab.led} />
                        <Text style={[styles.tabText, { color: palette.text }]}>
                          {tab.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            {/* VISTA 01: MAPA GPS + LECTURA PLANA + CORTE HÍBRIDO */}
            {selectedDevice && activeTab === 'live' ? (
              <View style={styles.section}>
                <View style={styles.statusHeader}>
                  <NeuFlatReadout style={styles.statusTag}>
                    <View style={styles.rowCenterGap}>
                      <StatusLed tone={selectedDevice.is_online ? 'amber' : 'red'} />
                      <Text style={[styles.monoBadge, { color: palette.text }]}>
                        {selectedDevice.is_online ? 'EN LÍNEA' : selectedDevice.status.toUpperCase()}{' '}
                        · {selectedDevice.network_type}
                      </Text>
                    </View>
                  </NeuFlatReadout>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Plan vigente ${selectedDevice.subscription.days_remaining} días, abrir renovación`}
                    onPress={() => setActiveTab('manage')}
                    style={({ pressed }) => [
                      pressed ? insetSurface : raisedSmSurface,
                      styles.planAlertBtn,
                    ]}
                  >
                    <StatusLed
                      tone={selectedDevice.subscription.days_remaining <= 5 ? 'red' : 'violet'}
                    />
                    <Text style={[styles.monoCaption, { color: palette.text }]}>
                      {selectedDevice.subscription.days_remaining}D PLAN
                    </Text>
                  </Pressable>
                </View>

                {/* Mapa nativo React Native Maps */}
                <View
                  style={[
                    styles.mapFrame,
                    { borderColor: palette.borderNeutral, backgroundColor: palette.sunken },
                  ]}
                >
                  <TecMapView
                    theme={polarity}
                    style={styles.map}
                    initialRegion={{
                      latitude: selectedDevice.telemetry.lat ?? 6.2088,
                      longitude: selectedDevice.telemetry.lng ?? -75.5671,
                      latitudeDelta: 0.012,
                      longitudeDelta: 0.012,
                    }}
                    region={
                      hasCoords
                        ? {
                            latitude: selectedDevice.telemetry.lat!,
                            longitude: selectedDevice.telemetry.lng!,
                            latitudeDelta: 0.012,
                            longitudeDelta: 0.012,
                          }
                        : undefined
                    }
                  >
                    {hasCoords && (
                      <Marker
                        coordinate={{
                          latitude: selectedDevice.telemetry.lat!,
                          longitude: selectedDevice.telemetry.lng!,
                        }}
                        title={selectedDevice.plate}
                        description={`${selectedDevice.telemetry.speed_kmh} KM/H`}
                      >
                        <FleetMarker
                          color={
                            selectedDevice.telemetry.engine_blocked ? palette.red : palette.text
                          }
                          isSelected
                          isDark={isDark}
                        />
                      </Marker>
                    )}
                  </TecMapView>

                  <NeuFlatReadout
                    style={[styles.coordBar, { borderColor: palette.borderNeutral }]}
                  >
                    <Text style={[styles.monoCoord, { color: palette.text }]}>
                      {formatCoord(selectedDevice.telemetry.lat, selectedDevice.telemetry.lng)}
                    </Text>
                  </NeuFlatReadout>
                </View>

                {/* Lectura Plana (0px) de telemetría */}
                <NeuFlatReadout style={styles.telemetryStrip}>
                  <View style={styles.telemetryCell}>
                    <Text style={[styles.monoLabel, { color: palette.textSecondary }]}>
                      VELOCIDAD
                    </Text>
                    <Text style={[styles.monoValue, { color: palette.text }]}>
                      {selectedDevice.telemetry.speed_kmh} KM/H
                    </Text>
                  </View>
                  <View
                    style={[styles.telemetryDivider, { backgroundColor: palette.borderNeutral }]}
                  />
                  <View style={styles.telemetryCell}>
                    <Text style={[styles.monoLabel, { color: palette.textSecondary }]}>BATERÍA</Text>
                    <Text style={[styles.monoValue, { color: palette.text }]}>
                      {selectedDevice.telemetry.power_voltage
                        ? `${selectedDevice.telemetry.power_voltage.toFixed(1)}V OK`
                        : selectedDevice.telemetry.battery_level !== null
                          ? `${selectedDevice.telemetry.battery_level}%`
                          : 'N/D'}
                    </Text>
                  </View>
                  <View
                    style={[styles.telemetryDivider, { backgroundColor: palette.borderNeutral }]}
                  />
                  <View style={styles.telemetryCell}>
                    <Text style={[styles.monoLabel, { color: palette.textSecondary }]}>
                      RELÉ MOTOR
                    </Text>
                    <Text style={[styles.monoValue, { color: palette.text }]}>
                      {selectedDevice.telemetry.engine_blocked ? 'BLOQUEADO' : 'ACTIVO'}
                    </Text>
                  </View>
                </NeuFlatReadout>

                {/* Botones Operacionales Clonados Web <-> App */}
                <View style={styles.actionStack}>
                  <CorteMotorButton
                    label={
                      selectedDevice.telemetry.engine_blocked
                        ? 'RESTAURAR MOTOR →'
                        : 'CORTE 0 KM/H →'
                    }
                    loading={sendingCmd}
                    onPress={() =>
                      confirmEngineAction(
                        selectedDevice.telemetry.engine_blocked ? 'resume' : 'stop'
                      )
                    }
                  />
                  <Token24hButton label="TOKEN 24H →" onPress={handleToken24h} />
                </View>

                {smsFallback && (
                  <NeuFlatReadout style={styles.smsBox}>
                    <Text style={[styles.monoLabel, { color: palette.textSecondary }]}>
                      RESPALDO HÍBRIDO SMS
                    </Text>
                    <Text style={[styles.smsHint, { color: palette.textSecondary }]}>
                      {smsFallback.reason}
                    </Text>
                    <Text
                      style={[
                        styles.smsCode,
                        {
                          color: palette.text,
                          backgroundColor: palette.sunken,
                          borderColor: palette.borderNeutral,
                        },
                      ]}
                    >
                      {smsFallback.sms_body}
                    </Text>
                    {smsFallback.phone_number && (
                      <NeuButton
                        label={`ENVIAR SMS A ${smsFallback.phone_number} →`}
                        ledTone="amber"
                        onPress={openSmsFallback}
                      />
                    )}
                  </NeuFlatReadout>
                )}

                {selectedDevice.head_technician.phone && (
                  <NeuFlatReadout style={styles.techSupportBar}>
                    <View style={styles.techInfoWrap}>
                      <Text style={[styles.monoLabel, { color: palette.textSecondary }]}>
                        TÉCNICO CERTIFICADO DE CABECERA
                      </Text>
                      <Text style={[styles.techName, { color: palette.text }]}>
                        {selectedDevice.head_technician.full_name}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Llamar al técnico certificado ${selectedDevice.head_technician.full_name}`}
                      onPress={() =>
                        Linking.openURL(`tel:${selectedDevice.head_technician.phone}`).catch(
                          () => {}
                        )
                      }
                      style={({ pressed }) => [
                        pressed ? insetSurface : raisedSmSurface,
                        styles.callBtn,
                      ]}
                    >
                      <Ionicons name="call-outline" size={18} color={palette.text} />
                    </Pressable>
                  </NeuFlatReadout>
                )}
              </View>
            ) : !selectedDevice ? (
              <NeuFlatReadout style={styles.emptyBox}>
                <Text style={[styles.emptyTitle, { color: palette.text }]}>
                  SIN RASTREADORES VINCULADOS
                </Text>
                <Text style={[styles.emptyBody, { color: palette.textSecondary }]}>
                  Ingresa el código de entrega de tu técnico certificado o solicita una nueva
                  instalación GPS 4G.
                </Text>
              </NeuFlatReadout>
            ) : null}

            {/* VISTA 02: GESTIÓN DE FLOTA — SOLICITUD + RECLAMO + RENOVACIÓN */}
            {(activeTab === 'manage' || devices.length === 0) && (
              <>
                <View style={styles.section}>
                  <Text style={[styles.sectionIndex, { color: palette.textSecondary }]}>
                    01 / NUEVO SERVICIO ORVA
                  </Text>
                  <SolicitarServicioButton onPress={() => router.push(NEW_SERVICE_ROUTE)} />
                </View>

                {/* RECLAMAR GPS POR CÓDIGO */}
                <View style={styles.section}>
                  <Text style={[styles.sectionIndex, { color: palette.textSecondary }]}>
                    02 / RECLAMAR GPS POR CÓDIGO
                  </Text>
                  <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                    CÓDIGO SMS DE VINCULACIÓN
                  </Text>
                  <NeuWell style={styles.inputWell}>
                    <TextInput
                      value={claimCode}
                      onChangeText={(t) => setClaimCode(t.toUpperCase())}
                      placeholder="ORV - 8492 - XP"
                      placeholderTextColor={palette.textSecondary}
                      accessibilityLabel="Código SMS de vinculación"
                      autoCapitalize="characters"
                      style={[styles.inputText, { color: palette.text }]}
                    />
                  </NeuWell>
                  <NeuButton
                    label="VINCULAR GPS →"
                    ledTone="violet"
                    loading={claiming}
                    onPress={handleClaim}
                  />
                </View>

                {/* RENOVACIÓN MULTI-VEHÍCULO WOMPI */}
                {devices.length > 0 && plans.length > 0 && (
                  <View style={styles.section}>
                    <Text style={[styles.sectionIndex, { color: palette.textSecondary }]}>
                      03 / RENOVACIÓN DE PLAN & SIM (MES 2+)
                    </Text>
                    <View
                      style={styles.plansStack}
                      accessibilityRole="radiogroup"
                      accessibilityLabel="Planes de renovación GPS"
                    >
                      {plans.map((p) => {
                        const active = selectedPlanCode === p.code;
                        return (
                          <Pressable
                            key={p.code}
                            accessibilityRole="radio"
                            accessibilityLabel={`Seleccionar plan ${p.name}`}
                            accessibilityState={{ selected: active }}
                            onPress={() => setSelectedPlanCode(p.code)}
                            style={[active ? raisedSurface : insetSurface, styles.planRow]}
                          >
                            <View style={styles.rowCenterGap}>
                              <StatusLed tone={active ? 'violet' : 'neutral'} />
                              <Text style={[styles.planName, { color: palette.text }]}>{p.name}</Text>
                            </View>
                            <Text style={[styles.planPrice, { color: palette.text }]}>
                              {formatCOP(p.pricing.client_price_cop)}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <NeuButton
                      label="RENOVAR SUSCRIPCIÓN →"
                      ledTone="violet"
                      loading={renewing}
                      onPress={handleRenewal}
                    />
                  </View>
                )}
              </>
            )}
          </>
        )}
      </ScrollView>

      <Modal
        visible={pendingEngineAction !== null && Boolean(selectedDevice)}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingEngineAction(null)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: palette.bgOverlay }]}>
          <View
            style={[
              raisedSurface,
              styles.modalCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <StatusLed
                tone={pendingEngineAction === 'stop' ? 'red' : 'amber'}
                polarity={polarity}
              />
              <Text style={[styles.modalTitle, { color: palette.text }]}>
                {pendingEngineAction === 'stop'
                  ? 'CONFIRMAR CORTE A 0 KM/H'
                  : 'RESTAURAR ARRANQUE'}
              </Text>
            </View>
            <Text style={[styles.modalSub, { color: palette.textSecondary }]}>
              {pendingEngineAction === 'stop'
                ? `¿Inmovilizar ${selectedDevice?.plate}? Se enviará comando seguro por red celular 4G con respaldo SMS.`
                : `¿Habilitar nuevamente el arranque de ${selectedDevice?.plate}?`}
            </Text>
            {selectedDevice && (
              <NeuFlatReadout style={styles.modalTelemetry}>
                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                  TELEMETRÍA EN VIVO
                </Text>
                <Text style={[styles.modalSpeed, { color: palette.text }]}>
                  {Math.round(selectedDevice.telemetry.speed_kmh)} KM/H ·{' '}
                  {selectedDevice.telemetry.engine_blocked ? 'MOTOR INMOVILIZADO' : 'MOTOR ACTIVO'}
                </Text>
              </NeuFlatReadout>
            )}
            <View style={styles.modalBtns}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancelar acción"
                style={({ pressed }) => [
                  pressed ? insetSurface : raisedSmSurface,
                  styles.modalCancelBtn,
                ]}
                onPress={() => setPendingEngineAction(null)}
              >
                <Text style={[styles.tabText, { color: palette.text }]}>Cancelar</Text>
              </Pressable>
              <NeuButton
                label={
                  pendingEngineAction === 'stop' ? 'EJECUTAR CORTE →' : 'RESTAURAR MOTOR →'
                }
                tone="surface"
                ledTone={pendingEngineAction === 'stop' ? 'red' : 'amber'}
                style={styles.modalBtnHalf}
                loading={sendingCmd}
                onPress={() => {
                  const action = pendingEngineAction;
                  setPendingEngineAction(null);
                  if (action) executeEngineCommand(action);
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: DOCK_CLEARANCE,
    gap: SPACING.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.xs,
    borderBottomWidth: 1,
  },
  headerRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  headerSub: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  activePlateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  activePlateText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  loaderBox: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 12,
  },
  fleetStrip: {
    flexGrow: 0,
  },
  fleetStripContent: {
    gap: 10,
  },
  fleetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    borderRadius: RADIUS.control,
  },
  fleetPlate: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 13,
    fontWeight: '700',
  },
  fleetMeta: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  section: {
    gap: 12,
  },
  sectionIndex: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusTag: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  rowCenterGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  monoBadge: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  monoCaption: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
  },
  mapFrame: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  map: {
    width: '100%',
    height: 196,
  },
  coordBar: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 0,
    borderTopWidth: 1,
  },
  monoCoord: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  telemetryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  telemetryCell: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  telemetryDivider: {
    width: 1,
    height: 28,
  },
  monoLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  monoValue: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  actionStack: {
    gap: 10,
  },
  smsBox: {
    gap: 8,
  },
  smsHint: {
    fontSize: 12,
  },
  smsCode: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    padding: 10,
    borderWidth: 1,
  },
  techSupportBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  techInfoWrap: {
    flex: 1,
  },
  techName: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 2,
  },
  callBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    gap: 6,
  },
  emptyTitle: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 19,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 10,
  },
  tabBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  tabText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  planAlertBtn: {
    minHeight: 44,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  modalSub: {
    fontSize: 13,
    lineHeight: 19,
  },
  modalTelemetry: {
    padding: 12,
    gap: 4,
  },
  modalSpeed: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  modalBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  modalCancelBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  modalBtnHalf: {
    flex: 1,
  },
  fieldLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  inputWell: {
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  inputText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 1.8,
    minHeight: 44,
    paddingVertical: 10,
    textAlign: 'center',
  },
  plansStack: {
    gap: 8,
  },
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADIUS.control,
  },
  planName: {
    fontSize: 13,
    fontWeight: '700',
  },
  planPrice: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 13,
    fontWeight: '800',
  },
});
