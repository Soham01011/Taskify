import { styles } from '@/assets/styles/calandarScreen.styles';
import { useAppTheme } from '@/hooks/use-theme';
import { CustomCalendar } from '@/src/components/Calendar/CustomCalendar';
import { TaskCard } from '@/src/components/Tasks/TaskCard';
import { SPACING } from '@/src/constants/theme';
import { useTasks } from '@/src/hooks/useTasks';
import { getTasksForDate } from '@/src/utils/calendar';
import { MoreVertical } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { FlatList, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TaskExpensePromptModal } from '@/src/components/Tasks/TaskExpensePromptModal';

export default function CalendarScreen() {
    const { colors } = useAppTheme();
    const {
        tasks,
        handleComplete,
        handleSkip,
        completingTaskIds = [],
        skippingTaskIds = [],
        pendingExpensePrompt,
        confirmExpensePrompt,
        cancelExpensePrompt,
    } = useTasks();
    const [selectedDate, setSelectedDate] = useState(new Date());

    const selectedTasks = useMemo(() => {
        return getTasksForDate(selectedDate, tasks);
    }, [selectedDate, tasks]);

    const overdueTasks = useMemo(() => {
        const now = new Date();
        now.setHours(0, 0, 0, 0); // start of today
        return tasks.filter(
            t => !t.completed && (!t.recurrence || t.recurrence.frequency === 'none') && new Date(t.dueDate) < now
        );
    }, [tasks]);

    const renderHeader = () => (
        <View style={styles.headerContainer}>
            <CustomCalendar
                colors={colors}
                tasks={tasks}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
            />

            {overdueTasks.length > 0 && (
                <View style={styles.sectionContainer}>
                    <View style={styles.sectionHeader}>
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>Pending Tasks</Text>
                        <View style={[styles.badge, { backgroundColor: colors.primary + '20' }]}>
                            <Text style={[styles.badgeText, { color: colors.primary }]}>{overdueTasks.length} overdue</Text>
                        </View>
                    </View>
                    {overdueTasks.slice(0, 3).map(task => (
                        <View key={task._id} style={[styles.quickTask, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <View style={[styles.quickTaskBar, { backgroundColor: '#F8A5A5' }]} />
                            <View style={styles.quickTaskContent}>
                                <Text style={[styles.quickTaskTitle, { color: colors.text }]} numberOfLines={1}>{task.title}</Text>
                                <Text style={[styles.quickTaskMeta, { color: colors.textSecondary }]}>
                                    Overdue • {task.groupName || 'Personal'}
                                </Text>
                            </View>
                            <TouchableOpacity style={{ padding: SPACING.xs }}>
                                <MoreVertical size={16} color={colors.textSecondary} />
                            </TouchableOpacity>
                        </View>
                    ))}
                </View>
            )}

            <View style={[styles.sectionContainer, { marginTop: SPACING.md }]}>
                <View style={styles.sectionHeader}>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>
                        {selectedDate.toDateString() === new Date().toDateString() ? "Today's Tasks" : `${selectedDate.getDate()} ${selectedDate.toLocaleString('default', { month: 'short' })} Tasks`}
                    </Text>
                    {/* Optional Progress bar here */}
                    {selectedTasks.length > 0 && (
                        <View style={[styles.progressBarBg, { backgroundColor: colors.border }]}>
                            <View style={[styles.progressBarFill, { backgroundColor: colors.primary, width: `${(selectedTasks.filter(t => t.completed).length / selectedTasks.length) * 100}%` }]} />
                        </View>
                    )}
                </View>
            </View>
        </View>
    );

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
            <FlatList
                data={selectedTasks}
                keyExtractor={(item, index) => `${item._id}-${item.dueDate || index}`}
                ListHeaderComponent={renderHeader}
                contentContainerStyle={styles.listContent}
                renderItem={({ item }) => (
                    <TaskCard
                        task={item}
                        onPress={() => { }}
                        onComplete={handleComplete}
                        onSkip={handleSkip}
                        isCompleting={completingTaskIds.includes(item._id)}
                        isSkipping={skippingTaskIds.includes(item._id)}
                    />
                )}
                ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No tasks scheduled for this day.</Text>
                    </View>
                }
            />

            <TaskExpensePromptModal
                visible={!!pendingExpensePrompt}
                colors={colors}
                taskTitle={pendingExpensePrompt?.taskTitle || ''}
                category={pendingExpensePrompt?.category || ''}
                subCategory={pendingExpensePrompt?.subCategory || ''}
                onConfirm={confirmExpensePrompt}
                onCancel={cancelExpensePrompt}
            />
        </SafeAreaView>
    );
}


