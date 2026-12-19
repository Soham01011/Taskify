// Analytics Screen
import { styles } from '@/assets/styles/analyticsScreen.styles';
import { useAppTheme } from '@/hooks/use-theme';
import { useAnalytics } from '@/src/hooks/useAnalytics';
import { useRouter } from 'expo-router';
import { Calendar, CheckCircle2, ChevronLeft, Clock, Flame, SkipForward } from 'lucide-react-native';
import React from 'react';
import { Dimensions, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { BarChart, LineChart, PieChart } from 'react-native-gifted-charts';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');

export default function AnalyticsScreen() {
    const { colors } = useAppTheme();
    const router = useRouter();
    const analytics = useAnalytics();

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <ChevronLeft size={28} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Analytics</Text>
                <View style={{ width: 28 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

                {/* Top Quick Stats */}
                <View style={styles.statsRow}>
                    <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <View style={[styles.iconBox, { backgroundColor: '#FF950020' }]}>
                            <Flame size={24} color="#FF9500" />
                        </View>
                        <Text style={[styles.statValue, { color: colors.text }]}>{analytics.stats.currentStreak}</Text>
                        <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Streak</Text>
                    </View>
                    <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <View style={[styles.iconBox, { backgroundColor: colors.primary + '20' }]}>
                            <CheckCircle2 size={24} color={colors.primary} />
                        </View>
                        <Text style={[styles.statValue, { color: colors.text }]}>{analytics.stats.totalCompleted}</Text>
                        <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Done</Text>
                    </View>
                    <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <View style={[styles.iconBox, { backgroundColor: '#FF3B3020' }]}>
                            <Clock size={24} color="#FF3B30" />
                        </View>
                        <Text style={[styles.statValue, { color: colors.text }]}>{analytics.stats.lateCompleted}</Text>
                        <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Late</Text>
                    </View>
                    <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <View style={[styles.iconBox, { backgroundColor: colors.primary + '20' }]}>
                            <SkipForward size={24} color={colors.primary} />
                        </View>
                        <Text style={[styles.statValue, { color: colors.text }]}>{analytics.stats.totalSkipped}</Text>
                        <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Skipped</Text>
                    </View>
                </View>

                {/* 1. Hero: Weekly Productivity (Bar Chart) */}
                <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Text style={[styles.chartTitle, { color: colors.text }]}>Weekly Productivity</Text>
                    <Text style={[styles.chartSubtitle, { color: colors.textSecondary }]}>Tasks completed over the last 7 days</Text>

                    <View style={styles.chartWrapper}>
                        <BarChart
                            stackData={analytics.weeklyProductivity}
                            barWidth={24}
                            spacing={(width - 80 - (24 * 7)) / 6} // Distribute evenly
                            roundedTop
                            roundedBottom
                            hideRules
                            xAxisThickness={0}
                            yAxisThickness={0}
                            yAxisTextStyle={{ color: colors.textSecondary, fontSize: 10 }}
                            xAxisLabelTextStyle={{ color: colors.textSecondary, fontSize: 10, textAlign: 'center' }}
                            noOfSections={4}
                            maxValue={Math.max(...analytics.weeklyProductivity.map(d => d.value), 5)}
                            isAnimated
                            animationDuration={1000}
                        />
                    </View>

                    {/* Legend for Stacked Bar Chart */}
                    <View style={[styles.legendRow, { marginTop: 15 }]}>
                        <View style={styles.legendItem}>
                            <View style={[styles.legendColor, { backgroundColor: colors.primary }]} />
                            <Text style={[styles.legendText, { color: colors.textSecondary }]}>On Time</Text>
                        </View>
                        <View style={styles.legendItem}>
                            <View style={[styles.legendColor, { backgroundColor: '#FF3B30' }]} />
                            <Text style={[styles.legendText, { color: colors.textSecondary }]}>Late ({'>'}30m)</Text>
                        </View>
                    </View>
                </View>

                {/* 2. Balance: Weekly Score (Donut Chart) */}
                <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Text style={[styles.chartTitle, { color: colors.text }]}>Weekly Score</Text>
                    <Text style={[styles.chartSubtitle, { color: colors.textSecondary }]}>Completion rate for the last 7 days</Text>

                    <View style={[styles.chartWrapper, { alignItems: 'center', marginTop: 20 }]}>
                        <PieChart
                            donut
                            innerRadius={70}
                            radius={100}
                            data={
                                analytics.completionRate.total === 0
                                    ? [{ value: 1, color: colors.border }]
                                    : [
                                        { value: analytics.completionRate.completed, color: colors.primary },
                                        { value: Math.max(0, analytics.completionRate.total - analytics.completionRate.completed), color: colors.border }
                                    ]
                            }
                            centerLabelComponent={() => {
                                return (
                                    <View style={{ justifyContent: 'center', alignItems: 'center' }}>
                                        <Text style={{ fontSize: 36, color: colors.secondary, fontWeight: 'bold' }}>
                                            {analytics.completionRate.percentage}%
                                        </Text>
                                        <Text style={{ fontSize: 12, color: colors.textSecondary }}>Done</Text>
                                    </View>
                                );
                            }}
                            isAnimated
                        />
                        <View style={styles.legendRow}>
                            <View style={styles.legendItem}>
                                <View style={[styles.legendColor, { backgroundColor: colors.primary }]} />
                                <Text style={[styles.legendText, { color: colors.textSecondary }]}>Completed ({analytics.completionRate.completed})</Text>
                            </View>
                            <View style={styles.legendItem}>
                                <View style={[styles.legendColor, { backgroundColor: colors.border }]} />
                                <Text style={[styles.legendText, { color: colors.textSecondary }]}>Pending ({analytics.completionRate.total - analytics.completionRate.completed})</Text>
                            </View>
                        </View>
                    </View>
                </View>

                {/* 3. Forecast: Upcoming Workload (Line/Area Chart) */}
                <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Text style={[styles.chartTitle, { color: colors.text }]}>Upcoming Workload</Text>
                    <Text style={[styles.chartSubtitle, { color: colors.textSecondary }]}>Pending tasks for the next 7 days</Text>

                    <View style={[styles.chartWrapper, { marginLeft: -10 }]}>
                        <LineChart
                            data={analytics.upcomingWorkload}
                            curved
                            areaChart
                            color={colors.primary}
                            startFillColor={colors.primary}
                            endFillColor={colors.background}
                            startOpacity={0.6}
                            endOpacity={0.1}
                            hideDataPoints
                            hideRules
                            xAxisThickness={0}
                            yAxisThickness={0}
                            yAxisTextStyle={{ color: colors.textSecondary, fontSize: 10 }}
                            xAxisLabelTextStyle={{ color: colors.textSecondary, fontSize: 10, textAlign: 'center' }}
                            noOfSections={3}
                            maxValue={Math.max(...analytics.upcomingWorkload.map(d => d.value), 5)}
                            isAnimated
                            animationDuration={1200}
                            width={width - 80}
                        />
                    </View>
                </View>

                {/* 4. Skipped Recurring Tasks */}
                {analytics.skippedRecurringTasks && analytics.skippedRecurringTasks.length > 0 && (
                    <View style={[styles.skippedCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <View style={styles.skippedHeaderRow}>
                            <View style={[styles.skippedIconBox, { backgroundColor: colors.primary + '18' }]}>
                                <SkipForward size={20} color={colors.primary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.chartTitle, { color: colors.text }]}>Skipped Tasks</Text>
                                <Text style={[styles.chartSubtitle, { color: colors.textSecondary, marginBottom: 0 }]}>
                                    Recurring tasks skipped for today
                                </Text>
                            </View>
                            <View style={[styles.skippedBadge, { backgroundColor: colors.primary + '18' }]}>
                                <Text style={[styles.skippedBadgeText, { color: colors.primary }]}>
                                    {analytics.skippedRecurringTasks.length}
                                </Text>
                            </View>
                        </View>

                        {analytics.skippedRecurringTasks.map((task: any, index: number) => {
                            const skippedDate = task.skipped_at ? new Date(task.skipped_at) : null;
                            return (
                                <View
                                    key={task._id || `${task.title}-${task.skipped_at ?? ''}`}
                                    style={[
                                        styles.skippedTaskItem,
                                        index < analytics.skippedRecurringTasks.length - 1 && {
                                            borderBottomWidth: 1,
                                            borderBottomColor: colors.border,
                                        },
                                    ]}
                                >
                                    <View style={styles.skippedBullet} />
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.skippedTaskTitle, { color: colors.text }]} numberOfLines={1}>
                                            {task.title}
                                        </Text>
                                        {skippedDate && (
                                            <View style={styles.skippedDateRow}>
                                                <Calendar size={12} color={colors.textSecondary} />
                                                <Text style={[styles.skippedDateText, { color: colors.textSecondary }]}>
                                                    Skipped on {skippedDate.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
                                                </Text>
                                            </View>
                                        )}
                                    </View>
                                </View>
                            );
                        })}
                    </View>
                )}

                {/* 5. Recurring & Scheduled Templates Analytics */}
                {analytics.templateAnalytics && (
                    <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 16 }]}>
                        <Text style={[styles.chartTitle, { color: colors.text }]}>
                            Recurring & Scheduled Templates
                        </Text>
                        <Text style={[styles.chartSubtitle, { color: colors.textSecondary }]}>
                            {analytics.templateAnalytics.summary.recurring_templates_count} recurring •{' '}
                            {analytics.templateAnalytics.summary.scheduled_templates_count} scheduled •{' '}
                            {analytics.templateAnalytics.summary.overall_recurring_completion_rate_percent}% completion
                        </Text>

                        {/* Summary Mini-Cards */}
                        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
                            <View style={{ flex: 1, padding: 12, borderRadius: 12, backgroundColor: colors.background }}>
                                <Text style={{ fontSize: 12, color: colors.textSecondary }}>Completed</Text>
                                <Text style={{ fontSize: 20, fontWeight: '700', color: '#10B981', marginTop: 2 }}>
                                    {analytics.templateAnalytics.summary.total_recurring_completed}
                                </Text>
                            </View>
                            <View style={{ flex: 1, padding: 12, borderRadius: 12, backgroundColor: colors.background }}>
                                <Text style={{ fontSize: 12, color: colors.textSecondary }}>Skipped</Text>
                                <Text style={{ fontSize: 20, fontWeight: '700', color: '#F59E0B', marginTop: 2 }}>
                                    {analytics.templateAnalytics.summary.total_recurring_skipped}
                                </Text>
                            </View>
                        </View>

                        {/* Stacked Bar Graph for Recurring Templates */}
                        {analytics.templateAnalytics.recurring.length > 0 && (
                            <View style={{ marginBottom: 16 }}>
                                <BarChart
                                    stackData={analytics.templateAnalytics.recurring.slice(0, 7).map((r) => ({
                                        label: r.title.length > 6 ? r.title.slice(0, 6) + '…' : r.title,
                                        stacks: [
                                            { value: r.completed_count, color: '#10B981' },
                                            { value: r.skipped_count, color: '#F59E0B', marginBottom: 2 },
                                        ],
                                    }))}
                                    barWidth={24}
                                    spacing={18}
                                    noOfSections={4}
                                    yAxisThickness={0}
                                    xAxisThickness={0}
                                    yAxisTextStyle={{ color: colors.textSecondary, fontSize: 11 }}
                                    xAxisLabelTextStyle={{ color: colors.textSecondary, fontSize: 11 }}
                                    isAnimated
                                />
                            </View>
                        )}

                        {/* Recurring Template Cards */}
                        {analytics.templateAnalytics.recurring.map((item) => (
                            <View
                                key={item.template_id}
                                style={{
                                    padding: 12,
                                    borderRadius: 12,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    backgroundColor: colors.background,
                                    marginBottom: 10,
                                }}
                            >
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text, flex: 1 }} numberOfLines={1}>
                                        {item.title}
                                    </Text>
                                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.primary, textTransform: 'capitalize' }}>
                                        {item.frequency}
                                    </Text>
                                </View>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                                        Total: <Text style={{ color: colors.text, fontWeight: '600' }}>{item.total_count}</Text>
                                    </Text>
                                    <Text style={{ fontSize: 12, color: '#10B981', fontWeight: '600' }}>
                                        Done: {item.completed_count}
                                    </Text>
                                    <Text style={{ fontSize: 12, color: '#F59E0B', fontWeight: '600' }}>
                                        Skipped: {item.skipped_count}
                                    </Text>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                                        Streak: {item.current_streak}
                                    </Text>
                                </View>
                            </View>
                        ))}

                        {/* Scheduled Template Cards */}
                        {analytics.templateAnalytics.scheduled.map((item) => (
                            <View
                                key={item.template_id}
                                style={{
                                    padding: 12,
                                    borderRadius: 12,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    backgroundColor: colors.background,
                                    marginBottom: 10,
                                }}
                            >
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text, flex: 1 }} numberOfLines={1}>
                                        {item.title}
                                    </Text>
                                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.secondary }}>
                                        Scheduled
                                    </Text>
                                </View>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                                        Total: <Text style={{ color: colors.text, fontWeight: '600' }}>{item.total_instances}</Text>
                                    </Text>
                                    <Text style={{ fontSize: 12, color: '#10B981', fontWeight: '600' }}>
                                        Done: {item.completed_count}
                                    </Text>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                                        Pending: {item.pending_count}
                                    </Text>
                                </View>
                            </View>
                        ))}
                    </View>
                )}

            </ScrollView>
        </SafeAreaView>
    );
}

