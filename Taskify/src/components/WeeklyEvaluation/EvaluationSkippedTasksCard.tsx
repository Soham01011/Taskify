import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SkipForward, Calendar } from 'lucide-react-native';
import { SkippedRecurringTaskItem } from '@/src/api/tasks';

interface EvaluationSkippedTasksCardProps {
    skippedData: {
        count: number;
        tasks: SkippedRecurringTaskItem[];
    };
    colors: any;
    styles: any;
}

export const EvaluationSkippedTasksCard: React.FC<EvaluationSkippedTasksCardProps> = ({
    skippedData,
    colors,
    styles,
}) => {
    if (!skippedData || skippedData.count === 0) return null;

    return (
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={cardStyles.headerRow}>
                <View style={[cardStyles.iconWrap, { backgroundColor: colors.primary + '18' }]}>
                    <SkipForward size={18} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.text }]}>Skipped Recurring Tasks</Text>
                    <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]}>
                        {skippedData.count} recurring {skippedData.count === 1 ? 'task was' : 'tasks were'} skipped for the day
                    </Text>
                </View>
                <View style={[cardStyles.badge, { backgroundColor: colors.primary + '15' }]}>
                    <Text style={[cardStyles.badgeText, { color: colors.primary }]}>{skippedData.count}</Text>
                </View>
            </View>

            <View style={cardStyles.tasksList}>
                {skippedData.tasks.map((task, index) => {
                    const skippedDate = task.skipped_at ? new Date(task.skipped_at) : null;
                    return (
                        <View
                            key={task.id || `${task.title}-${task.skipped_at ?? ''}`}
                            style={[
                                cardStyles.taskItem,
                                index < skippedData.tasks.length - 1 && {
                                    borderBottomWidth: 1,
                                    borderBottomColor: colors.border,
                                },
                            ]}
                        >
                            <View style={cardStyles.bulletPoint} />
                            <View style={{ flex: 1 }}>
                                <Text style={[cardStyles.taskTitle, { color: colors.text }]} numberOfLines={1}>
                                    {task.title}
                                </Text>
                                {skippedDate && (
                                    <View style={cardStyles.timeRow}>
                                        <Calendar size={12} color={colors.textSecondary} />
                                        <Text style={[cardStyles.timeText, { color: colors.textSecondary }]}>
                                            Skipped on {skippedDate.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
                                        </Text>
                                    </View>
                                )}
                            </View>
                        </View>
                    );
                })}
            </View>
        </View>
    );
};

const cardStyles = StyleSheet.create({
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 14,
    },
    iconWrap: {
        width: 36,
        height: 36,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    badge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
    },
    badgeText: {
        fontSize: 13,
        fontWeight: '700',
    },
    tasksList: {
        marginTop: 4,
    },
    taskItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        gap: 10,
    },
    bulletPoint: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: '#9CA3AF',
    },
    taskTitle: {
        fontSize: 14,
        fontWeight: '600',
    },
    timeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: 2,
    },
    timeText: {
        fontSize: 12,
    },
});
