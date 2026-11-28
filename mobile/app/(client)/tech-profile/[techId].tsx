import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  DOCK_CLEARANCE,
  MONO_FONT,
  NEU,
  RADIUS,
  SPACING,
  TABULAR_NUMS,
} from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';
import { NeuFlatReadout, StatusLed } from '@/components/neu';
import { API_URL, fetchWithAuth } from '@/lib/api';

interface PublicTechProfile {
  id?: string;
  full_name: string;
  avatar_url?: string | null;
  is_verified?: boolean;
  completed_services?: number;
  specializations?: string[];
}

interface TechRatingItem {
  id?: string;
  client_name?: string | null;
  rating: number;
  comment?: string | null;
  created_at: string;
}

interface TechRatingStats {
  average_rating?: number | null;
  total_ratings?: number;
  rating_distribution?: Record<string, number>;
}

export default function TechPublicProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const amberFg = isDark ? palette.amber : accentFg;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;

  const { techId } = useLocalSearchParams<{ techId: string }>();
  const [tech, setTech] = useState<PublicTechProfile | null>(null);
  const [ratings, setRatings] = useState<TechRatingItem[]>([]);
  const [stats, setStats] = useState<TechRatingStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const staticUrl = API_URL.replace(/\/api\/?$/, '');

  useEffect(() => {
    (async () => {
      try {
        const [profileRes, ratingsRes, statsRes] = await Promise.all([
          fetchWithAuth(`/technicians/${techId}/public`),
          fetchWithAuth(`/ratings/technicians/${techId}?page_size=5`),
          fetchWithAuth(`/ratings/technicians/${techId}/stats`),
        ]);
        if (profileRes.ok) {
          const profileData = (await profileRes.json()) as PublicTechProfile;
          setTech(profileData);
        }
        if (ratingsRes.ok) {
          const ratingsData = (await ratingsRes.json()) as { ratings?: TechRatingItem[] };
          setRatings(ratingsData.ratings || []);
        }
        if (statsRes.ok) {
          const statsData = (await statsRes.json()) as TechRatingStats;
          setStats(statsData);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    })();
  }, [techId]);

  if (isLoading) {
    return (
      <View style={[styles.centered, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={accentFg} />
      </View>
    );
  }

  if (!tech) {
    return (
      <View style={[styles.centered, { backgroundColor: palette.bg }]}>
        <Text style={[styles.emptyMessage, { color: palette.textSecondary }]}>
          Perfil no disponible
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Volver"
          onPress={() => router.back()}
          style={[
            raisedSmSurface,
            styles.emptyBackBtn,
            { borderColor: palette.borderNeutral },
          ]}
        >
          <Text style={[styles.emptyBackText, { color: accentFg }]}>Volver</Text>
        </Pressable>
      </View>
    );
  }

  const avgRating = stats?.average_rating ? Number(stats.average_rating).toFixed(1) : '—';
  const totalRatings = stats?.total_ratings || 0;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: palette.bg }]}
      contentContainerStyle={{ paddingBottom: DOCK_CLEARANCE }}
    >
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + SPACING.sm, borderBottomColor: palette.borderNeutral },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Volver"
          onPress={() => router.back()}
          style={[raisedSmSurface, styles.backBtn, { borderColor: palette.borderNeutral }]}
        >
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: palette.text }]}>Perfil del Técnico</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Profile Card */}
      <View style={styles.profileCard}>
        {tech.avatar_url ? (
          <Image
            source={{
              uri: tech.avatar_url.startsWith('http')
                ? tech.avatar_url
                : `${staticUrl}${tech.avatar_url}`,
            }}
            style={[styles.avatar, { borderColor: palette.borderNeutral }]}
          />
        ) : (
          <View
            style={[
              styles.avatar,
              {
                backgroundColor: palette.surface,
                borderColor: palette.borderNeutral,
              },
            ]}
          >
            <Text style={[styles.avatarText, { color: palette.text }]}>
              {tech.full_name?.[0]?.toUpperCase() || 'T'}
            </Text>
          </View>
        )}
        <Text style={[styles.name, { color: palette.text }]}>{tech.full_name}</Text>
        {tech.is_verified && (
          <NeuFlatReadout style={styles.verifiedBadge}>
            <StatusLed tone="violet" />
            <Ionicons name="shield-checkmark" size={14} color={accentFg} />
            <Text style={[styles.verifiedText, { color: palette.text }]}>
              Técnico certificado ORVA
            </Text>
          </NeuFlatReadout>
        )}
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <NeuFlatReadout style={styles.statCard}>
          <Ionicons name="star" size={18} color={amberFg} />
          <Text style={[styles.statNumber, { color: palette.text }]}>{avgRating}</Text>
          <Text style={[styles.statLabel, { color: palette.textSecondary }]}>RATING</Text>
        </NeuFlatReadout>
        <NeuFlatReadout style={styles.statCard}>
          <Ionicons name="chatbubble-outline" size={18} color={accentFg} />
          <Text style={[styles.statNumber, { color: palette.text }]}>{totalRatings}</Text>
          <Text style={[styles.statLabel, { color: palette.textSecondary }]}>RESEÑAS</Text>
        </NeuFlatReadout>
        <NeuFlatReadout style={styles.statCard}>
          <Ionicons name="checkmark-done" size={18} color={accentFg} />
          <Text style={[styles.statNumber, { color: palette.text }]}>
            {tech.completed_services || 0}
          </Text>
          <Text style={[styles.statLabel, { color: palette.textSecondary }]}>SERVICIOS</Text>
        </NeuFlatReadout>
      </View>

      {/* Specializations */}
      {tech.specializations && tech.specializations.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
            01 / ESPECIALIDADES
          </Text>
          <View style={styles.tagsRow}>
            {tech.specializations.map((spec, i) => (
              <View
                key={`${spec}-${i}`}
                style={[
                  styles.tag,
                  {
                    backgroundColor: palette.bgFlat,
                    borderColor: palette.borderNeutral,
                  },
                ]}
              >
                <Text style={[styles.tagText, { color: palette.text }]}>
                  {spec.replace(/_/g, ' ')}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Rating Distribution */}
      {stats && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
            02 / DISTRIBUCIÓN DE CALIFICACIONES
          </Text>
          {[5, 4, 3, 2, 1].map((star) => {
            const count = stats.rating_distribution?.[String(star)] || 0;
            const pct = totalRatings > 0 ? (count / totalRatings) * 100 : 0;
            return (
              <View key={star} style={styles.distRow}>
                <Text style={[styles.distStar, { color: amberFg }]}>{star}★</Text>
                <View style={[styles.distBar, { backgroundColor: palette.sunken }]}>
                  <View
                    style={[
                      styles.distFill,
                      { width: `${pct}%`, backgroundColor: amberFg },
                    ]}
                  />
                </View>
                <Text style={[styles.distCount, { color: palette.textSecondary }]}>{count}</Text>
              </View>
            );
          })}
        </View>
      )}

      {/* Reviews */}
      {ratings.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
            03 / RESEÑAS RECIENTES
          </Text>
          {ratings.map((r, i) => (
            <NeuFlatReadout key={r.id ?? `rating-${i}`} style={styles.reviewCard}>
              <View style={styles.reviewHeader}>
                <Text style={[styles.reviewName, { color: palette.text }]}>
                  {r.client_name || 'Cliente'}
                </Text>
                <View style={styles.reviewStars}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Ionicons
                      key={s}
                      name={s <= r.rating ? 'star' : 'star-outline'}
                      size={12}
                      color={amberFg}
                    />
                  ))}
                </View>
              </View>
              {r.comment ? (
                <Text style={[styles.reviewComment, { color: palette.textSecondary }]}>
                  {r.comment}
                </Text>
              ) : null}
              <Text style={[styles.reviewDate, { color: palette.textSecondary }]}>
                {new Date(r.created_at).toLocaleDateString('es-CO', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </Text>
            </NeuFlatReadout>
          ))}
        </View>
      )}
    </ScrollView>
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
    padding: 24,
  },
  emptyMessage: {
    fontSize: 15,
    fontWeight: '600',
  },
  emptyBackBtn: {
    marginTop: 16,
    minHeight: 44,
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: RADIUS.control,
  },
  emptyBackText: {
    fontSize: 14,
    fontWeight: '700',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  headerSpacer: {
    width: 44,
  },
  profileCard: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 20,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
  },
  avatarText: {
    fontSize: 34,
    fontWeight: '800',
  },
  name: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 14,
    textAlign: 'center',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  verifiedText: {
    fontSize: 12,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    padding: 14,
    alignItems: 'center',
    gap: 6,
  },
  statNumber: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 20,
    fontWeight: '800',
  },
  statLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  section: {
    marginHorizontal: 20,
    marginBottom: 22,
  },
  sectionTitle: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    marginBottom: 12,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    borderRadius: RADIUS.none,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  distRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  distStar: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 12,
    fontWeight: '700',
    width: 26,
  },
  distBar: {
    flex: 1,
    height: 6,
    borderRadius: RADIUS.none,
    overflow: 'hidden',
  },
  distFill: {
    height: '100%',
    borderRadius: RADIUS.none,
  },
  distCount: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
    width: 26,
    textAlign: 'right',
  },
  reviewCard: {
    padding: 14,
    marginBottom: 10,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  reviewName: {
    fontSize: 14,
    fontWeight: '700',
  },
  reviewStars: {
    flexDirection: 'row',
    gap: 2,
  },
  reviewComment: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 6,
  },
  reviewDate: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
  },
});
