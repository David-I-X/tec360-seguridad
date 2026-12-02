import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { API_URL, fetchWithAuth, getAuthToken, getServiceById } from '@/lib/api';
import {
  clearPendingServicePhoto,
  getPendingServicePhoto,
  savePendingServicePhoto,
  type PendingNextStatus,
  type PendingPhotoStage,
} from '@/lib/pending-photo';
import {
  getClientObservations,
  getMobileImageUrl,
  requiresVehicleInspection,
  type ServiceLike,
} from '@/lib/service-utils';
import { safeOpenHttpsUrl } from '@/lib/safe-url';
import {
  DESTINATION_ANCHOR,
  DestinationSquircleMarker,
  GradientRoute,
  ORIGIN_ANCHOR,
  OriginHaloMarker,
  TecMapView,
  type TecMapViewRef,
} from '@/components/map';
import { serviceWebSocket } from '@/lib/websocket';
import VehicleInspectionSheet from '@/components/technician/VehicleInspectionSheet';
import {
  DOCK_CLEARANCE,
  FONTS,
  MONO_FONT,
  NEU,
  RADIUS,
  SPACING,
  TABULAR_NUMS,
} from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';
import { type LedTone, NeuButton, NeuFlatReadout, NeuWell, StatusLed } from '@/components/neu';

type IconName = keyof typeof Ionicons.glyphMap;
type StatusFlow = 'en_route' | 'arrived' | 'in_progress' | 'completed';

interface TechServiceClient {
  full_name?: string;
  phone?: string | null;
  avatar_url?: string | null;
}

interface TechVehicleInspection {
  client_confirmed?: boolean;
  client_confirmed_at?: string;
  [key: string]: unknown;
}

interface TechServiceDetail extends ServiceLike {
  id: string;
  title?: string;
  status: string;
  service_address?: string | null;
  service_city?: string | null;
  service_lat?: number | null;
  service_lon?: number | null;
  scheduled_date?: string | null;
  requested_date?: string | null;
  created_at?: string | null;
  vehicle_type?: string | null;
  vehicle_model?: string | null;
  vehicle_plate?: string | null;
  vehicle_photo_url?: string | null;
  estimated_price?: number | null;
  final_price?: number | null;
  commission_amount?: number | null;
  warranty_status?: string | null;
  warranty_days_left?: number | null;
  tech_pdf_url?: string | null;
  tech_invoice_number?: string | null;
  pdf_url?: string | null;
  invoice_number?: string | null;
  client?: TechServiceClient | null;
  service_metadata?: {
    service_category?: string | null;
    client_notes?: string | null;
    supplies_provider?: string | null;
    supplies_notes?: string | null;
    vehicle_inspection?: TechVehicleInspection | null;
  } | null;
}

interface UploadPhotoPart {
  uri: string;
  name: string;
  type: string;
}

const SCREEN_WIDTH = Dimensions.get('window').width;
const WALLET_ROUTE: Href = '/(tech)/wallet';

const STATUS_ACTIONS: Record<
  string,
  { label: string; next: StatusFlow; icon: IconName; ledTone: LedTone }
> = {
  assigned: { label: 'EN CAMINO →', next: 'en_route', icon: 'car-outline', ledTone: 'violet' },
  en_route: { label: 'YA LLEGUÉ →', next: 'arrived', icon: 'location-outline', ledTone: 'amber' },
  arrived: {
    label: 'INICIAR TRABAJO →',
    next: 'in_progress',
    icon: 'construct-outline',
    ledTone: 'violet',
  },
  in_progress: {
    label: 'FINALIZAR SERVICIO →',
    next: 'completed',
    icon: 'checkmark-circle-outline',
    ledTone: 'violet',
  },
};

function decodePolyline(encoded: string) {
  const points: { latitude: number; longitude: number }[] = [];
  let index = 0;
  const len = encoded.length;
  let lat = 0;
  let lng = 0;

  while (index < len) {
    let b = 0;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charAt(index++).charCodeAt(0) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charAt(index++).charCodeAt(0) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return points;
}

// ─── Fetch real road route from Google Maps / OSRM ───
async function fetchRouteCoordinates(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number
): Promise<{
  coords: { latitude: number; longitude: number }[];
  duration: string;
  distance: string;
}> {
  const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY;
  if (apiKey) {
    try {
      const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${originLat},${originLng}&destination=${destLat},${destLng}&key=${apiKey}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json()) as {
          routes?: {
            overview_polyline: { points: string };
            legs: { duration: { text: string }; distance: { text: string } }[];
          }[];
        };
        if (data.routes && data.routes.length > 0) {
          const route = data.routes[0];
          const coords = decodePolyline(route.overview_polyline.points);
          const leg = route.legs[0];
          return { coords, duration: leg.duration.text, distance: leg.distance.text };
        }
      }
    } catch (e) {
      console.warn('[Route] Google Maps fetch failed:', e);
    }
  }

  // Fallback to OSRM
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    if (res.ok) {
      const data = (await res.json()) as {
        routes?: {
          geometry: { coordinates: number[][] };
          duration: number;
          distance: number;
        }[];
      };
      if (data.routes && data.routes.length > 0) {
        const route = data.routes[0];
        const coords = route.geometry.coordinates.map((c) => ({
          latitude: c[1],
          longitude: c[0],
        }));
        const mins = Math.round(route.duration / 60);
        const km = (route.distance / 1000).toFixed(1);
        return { coords, duration: `${mins} min`, distance: `${km} km` };
      }
    }
  } catch (e) {
    console.warn('[Route] OSRM fetch failed:', e);
  }

  // Fallback: straight line
  return {
    coords: [
      { latitude: originLat, longitude: originLng },
      { latitude: destLat, longitude: destLng },
    ],
    duration: '',
    distance: '',
  };
}

export default function TechServiceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette, polarity, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const amberFg = isDark ? palette.amber : accentFg;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;

  const [service, setService] = useState<TechServiceDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [myLocation, setMyLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [routeCoords, setRouteCoords] = useState<{ latitude: number; longitude: number }[]>([]);
  const [routeInfo, setRouteInfo] = useState<{ distance: string; duration: string } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [paymentRegistered, setPaymentRegistered] = useState(false);
  const [isRegisteringPayment, setIsRegisteringPayment] = useState(false);
  const [cashModalVisible, setCashModalVisible] = useState(false);
  const [cashAmountInput, setCashAmountInput] = useState('');
  const [incidentModalVisible, setIncidentModalVisible] = useState(false);
  const [incidentData, setIncidentData] = useState({ type: 'other', desc: '' });
  const [isSubmittingIncident, setIsSubmittingIncident] = useState(false);
  const [adjustmentModalVisible, setAdjustmentModalVisible] = useState(false);
  const [adjustmentData, setAdjustmentData] = useState({ amount: '', desc: '' });
  const [isSubmittingAdjustment, setIsSubmittingAdjustment] = useState(false);
  const [inspectionVisible, setInspectionVisible] = useState(false);
  const [zoomPhotoUrl, setZoomPhotoUrl] = useState<string | null>(null);
  const [isAccepting, setIsAccepting] = useState(false);

  const locationSubscription = useRef<Location.LocationSubscription | null>(null);
  const mapRef = useRef<TecMapViewRef | null>(null);
  const lastRouteFetch = useRef<{ lat: number; lng: number } | null>(null);

  const loadService = useCallback(async () => {
    if (!id) {
      setIsLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const data = await getServiceById<TechServiceDetail | { service?: TechServiceDetail }>(id);
      if ('service' in data && data.service) {
        setService(data.service);
      } else {
        setService(data as TechServiceDetail);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    loadService();
  }, [loadService]);

  const handleAcceptFromDetail = async () => {
    setIsAccepting(true);
    try {
      const res = await fetchWithAuth(`/services/${id}/accept`, { method: 'POST' });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(data.detail || 'No se pudo aceptar el servicio');
      }
      await loadService();
      Alert.alert('Servicio Aceptado', 'El servicio ha sido asignado a tu cuenta.');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'No se pudo aceptar el servicio';
      if (/cr[eé]ditos insuficientes|saldo insuficiente|cupo individual insuficiente/i.test(msg)) {
        Alert.alert('Créditos insuficientes', msg, [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Ir a Billetera', onPress: () => router.push(WALLET_ROUTE) },
        ]);
      } else {
        Alert.alert('Error', msg);
      }
    } finally {
      setIsAccepting(false);
    }
  };

  // WebSocket connection
  useEffect(() => {
    if (!id) return;
    let unsub: (() => void) | undefined;
    (async () => {
      const token = await getAuthToken();
      if (!token) return;
      serviceWebSocket.connect(id, token);
      unsub = serviceWebSocket.onMessage((msg) => {
        if (msg.type === 'status_update') {
          const nextStatus = typeof msg.data?.status === 'string' ? msg.data.status : null;
          if (nextStatus) {
            setService((prev) => (prev ? { ...prev, status: nextStatus } : prev));
          }
        } else if (msg.type === 'inspection_confirmed') {
          const confirmedAt =
            typeof msg.data?.confirmed_at === 'string'
              ? msg.data.confirmed_at
              : new Date().toISOString();
          setService((prev) => {
            if (!prev) return prev;
            const meta = { ...(prev.service_metadata || {}) };
            if (meta.vehicle_inspection) {
              meta.vehicle_inspection = {
                ...meta.vehicle_inspection,
                client_confirmed: true,
                client_confirmed_at: confirmedAt,
              };
            }
            return { ...prev, service_metadata: meta };
          });
          Alert.alert(
            'Inspección confirmada',
            'El cliente ha aprobado el estado previo del vehículo. Ya puedes iniciar el trabajo técnico.'
          );
        }
      });
    })();
    return () => {
      serviceWebSocket.disconnect();
      unsub?.();
    };
  }, [id]);

  const serviceStatus = service?.status;

  // GPS Tracking
  useEffect(() => {
    if (!serviceStatus || !['en_route', 'in_progress'].includes(serviceStatus)) return;

    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;

      locationSubscription.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 10 },
        (loc) => {
          setMyLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude });
          serviceWebSocket.sendLocationUpdate(loc.coords.latitude, loc.coords.longitude);
        }
      );
    })();

    return () => {
      locationSubscription.current?.remove();
    };
  }, [serviceStatus]);

  // Get initial location
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setMyLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude });
    })();
  }, []);

  // Fetch real road route when location changes significantly
  useEffect(() => {
    if (!myLocation || !service?.service_lat || !service?.service_lon) return;

    if (lastRouteFetch.current) {
      const dlat = Math.abs(myLocation.lat - lastRouteFetch.current.lat);
      const dlng = Math.abs(myLocation.lng - lastRouteFetch.current.lng);
      if (dlat < 0.002 && dlng < 0.002) return;
    }

    lastRouteFetch.current = { ...myLocation };

    (async () => {
      const result = await fetchRouteCoordinates(
        myLocation.lat,
        myLocation.lng,
        service.service_lat!,
        service.service_lon!
      );
      if (result.coords.length > 0) {
        setRouteCoords(result.coords);
        setRouteInfo({ distance: result.distance, duration: result.duration });
      }
    })();
  }, [myLocation, service?.service_lat, service?.service_lon]);

  // Check if payment already registered for this service
  useEffect(() => {
    if (!serviceStatus || !['completed', 'confirmed'].includes(serviceStatus) || !id) return;
    (async () => {
      try {
        const res = await fetchWithAuth(`/payments/service/${id}`);
        if (res.ok) {
          const data = (await res.json()) as { id?: string };
          if (data && data.id) setPaymentRegistered(true);
        }
      } catch {
        // Silenciado si aún no existe registro de cobro
      }
    })();
  }, [serviceStatus, id]);

  const requiresInspection = requiresVehicleInspection(service);
  const inspection = service?.service_metadata?.vehicle_inspection;
  const hasInspection = !!inspection;
  const isInspectionConfirmed = requiresInspection
    ? inspection?.client_confirmed || false
    : true;

  const compressPhotoUri = useCallback(async (uri: string): Promise<string> => {
    const compressed = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 1024 } }],
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
    );
    return compressed.uri;
  }, []);

  const uploadEvidence = useCallback(
    async (uri: string, stage: PendingPhotoStage) => {
      const filePart: UploadPhotoPart = {
        uri,
        name: `${stage}.jpg`,
        type: 'image/jpeg',
      };
      const formData = new FormData();
      formData.append('file', filePart as unknown as Blob);
      formData.append('service_id', id ?? '');
      formData.append('image_type', stage);
      const res = await fetchWithAuth('/uploads/service-photo', {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(errData.detail || 'Error al subir fotografía de evidencia');
      }
    },
    [id]
  );

  const applyStatusPatch = useCallback(
    async (nextStatus: StatusFlow) => {
      const res = await fetchWithAuth(`/services/${id}/status?new_status=${nextStatus}`, {
        method: 'PATCH',
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(errData.detail || 'No se pudo actualizar el estado del servicio');
      }
      setService((prev) => (prev ? { ...prev, status: nextStatus } : prev));

      if (nextStatus === 'completed') {
        Alert.alert(
          'Servicio completado',
          'Ya puedes registrar el cobro al cliente mientras esperas su confirmación de conformidad.'
        );
      }
    },
    [id]
  );

  const completePhotoTransition = useCallback(
    async (rawUri: string, stage: PendingPhotoStage, nextStatus: PendingNextStatus) => {
      const compressedUri = await compressPhotoUri(rawUri);
      await uploadEvidence(compressedUri, stage);
      await applyStatusPatch(nextStatus);
    },
    [applyStatusPatch, compressPhotoUri, uploadEvidence]
  );

  const selectPhotoSource = (stage: PendingPhotoStage): Promise<'camera' | 'library' | null> => {
    const title = stage === 'before' ? 'Foto de inicio del servicio' : 'Foto final del servicio';
    return new Promise((resolve) => {
      let settled = false;
      const done = (choice: 'camera' | 'library' | null) => {
        if (settled) return;
        settled = true;
        resolve(choice);
      };
      Alert.alert(
        title,
        'Elige cómo deseas adjuntar la evidencia fotográfica:',
        [
          { text: 'Tomar foto (Cámara)', onPress: () => done('camera') },
          { text: 'Elegir de galería', onPress: () => done('library') },
          { text: 'Cancelar', style: 'cancel', onPress: () => done(null) },
        ],
        { cancelable: true, onDismiss: () => done(null) }
      );
    });
  };

  const captureOrPickPhoto = async (
    stage: PendingPhotoStage,
    nextStatus: PendingNextStatus
  ): Promise<string | null> => {
    const source = await selectPhotoSource(stage);
    if (!source) return null;

    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (perm.status !== 'granted') {
        Alert.alert(
          'Permiso requerido',
          'Activa el permiso de cámara o usa la opción de galería.'
        );
        return null;
      }
    } else {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== 'granted') {
        Alert.alert('Permiso requerido', 'Necesitamos acceso a tus fotos para elegir una imagen.');
        return null;
      }
    }

    await savePendingServicePhoto({
      serviceId: id ?? '',
      stage,
      nextStatus,
    });

    try {
      const pickerOptions: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        quality: 0.7,
        allowsEditing: false,
      };
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(pickerOptions)
          : await ImagePicker.launchImageLibraryAsync(pickerOptions);
      if (result.canceled || !result.assets[0]?.uri) return null;
      return result.assets[0].uri;
    } finally {
      await clearPendingServicePhoto();
    }
  };

  // Recover Android camera/gallery result when MainActivity was killed by OS
  useEffect(() => {
    if (Platform.OS !== 'android' || !id) return;
    let active = true;

    (async () => {
      const pending = await getPendingServicePhoto();
      if (!active || !pending || pending.serviceId !== id) return;

      const pendingResult = await ImagePicker.getPendingResultAsync();
      await clearPendingServicePhoto();
      if (!active || !pendingResult) return;

      const first = Array.isArray(pendingResult) ? pendingResult[0] : pendingResult;
      if (!first) return;

      if ('code' in first) {
        Alert.alert(
          'Foto interrumpida',
          'No se pudo recuperar la fotografía de la cámara. Intenta de nuevo o selecciona una foto desde la galería.'
        );
        return;
      }

      if ('assets' in first && !first.canceled && first.assets?.[0]?.uri) {
        setIsUpdating(true);
        try {
          await completePhotoTransition(
            first.assets[0].uri,
            pending.stage,
            pending.nextStatus
          );
          Alert.alert(
            'Evidencia recuperada',
            'Tu fotografía se subió correctamente y el servicio avanzó al siguiente paso.'
          );
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'No se pudo subir la fotografía';
          Alert.alert('Error', msg);
        } finally {
          if (active) setIsUpdating(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [id, completePhotoTransition]);

  const handleStatusChange = async () => {
    const action = service?.status ? STATUS_ACTIONS[service.status] : undefined;
    if (!action) return;

    if (action.next === 'in_progress') {
      if (requiresInspection && !isInspectionConfirmed) {
        setInspectionVisible(true);
        return;
      }
    }

    try {
      if (action.next === 'in_progress' || action.next === 'completed') {
        const stage: PendingPhotoStage = action.next === 'in_progress' ? 'before' : 'after';
        const rawPhotoUri = await captureOrPickPhoto(stage, action.next);
        if (!rawPhotoUri) {
          return;
        }
        setIsUpdating(true);
        await completePhotoTransition(rawPhotoUri, stage, action.next);
      } else {
        setIsUpdating(true);
        await applyStatusPatch(action.next);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo actualizar el estado';
      Alert.alert('Error', msg);
    } finally {
      setIsUpdating(false);
    }
  };

  const registerCashPayment = async (amountStr: string) => {
    const amount = parseFloat(amountStr);
    if (!amount || amount <= 0) {
      Alert.alert('Error', 'Ingresa un monto válido');
      return;
    }
    setIsRegisteringPayment(true);
    try {
      const res = await fetchWithAuth('/payments/cash/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service_id: id, amount }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(err.detail || 'Error al registrar pago');
      }
      setPaymentRegistered(true);
      Alert.alert(
        'Pago registrado',
        `$${Math.round(amount).toLocaleString('es-CO')} COP registrado exitosamente.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al registrar pago';
      Alert.alert('Error', msg);
    } finally {
      setIsRegisteringPayment(false);
    }
  };

  const handleReportIncident = async () => {
    if (!incidentData.desc || incidentData.desc.length < 10) {
      Alert.alert('Descripción requerida', 'La descripción debe tener al menos 10 caracteres.');
      return;
    }
    setIsSubmittingIncident(true);
    try {
      const res = await fetchWithAuth(`/services/${id}/incident`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          incident_type: incidentData.type,
          description: incidentData.desc,
        }),
      });
      if (!res.ok) throw new Error('Error al reportar incidente');
      Alert.alert('Incidente reportado', 'El equipo de soporte ha sido notificado.');
      setIncidentModalVisible(false);
      setIncidentData({ type: 'other', desc: '' });
      loadService();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Error al reportar incidente';
      Alert.alert('Error', msg);
    } finally {
      setIsSubmittingIncident(false);
    }
  };

  const handlePriceAdjustment = async () => {
    const amount = Number(adjustmentData.amount);
    if (!amount || amount <= 0 || !adjustmentData.desc) {
      Alert.alert('Datos incompletos', 'Ingresa un monto válido y una descripción.');
      return;
    }
    setIsSubmittingAdjustment(true);
    try {
      const res = await fetchWithAuth(`/services/${id}/price-adjustment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount,
          description: adjustmentData.desc,
        }),
      });
      if (!res.ok) throw new Error('Error al solicitar ajuste');
      Alert.alert('Solicitud enviada', 'El cliente debe aprobar este ajuste.');
      setAdjustmentModalVisible(false);
      setAdjustmentData({ amount: '', desc: '' });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Error al solicitar ajuste';
      Alert.alert('Error', msg);
    } finally {
      setIsSubmittingAdjustment(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.centered, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={accentFg} />
      </View>
    );
  }

  const action = service?.status ? STATUS_ACTIONS[service.status] : undefined;
  const client = service?.client;
  const staticUrl = API_URL.replace(/\/api\/?$/, '');
  const serviceLat = service?.service_lat || 6.2518;
  const serviceLng = service?.service_lon || -75.5636;
  const isTracking = service?.status ? ['en_route', 'in_progress'].includes(service.status) : false;

  const openNavigation = () => {
    const url = Platform.select({
      ios: `maps:0,0?daddr=${serviceLat},${serviceLng}&dirflg=d`,
      android: `google.navigation:q=${serviceLat},${serviceLng}&mode=d`,
    });
    if (url) Linking.openURL(url).catch(() => {});
  };

  const getMapRegion = () => {
    if (myLocation) {
      const midLat = (myLocation.lat + serviceLat) / 2;
      const midLng = (myLocation.lng + serviceLng) / 2;
      const deltaLat = Math.abs(myLocation.lat - serviceLat) * 1.6 || 0.02;
      const deltaLng = Math.abs(myLocation.lng - serviceLng) * 1.6 || 0.02;
      return {
        latitude: midLat,
        longitude: midLng,
        latitudeDelta: Math.max(deltaLat, 0.01),
        longitudeDelta: Math.max(deltaLng, 0.01),
      };
    }
    return {
      latitude: serviceLat,
      longitude: serviceLng,
      latitudeDelta: 0.015,
      longitudeDelta: 0.015,
    };
  };

  const dateVal = service?.scheduled_date || service?.requested_date || service?.created_at;
  const obs = getClientObservations(service);
  const clientPhoto = getMobileImageUrl(service?.vehicle_photo_url);
  const topControlOffset = Math.max(insets.top, 16) + 8;

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      {/* Map (Google Maps Native) */}
      <TecMapView
        ref={mapRef}
        theme={polarity}
        style={styles.map}
        initialRegion={getMapRegion()}
      >
        <Marker
          coordinate={{ latitude: serviceLat, longitude: serviceLng }}
          title="Ubicación del servicio"
          anchor={DESTINATION_ANCHOR}
        >
          <DestinationSquircleMarker isDark={isDark} label={service?.service_city || 'Destino'} />
        </Marker>
        {myLocation && (
          <Marker
            coordinate={{ latitude: myLocation.lat, longitude: myLocation.lng }}
            title="Mi ubicación"
            anchor={ORIGIN_ANCHOR}
          >
            <OriginHaloMarker isDark={isDark} label="Tú" heading={45} />
          </Marker>
        )}
        {routeCoords.length > 1 && <GradientRoute coordinates={routeCoords} isDark={isDark} />}
      </TecMapView>

      {/* Back */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Volver"
        style={({ pressed }) => [
          raisedSmSurface,
          pressed && insetSurface,
          styles.backBtn,
          { top: topControlOffset, borderColor: palette.borderNeutral },
        ]}
        onPress={() => router.back()}
      >
        <Ionicons name="arrow-back" size={20} color={palette.text} />
      </Pressable>

      {/* Navigate */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Abrir navegación GPS"
        style={({ pressed }) => [
          raisedSmSurface,
          pressed && insetSurface,
          styles.navBtn,
          { top: topControlOffset, borderColor: palette.borderNeutral },
        ]}
        onPress={openNavigation}
      >
        <StatusLed tone="violet" />
        <Ionicons name="navigate-outline" size={16} color={palette.text} />
        <Text style={[styles.navBtnText, { color: palette.text }]}>Navegar</Text>
      </Pressable>

      {/* ETA overlay */}
      {routeInfo && (
        <NeuFlatReadout style={[styles.etaOverlay, { top: topControlOffset + 52 }]}>
          <StatusLed tone="violet" />
          <Ionicons name="navigate-outline" size={14} color={accentFg} />
          <Text style={[styles.etaText, { color: palette.text }]}>{routeInfo.duration}</Text>
          <Text style={[styles.etaDivider, { color: palette.textSecondary }]}>·</Text>
          <Text style={[styles.etaDistance, { color: palette.textSecondary }]}>
            {routeInfo.distance}
          </Text>
        </NeuFlatReadout>
      )}

      {/* Bottom Sheet */}
      <ScrollView
        style={[
          styles.sheet,
          { backgroundColor: palette.bg, borderColor: palette.borderNeutral },
        ]}
        contentContainerStyle={styles.sheetContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadService();
            }}
            tintColor={palette.text}
            colors={[accentFg]}
            progressBackgroundColor={palette.surface}
          />
        }
      >
        <Text style={[styles.serviceTitle, { color: palette.text }]}>{service?.title}</Text>

        <View style={styles.infoGrid}>
          <NeuFlatReadout style={styles.infoCard}>
            <View
              style={[
                styles.infoIconBox,
                { backgroundColor: palette.bg, borderColor: palette.borderNeutral },
              ]}
            >
              <Ionicons name="location-outline" size={18} color={accentFg} />
            </View>
            <View style={styles.flexOne}>
              <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>DIRECCIÓN</Text>
              <Text style={[styles.infoValue, { color: palette.text }]} numberOfLines={2}>
                {service?.service_address}
              </Text>
              {service?.service_city ? (
                <Text style={[styles.infoSub, { color: palette.textSecondary }]}>
                  {service.service_city}
                </Text>
              ) : null}
            </View>
          </NeuFlatReadout>

          {dateVal && (
            <NeuFlatReadout style={styles.infoCard}>
              <View
                style={[
                  styles.infoIconBox,
                  { backgroundColor: palette.bg, borderColor: palette.borderNeutral },
                ]}
              >
                <Ionicons name="time-outline" size={18} color={amberFg} />
              </View>
              <View style={styles.flexOne}>
                <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>
                  FECHA Y HORA (VENTANA 2H)
                </Text>
                <Text style={[styles.infoValue, styles.monoText, { color: palette.text }]}>
                  {new Date(dateVal).toLocaleDateString('es-CO', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </Text>
                <Text style={[styles.infoSub, styles.monoText, { color: palette.textSecondary }]}>
                  {new Date(dateVal).toLocaleTimeString('es-CO', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                  })}
                </Text>
              </View>
            </NeuFlatReadout>
          )}

          {service?.vehicle_plate && (
            <NeuFlatReadout style={styles.infoCard}>
              <View
                style={[
                  styles.infoIconBox,
                  { backgroundColor: palette.bg, borderColor: palette.borderNeutral },
                ]}
              >
                <Ionicons name="car-outline" size={18} color={accentFg} />
              </View>
              <View style={styles.flexOne}>
                <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>VEHÍCULO</Text>
                <Text style={[styles.infoValue, styles.monoText, { color: palette.text }]}>
                  {service.vehicle_type} {service.vehicle_model} — {service.vehicle_plate}
                </Text>
              </View>
            </NeuFlatReadout>
          )}

          {service?.service_metadata?.supplies_provider && (
            <NeuFlatReadout style={styles.infoCard}>
              <View
                style={[
                  styles.infoIconBox,
                  { backgroundColor: palette.bg, borderColor: palette.borderNeutral },
                ]}
              >
                <Ionicons name="construct-outline" size={18} color={amberFg} />
              </View>
              <View style={styles.flexOne}>
                <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>
                  REPUESTOS / INSUMOS (MECÁNICA RÁPIDA)
                </Text>
                <Text style={[styles.infoValue, { color: palette.text }]}>
                  {service.service_metadata.supplies_provider === 'client'
                    ? 'Cliente ya tiene el repuesto (Solo mano de obra)'
                    : 'Técnico debe llevar y cotizar el repuesto'}
                </Text>
                {service.service_metadata.supplies_notes ? (
                  <Text style={[styles.infoSub, { color: palette.textSecondary }]}>
                    Ref: {service.service_metadata.supplies_notes}
                  </Text>
                ) : null}
              </View>
            </NeuFlatReadout>
          )}
        </View>

        {(obs.primary || clientPhoto) && (
          <View style={styles.obsWrap}>
            {obs.primary && (
              <NeuFlatReadout style={styles.obsCard}>
                <View style={styles.obsHeader}>
                  <StatusLed tone="amber" />
                  <Text style={[styles.obsTitle, { color: palette.textSecondary }]}>
                    OBSERVACIONES DEL CLIENTE
                  </Text>
                </View>
                <Text style={[styles.obsBody, { color: palette.text }]}>{obs.primary}</Text>
                {obs.notes ? (
                  <Text style={[styles.obsNote, { color: palette.textSecondary }]}>
                    Nota adicional: {obs.notes}
                  </Text>
                ) : null}
              </NeuFlatReadout>
            )}
            {clientPhoto && (
              <NeuFlatReadout style={styles.clientPhotoCard}>
                <View style={styles.obsHeader}>
                  <Ionicons name="camera-outline" size={15} color={accentFg} />
                  <Text style={[styles.obsTitle, { color: palette.textSecondary }]}>
                    FOTO ENVIADA POR EL CLIENTE (TOCA PARA AMPLIAR)
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Ampliar fotografía enviada por el cliente"
                  style={[styles.clientPhotoTouchable, { backgroundColor: palette.sunken }]}
                  onPress={() => setZoomPhotoUrl(clientPhoto)}
                >
                  <Image
                    source={{ uri: clientPhoto }}
                    style={styles.clientPhotoImage}
                    resizeMode="cover"
                  />
                </Pressable>
              </NeuFlatReadout>
            )}
          </View>
        )}

        {isTracking && (
          <NeuFlatReadout style={styles.trackingBanner}>
            <StatusLed tone="violet" />
            <Text style={[styles.trackingText, { color: palette.text }]}>
              GPS activo — enviando ubicación al cliente
            </Text>
          </NeuFlatReadout>
        )}

        {client && (
          <NeuFlatReadout style={styles.clientCard}>
            <Text style={[styles.clientLabel, { color: palette.textSecondary }]}>CLIENTE</Text>
            <View style={styles.clientRow}>
              {client.avatar_url ? (
                <Image
                  source={{
                    uri: client.avatar_url.startsWith('http')
                      ? client.avatar_url
                      : `${staticUrl}${client.avatar_url}`,
                  }}
                  style={styles.clientAvatar}
                />
              ) : (
                <View
                  style={[
                    styles.clientAvatar,
                    {
                      backgroundColor: palette.bg,
                      borderWidth: 1,
                      borderColor: palette.borderNeutral,
                    },
                  ]}
                >
                  <Text style={[styles.clientInitial, { color: palette.text }]}>
                    {client.full_name?.[0]?.toUpperCase() || 'C'}
                  </Text>
                </View>
              )}
              <View style={styles.flexOne}>
                <Text style={[styles.clientName, { color: palette.text }]}>{client.full_name}</Text>
                {client.phone ? (
                  <Text style={[styles.clientPhone, { color: palette.textSecondary }]}>
                    {client.phone}
                  </Text>
                ) : null}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Abrir chat con cliente"
                style={({ pressed }) => [
                  raisedSmSurface,
                  pressed && insetSurface,
                  styles.phoneBtn,
                ]}
                onPress={() => router.push(`/(tech)/chat/${id}` as Href)}
              >
                <Ionicons name="chatbubbles-outline" size={18} color={accentFg} />
              </Pressable>
              {client.phone && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Llamar al cliente ${client.full_name || ''}`}
                  style={({ pressed }) => [
                    raisedSmSurface,
                    pressed && insetSurface,
                    styles.phoneBtn,
                  ]}
                  onPress={() => Linking.openURL(`tel:${client.phone}`).catch(() => {})}
                >
                  <Ionicons name="call-outline" size={18} color={accentFg} />
                </Pressable>
              )}
            </View>
          </NeuFlatReadout>
        )}

        {/* Inspection buttons for arrived status */}
        {service?.status === 'arrived' && requiresInspection && !hasInspection && (
          <View style={styles.actionSpacing}>
            <NeuButton
              label="INSPECCIÓN PREVIA VEHÍCULO →"
              icon="clipboard-outline"
              ledTone="violet"
              onPress={() => setInspectionVisible(true)}
            />
          </View>
        )}

        {service?.status === 'arrived' &&
          requiresInspection &&
          hasInspection &&
          !isInspectionConfirmed && (
            <View style={styles.actionSpacing}>
              <NeuButton
                label="ESPERANDO CONFIRMACIÓN CLIENTE →"
                icon="time-outline"
                tone="surface"
                ledTone="amber"
                onPress={() => setInspectionVisible(true)}
              />
            </View>
          )}

        {action &&
          (service?.status !== 'arrived' || !requiresInspection || isInspectionConfirmed) && (
            <View style={styles.actionSpacing}>
              <NeuButton
                label={action.label}
                icon={action.icon}
                ledTone={action.ledTone}
                loading={isUpdating}
                onPress={handleStatusChange}
              />
            </View>
          )}

        {service?.status === 'pending' && (
          <View style={styles.pendingActions}>
            <NeuButton
              label="ACEPTAR SERVICIO →"
              icon="checkmark-circle-outline"
              ledTone="violet"
              loading={isAccepting}
              onPress={handleAcceptFromDetail}
            />
            <NeuButton
              label="COTIZAR SERVICIO →"
              icon="pricetags-outline"
              tone="surface"
              ledTone="amber"
              onPress={() => router.push(`/(tech)/quotation/${id}/new` as Href)}
            />
          </View>
        )}

        {service?.status &&
          ['completed', 'confirmed'].includes(service.status) &&
          (() => {
            const totalAmount = Number(service.estimated_price || service.final_price || 0);
            const commissionAmount = Number(
              service.commission_amount || Math.round(totalAmount * 0.1)
            );
            const netEarnings = Math.max(0, totalAmount - commissionAmount);
            const hasActiveWarranty =
              service.warranty_status === 'active' || (service.warranty_days_left ?? 30) > 0;
            const hasExpiredWarranty =
              service.warranty_status === 'expired' || service.warranty_days_left === 0;

            return (
              <View style={styles.completedContainer}>
                <NeuFlatReadout style={styles.completedBanner}>
                  <Ionicons name="checkmark-done-circle-outline" size={34} color={accentFg} />
                  <Text style={[styles.completedHeading, { color: palette.text }]}>
                    Servicio completado
                  </Text>
                  {!paymentRegistered ? (
                    <View style={styles.fullWidthBtn}>
                      <NeuButton
                        label="REGISTRAR COBRO →"
                        icon="cash-outline"
                        ledTone="amber"
                        loading={isRegisteringPayment}
                        onPress={() => {
                          const fallbackAmount = service.estimated_price || service.final_price || '';
                          setCashAmountInput(fallbackAmount ? String(fallbackAmount) : '');
                          setCashModalVisible(true);
                        }}
                      />
                    </View>
                  ) : (
                    <View style={styles.paymentDoneRow}>
                      <StatusLed tone="violet" />
                      <Text style={[styles.paymentDoneText, { color: accentFg }]}>
                        Pago registrado
                      </Text>
                    </View>
                  )}
                </NeuFlatReadout>

                {/* Warranty Banner */}
                {hasActiveWarranty ? (
                  <NeuFlatReadout style={styles.warrantyBox}>
                    <StatusLed tone="violet" />
                    <Ionicons name="shield-checkmark-outline" size={20} color={accentFg} />
                    <View style={styles.flexOne}>
                      <Text style={[styles.warrantyTitle, { color: palette.text }]}>
                        Garantía de Servicio Activa
                      </Text>
                      <Text style={[styles.warrantySub, styles.monoText, { color: palette.textSecondary }]}>
                        Respaldado durante 30 días ({service.warranty_days_left ?? 30} días
                        restantes)
                      </Text>
                    </View>
                  </NeuFlatReadout>
                ) : hasExpiredWarranty ? (
                  <NeuFlatReadout style={styles.warrantyBox}>
                    <StatusLed tone="neutral" />
                    <Ionicons name="shield-outline" size={20} color={palette.textSecondary} />
                    <View style={styles.flexOne}>
                      <Text style={[styles.warrantyTitle, { color: palette.textSecondary }]}>
                        Garantía de 30 días Finalizada
                      </Text>
                      <Text style={[styles.warrantySub, { color: palette.textSecondary }]}>
                        El tiempo de cobertura post-servicio ha concluido
                      </Text>
                    </View>
                  </NeuFlatReadout>
                ) : null}

                {/* Financial Settlement Breakdown (10% Commission) */}
                {totalAmount > 0 && (
                  <NeuFlatReadout style={styles.financialCard}>
                    <Text style={[styles.financialTitle, { color: palette.textSecondary }]}>
                      LIQUIDACIÓN DEL SERVICIO
                    </Text>
                    <View style={styles.financialRow}>
                      <Text style={[styles.financialLabel, { color: palette.textSecondary }]}>
                        Valor total del servicio:
                      </Text>
                      <Text style={[styles.financialValue, { color: palette.text }]}>
                        ${Math.round(totalAmount).toLocaleString('es-CO')} COP
                      </Text>
                    </View>
                    <View style={styles.financialRow}>
                      <Text style={[styles.financialLabel, { color: palette.textSecondary }]}>
                        Comisión ORVA (10%):
                      </Text>
                      <Text style={[styles.financialValue, { color: palette.textSecondary }]}>
                        -${Math.round(commissionAmount).toLocaleString('es-CO')} COP
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.financialRow,
                        styles.financialTotalRow,
                        { borderTopColor: palette.borderNeutral },
                      ]}
                    >
                      <Text style={[styles.financialTotalLabel, { color: accentFg }]}>
                        Tu ganancia neta (90%):
                      </Text>
                      <Text style={[styles.financialTotalValue, { color: palette.text }]}>
                        ${Math.round(netEarnings).toLocaleString('es-CO')} COP
                      </Text>
                    </View>
                  </NeuFlatReadout>
                )}

                {/* DIAN Electronic Invoices */}
                {(service.tech_pdf_url || service.pdf_url) && (
                  <NeuFlatReadout style={styles.invoicesCard}>
                    <Text style={[styles.invoicesTitle, { color: palette.textSecondary }]}>
                      FACTURACIÓN ELECTRÓNICA DIAN
                    </Text>
                    {service.tech_pdf_url && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Descargar factura de comisión ORVA"
                        style={({ pressed }) => [
                          raisedSmSurface,
                          pressed && insetSurface,
                          styles.invoiceActionBtn,
                        ]}
                        onPress={() => safeOpenHttpsUrl(service.tech_pdf_url!)}
                      >
                        <Ionicons name="receipt-outline" size={18} color={accentFg} />
                        <View style={styles.flexOne}>
                          <Text style={[styles.invoiceActionText, { color: palette.text }]}>
                            Factura de Comisión ORVA
                          </Text>
                          <Text
                            style={[
                              styles.invoiceActionSub,
                              styles.monoText,
                              { color: palette.textSecondary },
                            ]}
                          >
                            {service.tech_invoice_number
                              ? `N° ${service.tech_invoice_number} · `
                              : ''}
                            Descargar PDF DIAN
                          </Text>
                        </View>
                        <Ionicons name="download-outline" size={18} color={accentFg} />
                      </Pressable>
                    )}
                    {service.pdf_url && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Descargar factura de servicio del cliente"
                        style={({ pressed }) => [
                          raisedSmSurface,
                          pressed && insetSurface,
                          styles.invoiceActionBtn,
                        ]}
                        onPress={() => safeOpenHttpsUrl(service.pdf_url!)}
                      >
                        <Ionicons name="document-text-outline" size={18} color={accentFg} />
                        <View style={styles.flexOne}>
                          <Text style={[styles.invoiceActionText, { color: palette.text }]}>
                            Factura de Servicio del Cliente
                          </Text>
                          <Text
                            style={[
                              styles.invoiceActionSub,
                              styles.monoText,
                              { color: palette.textSecondary },
                            ]}
                          >
                            {service.invoice_number ? `N° ${service.invoice_number} · ` : ''}
                            Descargar PDF DIAN
                          </Text>
                        </View>
                        <Ionicons name="download-outline" size={18} color={accentFg} />
                      </Pressable>
                    )}
                  </NeuFlatReadout>
                )}
              </View>
            );
          })()}

        {/* Secondary Actions */}
        {service?.status && !['completed', 'confirmed', 'cancelled'].includes(service.status) && (
          <View style={styles.secondaryActionsContainer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reportar incidente del servicio"
              style={({ pressed }) => [
                raisedSmSurface,
                pressed && insetSurface,
                styles.secondaryBtn,
              ]}
              onPress={() => setIncidentModalVisible(true)}
            >
              <Ionicons name="warning-outline" size={18} color={amberFg} />
              <Text style={[styles.secondaryBtnText, { color: palette.text }]}>
                Reportar Incidente
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Solicitar ajuste de monto"
              style={({ pressed }) => [
                raisedSmSurface,
                pressed && insetSurface,
                styles.secondaryBtn,
              ]}
              onPress={() => setAdjustmentModalVisible(true)}
            >
              <Ionicons name="pricetag-outline" size={18} color={accentFg} />
              <Text style={[styles.secondaryBtnText, { color: palette.text }]}>
                Ajuste de Monto
              </Text>
            </Pressable>
          </View>
        )}

        {/* Support Button */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Contactar soporte operativo por WhatsApp"
          style={({ pressed }) => [
            raisedSmSurface,
            pressed && insetSurface,
            styles.supportBtn,
          ]}
          onPress={() =>
            Linking.openURL(
              'https://wa.me/573052156601?text=' +
                encodeURIComponent('Hola, soy técnico y necesito ayuda con el servicio #' + id)
            ).catch(() => {})
          }
        >
          <Ionicons name="logo-whatsapp" size={20} color={accentFg} />
          <View style={styles.flexOne}>
            <Text style={[styles.supportBtnTitle, { color: palette.text }]}>
              ¿Necesitas ayuda?
            </Text>
            <Text style={[styles.supportBtnSub, { color: palette.textSecondary }]}>
              Contacta soporte por WhatsApp
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={palette.textSecondary} />
        </Pressable>
      </ScrollView>

      {/* Incident Modal */}
      <Modal
        visible={incidentModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIncidentModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: palette.bgOverlay }]}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={[
              styles.modalContent,
              { backgroundColor: palette.surface, borderColor: palette.borderNeutral },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>Reportar Incidente</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar modal de incidente"
                style={({ pressed }) => [
                  raisedSmSurface,
                  pressed && insetSurface,
                  styles.modalCloseBtn,
                ]}
                onPress={() => setIncidentModalVisible(false)}
              >
                <Ionicons name="close" size={20} color={palette.text} />
              </Pressable>
            </View>
            <View
              style={styles.incidentTypes}
              accessibilityRole="radiogroup"
              accessibilityLabel="Tipo de incidente"
            >
              {[
                { id: 'client_absent', label: 'Cliente ausente' },
                { id: 'vehicle_mismatch', label: 'Vehículo diferente' },
                { id: 'device_incompatible', label: 'Incompatible' },
                { id: 'security_issue', label: 'Seguridad' },
                { id: 'other', label: 'Otro' },
              ].map((type) => {
                const active = incidentData.type === type.id;
                return (
                  <Pressable
                    key={type.id}
                    accessibilityRole="radio"
                    accessibilityLabel={type.label}
                    accessibilityState={{ selected: active }}
                    style={({ pressed }) => [
                      styles.typeBtn,
                      active ? insetSurface : raisedSmSurface,
                      pressed && insetSurface,
                      { borderColor: active ? accentFg : palette.borderNeutral },
                    ]}
                    onPress={() => setIncidentData({ ...incidentData, type: type.id })}
                  >
                    <StatusLed tone={active ? 'amber' : 'neutral'} />
                    <Text style={[styles.typeText, { color: palette.text }]}>{type.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <NeuWell style={styles.textAreaWell}>
              <TextInput
                style={[styles.textArea, { color: palette.text }]}
                placeholder="Describe el incidente (mínimo 10 caracteres)..."
                placeholderTextColor={palette.textSecondary}
                accessibilityLabel="Descripción del incidente"
                multiline
                value={incidentData.desc}
                onChangeText={(text) => setIncidentData({ ...incidentData, desc: text })}
              />
            </NeuWell>
            <View style={styles.modalBtnWrap}>
              <NeuButton
                label="REPORTAR INCIDENTE →"
                ledTone="amber"
                loading={isSubmittingIncident}
                onPress={handleReportIncident}
              />
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Adjustment Modal */}
      <Modal
        visible={adjustmentModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAdjustmentModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: palette.bgOverlay }]}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={[
              styles.modalContent,
              { backgroundColor: palette.surface, borderColor: palette.borderNeutral },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>Ajuste de Monto</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar modal de ajuste"
                style={({ pressed }) => [
                  raisedSmSurface,
                  pressed && insetSurface,
                  styles.modalCloseBtn,
                ]}
                onPress={() => setAdjustmentModalVisible(false)}
              >
                <Ionicons name="close" size={20} color={palette.text} />
              </Pressable>
            </View>
            <Text style={[styles.modalHint, { color: palette.textSecondary }]}>
              Solicita un pago extra por viáticos, materiales adicionales o tiempo extra.
            </Text>
            <NeuWell style={styles.inputWrap}>
              <Text style={[styles.currencySymbol, { color: accentFg }]}>$</Text>
              <TextInput
                style={[styles.amountInput, { color: palette.text }]}
                placeholder="Monto adicional"
                placeholderTextColor={palette.textSecondary}
                accessibilityLabel="Monto adicional en pesos"
                keyboardType="numeric"
                value={adjustmentData.amount}
                onChangeText={(text) => setAdjustmentData({ ...adjustmentData, amount: text })}
              />
            </NeuWell>
            <NeuWell style={[styles.textAreaWell, styles.adjustmentAreaMargin]}>
              <TextInput
                style={[styles.textArea, styles.adjustmentTextArea, { color: palette.text }]}
                placeholder="Razón del ajuste..."
                placeholderTextColor={palette.textSecondary}
                accessibilityLabel="Razón del ajuste"
                multiline
                value={adjustmentData.desc}
                onChangeText={(text) => setAdjustmentData({ ...adjustmentData, desc: text })}
              />
            </NeuWell>
            <View style={styles.modalBtnWrap}>
              <NeuButton
                label="SOLICITAR AJUSTE →"
                ledTone="violet"
                loading={isSubmittingAdjustment}
                onPress={handlePriceAdjustment}
              />
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Cash Collection Modal (cross-platform) */}
      <Modal
        visible={cashModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCashModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: palette.bgOverlay }]}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={[
              styles.modalContent,
              { backgroundColor: palette.surface, borderColor: palette.borderNeutral },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>Registrar Cobro</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar modal de cobro"
                style={({ pressed }) => [
                  raisedSmSurface,
                  pressed && insetSurface,
                  styles.modalCloseBtn,
                ]}
                onPress={() => setCashModalVisible(false)}
              >
                <Ionicons name="close" size={20} color={palette.text} />
              </Pressable>
            </View>
            <Text style={[styles.modalHint, { color: palette.textSecondary }]}>
              Ingresa el monto exacto recibido en efectivo (COP) para cerrar la liquidación.
            </Text>
            <NeuWell style={styles.inputWrap}>
              <Text style={[styles.currencySymbol, { color: accentFg }]}>$</Text>
              <TextInput
                style={[styles.amountInput, { color: palette.text }]}
                placeholder="Monto recibido en COP"
                placeholderTextColor={palette.textSecondary}
                accessibilityLabel="Monto recibido en pesos colombianos"
                keyboardType="numeric"
                value={cashAmountInput}
                onChangeText={(text) => setCashAmountInput(text.replace(/[^0-9]/g, ''))}
              />
            </NeuWell>
            <View style={styles.modalBtnWrap}>
              <NeuButton
                label="CONFIRMAR COBRO →"
                ledTone="amber"
                loading={isRegisteringPayment}
                onPress={async () => {
                  setCashModalVisible(false);
                  await registerCashPayment(cashAmountInput);
                }}
              />
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Vehicle Inspection Sheet */}
      <VehicleInspectionSheet
        visible={inspectionVisible}
        onClose={() => setInspectionVisible(false)}
        serviceId={id ?? ''}
        vehicleModel={service?.vehicle_model || undefined}
        vehiclePlate={service?.vehicle_plate || undefined}
        existingInspection={service?.service_metadata?.vehicle_inspection}
        onInspectionConfirmed={() => {
          loadService();
        }}
        onSuccess={() => {
          loadService();
        }}
      />

      <Modal
        visible={!!zoomPhotoUrl}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomPhotoUrl(null)}
      >
        <View style={[styles.zoomBackdrop, { backgroundColor: palette.bgOverlay }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar vista ampliada"
            style={({ pressed }) => [
              styles.zoomCloseBtn,
              raisedSmSurface,
              pressed && insetSurface,
            ]}
            onPress={() => setZoomPhotoUrl(null)}
          >
            <Ionicons name="close" size={22} color={palette.text} />
          </Pressable>
          {zoomPhotoUrl && (
            <Image
              source={{ uri: zoomPhotoUrl }}
              style={styles.zoomFullImage}
              resizeMode="contain"
            />
          )}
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
  flexOne: {
    flex: 1,
  },
  monoText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
  },
  map: {
    width: SCREEN_WIDTH,
    height: 300,
  },
  backBtn: {
    position: 'absolute',
    left: SPACING.md,
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  navBtn: {
    position: 'absolute',
    right: SPACING.md,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    zIndex: 10,
  },
  navBtnText: {
    fontSize: 13,
    fontWeight: FONTS.weights.bold,
  },
  etaOverlay: {
    position: 'absolute',
    left: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    zIndex: 10,
  },
  etaText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 13,
    fontWeight: FONTS.weights.bold,
  },
  etaDivider: {
    fontSize: 13,
  },
  etaDistance: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: FONTS.sizes.xs,
  },
  sheet: {
    flex: 1,
    borderTopWidth: 1,
    borderTopLeftRadius: RADIUS.md,
    borderTopRightRadius: RADIUS.md,
    marginTop: -SPACING.lg,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
  },
  sheetContent: {
    paddingBottom: DOCK_CLEARANCE,
  },
  serviceTitle: {
    fontSize: 21,
    fontWeight: '800',
    marginBottom: SPACING.md,
  },
  infoGrid: {
    gap: 10,
    marginBottom: SPACING.md,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  infoIconBox: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: FONTS.weights.bold,
    letterSpacing: 0.9,
    marginBottom: 2,
  },
  infoValue: {
    fontSize: FONTS.sizes.sm,
    fontWeight: FONTS.weights.bold,
  },
  infoSub: {
    fontSize: FONTS.sizes.xs,
    marginTop: 2,
  },
  obsWrap: {
    gap: 12,
    marginBottom: SPACING.md,
  },
  obsCard: {
    padding: 14,
    gap: 6,
  },
  obsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  obsTitle: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  obsBody: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  obsNote: {
    fontSize: 12,
    marginTop: 2,
  },
  clientPhotoCard: {
    padding: 14,
    gap: 10,
  },
  clientPhotoTouchable: {
    borderRadius: RADIUS.control,
    overflow: 'hidden',
    height: 170,
  },
  clientPhotoImage: {
    width: '100%',
    height: '100%',
  },
  trackingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  trackingText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: FONTS.sizes.xs,
    fontWeight: FONTS.weights.semibold,
    flex: 1,
  },
  clientCard: {
    padding: 16,
    marginBottom: SPACING.md,
  },
  clientLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: FONTS.weights.bold,
    letterSpacing: 1,
    marginBottom: 10,
  },
  clientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  clientAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  clientInitial: {
    fontSize: FONTS.sizes.md,
    fontWeight: '800',
  },
  clientName: {
    fontSize: FONTS.sizes.md,
    fontWeight: FONTS.weights.bold,
  },
  clientPhone: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: FONTS.sizes.xs,
    marginTop: 2,
  },
  phoneBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionSpacing: {
    marginTop: SPACING.xs,
    marginBottom: SPACING.sm,
  },
  pendingActions: {
    gap: 10,
    marginTop: SPACING.xs,
  },
  completedContainer: {
    marginTop: SPACING.sm,
    gap: 12,
  },
  completedBanner: {
    alignItems: 'center',
    padding: SPACING.lg,
    gap: 8,
  },
  completedHeading: {
    fontSize: 18,
    fontWeight: '800',
  },
  fullWidthBtn: {
    marginTop: 8,
    width: '100%',
  },
  paymentDoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  paymentDoneText: {
    fontSize: 14,
    fontWeight: '700',
  },
  warrantyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
  },
  warrantyTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  warrantySub: {
    fontSize: 12,
    marginTop: 2,
  },
  financialCard: {
    padding: 16,
    gap: 10,
  },
  financialTitle: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  financialRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  financialLabel: {
    fontSize: 13,
  },
  financialValue: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 13,
    fontWeight: '700',
  },
  financialTotalRow: {
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 4,
  },
  financialTotalLabel: {
    fontSize: 15,
    fontWeight: '800',
  },
  financialTotalValue: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 16,
    fontWeight: '800',
  },
  invoicesCard: {
    padding: 16,
    gap: 12,
  },
  invoicesTitle: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  invoiceActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 54,
    borderRadius: RADIUS.control,
    padding: 12,
  },
  invoiceActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  invoiceActionSub: {
    fontSize: 11,
    marginTop: 2,
  },
  secondaryActionsContainer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: SPACING.md,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: RADIUS.control,
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  supportBtn: {
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: RADIUS.md,
    padding: 14,
  },
  supportBtnTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  supportBtnSub: {
    fontSize: FONTS.sizes.xs,
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopWidth: 1,
    borderTopLeftRadius: RADIUS.md,
    borderTopRightRadius: RADIUS.md,
    padding: SPACING.lg,
    paddingBottom: Platform.OS === 'ios' ? 40 : SPACING.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  modalTitle: {
    fontSize: FONTS.sizes.xl,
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
  modalHint: {
    fontSize: 13,
    marginBottom: 14,
  },
  incidentTypes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  typeBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  typeText: {
    fontSize: 13,
    fontWeight: FONTS.weights.bold,
  },
  textAreaWell: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  textArea: {
    fontSize: FONTS.sizes.sm,
    minHeight: 96,
    textAlignVertical: 'top',
  },
  adjustmentAreaMargin: {
    marginTop: 12,
  },
  adjustmentTextArea: {
    minHeight: 80,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    minHeight: 48,
  },
  currencySymbol: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: FONTS.sizes.xl,
    fontWeight: FONTS.weights.bold,
    marginRight: SPACING.sm,
  },
  amountInput: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    flex: 1,
    minHeight: 44,
    fontSize: FONTS.sizes.xl,
    paddingVertical: 10,
  },
  modalBtnWrap: {
    marginTop: 18,
  },
  zoomBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  zoomCloseBtn: {
    position: 'absolute',
    top: 52,
    right: 20,
    zIndex: 10,
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  zoomFullImage: {
    width: '100%',
    height: '75%',
  },
});
