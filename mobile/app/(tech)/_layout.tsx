import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { type Href, Tabs, useRouter } from 'expo-router';
import { NeuTabBar, type DockTab } from '@/components/neu';
import { fetchWithAuth } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useAppTheme } from '@/lib/theme-context';

const TECH_TABS: DockTab[] = [
  { name: 'dashboard', label: 'Inicio', icon: 'home-outline', iconActive: 'home' },
  { name: 'gps', label: 'GPS', icon: 'hardware-chip-outline', iconActive: 'hardware-chip' },
  { name: 'wallet', label: 'Billetera', icon: 'wallet-outline', iconActive: 'wallet' },
  { name: 'profile', label: 'Perfil', icon: 'person-outline', iconActive: 'person' },
];

const WORKSHOP_TABS: DockTab[] = [
  { name: 'taller', label: 'Mi Taller', icon: 'business-outline', iconActive: 'business' },
  { name: 'gps', label: 'GPS', icon: 'hardware-chip-outline', iconActive: 'hardware-chip' },
  { name: 'wallet', label: 'Billetera', icon: 'wallet-outline', iconActive: 'wallet' },
  { name: 'profile', label: 'Perfil', icon: 'person-outline', iconActive: 'person' },
];

const ACTIVE_STATUSES = ['assigned', 'en_route', 'arrived', 'in_progress'];
const TALLER_ROUTE = '/(tech)/taller' as unknown as Href;
const JOBS_ROUTE: Href = '/(tech)/jobs';

interface ActiveServiceItem {
  id?: string | number;
  status?: string;
}

/** Finds the technician's service in progress, if any. */
async function findActiveServiceId(): Promise<string | null> {
  try {
    const res = await fetchWithAuth('/services?page_size=20');
    if (!res.ok) return null;
    const data = (await res.json()) as {
      services?: ActiveServiceItem[];
      items?: ActiveServiceItem[];
    };
    const list = data.services || data.items || [];
    const active = list.find((s) => s.status && ACTIVE_STATUSES.includes(s.status));
    return active?.id ? String(active.id) : null;
  } catch {
    return null;
  }
}

export default function TechLayout() {
  const router = useRouter();
  const { user } = useAuth();
  const { palette } = useAppTheme();
  const isWorkshopOwner = user?.role === 'company_admin';
  const [activeId, setActiveId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const id = await findActiveServiceId();
    setActiveId(id);
    return id;
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 45000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refresh();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [refresh]);

  // Centre action: jump into the service in progress; with none, open the jobs list or workshop console.
  const openActive = useCallback(async () => {
    if (isWorkshopOwner) {
      router.navigate(TALLER_ROUTE);
      return;
    }
    const id = activeId ?? (await refresh());
    if (id) router.navigate(`/(tech)/service/${id}` as Href);
    else router.navigate(JOBS_ROUTE);
  }, [activeId, isWorkshopOwner, refresh, router]);

  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: palette.bg } }}
      tabBar={(props) => (
        <NeuTabBar
          {...props}
          tabs={isWorkshopOwner ? WORKSHOP_TABS : TECH_TABS}
          showLabels
          action={{
            label: isWorkshopOwner
              ? 'Consola de Taller y Subcuentas'
              : activeId
                ? 'Abrir servicio en curso'
                : 'Ver trabajos disponibles',
            icon: 'add',
            activeRoute: isWorkshopOwner ? 'taller' : 'service/[id]',
            onPress: openActive,
          }}
        />
      )}
    >
      <Tabs.Screen name="dashboard" options={{ title: 'Inicio' }} />
      <Tabs.Screen name="taller" options={{ title: 'Mi Taller' }} />
      <Tabs.Screen name="gps" options={{ title: 'Wizard GPS' }} />
      <Tabs.Screen name="wallet" options={{ title: 'Billetera' }} />
      <Tabs.Screen name="profile" options={{ title: 'Perfil' }} />
      {/* Hidden routes */}
      <Tabs.Screen name="jobs" options={{ href: null }} />
      <Tabs.Screen name="service/[id]" options={{ href: null }} />
      <Tabs.Screen name="quotations" options={{ href: null }} />
      <Tabs.Screen name="quotation/[id]/index" options={{ href: null }} />
      <Tabs.Screen name="quotation/[id]/new" options={{ href: null }} />
      <Tabs.Screen name="edit-profile" options={{ href: null }} />
      <Tabs.Screen name="support" options={{ href: null }} />
      <Tabs.Screen name="chat/[serviceId]" options={{ href: null }} />
      <Tabs.Screen name="escuela/index" options={{ href: null, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="escuela/[slug]" options={{ href: null, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen
        name="escuela/[slug]/leccion/[lessonSlug]"
        options={{ href: null, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="escuela/[slug]/quiz"
        options={{ href: null, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="escuela/certificado/[code]"
        options={{ href: null, tabBarStyle: { display: 'none' } }}
      />
    </Tabs>
  );
}
