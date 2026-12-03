import { getStyles } from '@/assets/styles/TaskCard.styles';
import { useAppTheme } from '@/hooks/use-theme';
import { AlertTriangle, Check, CheckSquare, ChevronRight, History, Repeat, SkipForward, Square, Trash2 } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Text, TouchableOpacity, View } from 'react-native';
import Animated, {
    interpolate,
    useAnimatedStyle,
    useDerivedValue,
    useSharedValue,
    withRepeat,
    withSequence,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import { useDispatch } from 'react-redux';
import { Task, taskApi } from '../../api/tasks';
import { SPACING } from '../../constants/theme';
import { AppDispatch } from '../../store';
import { removeTask, skipTask, updateTask } from '../../store/slices/taskSlice';

interface TaskCardProps {
    task: Task;
    onPress: (task: Task) => void;
    onComplete: (id: string) => void;
    onSkip?: (id: string) => void;
    isCompleting?: boolean;
    isSkipping?: boolean;
}

export const TaskCard: React.FC<TaskCardProps> = ({
    task,
    onPress,
    onComplete,
    onSkip,
    isCompleting = false,
    isSkipping = false,
}) => {
    const { colors } = useAppTheme();
    const styles = getStyles(colors);
    const dispatch = useDispatch<AppDispatch>();
    const [isExpanded, setIsExpanded] = useState(false);
    const isOverdue = new Date(task.dueDate) < new Date() && !task.completed && !task.skipped;

    // Check if task is recurring and eligible for skip
    const isRecurring = !!(
        task.recurrence &&
        task.recurrence.frequency &&
        task.recurrence.frequency !== 'none' &&
        task.recurrence.frequency !== 'schedule'
    );
    const canSkip = isRecurring && !task.completed && !task.skipped;

    const isLoading = isCompleting || isSkipping;

    // Pulsing skeletal loading animation while completing or skipping in background
    const pulseAnim = useSharedValue(1);

    useEffect(() => {
        if (isLoading) {
            pulseAnim.set(
                withRepeat(
                    withSequence(
                        withTiming(0.45, { duration: 600 }),
                        withTiming(0.9, { duration: 600 })
                    ),
                    -1,
                    true
                )
            );
                withSequence(
                    withTiming(0.45, { duration: 600 }),
                    withTiming(0.9, { duration: 600 })
                ),
                -1,
                true
            );
        } else {
            pulseAnim.set(withTiming(1, { duration: 250 }));
        }
    }, [isLoading, pulseAnim]);

    const cardAnimatedStyle = useAnimatedStyle(() => ({
        opacity: pulseAnim.value,
    }));

    const toggleExpand = () => {
        if (isLoading) return;
        setIsExpanded(!isExpanded);
        onPress(task);
    };

    const handleSkipTask = () => {
        Alert.alert(
            'Skip Recurring Task',
            'Skip this task for today? The next recurring occurrence will be scheduled automatically.',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Skip Task',
                    style: 'default',
                    onPress: async () => {
                        if (onSkip) {
                            onSkip(task._id);
                        } else {
                            try {
                                await dispatch(skipTask(task._id)).unwrap();
                            } catch (err) {
                                console.error('Failed to skip task', err);
                            }
                        }
                    }
                }
            ]
        );
    };

    const handleSubtaskToggle = async (subtaskId: string, currentStatus: boolean) => {
        try {
            const response = await taskApi.updateSubtask(task._id, subtaskId, { completed: !currentStatus });
            dispatch(updateTask(response.data));
        } catch (err) {
            console.error('Failed to toggle subtask', err);
        }
    };

    const handleDeleteTask = () => {
        Alert.alert(
            'Delete Task',
            'Are you sure you want to delete this task?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await taskApi.delete(task._id);
                            dispatch(removeTask(task._id));
                        } catch (err) {
                            console.error('Failed to delete task', err);
                        }
                    }
                }
            ]
        );
    };

    const handleDeleteSubtask = (subtaskId: string) => {
        Alert.alert(
            'Delete Subtask',
            'Remove this subtask?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            const response = await taskApi.deleteSubtask(task._id, subtaskId);
                            dispatch(updateTask(response.data));
                        } catch (err) {
                            console.error('Failed to delete subtask', err);
                        }
                    }
                }
            ]
        );
    };

    const totalSubtasks = task.subtasks?.length || 0;

    // Animation values
    const progress = useDerivedValue(() => {
        return withSpring(isExpanded ? 1 : 0, { damping: 20, stiffness: 90 });
    });

    const chevronStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${progress.value * 90}deg` }]
    }));

    const expandedStyle = useAnimatedStyle(() => ({
        opacity: progress.value,
        height: isExpanded ? 'auto' : 0,
        marginTop: interpolate(progress.value, [0, 1], [0, SPACING.md]),
    }));

    const rightIcon = () => {
        if (task.completed) {
            return <History size={20} color={colors.textSecondary} />;
        }
        if (task.skipped) {
            return <SkipForward size={18} color={colors.textSecondary} />;
        }
        if (isOverdue) {
            return <AlertTriangle size={20} color={colors.danger} />;
        }
        if (task.groupName) {
            return (
                <View style={styles.avatarStack}>
                    <View style={[styles.avatarMock, { zIndex: 2, backgroundColor: colors.primary }]} />
                    <View style={[styles.avatarMock, { zIndex: 1, marginLeft: -8, backgroundColor: colors.secondary }]} />
                </View>
            );
        }
        return (
            <Animated.View style={chevronStyle}>
                <ChevronRight size={20} color={colors.textSecondary} />
            </Animated.View>
        );
    };

    return (
        <Animated.View style={[styles.cardContainer, cardAnimatedStyle]}>
            <TouchableOpacity
                style={[
                    styles.card,
                    isExpanded && styles.expandedCard,
                    isLoading && { borderColor: colors.primary + '60' },
                    task.skipped && { opacity: 0.8 }
                ]}
                onPress={toggleExpand}
                onLongPress={isLoading ? undefined : handleDeleteTask}
                activeOpacity={0.9}
                disabled={isLoading}
            >
                <View style={styles.content}>
                    <View style={styles.header}>
                        <TouchableOpacity
                            style={styles.actionBtn}
                            onPress={() => onComplete(task._id)}
                            disabled={isLoading || task.completed || task.skipped}
                            activeOpacity={0.7}
                        >
                            {isLoading ? (
                                <View style={[styles.checkbox, { borderColor: colors.primary, backgroundColor: colors.primary + '18' }]}>
                                    <ActivityIndicator size="small" color={colors.primary} />
                                </View>
                            ) : task.completed ? (
                                <View style={[styles.checkbox, styles.checkboxChecked]}>
                                    <Check size={14} color={colors.white || '#FFF'} strokeWidth={3} />
                                </View>
                            ) : task.skipped ? (
                                <View style={[styles.checkbox, { borderColor: colors.textSecondary, backgroundColor: colors.textSecondary + '18' }]}>
                                    <SkipForward size={12} color={colors.textSecondary} />
                                </View>
                            ) : (
                                <View style={[styles.checkbox, isOverdue && styles.checkboxOverdue]} />
                            )}
                        </TouchableOpacity>

                        <View style={styles.titleContainer}>
                            <Text style={[
                                styles.title,
                                (task.completed || task.skipped || isCompleting) && styles.completedTextStrike
                            ]} numberOfLines={isExpanded ? undefined : 1}>
                                {task.title}
                            </Text>
                            <Text style={[
                                styles.subtitleText,
                                isCompleting ? { color: colors.primary, fontWeight: '600' } :
                                    isSkipping ? { color: colors.primary, fontWeight: '600' } :
                                        isOverdue ? styles.overdueText : null
                            ]}>
                                {isCompleting ? 'Completing task...' :
                                    isSkipping ? 'Skipping for today...' :
                                        task.completed ? `Done at ${new Date(task.updated_at || task.dueDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` :
                                            task.skipped ? 'Skipped for today' :
                                                isOverdue ? `High Priority • Overdue` :
                                                    `Due at ${new Date(task.dueDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • ${task.groupName || 'Personal'}`}
                            </Text>

                            {isRecurring && !task.completed && (
                                <View style={[styles.recurrenceBadge, { backgroundColor: colors.primary + '15' }]}>
                                    <Repeat size={11} color={colors.primary} />
                                    <Text style={[styles.recurrenceBadgeText, { color: colors.primary }]}>
                                        {task.recurrence?.frequency ? task.recurrence.frequency.charAt(0).toUpperCase() + task.recurrence.frequency.slice(1) : 'Recurring'}
                                    </Text>
                                </View>
                            )}
                        </View>

                        <View style={styles.rightAction}>
                            {rightIcon()}
                        </View>
                    </View>

                    <Animated.View style={[styles.expandedContent, expandedStyle]}>
                        <Text style={styles.description}>
                            {task.description || 'No description provided'}
                        </Text>

                        {totalSubtasks > 0 && (
                            <View style={{ overflow: 'hidden' }}>
                                <View style={styles.divider} />
                                <Text style={styles.subtaskHeader}>Subtasks</Text>
                                {task.subtasks.map((subtask) => (
                                    <View key={subtask._id} style={styles.subtaskItem}>
                                        <TouchableOpacity
                                            style={styles.deleteSubtaskBtn}
                                            onPress={() => handleDeleteSubtask(subtask._id!)}
                                            disabled={isLoading}
                                        >
                                            <Trash2 size={16} color={colors.danger} opacity={0.6} />
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={styles.subtaskMain}
                                            onPress={() => handleSubtaskToggle(subtask._id!, subtask.completed)}
                                            disabled={isLoading}
                                        >
                                            {subtask.completed ? (
                                                <CheckSquare size={18} color={colors.secondary} />
                                            ) : (
                                                <Square size={18} color={colors.border} />
                                            )}
                                            <Text style={[
                                                styles.subtaskTitle,
                                                subtask.completed && styles.subtaskCompletedText
                                            ]}>
                                                {subtask.title}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                ))}
                            </View>
                        )}

                        {/* Actions in expanded dropdown */}
                        <View style={styles.actionsRow}>
                            {canSkip && (
                                <TouchableOpacity
                                    style={[styles.skipButton, { borderColor: colors.primary + '40', backgroundColor: colors.primary + '12' }]}
                                    onPress={handleSkipTask}
                                    disabled={isLoading}
                                    activeOpacity={0.7}
                                >
                                    {isSkipping ? (
                                        <ActivityIndicator size="small" color={colors.primary} />
                                    ) : (
                                        <>
                                            <SkipForward size={14} color={colors.primary} />
                                            <Text style={[styles.skipButtonText, { color: colors.primary }]}>Skip</Text>
                                        </>
                                    )}
                                </TouchableOpacity>
                            )}

                            <TouchableOpacity
                                style={styles.deleteTaskButton}
                                onPress={handleDeleteTask}
                                disabled={isLoading}
                                activeOpacity={0.7}
                            >
                                <Trash2 size={14} color={colors.danger} />
                                <Text style={styles.deleteTaskButtonText}>Delete</Text>
                            </TouchableOpacity>
                        </View>
                    </Animated.View>
                </View>
            </TouchableOpacity>
        </Animated.View>
    );
};
