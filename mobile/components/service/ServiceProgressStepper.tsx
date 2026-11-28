import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusLed } from '@/components/neu';
import { COLORS, MONO_FONT, RADIUS, TABULAR_NUMS } from '@/constants/theme';
import { getServiceStepIndex, SERVICE_PROGRESS_STEPS } from '@/lib/status-meta';
import { useAppTheme } from '@/lib/theme-context';

interface ServiceProgressStepperProps {
  status: string;
  showActiveBanner?: boolean;
  compactLabels?: boolean;
}

export default function ServiceProgressStepper({
  status,
  showActiveBanner = false,
  compactLabels = false,
}: ServiceProgressStepperProps) {
  const { palette, polarity, isDark } = useAppTheme();
  const currentIndex = getServiceStepIndex(status);
  const activeStep = currentIndex >= 0 ? SERVICE_PROGRESS_STEPS[currentIndex] : undefined;
  const accentBorder = isDark ? '#E2E8F0' : '#0B0B0D';
  const accentFg = isDark ? palette.text : palette.primary;

  return (
    <View style={styles.timelineContainer}>
      {showActiveBanner && activeStep ? (
        <View
          style={[
            styles.activeStepBanner,
            {
              backgroundColor: palette.bgFlat,
              borderColor: palette.border,
              borderLeftColor: isDark ? COLORS.amber : accentBorder,
            },
          ]}
        >
          <Ionicons name={activeStep.icon} size={20} color={accentFg} />
          <View style={styles.flexOne}>
            <Text style={[styles.activeStepLabel, { color: palette.text }]}>
              {activeStep.label}
            </Text>
            <Text style={[styles.activeStepDetail, { color: palette.textSecondary }]}>
              {activeStep.detail}
            </Text>
          </View>
        </View>
      ) : null}

      {SERVICE_PROGRESS_STEPS.map((step, i) => {
        const done = i < currentIndex;
        const active = i === currentIndex;
        const circleBg = palette.bgFlat;
        const circleBorder = active || done ? accentBorder : palette.border;
        const iconColor = active
          ? isDark
            ? COLORS.amber
            : accentFg
          : done
            ? accentFg
            : palette.textSecondary;

        return (
          <View key={step.key} style={styles.stepRow}>
            <View style={styles.stepTrackCol}>
              <View
                style={[
                  styles.stepCircle,
                  { backgroundColor: circleBg, borderColor: circleBorder },
                ]}
              >
                <Ionicons
                  name={done ? 'checkmark' : compactLabels ? step.waitingIcon : step.icon}
                  size={13}
                  color={iconColor}
                />
              </View>
              {i < SERVICE_PROGRESS_STEPS.length - 1 ? (
                <View
                  style={[
                    styles.stepLine,
                    { backgroundColor: done ? accentFg : palette.border },
                  ]}
                />
              ) : null}
            </View>
            <View style={styles.stepLabelRow}>
              <Text
                style={[
                  styles.stepLabel,
                  {
                    color: active || done ? palette.text : palette.textSecondary,
                    fontWeight: active ? '800' : '600',
                  },
                ]}
              >
                {compactLabels ? step.waitingLabel : step.label}
              </Text>
              {active ? <StatusLed tone="amber" polarity={polarity} /> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flexOne: { flex: 1 },
  timelineContainer: { marginBottom: 4 },
  activeStepBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: RADIUS.sharp,
    padding: 12,
    marginBottom: 10,
  },
  activeStepLabel: { fontSize: 13, fontFamily: MONO_FONT, ...TABULAR_NUMS, fontWeight: '800' },
  activeStepDetail: { fontSize: 12, marginTop: 2 },
  stepRow: { flexDirection: 'row', alignItems: 'stretch', gap: 10 },
  stepTrackCol: { alignItems: 'center', width: 26 },
  stepCircle: {
    width: 26,
    height: 26,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepLine: {
    width: 2,
    flex: 1,
    marginVertical: 3,
  },
  stepLabelRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 4,
    paddingBottom: 12,
  },
  stepLabel: { fontSize: 12, flex: 1 },
});
