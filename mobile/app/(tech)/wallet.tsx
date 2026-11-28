import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { useFocusEffect } from 'expo-router';
import {
  DOCK_CLEARANCE,
  MONO_FONT,
  NEU,
  RADIUS,
  SPACING,
  TABULAR_NUMS,
} from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';
import { type LedTone, NeuButton, NeuFlatReadout, NeuIcon, StatusLed } from '@/components/neu';
import {
  fetchWithAuth,
  getMyTopUpRequests,
  subscribeUserTopUpEvents,
  type TopUpRequestItem,
} from '@/lib/api';
import { BreBTopUpModal } from '@/components/topup/BreBTopUpModal';

type IconName = keyof typeof Ionicons.glyphMap;

interface BalanceData {
  technician_id?: string;
  balance: number;
  total_recharged?: number;
  total_consumed?: number;
  free_services_remaining: number;
  commission_rate: number;
  can_accept_services: boolean;
  welcome_bonus_granted?: boolean;
  welcome_bonus_amount?: number;
  is_organization_wallet?: boolean;
  organization_name?: string | null;
  org_wallet_balance?: number | null;
  credit_quota?: number | null;
  quota_used?: number | null;
  quota_remaining?: number | null;
  dispatch_mode?: 'manual' | 'direct' | null;
}

interface CreditTransaction {
  id: string;
  technician_id: string;
  amount: number;
  transaction_type: string;
  description: string;
  external_reference?: string;
  balance_after: number;
  created_at: string;
}

function formatCOP(num: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
  }).format(num);
}

function showWelcomeBonusAlert(bonusAmount = 200000): void {
  Alert.alert(
    'Bono de bienvenida de $200.000 COP',
    `Acreditamos ${formatCOP(bonusAmount)} COP en tu billetera operativa para aceptar servicios desde el primer día.\n\n• Bono acreditado: +${formatCOP(bonusAmount)} COP\n• Comisión por servicio: 10%\n• Cobertura operativa: ${formatCOP(bonusAmount * 10)} COP`,
    [{ text: 'Entendido', style: 'default' }]
  );
}

function getTransactionIcon(type: string, amount: number): IconName {
  if (type === 'recharge' || type === 'bonus') return 'arrow-down-outline';
  if (type === 'commission') return 'flash-outline';
  if (type === 'penalty') return 'warning-outline';
  return amount > 0 ? 'arrow-down-outline' : 'arrow-up-outline';
}

function getTransactionLed(type: string, amount: number): LedTone {
  if (type === 'recharge' || type === 'bonus') return 'violet';
  if (type === 'commission') return 'amber';
  if (type === 'penalty') return 'red';
  return amount > 0 ? 'violet' : 'neutral';
}

export default function WalletScreen() {
  const { palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;

  const [balance, setBalance] = useState<BalanceData | null>(null);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [topUpRequests, setTopUpRequests] = useState<TopUpRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [rechargeModalVisible, setRechargeModalVisible] = useState(false);

  const welcomeShownRef = useRef(false);

  const showReportAlert = () => {
    const bal = balance?.balance ?? 200000;
    const recharged = balance?.total_recharged ?? 200000;
    const consumed = balance?.total_consumed ?? 0;
    const rate = (balance?.commission_rate ?? 0.1) * 100;
    Alert.alert(
      'Reporte Operativo de Billetera',
      `• Saldo disponible: ${formatCOP(bal)} COP\n• Bono de bienvenida: $200.000 COP\n• Total acreditado: ${formatCOP(recharged)} COP\n• Consumido en comisiones: ${formatCOP(consumed)} COP\n• Tarifa de comisión: ${rate.toFixed(0)}% por servicio`,
      [{ text: 'Cerrar', style: 'cancel' }]
    );
  };

  const fetchData = useCallback(async () => {
    try {
      const [balRes, txnRes, reqsData] = await Promise.all([
        fetchWithAuth('/credits/balance'),
        fetchWithAuth('/credits/transactions?limit=50'),
        getMyTopUpRequests(5).catch(() => [] as TopUpRequestItem[]),
      ]);

      if (balRes.ok) {
        const balData = (await balRes.json()) as BalanceData;
        setBalance(balData);
        if (!welcomeShownRef.current && !balData.is_organization_wallet) {
          welcomeShownRef.current = true;
          showWelcomeBonusAlert(balData.welcome_bonus_amount || 200000);
        }
      }
      if (txnRes.ok) {
        const txnData = (await txnRes.json()) as CreditTransaction[];
        setTransactions(txnData);
      }
      setTopUpRequests(reqsData);
    } catch (e) {
      console.error('[Wallet] Error loading data:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const hasPendingTopUp = topUpRequests.some((r) => r.status === 'pending');

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );

  useEffect(() => {
    if (!hasPendingTopUp) return;

    const unsubscribeWs = subscribeUserTopUpEvents(fetchData);
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') fetchData();
    });
    const notifSub = Notifications.addNotificationReceivedListener((notif) => {
      if (notif.request.content.data?.notification_type === 'credit_topup') {
        fetchData();
      }
    });

    return () => {
      unsubscribeWs();
      appSub.remove();
      notifSub.remove();
    };
  }, [fetchData, hasPendingTopUp]);

  // Al recibir push aunque no hubiera foco completo, mantenerse al día sin polling.
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      if (response.notification.request.content.data?.notification_type === 'credit_topup') {
        fetchData();
      }
    });
    return () => sub.remove();
  }, [fetchData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const todayIn = transactions
    .filter((t) => new Date(t.created_at) >= todayStart && t.amount > 0)
    .reduce((sum, t) => sum + t.amount, 0);

  const todayOut = transactions
    .filter((t) => new Date(t.created_at) >= todayStart && t.amount < 0)
    .reduce((sum, t) => sum + Math.abs(t.amount), 0);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: palette.bg }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: palette.borderNeutral }]}>
        <View>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Mi Billetera</Text>
          <Text style={[styles.headerSubtitle, { color: palette.textSecondary }]}>
            Gestiona tus créditos y recargas
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Actualizar billetera"
          style={({ pressed }) => [
            raisedSmSurface,
            pressed && insetSurface,
            styles.headerBtn,
          ]}
          onPress={onRefresh}
        >
          <Ionicons name="refresh" size={20} color={palette.text} />
        </Pressable>
      </View>

      {loading && !balance ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="large" color={accentFg} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={palette.text}
              colors={[accentFg]}
              progressBackgroundColor={palette.surface}
            />
          }
        >
          {/* Balance Card (Flat Chassis + Operational Readout) */}
          <NeuFlatReadout style={styles.balanceCard}>
            <View style={styles.directTagRow}>
              <StatusLed tone="violet" />
              <Text style={[styles.directTagText, { color: palette.textSecondary }]}>
                RECAUDO DIRECTO · CERO DISPERSIONES
              </Text>
            </View>
            <Text style={[styles.balanceLabel, { color: palette.textSecondary }]}>
              {balance?.is_organization_wallet
                ? `Cupo Operativo · ${balance.organization_name || 'Tu Taller'}`
                : 'Saldo Disponible'}
            </Text>
            <Text style={[styles.balanceAmount, { color: palette.text }]}>
              {balance ? formatCOP(balance.balance) : '$0'}
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ver detalle de bono operativo y cobertura"
              style={styles.bonusBtn}
              onPress={() => showWelcomeBonusAlert(balance?.welcome_bonus_amount || 200000)}
            >
              <Text style={[styles.freeServicesLabel, { color: accentFg }]}>
                {balance?.is_organization_wallet
                  ? `Saldo Taller: ${formatCOP(balance.org_wallet_balance || 0)} · Cupo usado: ${formatCOP(balance.quota_used || 0)}${
                      balance.credit_quota !== null && balance.credit_quota !== undefined
                        ? ` / ${formatCOP(balance.credit_quota)}`
                        : ' (Sin tope)'
                    } · Despacho: ${
                      balance.dispatch_mode === 'direct' ? 'Directo' : 'Asignado por Taller'
                    }`
                  : 'Bono operativo de bienvenida $200.000 COP activo'}
              </Text>
            </Pressable>

            <View style={styles.actionsRow}>
              <NeuButton
                label="RECARGAR →"
                tone="primary"
                ledTone="violet"
                onPress={() => setRechargeModalVisible(true)}
                style={styles.actionFlex}
              />
              <NeuButton
                label="REPORTE"
                tone="surface"
                ledTone="amber"
                onPress={showReportAlert}
                style={styles.actionFlex}
              />
            </View>

            <NeuFlatReadout style={[styles.statsRow, { backgroundColor: palette.bg }]}>
              <View style={styles.statBox}>
                <View style={styles.statLabelRow}>
                  <StatusLed tone="violet" />
                  <Text style={[styles.statLabel, { color: palette.textSecondary }]}>
                    GANADO HOY
                  </Text>
                </View>
                <Text style={[styles.statValue, { color: palette.text }]}>
                  +{formatCOP(todayIn)}
                </Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: palette.borderNeutral }]} />
              <View style={styles.statBox}>
                <View style={styles.statLabelRow}>
                  <StatusLed tone="red" />
                  <Text style={[styles.statLabel, { color: palette.textSecondary }]}>
                    GASTADO HOY
                  </Text>
                </View>
                <Text style={[styles.statValue, { color: palette.text }]}>
                  -{formatCOP(todayOut)}
                </Text>
              </View>
            </NeuFlatReadout>
          </NeuFlatReadout>

          {/* Recargas pendientes o recientes */}
          {topUpRequests.length > 0 && (
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
                01 / SOLICITUDES DE RECARGA BRE-B
              </Text>
              {topUpRequests.map((req) => {
                const isPending = req.status === 'pending';
                const isApproved = req.status === 'approved';
                const ledTone: LedTone = isPending ? 'amber' : isApproved ? 'violet' : 'red';
                const statusLabel = isPending
                  ? 'En revisión'
                  : isApproved
                    ? 'Aprobada'
                    : 'Rechazada';

                const iso = /([zZ]|[+-]\d{2}:?\d{2})$/.test(req.created_at)
                  ? req.created_at
                  : `${req.created_at}Z`;
                const dt = new Date(iso);

                return (
                  <NeuFlatReadout key={req.id} style={styles.txnItem}>
                    <StatusLed tone={ledTone} />
                    <NeuIcon
                      name={
                        isPending
                          ? 'time-outline'
                          : isApproved
                            ? 'checkmark-circle-outline'
                            : 'close-circle-outline'
                      }
                      size={40}
                      inset
                      color={accentFg}
                    />
                    <View style={styles.txnInfo}>
                      <Text style={[styles.txnDesc, { color: palette.text }]} numberOfLines={1}>
                        Recarga {formatCOP(req.amount)}
                        {req.reference_hint ? ` · Ref ${req.reference_hint}` : ''}
                      </Text>
                      <Text
                        style={[styles.txnDate, { color: palette.textSecondary }]}
                        numberOfLines={2}
                      >
                        {req.reject_reason
                          ? req.reject_reason
                          : `${dt.toLocaleDateString()} ${dt.toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`}
                      </Text>
                    </View>
                    <View style={styles.txnAmountWrap}>
                      <Text style={[styles.txnStatusLabel, { color: palette.text }]}>
                        {statusLabel}
                      </Text>
                    </View>
                  </NeuFlatReadout>
                );
              })}
            </View>
          )}

          {/* Transactions list */}
          <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
            {topUpRequests.length > 0 ? '02 / HISTORIAL RECIENTE' : '01 / HISTORIAL RECIENTE'}
          </Text>

          {transactions.length === 0 ? (
            <NeuFlatReadout style={styles.emptyState}>
              <NeuIcon name="wallet-outline" size={52} inset color={accentFg} />
              <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
                Aún no tienes transacciones registradas
              </Text>
            </NeuFlatReadout>
          ) : (
            transactions.map((txn) => {
              const isPositive = txn.amount > 0;
              const ledTone = getTransactionLed(txn.transaction_type, txn.amount);

              return (
                <NeuFlatReadout key={txn.id} style={styles.txnItem}>
                  <StatusLed tone={ledTone} />
                  <NeuIcon
                    name={getTransactionIcon(txn.transaction_type, txn.amount)}
                    size={40}
                    inset
                    color={accentFg}
                  />
                  <View style={styles.txnInfo}>
                    <Text style={[styles.txnDesc, { color: palette.text }]} numberOfLines={1}>
                      {txn.description || 'Transacción'}
                    </Text>
                    <Text style={[styles.txnDate, { color: palette.textSecondary }]}>
                      {new Date(txn.created_at).toLocaleDateString()}{' '}
                      {new Date(txn.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>
                  <View style={styles.txnAmountWrap}>
                    <Text style={[styles.txnAmount, { color: palette.text }]}>
                      {isPositive ? '+' : ''}
                      {formatCOP(txn.amount)}
                    </Text>
                    <Text style={[styles.txnBalance, { color: palette.textSecondary }]}>
                      Saldo: {formatCOP(txn.balance_after)}
                    </Text>
                  </View>
                </NeuFlatReadout>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Recarga Bre-B con comprobante */}
      <BreBTopUpModal
        visible={rechargeModalVisible}
        onClose={() => setRechargeModalVisible(false)}
        onSubmitted={fetchData}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loaderBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: SPACING.sm + 4,
    marginBottom: 8,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  headerBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: DOCK_CLEARANCE,
  },
  balanceCard: {
    padding: 18,
    marginBottom: 20,
  },
  directTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  directTagText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  balanceLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  balanceAmount: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 32,
    fontWeight: '800',
    marginVertical: 6,
  },
  bonusBtn: {
    minHeight: 44,
    justifyContent: 'center',
    marginBottom: 6,
  },
  freeServicesLabel: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
    marginBottom: 16,
  },
  actionFlex: {
    flex: 1,
  },
  statsRow: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  statLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statDivider: {
    width: 1,
  },
  statLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  statValue: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 14,
    fontWeight: '800',
  },
  sectionBlock: {
    marginBottom: 14,
  },
  sectionTitle: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 12,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 36,
    paddingHorizontal: 20,
    gap: 10,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
  },
  txnItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    marginBottom: 10,
  },
  txnInfo: {
    flex: 1,
  },
  txnDesc: {
    fontWeight: '700',
    fontSize: 14,
  },
  txnDate: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    marginTop: 3,
  },
  txnAmountWrap: {
    alignItems: 'flex-end',
  },
  txnStatusLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
  },
  txnAmount: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontWeight: '800',
    fontSize: 14,
  },
  txnBalance: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    marginTop: 2,
  },
});
