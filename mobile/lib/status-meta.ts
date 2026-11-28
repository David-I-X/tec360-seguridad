import { type Ionicons } from '@expo/vector-icons';
import { type LedTone } from '@/components/neu';

type IconName = keyof typeof Ionicons.glyphMap;

export type ServiceStatusVariant = 'primary' | 'amber' | 'red' | 'neutral';

export interface ServiceStatusMeta {
  label: string;
  icon: IconName;
  ledTone: LedTone;
  variant: ServiceStatusVariant;
}

export interface ServiceProgressStep {
  key: 'assigned' | 'en_route' | 'arrived' | 'in_progress' | 'completed';
  label: string;
  waitingLabel: string;
  icon: IconName;
  waitingIcon: IconName;
  detail: string;
}

export const SERVICE_STATUS_META: Record<string, ServiceStatusMeta> = {
  pending: {
    label: 'Pendiente',
    icon: 'time-outline',
    ledTone: 'amber',
    variant: 'amber',
  },
  quoted: {
    label: 'Con Cotizaciones',
    icon: 'document-text-outline',
    ledTone: 'violet',
    variant: 'primary',
  },
  assigned: {
    label: 'Asignado',
    icon: 'notifications-outline',
    ledTone: 'amber',
    variant: 'amber',
  },
  en_route: {
    label: 'En camino',
    icon: 'navigate-outline',
    ledTone: 'amber',
    variant: 'amber',
  },
  arrived: {
    label: 'Llegó al sitio',
    icon: 'location-outline',
    ledTone: 'amber',
    variant: 'amber',
  },
  in_progress: {
    label: 'En progreso',
    icon: 'construct-outline',
    ledTone: 'amber',
    variant: 'amber',
  },
  completed: {
    label: 'Completado',
    icon: 'checkmark-circle-outline',
    ledTone: 'violet',
    variant: 'primary',
  },
  confirmed: {
    label: 'Completado',
    icon: 'checkmark-done-circle-outline',
    ledTone: 'violet',
    variant: 'primary',
  },
  cancelled: {
    label: 'Cancelado',
    icon: 'close-circle-outline',
    ledTone: 'red',
    variant: 'red',
  },
};

export function getServiceStatusMeta(status?: string | null): ServiceStatusMeta {
  if (!status) return SERVICE_STATUS_META.pending;
  return SERVICE_STATUS_META[status] ?? SERVICE_STATUS_META.pending;
}

export const SERVICE_PROGRESS_STEPS: readonly ServiceProgressStep[] = [
  {
    key: 'assigned',
    label: 'Técnico asignado',
    waitingLabel: 'Técnico asignado',
    icon: 'notifications-outline',
    waitingIcon: 'notifications-outline',
    detail: 'Tu técnico aceptó el servicio',
  },
  {
    key: 'en_route',
    label: 'En camino',
    waitingLabel: 'En camino',
    icon: 'navigate-outline',
    waitingIcon: 'car-outline',
    detail: 'El técnico está en ruta satelital',
  },
  {
    key: 'arrived',
    label: 'Llegó al sitio',
    waitingLabel: 'Llegó',
    icon: 'location-outline',
    waitingIcon: 'location-outline',
    detail: 'El técnico está en tu ubicación',
  },
  {
    key: 'in_progress',
    label: 'En progreso',
    waitingLabel: 'Trabajando',
    icon: 'construct-outline',
    waitingIcon: 'construct-outline',
    detail: 'El servicio está ejecutándose',
  },
  {
    key: 'completed',
    label: 'Completado',
    waitingLabel: 'Completado',
    icon: 'checkmark-circle-outline',
    waitingIcon: 'checkmark-circle-outline',
    detail: 'Servicio terminado exitosamente',
  },
];

export function getServiceStepIndex(status?: string | null): number {
  if (!status) return -1;
  if (status === 'confirmed') return SERVICE_PROGRESS_STEPS.length - 1;
  return SERVICE_PROGRESS_STEPS.findIndex((step) => step.key === status);
}

export interface FleetStatusMeta {
  label: string;
  ledTone: LedTone;
}

const FLEET_STATUS_META: Record<string, FleetStatusMeta> = {
  active: { label: 'ACTIVO', ledTone: 'violet' },
  gps_fixed: { label: 'GPS FIJADO', ledTone: 'violet' },
  installed: { label: 'INSTALADO', ledTone: 'violet' },
  pending_provision: { label: 'PENDIENTE SMS', ledTone: 'amber' },
  pending: { label: 'PENDIENTE SMS', ledTone: 'amber' },
  provisioning: { label: 'PROVISIONANDO', ledTone: 'amber' },
  grace_period: { label: 'GRACIA 5D', ledTone: 'amber' },
  offline: { label: 'SIN SEÑAL', ledTone: 'red' },
  inactive: { label: 'INACTIVO', ledTone: 'neutral' },
  suspended: { label: 'SUSPENDIDO', ledTone: 'red' },
  sim_expired: { label: 'SIM EXPIRADA', ledTone: 'red' },
  cancelled: { label: 'CANCELADO', ledTone: 'red' },
};

export function getFleetStatusMeta(status?: string | null): FleetStatusMeta {
  if (!status) return { label: 'EN REVISIÓN', ledTone: 'neutral' };
  return FLEET_STATUS_META[status] ?? { label: 'EN REVISIÓN', ledTone: 'neutral' };
}
