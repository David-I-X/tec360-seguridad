import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Location from 'expo-location';
import { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ServicePinMarker, TecMapView, type TecMapViewRef } from '@/components/map';
import { NeuButton, StatusLed } from '@/components/neu';
import {
  COLORS,
  MONO_FONT,
  NEU,
  RADIUS,
  SPACING,
  TABULAR_NUMS,
} from '@/constants/theme';
import { fetchWithAuth } from '@/lib/api';
import { useAppTheme } from '@/lib/theme-context';

type IconName = keyof typeof Ionicons.glyphMap;
type FormMode = 'normal' | 'mechanics' | 'recovery';
type RecoveryTimeFrame = 'recent' | 'earlier' | 'yesterday' | 'other';

interface ServiceOption {
  key: string;
  label: string;
  icon: IconName;
  sub?: string;
}

interface VehiclePhotoPart {
  uri: string;
  name: string;
  type: string;
}

interface ApiErrorBody {
  details?: string[];
  detail?: string | { msg?: string }[];
  error?: string;
}

const SERVICE_TYPES: readonly ServiceOption[] = [
  { key: 'gps_installation', label: 'Instalación GPS', icon: 'radio-outline' },
  { key: 'camera_installation', label: 'Instalación Dashcam', icon: 'videocam-outline' },
  { key: 'alarm_installation', label: 'Instalación Alarma', icon: 'notifications-outline' },
  { key: 'gps_maintenance', label: 'Mantenimiento GPS', icon: 'compass-outline' },
  { key: 'camera_maintenance', label: 'Mantenimiento Dashcam', icon: 'camera-outline' },
  { key: 'alarm_maintenance', label: 'Mantenimiento Alarma', icon: 'shield-outline' },
  { key: 'other', label: 'Otro', icon: 'construct-outline' },
];

const MECHANICS_SERVICE_TYPES: readonly ServiceOption[] = [
  { key: 'oil_change', label: 'Cambio de Aceite', icon: 'water-outline', sub: '< 45 min' },
  { key: 'tire_change', label: 'Cambio de Llantas', icon: 'disc-outline', sub: '< 30 min' },
  {
    key: 'battery_service',
    label: 'Batería / Corriente',
    icon: 'battery-charging-outline',
    sub: '< 30 min',
  },
  { key: 'brake_service', label: 'Pastillas de Freno', icon: 'hand-left-outline', sub: '< 1 hora' },
  { key: 'chain_kit_service', label: 'Kit de Arrastre', icon: 'link-outline', sub: '< 45 min' },
  { key: 'spark_bulbs_wipers', label: 'Vehículo no enciende', icon: 'flash-outline', sub: '< 30 min' },
];

const ALL_SERVICE_TYPES: readonly ServiceOption[] = [...SERVICE_TYPES, ...MECHANICS_SERVICE_TYPES];

const STEPS = ['Tipo', 'Vehículo', 'Ubicación', 'Horario'] as const;

const TIME_SLOTS = [
  { id: '08:00', label: '08:00 AM', period: 'Mañana', hours: 8, minutes: 0 },
  { id: '09:30', label: '09:30 AM', period: 'Mañana', hours: 9, minutes: 30 },
  { id: '11:00', label: '11:00 AM', period: 'Mañana', hours: 11, minutes: 0 },
  { id: '13:30', label: '01:30 PM', period: 'Tarde', hours: 13, minutes: 30 },
  { id: '15:00', label: '03:00 PM', period: 'Tarde', hours: 15, minutes: 0 },
  { id: '16:30', label: '04:30 PM', period: 'Tarde', hours: 16, minutes: 30 },
  { id: '18:00', label: '06:00 PM', period: 'Noche', hours: 18, minutes: 0 },
  { id: '19:30', label: '07:30 PM', period: 'Noche', hours: 19, minutes: 30 },
] as const;

const QUICK_PRICES = ['40000', '60000', '80000', '120000', '180000'] as const;

const formatCOP = (val: string | number) => {
  const num = typeof val === 'number' ? val : parseInt(String(val).replace(/\D/g, ''), 10) || 0;
  return num.toLocaleString('es-CO');
};

async function parseServiceError(res: Response, fallback: string): Promise<string> {
  try {
    const errData = (await res.json()) as ApiErrorBody;
    if (Array.isArray(errData.details)) {
      return errData.details.join('\n');
    }
    if (Array.isArray(errData.detail)) {
      return errData.detail.map((item) => item.msg || String(item)).join('\n');
    }
    if (typeof errData.detail === 'string') {
      return errData.detail;
    }
    if (errData.error) {
      return errData.error;
    }
  } catch {
    // Fallback to caller message
  }
  return fallback;
}

export default function NewServiceScreen() {
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const insets = useSafeAreaInsets();
  const { palette, polarity, isDark } = useAppTheme();

  const initialMode: FormMode =
    mode === 'mechanics' || mode === 'recovery' || mode === 'normal' ? mode : 'normal';

  const [step, setStep] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [stepError, setStepError] = useState('');
  const [formMode, setFormMode] = useState<FormMode>(initialMode);
  const [suppliesProvider, setSuppliesProvider] = useState<'client' | 'technician'>('client');
  const [suppliesNotes, setSuppliesNotes] = useState('');

  const mapRef = useRef<TecMapViewRef | null>(null);

  const [serviceType, setServiceType] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (mode === 'mechanics' || mode === 'recovery' || mode === 'normal') {
      setFormMode(mode);
      setServiceType('');
      setStepError('');
      setStep(0);
    }
  }, [mode]);
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Medellín');
  const [lat, setLat] = useState(6.2442);
  const [lng, setLng] = useState(-75.5636);
  const [vehicleType, setVehicleType] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [vehiclePhotoUri, setVehiclePhotoUri] = useState<string | null>(null);

  const todayKey = useMemo(() => {
    const today = new Date();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${today.getFullYear()}-${mm}-${dd}`;
  }, []);

  const [scheduleMode, setScheduleMode] = useState<'asap' | 'scheduled'>('asap');
  const [todayTimeType, setTodayTimeType] = useState<'asap' | 'choose_time'>('asap');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => {
    const today = new Date();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${today.getFullYear()}-${mm}-${dd}`;
  });
  const [selectedSlot, setSelectedSlot] = useState<string>('09:30');
  const [isCustomTime, setIsCustomTime] = useState(false);
  const [customHour, setCustomHour] = useState('09');
  const [customMinute, setCustomMinute] = useState('00');
  const [customPeriod, setCustomPeriod] = useState<'AM' | 'PM'>('AM');
  const [estimatedPrice, setEstimatedPrice] = useState<string>('60000');
  const [clientNotes, setClientNotes] = useState('');

  const [recVehicleType, setRecVehicleType] = useState('');
  const [recVehicleModel, setRecVehicleModel] = useState('');
  const [recVehiclePlate, setRecVehiclePlate] = useState('');
  const [recVehicleColor, setRecVehicleColor] = useState('');
  const [recDistinctiveMarks, setRecDistinctiveMarks] = useState('');
  const [recTimeFrame, setRecTimeFrame] = useState<RecoveryTimeFrame>('recent');
  const [recStolenDate, setRecStolenDate] = useState('');
  const [recStolenTime, setRecStolenTime] = useState('');
  const [recHasGps, setRecHasGps] = useState<'yes' | 'no' | 'unknown'>('unknown');
  const [recGpsBrand, setRecGpsBrand] = useState('');
  const [recAddress, setRecAddress] = useState('');
  const [recPoliceReport, setRecPoliceReport] = useState('');
  const [recDescription, setRecDescription] = useState('');

  const accentBorder = isDark ? '#E2E8F0' : '#0B0B0D';
  const accentFg = formMode === 'normal' && !isDark ? palette.primary : palette.text;
  const isMechanics = formMode === 'mechanics';
  const activeModeColor = isMechanics ? COLORS.amber : COLORS.primary;
  const activeModeLed: 'amber' | 'violet' = isMechanics ? 'amber' : 'violet';
  const raisedCardStyle = polarity === 'light' ? NEU.raisedLight : NEU.raised;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;

  const getLocationAndGeocode = async (
    setAddrFn: (val: string) => void,
    setCityFn?: (val: string) => void
  ) => {
    setIsLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permiso de ubicación',
          'Por favor habilita el acceso a tu ubicación o escribe la dirección manualmente.'
        );
        setIsLocating(false);
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const currentLat = location.coords.latitude;
      const currentLng = location.coords.longitude;
      setLat(currentLat);
      setLng(currentLng);

      mapRef.current?.animateToRegion(
        {
          latitude: currentLat,
          longitude: currentLng,
          latitudeDelta: 0.008,
          longitudeDelta: 0.008,
        },
        500
      );

      let resolvedAddress = '';
      let resolvedCity = 'Medellín';

      try {
        const geocodeResult = await Location.reverseGeocodeAsync({
          latitude: currentLat,
          longitude: currentLng,
        });

        if (geocodeResult && geocodeResult.length > 0) {
          const addr = geocodeResult[0];
          resolvedCity = addr.city || addr.subregion || addr.region || 'Medellín';

          const streetPart = [addr.street, addr.streetNumber].filter(Boolean).join(' ');
          const zonePart = addr.district || addr.subregion || addr.name;

          const parts = [
            streetPart || zonePart,
            zonePart && zonePart !== streetPart ? zonePart : null,
            resolvedCity,
          ].filter(Boolean);

          if (parts.length > 0) {
            resolvedAddress = parts.join(', ');
          }
        }
      } catch (geocerr: unknown) {
        console.warn('Reverse geocoding error:', geocerr);
      }

      if (!resolvedAddress || resolvedAddress.trim().length < 5) {
        resolvedAddress = `Ubicación GPS (${currentLat.toFixed(4)}, ${currentLng.toFixed(4)}), ${resolvedCity}`;
      }

      setAddrFn(resolvedAddress);
      if (setCityFn) {
        setCityFn(resolvedCity);
      }
    } catch (e: unknown) {
      console.warn('GPS location error:', e);
      Alert.alert(
        'Aviso GPS',
        'No pudimos obtener la señal de GPS automáticamente. Puedes fijarla arrastrando el mapa o escribiendo tu dirección.'
      );
    } finally {
      setIsLocating(false);
    }
  };

  const pickVehiclePhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsEditing: true,
    });
    if (!result.canceled && result.assets[0]) {
      const compressed = await ImageManipulator.manipulateAsync(
        result.assets[0].uri,
        [{ resize: { width: 800 } }],
        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
      );
      setVehiclePhotoUri(compressed.uri);
    }
  };

  const takeVehiclePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso requerido', 'Necesitamos acceso a la cámara.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.8,
      allowsEditing: true,
    });
    if (!result.canceled && result.assets[0]) {
      const compressed = await ImageManipulator.manipulateAsync(
        result.assets[0].uri,
        [{ resize: { width: 800 } }],
        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
      );
      setVehiclePhotoUri(compressed.uri);
    }
  };

  const upcomingDays = useMemo(() => {
    const list = [];
    const now = new Date();
    const dayNames = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
    const monthNames = [
      'ENE',
      'FEB',
      'MAR',
      'ABR',
      'MAY',
      'JUN',
      'JUL',
      'AGO',
      'SEP',
      'OCT',
      'NOV',
      'DIC',
    ];

    for (let i = 0; i < 14; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() + i);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const dateKey = `${yyyy}-${mm}-${dd}`;

      let label = dayNames[d.getDay()];
      if (i === 0) label = 'HOY';
      else if (i === 1) label = 'MAÑ';

      list.push({
        dateKey,
        rawDate: d,
        label,
        dayNum: d.getDate(),
        month: monthNames[d.getMonth()],
        fullText: d.toLocaleDateString('es-CO', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        }),
      });
    }
    return list;
  }, []);

  const isSlotPast = (slot: (typeof TIME_SLOTS)[number]) => {
    const targetDateKey = scheduleMode === 'asap' ? todayKey : selectedDateKey;
    if (targetDateKey !== todayKey) return false;

    const today = new Date();
    const currentMinutes = today.getHours() * 60 + today.getMinutes();
    const slotMinutes = slot.hours * 60 + slot.minutes;
    return slotMinutes <= currentMinutes + 15;
  };

  const selectedDayObj = useMemo(
    () => upcomingDays.find((d) => d.dateKey === selectedDateKey) || upcomingDays[0],
    [upcomingDays, selectedDateKey]
  );

  const formattedSelectedTime = useMemo(() => {
    if (isCustomTime) {
      return `${customHour}:${customMinute} ${customPeriod}`;
    }
    const slot = TIME_SLOTS.find((s) => s.id === selectedSlot);
    return slot ? slot.label : '09:30 AM';
  }, [isCustomTime, customHour, customMinute, customPeriod, selectedSlot]);

  const formattedScheduledDateTime = useMemo(() => {
    if (scheduleMode === 'asap') {
      if (todayTimeType === 'asap') {
        return 'Hoy mismo (Lo antes posible)';
      }
      return `Hoy mismo · ${formattedSelectedTime}`;
    }
    return `${selectedDayObj?.label} ${selectedDayObj?.dayNum} ${selectedDayObj?.month} · ${formattedSelectedTime}`;
  }, [scheduleMode, todayTimeType, formattedSelectedTime, selectedDayObj]);

  const handleNextStep = () => {
    setStepError('');
    if (step === 0) {
      if (!serviceType) {
        const msg = 'Por favor selecciona qué servicio necesitas.';
        setStepError(msg);
        Alert.alert('Tipo de servicio', msg);
        return;
      }
      setStep(1);
      return;
    }
    if (step === 1) {
      if (!vehicleType) {
        const msg = 'Por favor selecciona el tipo de vehículo.';
        setStepError(msg);
        Alert.alert('Vehículo requerido', msg);
        return;
      }
      if (vehicleModel.trim().length < 2) {
        const msg = 'Por favor ingresa el modelo del vehículo (mín. 2 caracteres).';
        setStepError(msg);
        Alert.alert('Modelo requerido', msg);
        return;
      }
      if (vehiclePlate.trim().length < 5) {
        const msg = 'Por favor ingresa una placa válida (mín. 5 caracteres).';
        setStepError(msg);
        Alert.alert('Placa requerida', msg);
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      if (address.trim().length < 5) {
        const msg = 'Por favor ingresa o confirma una dirección válida (mín. 5 caracteres).';
        setStepError(msg);
        Alert.alert('Dirección requerida', msg);
        return;
      }
      if (city.trim().length < 2) {
        const msg = 'Por favor ingresa la ciudad del servicio.';
        setStepError(msg);
        Alert.alert('Ciudad requerida', msg);
        return;
      }
      setStep(3);
      return;
    }
    if (step === 3) {
      handleSubmit();
    }
  };

  const handleSubmit = async () => {
    setStepError('');
    const trimmedAddress = address.trim();
    const targetCity = city.trim();
    const trimmedModel = vehicleModel.trim();
    const trimmedPlate = vehiclePlate.trim();

    if (!serviceType) {
      const msg = 'Por favor selecciona qué servicio necesitas.';
      setStepError(msg);
      Alert.alert('Tipo de servicio', msg);
      return;
    }
    if (!vehicleType) {
      const msg = 'Por favor selecciona el tipo de vehículo.';
      setStepError(msg);
      Alert.alert('Vehículo requerido', msg);
      return;
    }
    if (trimmedModel.length < 2) {
      const msg = 'Por favor ingresa el modelo del vehículo (mín. 2 caracteres).';
      setStepError(msg);
      Alert.alert('Modelo requerido', msg);
      return;
    }
    if (trimmedPlate.length < 5) {
      const msg = 'Por favor ingresa una placa válida (mín. 5 caracteres).';
      setStepError(msg);
      Alert.alert('Placa requerida', msg);
      return;
    }
    if (trimmedAddress.length < 5) {
      const msg = 'Por favor ingresa o confirma una dirección válida (mín. 5 caracteres).';
      setStepError(msg);
      Alert.alert('Dirección requerida', msg);
      return;
    }
    if (targetCity.length < 2) {
      const msg = 'Por favor ingresa la ciudad del servicio.';
      setStepError(msg);
      Alert.alert('Ciudad requerida', msg);
      return;
    }

    const finalAddress =
      trimmedAddress.length < 10 ? `${trimmedAddress}, ${targetCity}` : trimmedAddress;

    const selectedService = ALL_SERVICE_TYPES.find((t) => t.key === serviceType);
    const serviceLabel =
      selectedService?.key === 'other'
        ? 'Servicio General'
        : selectedService?.label || 'Servicio Técnico';

    const numericPrice = parseInt(estimatedPrice.replace(/\D/g, ''), 10) || 0;
    if (numericPrice < 30000) {
      const msg = 'Por favor ingresa un precio ofrecido de al menos $30.000 COP.';
      setStepError(msg);
      Alert.alert('Precio requerido', msg);
      return;
    }

    if (scheduleMode === 'asap' && todayTimeType === 'choose_time' && !isCustomTime) {
      const chosenSlot = TIME_SLOTS.find((s) => s.id === selectedSlot);
      if (!chosenSlot || isSlotPast(chosenSlot)) {
        const msg = 'La franja horaria seleccionada ya pasó. Elige una franja disponible o una hora exacta.';
        setStepError(msg);
        Alert.alert('Horario no disponible', msg);
        return;
      }
    }

    let targetDate: Date;
    let targetHours: number;
    let targetMinutes: number;

    if (scheduleMode === 'asap' && todayTimeType === 'asap') {
      targetDate = new Date();
      targetDate.setMinutes(targetDate.getMinutes() + 45);
      targetHours = targetDate.getHours();
      targetMinutes = targetDate.getMinutes();
    } else {
      const dateKeyToUse = scheduleMode === 'asap' ? todayKey : selectedDateKey;
      const [y, m, d] = dateKeyToUse.split('-').map(Number);
      targetDate = new Date(y, m - 1, d);

      if (isCustomTime) {
        let h = parseInt(customHour, 10);
        if (customPeriod === 'PM' && h < 12) h += 12;
        if (customPeriod === 'AM' && h === 12) h = 0;
        targetHours = h;
        targetMinutes = parseInt(customMinute, 10);
      } else {
        const slot = TIME_SLOTS.find((s) => s.id === selectedSlot) || TIME_SLOTS[0];
        targetHours = slot.hours;
        targetMinutes = slot.minutes;
      }
    }

    const pad = (n: number) => n.toString().padStart(2, '0');
    const localISO = `${targetDate.getFullYear()}-${pad(targetDate.getMonth() + 1)}-${pad(targetDate.getDate())}T${pad(targetHours)}:${pad(targetMinutes)}:00`;

    const formattedDateForTitle = `${pad(targetDate.getDate())}/${pad(targetDate.getMonth() + 1)}/${targetDate.getFullYear()}`;
    const finalTitle = `${serviceLabel} - ${trimmedModel} - ${formattedDateForTitle}`;

    setIsLoading(true);
    try {
      const res = await fetchWithAuth('/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_type: serviceType,
          title: finalTitle,
          description: description || undefined,
          service_address: finalAddress,
          service_city: targetCity,
          service_lat: Number(lat) || 6.2442,
          service_lon: Number(lng) || -75.5636,
          scheduled_date: localISO,
          estimated_price: numericPrice,
          client_notes: clientNotes ? clientNotes.trim() : description || undefined,
          vehicle_type: vehicleType,
          vehicle_model: trimmedModel,
          vehicle_plate: trimmedPlate,
          service_metadata: {
            service_category: formMode === 'mechanics' ? 'quick_mechanics' : 'installations',
            supplies_provider: suppliesProvider,
            supplies_notes: suppliesNotes.trim() || null,
          },
        }),
      });

      if (!res.ok) {
        throw new Error(await parseServiceError(res, 'Error al crear servicio'));
      }
      const data = await res.json();
      const serviceId = data.id || data.service?.id;

      if (vehiclePhotoUri && serviceId) {
        try {
          const formData = new FormData();
          const photoPart: VehiclePhotoPart = {
            uri: vehiclePhotoUri,
            name: 'vehicle.jpg',
            type: 'image/jpeg',
          };
          formData.append('file', photoPart as unknown as Blob);
          formData.append('service_id', String(serviceId));

          await fetchWithAuth('/uploads/vehicle-photo', {
            method: 'POST',
            body: formData,
          });
        } catch (photoErr: unknown) {
          console.warn('Vehicle photo upload failed:', photoErr);
        }
      }

      Alert.alert(
        'Servicio programado',
        'Tu solicitud fue guardada y asignada a los técnicos disponibles.',
        [
          {
            text: 'Ver servicio',
            onPress: () => router.replace(`/(client)/service/${serviceId}` as Href),
          },
        ]
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo crear el servicio';
      Alert.alert('Error', msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRecoverySubmit = async () => {
    setStepError('');
    if (!recVehicleType || recVehicleModel.trim().length < 2 || recVehiclePlate.trim().length < 5) {
      const msg = 'Completa tipo de vehículo, modelo (mín. 2 caracteres) y placa válida (mín. 5 caracteres).';
      setStepError(msg);
      Alert.alert('Campos requeridos', msg);
      return;
    }
    if (recHasGps !== 'yes' && recAddress.trim().length < 5) {
      const msg = 'Ingresa la última ubicación vista (mín. 5 caracteres).';
      setStepError(msg);
      Alert.alert('Ubicación requerida', msg);
      return;
    }
    if (recTimeFrame === 'other' && recStolenDate.trim().length < 4) {
      const msg = 'Ingresa la fecha aproximada del suceso.';
      setStepError(msg);
      Alert.alert('Fecha requerida', msg);
      return;
    }

    const trimmedRecAddress = recAddress.trim();
    const finalAddress =
      recHasGps === 'yes' && !trimmedRecAddress
        ? 'Seguimiento por GPS activo, Medellín'
        : trimmedRecAddress.length < 10
          ? `${trimmedRecAddress}, Medellín`
          : trimmedRecAddress;

    let stolenDatetime = 'Hace menos de 1 hora';
    if (recTimeFrame === 'earlier') stolenDatetime = 'Hoy más temprano';
    else if (recTimeFrame === 'yesterday') stolenDatetime = 'Ayer';
    else if (recTimeFrame === 'other') {
      stolenDatetime =
        [recStolenDate, recStolenTime].filter(Boolean).join(' ') || 'Fecha por precisar';
    }

    const trimmedRecModel = recVehicleModel.trim();
    const trimmedRecPlate = recVehiclePlate.trim();

    setIsLoading(true);
    try {
      const recTitle = `Recuperación - ${recVehicleType === 'motorcycle' ? 'Moto' : 'Carro'} ${trimmedRecModel} (${trimmedRecPlate})`;
      const res = await fetchWithAuth('/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_type: 'vehicle_recovery',
          title: recTitle,
          description: recDescription || 'Solicitud de recuperación de vehículo robado',
          service_address: finalAddress,
          service_city: city || 'Medellín',
          service_lat: Number(lat) || 6.2442,
          service_lon: Number(lng) || -75.5636,
          scheduled_date: new Date().toISOString(),
          vehicle_type: recVehicleType,
          vehicle_model: trimmedRecModel,
          vehicle_plate: trimmedRecPlate,
          service_metadata: {
            has_gps: recHasGps,
            gps_brand: recGpsBrand || null,
            vehicle_color: recVehicleColor || null,
            distinctive_marks: recDistinctiveMarks || null,
            police_report_number: recPoliceReport || null,
            stolen_datetime: stolenDatetime,
          },
        }),
      });

      if (!res.ok) {
        throw new Error(await parseServiceError(res, 'Error al crear solicitud de recuperación'));
      }

      const data = await res.json();
      const serviceId = data.id || data.service?.id;
      Alert.alert('Alerta enviada', 'Tu solicitud fue enviada al equipo de reacción.', [
        {
          text: 'Ver servicio',
          onPress: () => router.replace(`/(client)/service/${serviceId}` as Href),
        },
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo activar la solicitud';
      Alert.alert('Error', msg);
    } finally {
      setIsLoading(false);
    }
  };

  const renderInputStyle = [
    styles.input,
    { backgroundColor: palette.bgFlat, borderColor: palette.border, color: palette.text },
  ];

  const suppliesUseAmber = formMode === 'mechanics';

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: palette.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 16) + 8 }]}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          style={({ pressed }) => [
            styles.backHeaderBtn,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: palette.text }]}>Nueva Solicitud</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Mode Selector */}
      <View
        style={styles.modeRow}
        accessibilityRole="tablist"
        accessibilityLabel="Modo de servicio"
      >
        <Pressable
          style={({ pressed }) => [
            styles.modeBtn,
            formMode === 'normal' || pressed ? insetSurface : raisedSmSurface,
            {
              borderColor: formMode === 'normal' ? accentBorder : palette.border,
              borderLeftWidth: formMode === 'normal' ? 3 : 1,
              borderLeftColor: formMode === 'normal' ? COLORS.primary : palette.border,
            },
          ]}
          onPress={() => {
            if (formMode !== 'normal') {
              setFormMode('normal');
              setServiceType('');
              setStepError('');
              setStep(0);
            }
          }}
          accessibilityRole="tab"
          accessibilityState={{ selected: formMode === 'normal' }}
          accessibilityLabel="Instalaciones"
        >
          <View style={styles.rowCenterGap6}>
            <StatusLed tone={formMode === 'normal' ? 'violet' : 'neutral'} polarity={polarity} />
            <Ionicons name="construct-outline" size={16} color={accentFg} />
          </View>
          <Text style={[styles.modeBtnText, { color: palette.text }]}>Instalaciones</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.modeBtn,
            formMode === 'mechanics' || pressed ? insetSurface : raisedSmSurface,
            {
              borderColor: formMode === 'mechanics' ? accentBorder : palette.border,
              borderLeftWidth: formMode === 'mechanics' ? 3 : 1,
              borderLeftColor: formMode === 'mechanics' ? COLORS.amber : palette.border,
            },
          ]}
          onPress={() => {
            if (formMode !== 'mechanics') {
              setFormMode('mechanics');
              setServiceType('');
              setStepError('');
              setStep(0);
            }
          }}
          accessibilityRole="tab"
          accessibilityState={{ selected: formMode === 'mechanics' }}
          accessibilityLabel="Mecánica Rápida"
        >
          <View style={styles.rowCenterGap6}>
            <StatusLed tone={formMode === 'mechanics' ? 'amber' : 'neutral'} polarity={polarity} />
            <Ionicons name="build-outline" size={16} color={palette.text} />
          </View>
          <Text style={[styles.modeBtnText, { color: palette.text }]}>Mecánica Rápida</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.modeBtn,
            formMode === 'recovery' || pressed ? insetSurface : raisedSmSurface,
            {
              borderColor: formMode === 'recovery' ? accentBorder : palette.border,
              borderLeftWidth: formMode === 'recovery' ? 3 : 1,
              borderLeftColor: formMode === 'recovery' ? COLORS.red : palette.border,
            },
          ]}
          onPress={() => {
            setStepError('');
            setFormMode('recovery');
          }}
          accessibilityRole="tab"
          accessibilityState={{ selected: formMode === 'recovery' }}
          accessibilityLabel="Equipo Reacción"
        >
          <View style={styles.rowCenterGap6}>
            <StatusLed tone={formMode === 'recovery' ? 'red' : 'neutral'} polarity={polarity} />
            <Ionicons name="shield-half-outline" size={16} color={COLORS.red} />
          </View>
          <Text style={[styles.modeBtnText, { color: palette.text }]}>Equipo Reacción</Text>
        </Pressable>
      </View>

      {formMode === 'recovery' ? (
        <>
          <ScrollView
            style={styles.form}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 16 }}
          >
            <View
              style={[
                styles.recoveryBadge,
                {
                  backgroundColor: palette.bgFlat,
                  borderColor: palette.border,
                  borderLeftColor: COLORS.red,
                },
              ]}
            >
              <Ionicons name="shield-outline" size={16} color={COLORS.red} />
              <Text style={[styles.recoveryBadgeText, { color: palette.text }]}>
                Recuperación de Vehículo Robado
              </Text>
            </View>

            <Text style={[styles.sectionTitle, { color: palette.text }]}>Reportar Robo</Text>

            <View
              style={[
                styles.alertBox,
                {
                  backgroundColor: palette.bgFlat,
                  borderColor: palette.border,
                  borderLeftColor: COLORS.red,
                },
              ]}
            >
              <Text style={[styles.inputLabel, { color: palette.text, marginBottom: 4 }]}>
                N° denuncia policial (opcional)
              </Text>
              <Text style={[styles.alertHint, { color: palette.textSecondary }]}>
                Si ya reportaste al 123, anexa el radicado para agilizar el despacho.
              </Text>
              <TextInput
                style={[renderInputStyle, TABULAR_NUMS, styles.monoText, { marginBottom: 0 }]}
                placeholder="Ej: 202500012345"
                placeholderTextColor={palette.textSecondary}
                value={recPoliceReport}
                onChangeText={(text) => setRecPoliceReport(text.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
                accessibilityLabel="Número de denuncia policial"
              />
            </View>

            <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
              Tipo de Vehículo *
            </Text>
            <View
              style={styles.rowGap10}
              accessibilityRole="radiogroup"
              accessibilityLabel="Tipo de vehículo"
            >
              {[
                { value: 'motorcycle', label: 'Moto', icon: 'bicycle-outline' as IconName },
                { value: 'car', label: 'Carro', icon: 'car-outline' as IconName },
              ].map((vt) => {
                const active = recVehicleType === vt.value;
                return (
                  <Pressable
                    key={vt.value}
                    style={({ pressed }) => [
                      styles.typeCard,
                      styles.flexOne,
                      active || pressed ? insetSurface : raisedSmSurface,
                      {
                        borderColor: active ? accentBorder : palette.border,
                        borderLeftWidth: active ? 3 : 1,
                        borderLeftColor: active ? COLORS.red : palette.border,
                      },
                    ]}
                    onPress={() => setRecVehicleType(vt.value)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={vt.label}
                  >
                    <Ionicons
                      name={vt.icon}
                      size={24}
                      color={active ? COLORS.red : palette.text}
                    />
                    <Text style={[styles.typeLabel, { color: palette.text }]}>{vt.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>Modelo *</Text>
            <TextInput
              style={renderInputStyle}
              placeholder="Ej: Honda CB 190R"
              placeholderTextColor={palette.textSecondary}
              value={recVehicleModel}
              onChangeText={(text) => {
                setStepError('');
                setRecVehicleModel(text);
              }}
              accessibilityLabel="Modelo del vehículo"
            />

            <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>Placa *</Text>
            <TextInput
              style={[renderInputStyle, TABULAR_NUMS, styles.monoText]}
              placeholder="ABC123"
              placeholderTextColor={palette.textSecondary}
              value={recVehiclePlate}
              onChangeText={(t) => {
                setStepError('');
                setRecVehiclePlate(t.toUpperCase());
              }}
              autoCapitalize="characters"
              accessibilityLabel="Placa del vehículo"
            />

            <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
              Color del vehículo
            </Text>
            <TextInput
              style={renderInputStyle}
              placeholder="Ej: Rojo, Negro mate"
              placeholderTextColor={palette.textSecondary}
              value={recVehicleColor}
              onChangeText={setRecVehicleColor}
              accessibilityLabel="Color del vehículo"
            />

            <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
              Marcas distintivas
            </Text>
            <TextInput
              style={renderInputStyle}
              placeholder="Stickers, rayas, modificaciones..."
              placeholderTextColor={palette.textSecondary}
              value={recDistinctiveMarks}
              onChangeText={setRecDistinctiveMarks}
              accessibilityLabel="Marcas distintivas del vehículo"
            />

            <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
              ¿Tiene GPS activo?
            </Text>
            <View
              style={styles.rowGap8}
              accessibilityRole="radiogroup"
              accessibilityLabel="¿Tiene GPS activo?"
            >
              {(['yes', 'no', 'unknown'] as const).map((opt) => {
                const active = recHasGps === opt;
                const label = opt === 'yes' ? 'Sí' : opt === 'no' ? 'No' : 'No sé';
                return (
                  <Pressable
                    key={opt}
                    style={({ pressed }) => [
                      styles.gpsOption,
                      active || pressed ? insetSurface : raisedSmSurface,
                      {
                        borderColor: active ? accentBorder : palette.border,
                        borderLeftWidth: active ? 3 : 1,
                        borderLeftColor: active ? COLORS.red : palette.border,
                      },
                    ]}
                    onPress={() => {
                      setStepError('');
                      setRecHasGps(opt);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={label}
                  >
                    <Text style={[styles.gpsOptionText, { color: palette.text }]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>

            {recHasGps !== 'yes' ? (
              <View
                style={[
                  styles.sectionWell,
                  { backgroundColor: palette.bgFlat, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                  Última ubicación vista *
                </Text>
                <TextInput
                  style={[renderInputStyle, { marginBottom: 10 }]}
                  placeholder="Barrio, calle, referencia..."
                  placeholderTextColor={palette.textSecondary}
                  value={recAddress}
                  onChangeText={(text) => {
                    setStepError('');
                    setRecAddress(text);
                  }}
                  accessibilityLabel="Última ubicación vista"
                />
                <Pressable
                  style={({ pressed }) => [
                    styles.locateBtn,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                  onPress={() => getLocationAndGeocode(setRecAddress, setCity)}
                  disabled={isLocating}
                  accessibilityRole="button"
                  accessibilityLabel="Obtener mi ubicación actual"
                  accessibilityState={{ disabled: isLocating, busy: isLocating }}
                >
                  {isLocating ? (
                    <ActivityIndicator size="small" color={accentFg} />
                  ) : (
                    <>
                      <Ionicons name="location-outline" size={18} color={accentFg} />
                      <Text style={[styles.locateBtnText, { color: palette.text }]}>
                        Obtener mi ubicación actual
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
            ) : (
              <>
                <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                  Marca o plataforma GPS (opcional)
                </Text>
                <TextInput
                  style={renderInputStyle}
                  placeholder="Ej: Coban, Teltonika..."
                  placeholderTextColor={palette.textSecondary}
                  value={recGpsBrand}
                  onChangeText={setRecGpsBrand}
                  accessibilityLabel="Marca de GPS"
                />
              </>
            )}

            <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
              ¿Cuándo ocurrió el suceso? *
            </Text>
            <View
              style={styles.wrapGap8}
              accessibilityRole="radiogroup"
              accessibilityLabel="Momento del suceso"
            >
              {[
                { key: 'recent' as RecoveryTimeFrame, label: 'Menos de 1 hr' },
                { key: 'earlier' as RecoveryTimeFrame, label: 'Hoy más temprano' },
                { key: 'yesterday' as RecoveryTimeFrame, label: 'Ayer' },
                { key: 'other' as RecoveryTimeFrame, label: 'Otra fecha' },
              ].map((tf) => {
                const active = recTimeFrame === tf.key;
                return (
                  <Pressable
                    key={tf.key}
                    style={({ pressed }) => [
                      styles.gpsOptionHalf,
                      active || pressed ? insetSurface : raisedSmSurface,
                      {
                        borderColor: active ? accentBorder : palette.border,
                        borderLeftWidth: active ? 3 : 1,
                        borderLeftColor: active ? COLORS.red : palette.border,
                      },
                    ]}
                    onPress={() => setRecTimeFrame(tf.key)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={tf.label}
                  >
                    <Text style={[styles.gpsOptionText, { color: palette.text }]}>{tf.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            {recTimeFrame === 'other' ? (
              <View style={styles.rowGap10}>
                <View style={styles.flexOne}>
                  <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                    Fecha aproximada *
                  </Text>
                  <TextInput
                    style={[renderInputStyle, TABULAR_NUMS, styles.monoText]}
                    placeholder="DD/MM/AAAA"
                    placeholderTextColor={palette.textSecondary}
                    value={recStolenDate}
                    onChangeText={(text) => {
                      setStepError('');
                      setRecStolenDate(text);
                    }}
                    accessibilityLabel="Fecha aproximada"
                  />
                </View>
                <View style={styles.flexOne}>
                  <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                    Hora aproximada
                  </Text>
                  <TextInput
                    style={[renderInputStyle, TABULAR_NUMS, styles.monoText]}
                    placeholder="Ej: 03:30 PM"
                    placeholderTextColor={palette.textSecondary}
                    value={recStolenTime}
                    onChangeText={setRecStolenTime}
                    accessibilityLabel="Hora aproximada"
                  />
                </View>
              </View>
            ) : null}

            <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
              Información adicional (opcional)
            </Text>
            <TextInput
              style={[renderInputStyle, styles.textArea80]}
              placeholder="Cualquier dato relevante..."
              placeholderTextColor={palette.textSecondary}
              value={recDescription}
              onChangeText={setRecDescription}
              multiline
              accessibilityLabel="Información adicional"
            />
          </ScrollView>

          {stepError ? (
            <View
              accessibilityRole="alert"
              style={[
                styles.stepErrorBanner,
                {
                  backgroundColor: palette.bgFlat,
                  borderColor: palette.border,
                  borderLeftColor: COLORS.red,
                },
              ]}
            >
              <Ionicons name="alert-circle-outline" size={16} color={COLORS.red} />
              <Text style={[styles.stepErrorText, { color: palette.text }]}>{stepError}</Text>
            </View>
          ) : null}

          <View
            style={[
              styles.bottomActions,
              {
                backgroundColor: palette.bg,
                borderTopColor: palette.border,
                paddingBottom: 8,
              },
            ]}
          >
            <NeuButton
              label="ACTIVAR EQUIPO DE REACCIÓN →"
              icon="shield-half-outline"
              tone="surface"
              ledTone="red"
              loading={isLoading}
              style={styles.flexOne}
              onPress={handleRecoverySubmit}
            />
          </View>
        </>
      ) : (
        <>
          {/* Steps indicator */}
          <View style={styles.stepsRow}>
            <View style={[styles.stepsTrackWrap, { backgroundColor: palette.border }]}>
              <View
                style={[
                  styles.stepsTrackFill,
                  {
                    backgroundColor:
                      formMode === 'mechanics'
                        ? isDark
                          ? COLORS.amber
                          : accentBorder
                        : accentFg,
                    width: `${(step / (STEPS.length - 1)) * 100}%`,
                  },
                ]}
              />
            </View>
            {STEPS.map((label, i) => {
              const active = i <= step;
              const current = i === step;
              const stepAccent =
                formMode === 'mechanics'
                  ? isDark
                    ? COLORS.amber
                    : accentBorder
                  : accentFg;
              return (
                <View key={label} style={styles.stepItem}>
                  <View
                    style={[
                      styles.stepDot,
                      {
                        backgroundColor: current ? palette.surface : palette.bgFlat,
                        borderColor: active ? stepAccent : palette.border,
                        borderWidth: current ? 2 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.stepIndexText,
                        TABULAR_NUMS,
                        {
                          color: current
                            ? palette.text
                            : active
                              ? accentFg
                              : palette.textSecondary,
                        },
                      ]}
                    >
                      {i + 1}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.stepLabel,
                      { color: active ? palette.text : palette.textSecondary },
                    ]}
                  >
                    {label}
                  </Text>
                </View>
              );
            })}
          </View>

          <ScrollView
            style={styles.form}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 16 }}
          >
            {step === 0 ? (
              <View>
                {formMode === 'mechanics' ? (
                  <View
                    style={[
                      styles.mechanicsBadge,
                      { backgroundColor: COLORS.amber, borderColor: palette.border },
                    ]}
                  >
                    <Ionicons name="time-outline" size={15} color={COLORS.onAmber} />
                    <Text style={[styles.mechanicsBadgeText, TABULAR_NUMS]}>
                      Servicio Express a Domicilio (&lt; 1 hora)
                    </Text>
                  </View>
                ) : null}

                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  {formMode === 'mechanics'
                    ? '¿Qué servicio de mecánica necesitas? *'
                    : '¿Qué servicio necesitas? *'}
                </Text>

                <View
                  style={styles.typeGrid}
                  accessibilityRole="radiogroup"
                  accessibilityLabel="Categoría de servicio"
                >
                  {(formMode === 'mechanics' ? MECHANICS_SERVICE_TYPES : SERVICE_TYPES).map(
                    (t) => {
                      const active = serviceType === t.key;
                    return (
                      <Pressable
                        key={t.key}
                        style={({ pressed }) => [
                          styles.typeCard,
                          active || pressed ? insetSurface : raisedSmSurface,
                          {
                            borderColor: active ? accentBorder : palette.border,
                            borderLeftWidth: active ? 3 : 1,
                            borderLeftColor: active ? activeModeColor : palette.border,
                          },
                        ]}
                        onPress={() => {
                          setStepError('');
                          setServiceType(t.key);
                        }}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={t.label}
                      >
                        <StatusLed tone={active ? activeModeLed : 'neutral'} polarity={polarity} />
                        <Ionicons name={t.icon} size={22} color={accentFg} />
                        <Text style={[styles.typeLabel, { color: palette.text }]}>{t.label}</Text>
                        {t.sub ? (
                          <Text
                            style={[styles.typeSub, TABULAR_NUMS, { color: palette.textSecondary }]}
                          >
                            {t.sub}
                          </Text>
                        ) : null}
                      </Pressable>
                    );
                    }
                  )}
                </View>

                <View
                  style={[
                    styles.suppliesBox,
                    {
                      backgroundColor: palette.bgFlat,
                      borderColor: palette.border,
                      borderLeftColor: suppliesUseAmber ? COLORS.amber : COLORS.primary,
                    },
                  ]}
                >
                  <Text style={[styles.inputLabel, { color: palette.text }]}>
                    {suppliesUseAmber
                      ? '¿Quién suministra el repuesto o insumo?'
                      : '¿Quién suministra el equipo o dispositivo?'}
                  </Text>
                  <View
                    style={styles.rowGap10}
                    accessibilityRole="radiogroup"
                    accessibilityLabel="Suministro de equipo o repuesto"
                  >
                    <Pressable
                      style={({ pressed }) => [
                        styles.suppliesOptionCard,
                        suppliesProvider === 'client' || pressed ? insetSurface : raisedSmSurface,
                        {
                          borderColor:
                            suppliesProvider === 'client' ? accentBorder : palette.border,
                          borderLeftWidth: suppliesProvider === 'client' ? 3 : 1,
                          borderLeftColor:
                            suppliesProvider === 'client' ? activeModeColor : palette.border,
                        },
                      ]}
                      onPress={() => setSuppliesProvider('client')}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: suppliesProvider === 'client' }}
                      accessibilityLabel={
                        suppliesUseAmber ? 'Ya tengo el repuesto' : 'Ya tengo el equipo'
                      }
                    >
                      <Ionicons name="briefcase-outline" size={20} color={accentFg} />
                      <Text style={[styles.suppliesOptionTitle, { color: palette.text }]}>
                        {suppliesUseAmber ? 'Ya tengo el repuesto' : 'Ya tengo el equipo'}
                      </Text>
                      <Text style={[styles.suppliesOptionSub, { color: palette.textSecondary }]}>
                        {suppliesUseAmber
                          ? 'Solo requiero mano de obra'
                          : 'Solo requiero instalación'}
                      </Text>
                    </Pressable>

                    <Pressable
                      style={({ pressed }) => [
                        styles.suppliesOptionCard,
                        suppliesProvider === 'technician' || pressed
                          ? insetSurface
                          : raisedSmSurface,
                        {
                          borderColor:
                            suppliesProvider === 'technician' ? accentBorder : palette.border,
                          borderLeftWidth: suppliesProvider === 'technician' ? 3 : 1,
                          borderLeftColor:
                            suppliesProvider === 'technician' ? activeModeColor : palette.border,
                        },
                      ]}
                      onPress={() => setSuppliesProvider('technician')}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: suppliesProvider === 'technician' }}
                      accessibilityLabel="El técnico lo lleva"
                    >
                      <Ionicons name="cube-outline" size={20} color={accentFg} />
                      <Text style={[styles.suppliesOptionTitle, { color: palette.text }]}>
                        El técnico lo lleva
                      </Text>
                      <Text style={[styles.suppliesOptionSub, { color: palette.textSecondary }]}>
                        {suppliesUseAmber
                          ? 'Cotizar e incluir insumo'
                          : 'Cotizar e incluir equipo'}
                      </Text>
                    </Pressable>
                  </View>

                  <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                    {suppliesUseAmber
                      ? 'Referencia del repuesto / aceite / medida (opcional)'
                      : 'Marca / Modelo / Referencia del dispositivo (opcional)'}
                  </Text>
                  <TextInput
                    style={[renderInputStyle, { marginBottom: 2 }]}
                    placeholder={
                      suppliesUseAmber
                        ? 'Ej: Aceite 10W-40, Llanta 205/55 R16...'
                        : 'Ej: GPS Coban 303G, Dashcam 70mai...'
                    }
                    placeholderTextColor={palette.textSecondary}
                    value={suppliesNotes}
                    onChangeText={setSuppliesNotes}
                    accessibilityLabel="Referencia de dispositivo o repuesto"
                  />
                </View>

                <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                  Observaciones para el técnico (opcional)
                </Text>
                <TextInput
                  style={[renderInputStyle, styles.textArea80]}
                  placeholder="Describe la falla, síntomas o referencias de acceso..."
                  placeholderTextColor={palette.textSecondary}
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  accessibilityLabel="Observaciones para el técnico"
                />
              </View>
            ) : null}

            {step === 1 ? (
              <View>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  Información del vehículo
                </Text>

                <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                  Tipo de vehículo *
                </Text>
                <View
                  style={styles.rowGap10}
                  accessibilityRole="radiogroup"
                  accessibilityLabel="Tipo de vehículo"
                >
                  {[
                    { value: 'motorcycle', label: 'Moto', icon: 'bicycle-outline' as IconName },
                    { value: 'car', label: 'Carro', icon: 'car-outline' as IconName },
                    { value: 'heavy_cargo', label: 'Carga', icon: 'bus-outline' as IconName },
                  ].map((vt) => {
                    const active = vehicleType === vt.value;
                    return (
                      <Pressable
                        key={vt.value}
                        style={({ pressed }) => [
                          styles.typeCard,
                          styles.flexOne,
                          active || pressed ? insetSurface : raisedSmSurface,
                          {
                            borderColor: active ? accentBorder : palette.border,
                            borderLeftWidth: active ? 3 : 1,
                            borderLeftColor: active ? activeModeColor : palette.border,
                          },
                        ]}
                        onPress={() => {
                          setStepError('');
                          setVehicleType(vt.value);
                        }}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={vt.label}
                      >
                        <StatusLed tone={active ? activeModeLed : 'neutral'} polarity={polarity} />
                        <Ionicons name={vt.icon} size={22} color={accentFg} />
                        <Text style={[styles.typeLabel, { color: palette.text }]}>{vt.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>Modelo *</Text>
                <TextInput
                  style={renderInputStyle}
                  placeholder="Ej: Toyota Hilux 2023"
                  placeholderTextColor={palette.textSecondary}
                  value={vehicleModel}
                  onChangeText={(text) => {
                    setStepError('');
                    setVehicleModel(text);
                  }}
                  accessibilityLabel="Modelo del vehículo"
                />

                <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>Placa *</Text>
                <TextInput
                  style={[renderInputStyle, TABULAR_NUMS, styles.monoText]}
                  placeholder="Ej: ABC-123"
                  placeholderTextColor={palette.textSecondary}
                  value={vehiclePlate}
                  onChangeText={(t) => {
                    setStepError('');
                    setVehiclePlate(t.toUpperCase());
                  }}
                  autoCapitalize="characters"
                  accessibilityLabel="Placa del vehículo"
                />

                <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                  Foto del vehículo o falla
                </Text>
                <View style={styles.photoRow}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.photoButton,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.border,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                    onPress={takeVehiclePhoto}
                    accessibilityRole="button"
                    accessibilityLabel="Tomar foto con cámara"
                  >
                    <Ionicons name="camera-outline" size={22} color={accentFg} />
                    <Text style={[styles.photoButtonText, { color: palette.text }]}>Cámara</Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.photoButton,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.border,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                    onPress={pickVehiclePhoto}
                    accessibilityRole="button"
                    accessibilityLabel="Elegir foto de galería"
                  >
                    <Ionicons name="image-outline" size={22} color={accentFg} />
                    <Text style={[styles.photoButtonText, { color: palette.text }]}>Galería</Text>
                  </Pressable>
                </View>

                {vehiclePhotoUri ? (
                  <View
                    style={[
                      styles.photoPreview,
                      {
                        backgroundColor: palette.bgFlat,
                        borderColor: palette.border,
                        borderLeftColor: activeModeColor,
                      },
                    ]}
                  >
                    <Ionicons name="checkmark-circle" size={16} color={accentFg} />
                    <Text style={[styles.photoPreviewText, { color: palette.text }]}>
                      Foto seleccionada correctamente
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {step === 2 ? (
              <View>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  ¿Dónde necesitas el servicio?
                </Text>

                <NeuButton
                  label="USAR MI UBICACIÓN ACTUAL →"
                  icon="location"
                  tone="surface"
                  ledTone={activeModeLed}
                  loading={isLocating}
                  style={styles.mb12}
                  onPress={() => {
                    setStepError('');
                    getLocationAndGeocode(setAddress, setCity);
                  }}
                />

                <View style={[styles.mapWrap, { borderColor: palette.border }]}>
                  <TecMapView
                    ref={mapRef}
                    style={styles.flexOne}
                    theme={polarity}
                    initialRegion={{
                      latitude: lat,
                      longitude: lng,
                      latitudeDelta: 0.01,
                      longitudeDelta: 0.01,
                    }}
                    onRegionChangeComplete={async (region) => {
                      setLat(region.latitude);
                      setLng(region.longitude);
                      try {
                        const res = await Location.reverseGeocodeAsync({
                          latitude: region.latitude,
                          longitude: region.longitude,
                        });
                        if (res && res.length > 0) {
                          const addr = res[0];
                          const detectedCity =
                            addr.city || addr.subregion || addr.region || 'Medellín';
                          const streetPart = [addr.street, addr.streetNumber]
                            .filter(Boolean)
                            .join(' ');
                          const zonePart = addr.district || addr.subregion || addr.name;
                          const parts = [
                            streetPart || zonePart,
                            zonePart && zonePart !== streetPart ? zonePart : null,
                            detectedCity,
                          ].filter(Boolean);
                          if (parts.length > 0) {
                            setAddress(parts.join(', '));
                          }
                          setCity(detectedCity);
                        }
                      } catch {
                        // Keep manual address
                      }
                    }}
                  >
                    <Marker coordinate={{ latitude: lat, longitude: lng }} anchor={{ x: 0.5, y: 1 }}>
                      <ServicePinMarker isDark={isDark} />
                    </Marker>
                  </TecMapView>
                </View>

                <View
                  style={[
                    styles.coordsBadge,
                    { backgroundColor: palette.bgFlat, borderColor: palette.border },
                  ]}
                >
                  <StatusLed tone={activeModeLed} polarity={polarity} />
                  <Text style={[styles.coordsText, TABULAR_NUMS, { color: palette.text }]}>
                    Punto fijado: {lat.toFixed(4)}, {lng.toFixed(4)}
                  </Text>
                </View>

                <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                  Dirección / Referencia *
                </Text>
                <TextInput
                  style={renderInputStyle}
                  placeholder="Calle, número, barrio"
                  placeholderTextColor={palette.textSecondary}
                  value={address}
                  onChangeText={(text) => {
                    setStepError('');
                    setAddress(text);
                  }}
                  accessibilityLabel="Dirección o referencia"
                />

                <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>Ciudad *</Text>
                <TextInput
                  style={renderInputStyle}
                  placeholder="Medellín"
                  placeholderTextColor={palette.textSecondary}
                  value={city}
                  onChangeText={(text) => {
                    setStepError('');
                    setCity(text);
                  }}
                  accessibilityLabel="Ciudad"
                />
              </View>
            ) : null}

            {step === 3 ? (
              <View>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  Fecha y hora de la cita
                </Text>

                <View
                  style={styles.scheduleModeRow}
                  accessibilityRole="radiogroup"
                  accessibilityLabel="Modalidad de horario"
                >
                  <Pressable
                    style={({ pressed }) => [
                      styles.scheduleModeCard,
                      scheduleMode === 'asap' || pressed ? insetSurface : raisedSmSurface,
                      {
                        borderColor: scheduleMode === 'asap' ? accentBorder : palette.border,
                        borderLeftWidth: scheduleMode === 'asap' ? 3 : 1,
                        borderLeftColor:
                          scheduleMode === 'asap' ? activeModeColor : palette.border,
                      },
                    ]}
                    onPress={() => {
                      setScheduleMode('asap');
                      setSelectedDateKey(todayKey);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: scheduleMode === 'asap' }}
                    accessibilityLabel="Hoy mismo"
                  >
                    <View style={styles.rowCenterGap6}>
                      <StatusLed
                        tone={scheduleMode === 'asap' ? activeModeLed : 'neutral'}
                        polarity={polarity}
                      />
                      <Ionicons name="flash-outline" size={16} color={accentFg} />
                      <Text style={[styles.scheduleModeTitle, { color: palette.text }]}>
                        Hoy mismo
                      </Text>
                    </View>
                    <Text style={[styles.scheduleModeSub, { color: palette.textSecondary }]}>
                      Para el día de hoy
                    </Text>
                  </Pressable>

                  <Pressable
                    style={({ pressed }) => [
                      styles.scheduleModeCard,
                      scheduleMode === 'scheduled' || pressed ? insetSurface : raisedSmSurface,
                      {
                        borderColor:
                          scheduleMode === 'scheduled' ? accentBorder : palette.border,
                        borderLeftWidth: scheduleMode === 'scheduled' ? 3 : 1,
                        borderLeftColor:
                          scheduleMode === 'scheduled' ? activeModeColor : palette.border,
                      },
                    ]}
                    onPress={() => setScheduleMode('scheduled')}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: scheduleMode === 'scheduled' }}
                    accessibilityLabel="Programar"
                  >
                    <View style={styles.rowCenterGap6}>
                      <StatusLed
                        tone={scheduleMode === 'scheduled' ? activeModeLed : 'neutral'}
                        polarity={polarity}
                      />
                      <Ionicons name="calendar-outline" size={16} color={accentFg} />
                      <Text style={[styles.scheduleModeTitle, { color: palette.text }]}>
                        Programar
                      </Text>
                    </View>
                    <Text style={[styles.scheduleModeSub, { color: palette.textSecondary }]}>
                      Elegir fecha y hora
                    </Text>
                  </Pressable>
                </View>

                {scheduleMode === 'asap' ? (
                  <View style={styles.asapChoiceContainer}>
                    <View
                      style={styles.asapChoiceRow}
                      accessibilityRole="radiogroup"
                      accessibilityLabel="Opciones para hoy"
                    >
                      <Pressable
                        style={({ pressed }) => [
                          styles.asapChoiceBtn,
                          todayTimeType === 'asap' || pressed ? insetSurface : raisedSmSurface,
                          {
                            borderColor:
                              todayTimeType === 'asap' ? accentBorder : palette.border,
                            borderLeftWidth: todayTimeType === 'asap' ? 3 : 1,
                            borderLeftColor:
                              todayTimeType === 'asap' ? activeModeColor : palette.border,
                          },
                        ]}
                        onPress={() => setTodayTimeType('asap')}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: todayTimeType === 'asap' }}
                        accessibilityLabel="Lo antes posible (~1 hora)"
                      >
                        <StatusLed
                          tone={todayTimeType === 'asap' ? activeModeLed : 'neutral'}
                          polarity={polarity}
                        />
                        <Ionicons name="flash-outline" size={15} color={accentFg} />
                        <Text
                          style={[
                            styles.asapChoiceText,
                            TABULAR_NUMS,
                            { color: palette.text },
                          ]}
                        >
                          Lo antes posible (~1h)
                        </Text>
                      </Pressable>

                      <Pressable
                        style={({ pressed }) => [
                          styles.asapChoiceBtn,
                          todayTimeType === 'choose_time' || pressed
                            ? insetSurface
                            : raisedSmSurface,
                          {
                            borderColor:
                              todayTimeType === 'choose_time' ? accentBorder : palette.border,
                            borderLeftWidth: todayTimeType === 'choose_time' ? 3 : 1,
                            borderLeftColor:
                              todayTimeType === 'choose_time' ? activeModeColor : palette.border,
                          },
                        ]}
                        onPress={() => {
                          setTodayTimeType('choose_time');
                          const currentSlotObj = TIME_SLOTS.find((s) => s.id === selectedSlot);
                          if (currentSlotObj && isSlotPast(currentSlotObj)) {
                            const nextSlot = TIME_SLOTS.find((s) => !isSlotPast(s));
                            if (nextSlot) {
                              setSelectedSlot(nextSlot.id);
                            }
                          }
                        }}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: todayTimeType === 'choose_time' }}
                        accessibilityLabel="Elegir hora de hoy"
                      >
                        <StatusLed
                          tone={todayTimeType === 'choose_time' ? activeModeLed : 'neutral'}
                          polarity={polarity}
                        />
                        <Ionicons name="time-outline" size={15} color={accentFg} />
                        <Text style={[styles.asapChoiceText, { color: palette.text }]}>
                          Elegir hora de hoy
                        </Text>
                      </Pressable>
                    </View>

                    {todayTimeType === 'asap' ? (
                      <View
                        style={[
                          styles.asapInfoCard,
                          {
                            backgroundColor: palette.bgFlat,
                            borderColor: palette.border,
                            borderLeftColor: activeModeColor,
                          },
                        ]}
                      >
                        <Ionicons name="information-circle-outline" size={18} color={accentFg} />
                        <Text style={[styles.asapInfoText, { color: palette.textSecondary }]}>
                          Un técnico disponible tomará tu solicitud y se dirigirá a tu ubicación en
                          aproximadamente 45 a 60 minutos.
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {scheduleMode === 'scheduled' ? (
                  <>
                    <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                      Selecciona el día
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.daysScroll}
                      accessibilityRole="radiogroup"
                      accessibilityLabel="Días disponibles"
                    >
                      {upcomingDays.map((d) => {
                        const isSelected = selectedDateKey === d.dateKey;
                        return (
                          <Pressable
                            key={d.dateKey}
                            style={({ pressed }) => [
                              styles.dayCard,
                              isSelected || pressed ? insetSurface : raisedSmSurface,
                              {
                                borderColor: isSelected ? accentBorder : palette.border,
                                borderLeftWidth: isSelected ? 3 : 1,
                                borderLeftColor: isSelected ? activeModeColor : palette.border,
                              },
                            ]}
                            onPress={() => setSelectedDateKey(d.dateKey)}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: isSelected }}
                            accessibilityLabel={d.fullText}
                          >
                            <Text
                              style={[
                                styles.dayCardLabel,
                                TABULAR_NUMS,
                                { color: isSelected ? accentFg : palette.textSecondary },
                              ]}
                            >
                              {d.label}
                            </Text>
                            <Text
                              style={[styles.dayCardNum, TABULAR_NUMS, { color: palette.text }]}
                            >
                              {d.dayNum}
                            </Text>
                            <Text
                              style={[
                                styles.dayCardMonth,
                                TABULAR_NUMS,
                                { color: palette.textSecondary },
                              ]}
                            >
                              {d.month}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </>
                ) : null}

                {scheduleMode === 'scheduled' ||
                (scheduleMode === 'asap' && todayTimeType === 'choose_time') ? (
                  <>
                    <View style={styles.slotHeaderRow}>
                      <Text style={[styles.inputLabel, { color: palette.textSecondary, marginBottom: 0 }]}>
                        {scheduleMode === 'asap' ? 'Hora deseada para hoy' : 'Franja horaria'}
                      </Text>
                      <Pressable
                        style={styles.toggleCustomBtn}
                        onPress={() => setIsCustomTime(!isCustomTime)}
                        accessibilityRole="button"
                        accessibilityLabel={
                          isCustomTime ? 'Ver franjas sugeridas' : 'Elegir hora exacta'
                        }
                      >
                        <Ionicons name="time-outline" size={14} color={accentFg} />
                        <Text style={[styles.toggleCustomText, { color: accentFg }]}>
                          {isCustomTime ? 'Ver franjas sugeridas' : 'Hora exacta'}
                        </Text>
                      </Pressable>
                    </View>

                    {scheduleMode === 'asap' &&
                    TIME_SLOTS.every((s) => isSlotPast(s)) &&
                    !isCustomTime ? (
                      <View
                        style={[
                          styles.warningBanner,
                          {
                            backgroundColor: palette.bgFlat,
                            borderColor: palette.border,
                            borderLeftColor: COLORS.amber,
                          },
                        ]}
                      >
                        <Ionicons
                          name="alert-circle-outline"
                          size={16}
                          color={isDark ? COLORS.amber : palette.text}
                        />
                        <Text style={[styles.warningBannerText, { color: palette.text }]}>
                          {
                            'Las franjas estándar de hoy ya concluyeron. Ingresa una "Hora exacta" o cambia a "Programar" para mañana.'
                          }
                        </Text>
                      </View>
                    ) : null}

                    {!isCustomTime ? (
                      <View
                        style={styles.slotsContainer}
                        accessibilityRole="radiogroup"
                        accessibilityLabel="Franja horaria disponible"
                      >
                        {(['Mañana', 'Tarde', 'Noche'] as const).map((period) => {
                          const periodSlots = TIME_SLOTS.filter((s) => s.period === period);
                          return (
                            <View key={period}>
                              <Text
                                style={[styles.slotGroupTitle, { color: palette.textSecondary }]}
                              >
                                {period}
                              </Text>
                              <View style={styles.slotsRow}>
                                {periodSlots.map((slot) => {
                                  const isPast = isSlotPast(slot);
                                  const isSelected = selectedSlot === slot.id && !isPast;
                                  return (
                                    <Pressable
                                      key={slot.id}
                                      style={({ pressed }) => [
                                        styles.slotChip,
                                        isSelected || pressed ? insetSurface : raisedSmSurface,
                                        {
                                          borderColor: isSelected ? accentBorder : palette.border,
                                          borderLeftWidth: isSelected ? 3 : 1,
                                          borderLeftColor: isSelected
                                            ? activeModeColor
                                            : palette.border,
                                          opacity: isPast ? 0.38 : 1,
                                        },
                                      ]}
                                      onPress={() => {
                                        if (isPast) {
                                          Alert.alert(
                                            'Hora no disponible',
                                            'Esta franja horaria ya pasó para el día de hoy.'
                                          );
                                          return;
                                        }
                                        setStepError('');
                                        setSelectedSlot(slot.id);
                                      }}
                                      accessibilityRole="radio"
                                      accessibilityState={{ selected: isSelected, disabled: isPast }}
                                      accessibilityLabel={`${period} ${slot.label}`}
                                    >
                                      <StatusLed
                                        tone={isSelected ? activeModeLed : 'neutral'}
                                        polarity={polarity}
                                      />
                                      <Text
                                        style={[
                                          styles.slotChipText,
                                          TABULAR_NUMS,
                                          { color: palette.text },
                                        ]}
                                      >
                                        {slot.label}
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    ) : (
                      <View
                        style={[
                          styles.customTimeContainer,
                          { backgroundColor: palette.bgFlat, borderColor: palette.border },
                        ]}
                      >
                        <Text style={[styles.customTimeLabel, { color: palette.textSecondary }]}>
                          Hora
                        </Text>
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={styles.customPillsScroll}
                          accessibilityRole="radiogroup"
                          accessibilityLabel="Seleccionar hora"
                        >
                          {['07', '08', '09', '10', '11', '12', '01', '02', '03', '04', '05', '06'].map(
                            (h) => {
                              const active = customHour === h;
                              return (
                                <Pressable
                                  key={h}
                                  style={({ pressed }) => [
                                    styles.customPill,
                                    active || pressed ? insetSurface : raisedSmSurface,
                                    {
                                      borderColor: active ? accentBorder : palette.border,
                                      borderLeftWidth: active ? 3 : 1,
                                      borderLeftColor: active ? activeModeColor : palette.border,
                                    },
                                  ]}
                                  onPress={() => setCustomHour(h)}
                                  accessibilityRole="radio"
                                  accessibilityState={{ selected: active }}
                                  accessibilityLabel={`Hora ${h}`}
                                >
                                  <StatusLed
                                    tone={active ? activeModeLed : 'neutral'}
                                    polarity={polarity}
                                  />
                                  <Text
                                    style={[
                                      styles.customPillText,
                                      TABULAR_NUMS,
                                      { color: palette.text },
                                    ]}
                                  >
                                    {h}
                                  </Text>
                                </Pressable>
                              );
                            }
                          )}
                        </ScrollView>

                        <Text style={[styles.customTimeLabel, { color: palette.textSecondary }]}>
                          Minutos
                        </Text>
                        <View
                          style={styles.rowGap8}
                          accessibilityRole="radiogroup"
                          accessibilityLabel="Seleccionar minutos"
                        >
                          {['00', '15', '30', '45'].map((m) => {
                            const active = customMinute === m;
                            return (
                              <Pressable
                                key={m}
                                style={({ pressed }) => [
                                  styles.customPill,
                                  styles.flexOne,
                                  active || pressed ? insetSurface : raisedSmSurface,
                                  {
                                    borderColor: active ? accentBorder : palette.border,
                                    borderLeftWidth: active ? 3 : 1,
                                    borderLeftColor: active ? activeModeColor : palette.border,
                                  },
                                ]}
                                onPress={() => setCustomMinute(m)}
                                accessibilityRole="radio"
                                accessibilityState={{ selected: active }}
                                accessibilityLabel={`${m} minutos`}
                              >
                                <StatusLed
                                  tone={active ? activeModeLed : 'neutral'}
                                  polarity={polarity}
                                />
                                <Text
                                  style={[
                                    styles.customPillText,
                                    TABULAR_NUMS,
                                    { color: palette.text },
                                  ]}
                                >
                                  :{m}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>

                        <Text style={[styles.customTimeLabel, { color: palette.textSecondary }]}>
                          Jornada
                        </Text>
                        <View
                          style={styles.customAmPmRow}
                          accessibilityRole="radiogroup"
                          accessibilityLabel="Seleccionar jornada AM o PM"
                        >
                          {(['AM', 'PM'] as const).map((p) => {
                            const active = customPeriod === p;
                            return (
                              <Pressable
                                key={p}
                                style={({ pressed }) => [
                                  styles.customAmPmBtn,
                                  active || pressed ? insetSurface : raisedSmSurface,
                                  {
                                    borderColor: active ? accentBorder : palette.border,
                                    borderLeftWidth: active ? 3 : 1,
                                    borderLeftColor: active ? activeModeColor : palette.border,
                                  },
                                ]}
                                onPress={() => setCustomPeriod(p)}
                                accessibilityRole="radio"
                                accessibilityState={{ selected: active }}
                                accessibilityLabel={p}
                              >
                                <StatusLed
                                  tone={active ? activeModeLed : 'neutral'}
                                  polarity={polarity}
                                />
                                <Text style={[styles.customAmPmText, { color: palette.text }]}>
                                  {p}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    )}
                  </>
                ) : null}

                {/* Price section */}
                <View
                  style={[
                    styles.priceSection,
                    { backgroundColor: palette.bgFlat, borderColor: palette.border },
                  ]}
                >
                  <View style={styles.priceSectionHeader}>
                    <View style={styles.rowCenterGap6}>
                      <Ionicons name="cash-outline" size={18} color={accentFg} />
                      <Text style={[styles.priceSectionTitle, { color: palette.text }]}>
                        Precio ofrecido *
                      </Text>
                    </View>
                    <Text
                      style={[styles.priceMinBadge, TABULAR_NUMS, { color: palette.textSecondary }]}
                    >
                      Mín. $30.000 COP
                    </Text>
                  </View>
                  <Text style={[styles.priceHelperText, { color: palette.textSecondary }]}>
                    Indica cuánto ofreces pagar. Los técnicos verán este valor antes de aceptar.
                  </Text>

                  <View
                    style={[
                      styles.priceInputRow,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.priceCurrencyPrefix, { color: palette.textSecondary }]}>
                      $
                    </Text>
                    <TextInput
                      style={[styles.priceInputField, TABULAR_NUMS, { color: palette.text }]}
                      keyboardType="numeric"
                      value={formatCOP(estimatedPrice)}
                      onChangeText={(val) => {
                        setStepError('');
                        setEstimatedPrice(val.replace(/\D/g, ''));
                      }}
                      placeholder="60.000"
                      placeholderTextColor={palette.textSecondary}
                      maxLength={11}
                      accessibilityLabel="Precio ofrecido en pesos colombianos"
                    />
                    <View
                      style={[
                        styles.priceCurrencySuffixBadge,
                        { backgroundColor: palette.bgFlat, borderColor: palette.border },
                      ]}
                    >
                      <Text style={[styles.priceCurrencySuffixText, { color: palette.text }]}>
                        COP
                      </Text>
                    </View>
                  </View>

                  <View
                    style={styles.priceChipsContainer}
                    accessibilityRole="radiogroup"
                    accessibilityLabel="Montos sugeridos de oferta"
                  >
                    {QUICK_PRICES.map((p) => {
                      const isSelected = estimatedPrice === p;
                      return (
                        <Pressable
                          key={p}
                          style={({ pressed }) => [
                            styles.priceChip,
                            isSelected || pressed ? insetSurface : raisedSmSurface,
                            {
                              borderColor: isSelected ? accentBorder : palette.border,
                              borderLeftWidth: isSelected ? 3 : 1,
                              borderLeftColor: isSelected ? activeModeColor : palette.border,
                            },
                          ]}
                          onPress={() => {
                            setStepError('');
                            setEstimatedPrice(p);
                          }}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: isSelected }}
                          accessibilityLabel={`Ofrecer $${formatCOP(p)} pesos`}
                        >
                          <StatusLed
                            tone={isSelected ? activeModeLed : 'neutral'}
                            polarity={polarity}
                          />
                          <Text
                            style={[
                              styles.priceChipText,
                              TABULAR_NUMS,
                              { color: palette.text },
                            ]}
                          >
                            ${formatCOP(p)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                  Instrucciones para el técnico (opcional)
                </Text>
                <TextInput
                  style={[renderInputStyle, styles.textArea75]}
                  placeholder="Ej: Timbre 402, preguntar por Carlos, portón negro..."
                  placeholderTextColor={palette.textSecondary}
                  value={clientNotes}
                  onChangeText={setClientNotes}
                  multiline
                  accessibilityLabel="Instrucciones para el técnico"
                />

                {/* Summary card */}
                <View
                  style={[
                    styles.summaryCard,
                    raisedCardStyle,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      borderLeftColor: activeModeColor,
                    },
                  ]}
                >
                  <View style={styles.summaryHeader}>
                    <Ionicons name="receipt-outline" size={18} color={accentFg} />
                    <Text style={[styles.summaryTitle, { color: palette.text }]}>
                      Resumen de la cita
                    </Text>
                  </View>

                  <View style={[styles.summaryRow, { borderBottomColor: palette.border }]}>
                    <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
                      Servicio
                    </Text>
                    <Text style={[styles.summaryValue, { color: palette.text }]}>
                      {ALL_SERVICE_TYPES.find((t) => t.key === serviceType)?.label ||
                        'Servicio Técnico'}
                    </Text>
                  </View>

                  {vehicleType ? (
                    <View style={[styles.summaryRow, { borderBottomColor: palette.border }]}>
                      <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
                        Vehículo
                      </Text>
                      <Text style={[styles.summaryValue, TABULAR_NUMS, styles.monoText, { color: palette.text }]}>
                        {vehicleModel ||
                          (vehicleType === 'car'
                            ? 'Carro'
                            : vehicleType === 'motorcycle'
                              ? 'Moto'
                              : 'Carga')}
                        {vehiclePlate ? ` (${vehiclePlate})` : ''}
                      </Text>
                    </View>
                  ) : null}

                  <View style={[styles.summaryRow, { borderBottomColor: palette.border }]}>
                    <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
                      Ubicación
                    </Text>
                    <Text style={[styles.summaryValue, { color: palette.text }]} numberOfLines={1}>
                      {address || 'Ubicación fijada'}
                    </Text>
                  </View>

                  <View style={[styles.summaryRow, { borderBottomColor: palette.border }]}>
                    <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
                      Fecha y Hora
                    </Text>
                    <Text
                      style={[
                        styles.summaryValue,
                        TABULAR_NUMS,
                        styles.monoText,
                        { color: accentFg, fontWeight: '700' },
                      ]}
                    >
                      {formattedScheduledDateTime}
                    </Text>
                  </View>

                  <View style={[styles.summaryRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                    <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>
                      Precio ofrecido
                    </Text>
                    <Text
                      style={[
                        styles.summaryValue,
                        TABULAR_NUMS,
                        styles.monoText,
                        { color: palette.text, fontWeight: '800', fontSize: 14 },
                      ]}
                    >
                      ${formatCOP(estimatedPrice)} COP
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}
          </ScrollView>

          {stepError ? (
            <View
              accessibilityRole="alert"
              style={[
                styles.stepErrorBanner,
                {
                  backgroundColor: palette.bgFlat,
                  borderColor: palette.border,
                  borderLeftColor: COLORS.red,
                },
              ]}
            >
              <Ionicons name="alert-circle-outline" size={16} color={COLORS.red} />
              <Text style={[styles.stepErrorText, { color: palette.text }]}>{stepError}</Text>
            </View>
          ) : null}

          <View
            style={[
              styles.bottomActions,
              {
                backgroundColor: palette.bg,
                borderTopColor: palette.border,
                paddingBottom: 8,
              },
            ]}
          >
            {step > 0 ? (
              <Pressable
                style={({ pressed }) => [
                  styles.backBtn,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
                onPress={() => {
                  setStepError('');
                  setStep((s) => s - 1);
                }}
                accessibilityRole="button"
                accessibilityLabel="Paso anterior"
              >
                <Text style={[styles.backBtnText, { color: palette.text }]}>Atrás</Text>
              </Pressable>
            ) : null}

            <NeuButton
              label={step < 3 ? 'SIGUIENTE →' : 'CONFIRMAR SERVICIO →'}
              tone="surface"
              ledTone={activeModeLed}
              loading={isLoading}
              style={styles.flexOne}
              onPress={step < 3 ? handleNextStep : handleSubmit}
            />
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flexOne: { flex: 1 },
  container: { flex: 1 },
  monoText: { fontFamily: MONO_FONT, ...TABULAR_NUMS },
  rowGap8: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  rowGap10: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  wrapGap8: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  rowCenterGap6: { flexDirection: 'row', alignItems: 'center', gap: 6 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  backHeaderBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '800' },
  headerSpacer: { width: 44 },

  modeRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, marginBottom: 14 },
  modeBtn: {
    flex: 1,
    minHeight: 54,
    borderRadius: RADIUS.control,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    gap: 4,
  },
  modeBtnText: { fontSize: 11, fontWeight: '700', textAlign: 'center' },

  stepsRow: {
    position: 'relative',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingBottom: 16,
  },
  stepsTrackWrap: {
    position: 'absolute',
    left: 44,
    right: 44,
    top: 11,
    height: 2,
    overflow: 'hidden',
  },
  stepsTrackFill: {
    height: '100%',
  },
  stepItem: { alignItems: 'center', gap: 6, zIndex: 1 },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIndexText: { fontSize: 11, fontWeight: '800', fontFamily: MONO_FONT, ...TABULAR_NUMS },
  stepLabel: { fontSize: 11, fontWeight: '700' },

  form: { flex: 1, paddingHorizontal: 20 },
  sectionTitle: { fontSize: 20, fontWeight: '800', marginBottom: 16 },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  typeCard: {
    width: '48%',
    minHeight: 84,
    borderRadius: RADIUS.md,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    gap: 6,
  },
  typeLabel: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
  typeSub: { fontSize: 11, fontWeight: '600', fontFamily: MONO_FONT, ...TABULAR_NUMS },

  inputLabel: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  input: {
    borderRadius: RADIUS.control,
    borderWidth: 1,
    minHeight: 46,
    paddingVertical: 10,
    paddingHorizontal: 14,
    fontSize: 15,
    marginBottom: 14,
  },
  textArea80: { minHeight: 80, textAlignVertical: 'top' },
  textArea75: { minHeight: 75, textAlignVertical: 'top' },

  mechanicsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 10,
  },
  mechanicsBadgeText: {
    color: COLORS.onAmber,
    fontSize: 11,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
  },

  suppliesBox: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderLeftWidth: 3,
    padding: 14,
    marginBottom: 16,
  },
  suppliesOptionCard: {
    flex: 1,
    minHeight: 78,
    borderRadius: RADIUS.control,
    padding: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  suppliesOptionTitle: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  suppliesOptionSub: { fontSize: 10, textAlign: 'center' },

  photoRow: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  photoButton: {
    flex: 1,
    minHeight: 72,
    borderRadius: RADIUS.control,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
  },
  photoButtonText: { fontSize: 13, fontWeight: '700' },
  photoPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  photoPreviewText: { fontSize: 13, fontWeight: '600' },

  locateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  locateBtnText: { fontSize: 14, fontWeight: '700' },
  mapWrap: {
    height: 250,
    marginVertical: 8,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    borderWidth: 1,
  },
  coordsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 14,
  },
  coordsText: { fontSize: 12, fontWeight: '600', fontFamily: MONO_FONT, ...TABULAR_NUMS },

  recoveryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 12,
  },
  recoveryBadgeText: { fontSize: 12, fontWeight: '700' },
  alertBox: {
    padding: 14,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    borderLeftWidth: 3,
    marginBottom: 18,
  },
  alertHint: { fontSize: 12, marginBottom: 10, lineHeight: 17 },
  gpsOption: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    paddingHorizontal: 10,
  },
  gpsOptionHalf: {
    width: '48%',
    minHeight: 44,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    paddingHorizontal: 10,
  },
  gpsOptionText: { fontSize: 13, fontWeight: '700' },
  sectionWell: {
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: 16,
  },

  scheduleModeRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  scheduleModeCard: {
    flex: 1,
    minHeight: 68,
    borderRadius: RADIUS.md,
    padding: 12,
    justifyContent: 'center',
    borderWidth: 1,
  },
  scheduleModeTitle: { fontSize: 14, fontWeight: '700' },
  scheduleModeSub: { fontSize: 11, marginTop: 4 },
  asapChoiceContainer: { marginBottom: 14 },
  asapChoiceRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  asapChoiceBtn: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: RADIUS.control,
    paddingHorizontal: 8,
    borderWidth: 1,
  },
  asapChoiceText: { fontSize: 12, fontWeight: '700', fontFamily: MONO_FONT, ...TABULAR_NUMS },
  asapInfoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: RADIUS.sharp,
    padding: 12,
    borderWidth: 1,
    borderLeftWidth: 3,
  },
  asapInfoText: { flex: 1, fontSize: 12, lineHeight: 17 },

  daysScroll: { gap: 8, paddingBottom: 10, paddingTop: 2 },
  dayCard: {
    width: 64,
    minHeight: 72,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  dayCardLabel: { fontSize: 10, fontWeight: '800', fontFamily: MONO_FONT, ...TABULAR_NUMS },
  dayCardNum: { fontSize: 18, fontWeight: '800', fontFamily: MONO_FONT, ...TABULAR_NUMS, marginVertical: 2 },
  dayCardMonth: { fontSize: 10, fontWeight: '700', fontFamily: MONO_FONT, ...TABULAR_NUMS },

  slotHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 8,
  },
  toggleCustomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 8,
  },
  toggleCustomText: { fontSize: 12, fontWeight: '700' },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: RADIUS.sharp,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderLeftWidth: 3,
  },
  warningBannerText: { flex: 1, fontSize: 12, lineHeight: 17 },

  slotsContainer: { gap: 10, marginBottom: 14 },
  slotGroupTitle: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  slotsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotChip: {
    width: '31%',
    minHeight: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotChipText: { fontSize: 12, fontWeight: '700', fontFamily: MONO_FONT, ...TABULAR_NUMS },

  customTimeContainer: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    marginBottom: 14,
  },
  customTimeLabel: { fontSize: 12, fontWeight: '700' },
  customPillsScroll: { gap: 6, paddingVertical: 2 },
  customPill: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customPillText: { fontSize: 13, fontWeight: '700', fontFamily: MONO_FONT, ...TABULAR_NUMS },
  customAmPmRow: { flexDirection: 'row', gap: 8 },
  customAmPmBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customAmPmText: { fontSize: 13, fontWeight: '700' },

  priceSection: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
  },
  priceSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  priceSectionTitle: { fontSize: 14, fontWeight: '800' },
  priceMinBadge: { fontSize: 11, fontWeight: '700', fontFamily: MONO_FONT, ...TABULAR_NUMS },
  priceHelperText: { fontSize: 12, marginBottom: 10, lineHeight: 17 },
  priceInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  priceCurrencyPrefix: { fontSize: 16, fontWeight: '800', marginRight: 6 },
  priceInputField: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    paddingVertical: 8,
  },
  priceCurrencySuffixBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  priceCurrencySuffixText: { fontSize: 11, fontWeight: '700', fontFamily: MONO_FONT, ...TABULAR_NUMS },
  priceChipsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  priceChip: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  priceChipText: { fontSize: 12, fontWeight: '700', fontFamily: MONO_FONT, ...TABULAR_NUMS },

  summaryCard: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderLeftWidth: 3,
    padding: 16,
    marginTop: 6,
    marginBottom: 16,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  summaryTitle: { fontSize: 15, fontWeight: '800' },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  summaryLabel: { fontSize: 12, fontWeight: '600' },
  summaryValue: { fontSize: 12, fontWeight: '700', flex: 1, textAlign: 'right' },

  stepErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: RADIUS.sharp,
  },
  stepErrorText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  bottomActions: {
    flexDirection: 'row',
    gap: SPACING.md,
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  backBtn: {
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  backBtnText: { fontSize: 14, fontWeight: '700' },
  mb12: { marginBottom: 12 },
});
