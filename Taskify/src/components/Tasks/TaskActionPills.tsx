import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Calendar, Bell, Clock, MoreHorizontal, X, Repeat, Wallet } from 'lucide-react-native';
import { formatDurationLabel } from './TimeSlotPicker';

interface TaskActionPillsProps {
    colors: any;
    styles: any;
    dueDate: Date | null;
    setDueDate: (date: Date | null) => void;
    alarmType: 'push' | 'alarm';
    toggleAlarmType: () => void;
    alarmReminderTime: Date | null;
    showDatePicker: () => void;
    showReminderPicker: () => void;
    recurrence: string;
    onRecurrencePress: () => void;
    timeSlotHours?: number;
    timeSlotMinutes?: number;
    onTimeSlotPress?: () => void;
    isTimeSlotActive?: boolean;
    startDate?: Date | null;
    endDate?: Date | null;
    onExpensePress?: () => void;
    isExpenseActive?: boolean;
    expenseCategory?: string | null;
    expenseAmount?: string;
}

export const TaskActionPills: React.FC<TaskActionPillsProps> = ({
    colors, styles, dueDate, setDueDate, alarmType, toggleAlarmType,
    alarmReminderTime, showDatePicker, showReminderPicker,
    recurrence, onRecurrencePress,
    timeSlotHours = 0, timeSlotMinutes = 30, onTimeSlotPress, isTimeSlotActive,
    startDate, endDate,
    onExpensePress, isExpenseActive, expenseCategory, expenseAmount,
}) => {
    const durationLabel = formatDurationLabel(timeSlotHours, timeSlotMinutes);

    return (
        <View style={styles.actionsRow}>
            {recurrence === 'none' && (
                <TouchableOpacity style={styles.pill} onPress={showDatePicker}>
                    <Calendar size={14} color="#058527" />
                    <Text style={[styles.pillText, { color: '#058527' }]}>
                        {dueDate ? (
                            `${dueDate.toDateString() === new Date().toDateString() ? 'Today' : dueDate.toLocaleDateString()} ${dueDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                        ) : 'No Date'}
                    </Text>
                    {dueDate && (
                        <TouchableOpacity onPress={() => setDueDate(null)}>
                            <X size={12} color="#058527" style={{ marginLeft: 4 }} />
                        </TouchableOpacity>
                    )}
                </TouchableOpacity>
            )}

            <TouchableOpacity
                style={[styles.pill, recurrence !== 'none' && { borderColor: colors.primary, backgroundColor: colors.primary + '10' }]}
                onPress={onRecurrencePress}
            >
                <Repeat size={14} color={recurrence !== 'none' ? colors.primary : colors.textSecondary} />
                <Text style={[styles.pillText, recurrence !== 'none' && { color: colors.primary }]}>
                    {recurrence === 'schedule' && startDate && endDate
                        ? `${startDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} - ${endDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
                        : recurrence.charAt(0).toUpperCase() + recurrence.slice(1)}
                </Text>
            </TouchableOpacity>

            {/* Duration / Time Slot pill */}
            <TouchableOpacity
                style={[styles.pill, isTimeSlotActive && { borderColor: colors.primary, backgroundColor: colors.primary + '10' }]}
                onPress={onTimeSlotPress}
            >
                <Clock size={14} color={isTimeSlotActive ? colors.primary : colors.textSecondary} />
                <Text style={[styles.pillText, isTimeSlotActive && { color: colors.primary }]}>
                    {durationLabel}
                </Text>
            </TouchableOpacity>

            {/* Expense pill */}
            {onExpensePress && (
                <TouchableOpacity
                    style={[styles.pill, (isExpenseActive || !!expenseCategory) && { borderColor: colors.primary, backgroundColor: colors.primary + '10' }]}
                    onPress={onExpensePress}
                >
                    <Wallet size={14} color={(isExpenseActive || !!expenseCategory) ? colors.primary : colors.textSecondary} />
                    <Text style={[styles.pillText, (isExpenseActive || !!expenseCategory) && { color: colors.primary }]}>
                        {expenseCategory
                            ? `${expenseCategory}${expenseAmount ? ` (${expenseAmount})` : ''}`
                            : 'Expense'}
                    </Text>
                </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.pill} onPress={toggleAlarmType}>
                {alarmType === 'push' ? (
                    <Bell size={14} color={colors.textSecondary} />
                ) : (
                    <Clock size={14} color={colors.primary} />
                )}
                <Text style={[styles.pillText, alarmType === 'alarm' && { color: colors.primary }]}>
                    {alarmType === 'push' ? 'Push' : 'Alarm'}
                </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.pill} onPress={showReminderPicker}>
                <Bell size={14} color={colors.textSecondary} />
                <Text style={styles.pillText}>
                    {alarmReminderTime ? alarmReminderTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Reminders'}
                </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.iconButton}>
                <MoreHorizontal size={18} color={colors.textSecondary} />
            </TouchableOpacity>
        </View>
    );
};
