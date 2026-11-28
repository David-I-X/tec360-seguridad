import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type Href, useRouter } from 'expo-router';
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
import { NeuButton, NeuFlatReadout, NeuWell, StatusLed } from '@/components/neu';
import { fetchWithAuth } from '@/lib/api';
import { getFleetStatusMeta } from '@/lib/status-meta';

interface TechModelOption {
  id: string;
  brand: string;
  model: string;
  traccar_protocol: string;
  port: number;
  network_type: string;
}

interface TechSimPlanOption {
  id: string;
  operator: string;
  package_name: string;
  recharge_cost_cop: number;
}

interface ActiveGpsServiceOption {
  id: string;
  title: string;
  vehicle_plate: string | null;
}

interface TechCatalog {
  is_certified: boolean;
  active_devices_count: number;
  pro_tier_threshold: number;
  is_pro_tier: boolean;
  effective_commission_rate: number;
  models: TechModelOption[];
  sim_plans: TechSimPlanOption[];
  active_gps_services: ActiveGpsServiceOption[];
}

interface TechPortfolioDevice {
  id: string;
  plate: string;
  alias: string;
  status: string;
  is_online: boolean;
  owner_name: string;
  sim_operator: string;
  location_hidden_privacy: boolean;
  last_lat: number | null;
  last_lng: number | null;
}

interface OrgPortfolioSummary {
  organization: { name: string; city: string | null } | null;
  summary: { total: number; active: number };
  devices: TechPortfolioDevice[];
}

interface InstallResult {
  device_id: string;
  traccar_unique_id: string;
  protocol: string;
  port: number;
  sim_phone: string;
  status: string;
  claim_code: string | null;
  sms_commands: { step: number; title: string; command: string }[];
}

interface SignalStatus {
  status: string;
  gprs_connected: boolean;
  gps_fixed: boolean;
  lat: number | null;
  lng: number | null;
}

const ESCUELA_ROUTE = '/(tech)/escuela' as unknown as Href;

function formatCOP(amount: number): string {
  return `$${Math.round(amount).toLocaleString('es-CO')} COP`;
}

function formatCoord(lat: number | null, lng: number | null): string {
  if (lat === null || lng === null) return 'ESPERANDO FIX SATELITAL';
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lng >= 0 ? 'E' : 'W';
  return `LAT ${Math.abs(lat).toFixed(4)}° ${ns} · LON ${Math.abs(lng).toFixed(4)}° ${ew}`;
}

export default function TechGpsScreen() {
  const router = useRouter();
  const { palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const raisedSurface = isDark ? NEU.raised : NEU.raisedLight;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;

  const [mode, setMode] = useState<'wizard' | 'custodia'>('wizard');
  const [wizardStep, setWizardStep] = useState<0 | 1 | 2>(0);
  const [catalog, setCatalog] = useState<TechCatalog | null>(null);
  const [portfolio, setPortfolio] = useState<TechPortfolioDevice[]>([]);
  const [orgPortfolio, setOrgPortfolio] = useState<OrgPortfolioSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Campos Wizard GPS 4G
  const [modelId, setModelId] = useState('');
  const [simPlanId, setSimPlanId] = useState('');
  const [imei, setImei] = useState('');
  const [plate, setPlate] = useState('');
  const [alias, setAlias] = useState('');
  const [vehicleType, setVehicleType] = useState<'motorcycle' | 'car' | 'truck'>('motorcycle');
  const [iccid, setIccid] = useState('');
  const [simPhone, setSimPhone] = useState('');
  const [holderName, setHolderName] = useState('');
  const [holderDoc, setHolderDoc] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [clientPhone, setClientPhone] = useState('');

  const [installing, setInstalling] = useState(false);
  const [installResult, setInstallResult] = useState<InstallResult | null>(null);
  const [signalStatus, setSignalStatus] = useState<SignalStatus | null>(null);

  const loadTechGps = useCallback(async () => {
    try {
      const [catRes, portRes, orgRes] = await Promise.all([
        fetchWithAuth('/gps-tech/catalog'),
        fetchWithAuth('/gps-tech/my-portfolio'),
        fetchWithAuth('/gps-tech/organization-portfolio'),
      ]);
      if (catRes.ok) {
        const cData = (await catRes.json()) as TechCatalog;
        setCatalog(cData);
        if (cData.models.length > 0) {
          setModelId((prev) => prev || cData.models[0].id);
        }
        if (cData.sim_plans.length > 0) {
          setSimPlanId((prev) => prev || cData.sim_plans[0].id);
        }
      }
      if (portRes.ok) {
        const pData = (await portRes.json()) as { devices?: TechPortfolioDevice[] };
        setPortfolio(pData.devices || []);
      }
      if (orgRes.ok) {
        const oData = (await orgRes.json()) as OrgPortfolioSummary;
        setOrgPortfolio(oData);
      }
    } catch {
      // Silenciado en carga inicial
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadTechGps();
  }, [loadTechGps]);

  const handleNextWizardStep = () => {
    if (wizardStep === 0) {
      if (!imei.trim() || !iccid.trim() || !simPhone.trim()) {
        Alert.alert(
          'Datos incompletos',
          'Completa IMEI, ICCID y celular de la SIM antes de continuar.'
        );
        return;
      }
      setWizardStep(1);
      return;
    }
    if (wizardStep === 1) {
      if (!plate.trim() || !holderName.trim()) {
        Alert.alert(
          'Datos incompletos',
          'Completa placa del vehículo y titular de la SIM antes de continuar.'
        );
        return;
      }
      setWizardStep(2);
    }
  };

  const handleInstall = async () => {
    if (!imei.trim() || !plate.trim() || !iccid.trim() || !simPhone.trim() || !holderName.trim()) {
      Alert.alert(
        'Datos incompletos',
        'Completa IMEI, placa, ICCID, celular de la SIM y titular legal del cliente.'
      );
      return;
    }
    setInstalling(true);
    try {
      const res = await fetchWithAuth('/gps-tech/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imei_raw: imei.trim(),
          plate: plate.trim().toUpperCase(),
          alias: alias.trim() || plate.trim().toUpperCase(),
          vehicle_type: vehicleType,
          model_id: modelId,
          sim_plan_id: simPlanId,
          sim_iccid: iccid.trim(),
          sim_phone: simPhone.trim(),
          holder_name: holderName.trim(),
          holder_document: holderDoc.trim(),
          service_id: serviceId || null,
          client_phone: clientPhone.trim() || null,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(err.detail || 'Error registrando el equipo en plataforma GPS.');
      }
      const data = (await res.json()) as InstallResult;
      setInstallResult(data);
      setSignalStatus(null);
      Alert.alert('GPS registrado', 'Envía los comandos SMS al equipo para validar señal.');
      await loadTechGps();
    } catch (e) {
      Alert.alert('Registro bloqueado', e instanceof Error ? e.message : 'Intenta nuevamente.');
    } finally {
      setInstalling(false);
    }
  };

  const handleSendProvisionSms = () => {
    if (!installResult || installResult.sms_commands.length === 0) return;
    const body = installResult.sms_commands.map((c) => c.command).join('\n');
    Linking.openURL(
      `sms:${installResult.sim_phone}?body=${encodeURIComponent(body)}`
    ).catch(() => {});
  };

  const handleCheckSignal = async () => {
    if (!installResult) return;
    const res = await fetchWithAuth(`/gps-tech/install/${installResult.device_id}/status`);
    if (res.ok) {
      const data = (await res.json()) as SignalStatus;
      setSignalStatus(data);
    }
  };

  const handleSimulateSignal = async () => {
    if (!installResult) return;
    const res = await fetchWithAuth(
      `/gps-tech/install/${installResult.device_id}/simulate-signal`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ valid_gps: true, lat: 6.2088, lng: -75.5671 }),
      }
    );
    if (res.ok) {
      await handleCheckSignal();
      await loadTechGps();
      Alert.alert('Señal verificada', 'El equipo reportó coordenadas válidas en plataforma GPS.');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: palette.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadTechGps();
            }}
            tintColor={palette.text}
            colors={[accentFg]}
            progressBackgroundColor={palette.surface}
          />
        }
      >
        {/* Cabecera ORVA Campo */}
        <View style={[styles.headerRow, { borderBottomColor: palette.borderNeutral }]}>
          <OrvaLogo size="sm" badgeLabel="CAMPO" />
          <View style={styles.headerRight}>
            <Text style={[styles.headerSub, { color: palette.textSecondary }]}>
              TÉCNICO CERTIFICADO
            </Text>
            <NeuFlatReadout style={styles.tierBox}>
              <Text style={[styles.tierText, { color: palette.text }]}>
                COMISIÓN {((catalog?.effective_commission_rate ?? 0.1) * 100).toFixed(0)}% (
                {catalog?.active_devices_count ?? 0}/{catalog?.pro_tier_threshold ?? 20})
              </Text>
            </NeuFlatReadout>
          </View>
        </View>

        {/* Selector Vista 03 vs Vista 04 */}
        <View
          style={styles.modeRow}
          accessibilityRole="radiogroup"
          accessibilityLabel="Seleccionar módulo operativo GPS"
        >
          <Pressable
            accessibilityRole="radio"
            accessibilityLabel="Abrir modo Wizard GPS 4G"
            accessibilityState={{ selected: mode === 'wizard' }}
            onPress={() => setMode('wizard')}
            style={({ pressed }) => [
              mode === 'wizard' ? raisedSurface : insetSurface,
              pressed && insetSurface,
              styles.modeBtn,
            ]}
          >
            <StatusLed tone={mode === 'wizard' ? 'violet' : 'neutral'} />
            <Text style={[styles.modeLabel, { color: palette.text }]}>WIZARD GPS 4G</Text>
          </Pressable>
          <Pressable
            accessibilityRole="radio"
            accessibilityLabel={`Abrir modo Custodia 24 horas con ${portfolio.length} dispositivos`}
            accessibilityState={{ selected: mode === 'custodia' }}
            onPress={() => setMode('custodia')}
            style={({ pressed }) => [
              mode === 'custodia' ? raisedSurface : insetSurface,
              pressed && insetSurface,
              styles.modeBtn,
            ]}
          >
            <StatusLed tone={mode === 'custodia' ? 'amber' : 'neutral'} />
            <Text style={[styles.modeLabel, { color: palette.text }]}>
              CUSTODIA 24H ({portfolio.length})
            </Text>
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator color={accentFg} size="large" />
            <Text style={[styles.monoCaption, { color: palette.textSecondary }]}>
              CARGANDO CATÁLOGO HOMOLOGADO...
            </Text>
          </View>
        ) : (
          <>
            {/* Compuerta de Certificación Obligatoria */}
            {!catalog?.is_certified && (
              <NeuFlatReadout style={styles.certGate}>
                <View style={styles.rowCenterGap}>
                  <StatusLed tone="red" />
                  <Text style={[styles.certTitle, { color: palette.text }]}>
                    CERTIFICACIÓN GPS PENDIENTE
                  </Text>
                </View>
                <Text style={[styles.certSub, { color: palette.textSecondary }]}>
                  Completa el curso obligatorio en Escuela ORVA para activar instalaciones GPS.
                </Text>
                <NeuButton
                  label="IR A ESCUELA ORVA →"
                  ledTone="violet"
                  onPress={() => router.push(ESCUELA_ROUTE)}
                />
              </NeuFlatReadout>
            )}

            {mode === 'wizard' && (
              <View style={styles.section}>
                {/* Stepper Progresivo de 3 Pasos (Ley de Tesler & Divulgación Progresiva) */}
                <View style={styles.wizardStepperWrap}>
                  <View style={[styles.wizardTrackWrap, { backgroundColor: palette.border }]}>
                    <View
                      style={[
                        styles.wizardTrackFill,
                        { backgroundColor: accentFg, width: `${(wizardStep / 2) * 100}%` },
                      ]}
                    />
                  </View>
                  {(
                    [
                      { idx: 0 as const, label: '01 EQUIPO & SIM' },
                      { idx: 1 as const, label: '02 VEHÍCULO' },
                      { idx: 2 as const, label: '03 ENTREGA' },
                    ] as const
                  ).map((st) => {
                    const active = st.idx <= wizardStep;
                    const current = st.idx === wizardStep;
                    return (
                      <Pressable
                        key={st.idx}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: current }}
                        accessibilityLabel={`Paso ${st.label}`}
                        onPress={() => {
                          if (st.idx <= wizardStep) setWizardStep(st.idx);
                        }}
                        style={styles.wizardStepItem}
                      >
                        <View
                          style={[
                            styles.wizardStepDot,
                            {
                              backgroundColor: current ? palette.surface : palette.bgFlat,
                              borderColor: active ? accentFg : palette.border,
                              borderWidth: current ? 2 : 1,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.wizardStepNum,
                              { color: active ? palette.text : palette.textSecondary },
                            ]}
                          >
                            {st.idx + 1}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.wizardStepLabel,
                            { color: active ? palette.text : palette.textSecondary },
                          ]}
                        >
                          {st.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {wizardStep === 0 && (
                  <>
                    <Text style={[styles.sectionIndex, { color: palette.textSecondary }]}>
                      01 / HARDWARE GPS 4G & SIM
                    </Text>

                    {/* Selector de modelo homologado */}
                    <View
                      accessibilityRole="radiogroup"
                      accessibilityLabel="Modelos GPS homologados"
                    >
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.horizontalGap}
                      >
                        {catalog?.models.map((m) => {
                          const active = modelId === m.id;
                          return (
                            <Pressable
                              key={m.id}
                              accessibilityRole="radio"
                              accessibilityLabel={`Seleccionar modelo ${m.brand} ${m.model} puerto ${m.port}`}
                              accessibilityState={{ selected: active }}
                              onPress={() => setModelId(m.id)}
                              style={({ pressed }) => [
                                active ? raisedSurface : insetSurface,
                                pressed && insetSurface,
                                styles.chipOption,
                              ]}
                            >
                              <StatusLed tone={active ? 'violet' : 'neutral'} />
                              <View>
                                <Text style={[styles.chipTitle, { color: palette.text }]}>
                                  {m.brand} {m.model}
                                </Text>
                                <Text style={[styles.chipMeta, { color: palette.textSecondary }]}>
                                  {m.traccar_protocol.toUpperCase()} :{m.port} · {m.network_type}
                                </Text>
                              </View>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                    </View>

                    {/* Selector de operador SIM abierto */}
                    <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                      OPERADOR Y PAQUETE SIM (MES 1 SIN MARGEN)
                    </Text>
                    <View
                      accessibilityRole="radiogroup"
                      accessibilityLabel="Operadores SIM disponibles"
                    >
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.horizontalGap}
                      >
                        {catalog?.sim_plans.map((sp) => {
                          const active = simPlanId === sp.id;
                          return (
                            <Pressable
                              key={sp.id}
                              accessibilityRole="radio"
                              accessibilityLabel={`Seleccionar operador ${sp.operator} ${sp.package_name}`}
                              accessibilityState={{ selected: active }}
                              onPress={() => setSimPlanId(sp.id)}
                              style={({ pressed }) => [
                                active ? raisedSurface : insetSurface,
                                pressed && insetSurface,
                                styles.chipOption,
                              ]}
                            >
                              <StatusLed tone={active ? 'amber' : 'neutral'} />
                              <View>
                                <Text style={[styles.chipTitle, { color: palette.text }]}>
                                  {sp.operator}
                                </Text>
                                <Text style={[styles.chipMeta, { color: palette.textSecondary }]}>
                                  {sp.package_name} · {formatCOP(sp.recharge_cost_cop)}
                                </Text>
                              </View>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                    </View>

                    {/* IMEI + ICCID + Celular SIM */}
                    <View style={styles.fieldGroup}>
                      <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                        IMEI DEL EQUIPO (15 DÍGITOS)
                      </Text>
                      <NeuWell style={styles.wellInput}>
                        <TextInput
                          value={imei}
                          onChangeText={setImei}
                          placeholder="Ej. 864219048291042"
                          placeholderTextColor={palette.textSecondary}
                          accessibilityLabel="IMEI del equipo 15 dígitos"
                          keyboardType="numeric"
                          style={[styles.input, { color: palette.text }]}
                        />
                      </NeuWell>
                    </View>

                    <View style={styles.twoCol}>
                      <View style={styles.fieldCol}>
                        <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                          ICCID TARJETA SIM
                        </Text>
                        <NeuWell style={styles.wellInput}>
                          <TextInput
                            value={iccid}
                            onChangeText={setIccid}
                            placeholder="Ej. 8957..."
                            placeholderTextColor={palette.textSecondary}
                            accessibilityLabel="ICCID tarjeta SIM"
                            keyboardType="numeric"
                            style={[styles.input, { color: palette.text }]}
                          />
                        </NeuWell>
                      </View>
                      <View style={styles.fieldCol}>
                        <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                          CELULAR SIM (+57)
                        </Text>
                        <NeuWell style={styles.wellInput}>
                          <TextInput
                            value={simPhone}
                            onChangeText={setSimPhone}
                            placeholder="+57 300..."
                            placeholderTextColor={palette.textSecondary}
                            accessibilityLabel="Número celular de la SIM"
                            keyboardType="phone-pad"
                            style={[styles.input, { color: palette.text }]}
                          />
                        </NeuWell>
                      </View>
                    </View>

                    <NeuButton
                      label="SIGUIENTE →"
                      ledTone="violet"
                      onPress={handleNextWizardStep}
                    />
                  </>
                )}

                {wizardStep === 1 && (
                  <>
                    <Text style={[styles.sectionIndex, { color: palette.textSecondary }]}>
                      02 / VEHÍCULO & TITULAR LEGAL
                    </Text>

                    <View style={styles.twoCol}>
                      <View style={styles.fieldCol}>
                        <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                          PLACA VEHÍCULO
                        </Text>
                        <NeuWell style={styles.wellInput}>
                          <TextInput
                            value={plate}
                            onChangeText={(t) => setPlate(t.toUpperCase())}
                            placeholder="Ej. KJP482"
                            placeholderTextColor={palette.textSecondary}
                            accessibilityLabel="Placa del vehículo"
                            autoCapitalize="characters"
                            style={[styles.input, { color: palette.text }]}
                          />
                        </NeuWell>
                      </View>
                      <View style={styles.fieldCol}>
                        <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                          REFERENCIA VEHÍCULO
                        </Text>
                        <NeuWell style={styles.wellInput}>
                          <TextInput
                            value={alias}
                            onChangeText={setAlias}
                            placeholder="Ej. Yamaha MT-09"
                            placeholderTextColor={palette.textSecondary}
                            accessibilityLabel="Referencia del vehículo"
                            style={[styles.input, { color: palette.text }]}
                          />
                        </NeuWell>
                      </View>
                    </View>

                    <View
                      style={styles.twoCol}
                      accessibilityRole="radiogroup"
                      accessibilityLabel="Tipo de vehículo"
                    >
                      {(['motorcycle', 'car', 'truck'] as const).map((vt) => (
                        <Pressable
                          key={vt}
                          accessibilityRole="radio"
                          accessibilityLabel={`Tipo de vehículo ${vt === 'motorcycle' ? 'Moto' : vt === 'car' ? 'Auto' : 'Carga'}`}
                          accessibilityState={{ selected: vehicleType === vt }}
                          onPress={() => setVehicleType(vt)}
                          style={({ pressed }) => [
                            vehicleType === vt ? raisedSmSurface : insetSurface,
                            pressed && insetSurface,
                            styles.vtPill,
                          ]}
                        >
                          <Text style={[styles.vtLabel, { color: palette.text }]}>
                            {vt === 'motorcycle' ? 'MOTO' : vt === 'car' ? 'AUTO' : 'CARGA'}
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    <View style={styles.twoCol}>
                      <View style={styles.fieldCol}>
                        <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                          TITULAR DE LA SIM
                        </Text>
                        <NeuWell style={styles.wellInput}>
                          <TextInput
                            value={holderName}
                            onChangeText={setHolderName}
                            placeholder="Nombre completo"
                            placeholderTextColor={palette.textSecondary}
                            accessibilityLabel="Nombre completo del titular de la SIM"
                            style={[styles.input, { color: palette.text }]}
                          />
                        </NeuWell>
                      </View>
                      <View style={styles.fieldCol}>
                        <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                          CÉDULA TITULAR
                        </Text>
                        <NeuWell style={styles.wellInput}>
                          <TextInput
                            value={holderDoc}
                            onChangeText={setHolderDoc}
                            placeholder="Documento ID"
                            placeholderTextColor={palette.textSecondary}
                            accessibilityLabel="Cédula del titular"
                            keyboardType="numeric"
                            style={[styles.input, { color: palette.text }]}
                          />
                        </NeuWell>
                      </View>
                    </View>

                    <View style={styles.twoCol}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Volver al paso anterior"
                        onPress={() => setWizardStep(0)}
                        style={({ pressed }) => [
                          pressed ? insetSurface : raisedSmSurface,
                          styles.backWizardBtn,
                        ]}
                      >
                        <Text style={[styles.vtLabel, { color: palette.text }]}>ATRÁS</Text>
                      </Pressable>
                      <NeuButton
                        label="SIGUIENTE →"
                        ledTone="violet"
                        style={styles.flexOne}
                        onPress={handleNextWizardStep}
                      />
                    </View>
                  </>
                )}

                {wizardStep === 2 && (
                  <>
                    <Text style={[styles.sectionIndex, { color: palette.textSecondary }]}>
                      03 / ENTREGA & SEÑAL TRACCAR
                    </Text>

                    {catalog && catalog.active_gps_services.length > 0 && (
                      <View
                        style={styles.fieldGroup}
                        accessibilityRole="radiogroup"
                        accessibilityLabel="Vincular equipo a servicio activo"
                      >
                        <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                          VINCULAR A SERVICIO ACTIVO (CAMINO A)
                        </Text>
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={styles.horizontalGap}
                        >
                          <Pressable
                            accessibilityRole="radio"
                            accessibilityLabel="Seleccionar cliente propio Camino B"
                            accessibilityState={{ selected: !serviceId }}
                            onPress={() => setServiceId('')}
                            style={({ pressed }) => [
                              !serviceId ? raisedSmSurface : insetSurface,
                              pressed && insetSurface,
                              styles.chipOption,
                            ]}
                          >
                            <Text style={[styles.chipMeta, { color: palette.textSecondary }]}>
                              CLIENTE PROPIO (CAMINO B)
                            </Text>
                          </Pressable>
                          {catalog.active_gps_services.map((svc) => (
                            <Pressable
                              key={svc.id}
                              accessibilityRole="radio"
                              accessibilityLabel={`Vincular a servicio ${svc.vehicle_plate || svc.title}`}
                              accessibilityState={{ selected: serviceId === svc.id }}
                              onPress={() => setServiceId(svc.id)}
                              style={({ pressed }) => [
                                serviceId === svc.id ? raisedSmSurface : insetSurface,
                                pressed && insetSurface,
                                styles.chipOption,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.chipTitle,
                                  svc.vehicle_plate ? styles.monoPlate : null,
                                  { color: palette.text },
                                ]}
                              >
                                {svc.vehicle_plate || svc.title}
                              </Text>
                            </Pressable>
                          ))}
                        </ScrollView>
                      </View>
                    )}

                    {!serviceId && (
                      <View style={styles.fieldGroup}>
                        <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                          CELULAR CLIENTE (ENTREGA SMS)
                        </Text>
                        <NeuWell style={styles.wellInput}>
                          <TextInput
                            value={clientPhone}
                            onChangeText={setClientPhone}
                            placeholder="Ej. +57 310..."
                            placeholderTextColor={palette.textSecondary}
                            accessibilityLabel="Celular cliente para código de entrega"
                            keyboardType="phone-pad"
                            style={[styles.input, { color: palette.text }]}
                          />
                        </NeuWell>
                      </View>
                    )}

                    <View style={styles.twoCol}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Volver al paso anterior"
                        onPress={() => setWizardStep(1)}
                        style={({ pressed }) => [
                          pressed ? insetSurface : raisedSmSurface,
                          styles.backWizardBtn,
                        ]}
                      >
                        <Text style={[styles.vtLabel, { color: palette.text }]}>ATRÁS</Text>
                      </Pressable>
                      <NeuButton
                        label="REGISTRAR & GENERAR SMS →"
                        ledTone="violet"
                        loading={installing}
                        disabled={!catalog?.is_certified}
                        style={styles.flexOne}
                        onPress={handleInstall}
                      />
                    </View>

                    {/* Consola SMS y Verificación en Vivo */}
                    {installResult && (
                      <View style={styles.provisionBlock}>
                        <NeuFlatReadout
                          style={[styles.smsTerminal, { backgroundColor: palette.sunken }]}
                        >
                          <Text style={[styles.monoLabel, { color: palette.textSecondary }]}>
                            COMANDOS SMS · {installResult.protocol.toUpperCase()} :{installResult.port}
                          </Text>
                          {installResult.sms_commands.map((cmd) => (
                            <Text
                              key={cmd.step}
                              style={[styles.terminalLine, { color: palette.text }]}
                            >
                              &gt; {cmd.command}
                            </Text>
                          ))}
                        </NeuFlatReadout>

                        <NeuButton
                          label="ENVIAR SMS PROVISIÓN →"
                          ledTone="amber"
                          onPress={handleSendProvisionSms}
                        />

                        <NeuFlatReadout style={styles.signalReadout}>
                          <View style={styles.rowCenterGap}>
                            <StatusLed tone={signalStatus?.gps_fixed ? 'violet' : 'amber'} />
                            <Text style={[styles.monoBadge, { color: palette.text }]}>
                              {signalStatus?.gps_fixed
                                ? 'SEÑAL GPS ONLINE'
                                : `ESTADO: ${getFleetStatusMeta(signalStatus?.status || installResult.status).label}`}
                            </Text>
                          </View>
                          <Text style={[styles.monoCoord, { color: palette.textSecondary }]}>
                            {formatCoord(signalStatus?.lat ?? null, signalStatus?.lng ?? null)}
                          </Text>
                        </NeuFlatReadout>

                        {installResult.claim_code && (
                          <NeuFlatReadout style={styles.claimBanner}>
                            <Text style={[styles.monoLabel, { color: palette.textSecondary }]}>
                              CÓDIGO DE ENTREGA CLIENTE
                            </Text>
                            <Text style={[styles.claimCodeVal, { color: palette.text }]}>
                              {installResult.claim_code}
                            </Text>
                          </NeuFlatReadout>
                        )}

                        <View style={styles.twoCol}>
                          <NeuButton
                            label="VERIFICAR SEÑAL →"
                            ledTone="violet"
                            style={styles.flexOne}
                            onPress={handleCheckSignal}
                          />
                          {__DEV__ ? (
                            <NeuButton
                              label="SIMULAR FIX →"
                              tone="surface"
                              style={styles.flexOne}
                              onPress={handleSimulateSignal}
                            />
                          ) : null}
                        </View>
                      </View>
                    )}
                  </>
                )}
              </View>
            )}

            {mode === 'custodia' && (
              <View style={styles.section}>
                <NeuFlatReadout style={styles.privacyBanner}>
                  <Text style={[styles.monoBadge, { color: palette.text }]}>
                    PRIVACIDAD: BLOQUEO TRAS 24H
                  </Text>
                  <Text style={[styles.privacyBody, { color: palette.textSecondary }]}>
                    Las coordenadas se ocultan automáticamente pasadas 24 horas desde el montaje.
                  </Text>
                </NeuFlatReadout>

                {portfolio.length === 0 ? (
                  <NeuFlatReadout style={styles.emptyCustody}>
                    <Text style={[styles.privacyBody, { color: palette.textSecondary }]}>
                      Aún no registras equipos GPS desde tu cuenta técnica.
                    </Text>
                  </NeuFlatReadout>
                ) : (
                  portfolio.map((item) =>
                    item.location_hidden_privacy ? (
                      <NeuFlatReadout key={item.id} style={styles.custodyFlatRow}>
                        <View style={styles.custodyTop}>
                          <Text style={[styles.custodyPlate, { color: palette.text }]}>
                            {item.plate}
                          </Text>
                          <Text style={[styles.monoCaption, { color: palette.textSecondary }]}>
                            EXPIRADA · UBICACIÓN OCULTA
                          </Text>
                        </View>
                        <Text style={[styles.custodyMeta, { color: palette.textSecondary }]}>
                          {item.owner_name} · SIM {item.sim_operator} ·{' '}
                          {getFleetStatusMeta(item.status).label}
                        </Text>
                      </NeuFlatReadout>
                    ) : (
                      <NeuFlatReadout key={item.id} style={styles.custodyFlatRow}>
                        <View style={styles.rowCenterGap}>
                          <StatusLed tone="violet" />
                          <View style={styles.flexOne}>
                            <Text style={[styles.custodyPlate, { color: palette.text }]}>
                              {item.plate} · {item.alias}
                            </Text>
                            <Text style={[styles.monoCoord, { color: palette.textSecondary }]}>
                              {formatCoord(item.last_lat, item.last_lng)}
                            </Text>
                          </View>
                        </View>
                      </NeuFlatReadout>
                    )
                  )
                )}

                {orgPortfolio?.organization && (
                  <NeuFlatReadout style={styles.orgCard}>
                    <Text style={[styles.monoLabel, { color: palette.textSecondary }]}>
                      TALLER SUBDISTRIBUIDOR · {orgPortfolio.organization.name.toUpperCase()}
                    </Text>
                    <Text style={[styles.privacyBody, { color: palette.textSecondary }]}>
                      Flota vinculada: {orgPortfolio.summary.total} equipos (
                      {orgPortfolio.summary.active} activos)
                    </Text>
                  </NeuFlatReadout>
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  horizontalGap: {
    gap: 8,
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
    letterSpacing: 1.3,
  },
  tierBox: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  tierText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modeBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: RADIUS.control,
  },
  modeLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  loaderBox: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 12,
  },
  monoCaption: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
  },
  certGate: {
    padding: 14,
    gap: 10,
  },
  certTitle: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  certSub: {
    fontSize: 12,
    lineHeight: 18,
  },
  rowCenterGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  section: {
    gap: 12,
  },
  sectionIndex: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  wizardStepperWrap: {
    position: 'relative',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  wizardTrackWrap: {
    position: 'absolute',
    left: 36,
    right: 36,
    top: 12,
    height: 2,
    overflow: 'hidden',
  },
  wizardTrackFill: {
    height: '100%',
  },
  wizardStepItem: {
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    zIndex: 1,
  },
  wizardStepDot: {
    width: 24,
    height: 24,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wizardStepNum: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '800',
  },
  wizardStepLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  backWizardBtn: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldGroup: {
    gap: 6,
  },
  fieldCol: {
    flex: 1,
    gap: 6,
  },
  fieldLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginTop: 4,
  },
  chipOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADIUS.control,
  },
  chipTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  monoPlate: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    letterSpacing: 0.8,
  },
  chipMeta: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
  },
  wellInput: {
    paddingHorizontal: 12,
    paddingVertical: 2,
    minHeight: 44,
    justifyContent: 'center',
  },
  input: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    minHeight: 44,
    fontSize: 13,
    paddingVertical: 10,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  vtPill: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: RADIUS.control,
  },
  vtLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  provisionBlock: {
    gap: 10,
    marginTop: 6,
  },
  smsTerminal: {
    padding: 12,
    gap: 6,
  },
  monoLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  terminalLine: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 12,
    fontWeight: '600',
  },
  signalReadout: {
    padding: 12,
    gap: 6,
  },
  monoBadge: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  monoCoord: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 2,
  },
  claimBanner: {
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  claimCodeVal: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 2.5,
  },
  privacyBanner: {
    padding: 12,
    gap: 4,
  },
  emptyCustody: {
    padding: 14,
  },
  privacyBody: {
    fontSize: 12,
    lineHeight: 18,
  },
  custodyFlatRow: {
    padding: 12,
    gap: 4,
  },
  custodyTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  custodyPlate: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  custodyMeta: {
    fontSize: 11,
  },
  orgCard: {
    padding: 12,
    gap: 6,
    marginTop: 4,
  },
});
